// src/app/api/research/bio-folding-loop/route.ts
// FLORA 闭环编排状态机：先验编译 → 可微引导折叠 → 确定性审计 → 分级自愈。
// 沿用 kimi-control 的 confirm: true 安全门禁。来自 github.com/yimeng2026/FLORA。
import { NextRequest, NextResponse } from "next/server";
import type { GuidancePotentialSpec, InpaintingMask } from "@/lib/bio-guidance";

interface BioLoopRequest {
  objective: string;
  chains: Array<{ id: string; sequence: string }>;
  ligands?: Array<{ id: string; smiles: string }>;
  maxIterations?: number;
  confirm?: boolean;
}
interface ValidationReport {
  clashScore: number;
  ramachandranOutliersPct: number;
  restraintSatisfactionPct: number;
  corePlddt: number;
  localDefects: Array<{ chain: string; start: number; end: number; reason: string }>;
}

const BIO_SERVICE_URL = process.env.BIO_SERVICE_URL || "http://127.0.0.1:8100";

function passesAcceptanceGates(v: ValidationReport): boolean {
  return (
    v.clashScore < 10.0 &&
    v.ramachandranOutliersPct < 1.5 &&
    v.restraintSatisfactionPct >= 95.0 &&
    v.corePlddt >= 80.0 &&
    v.localDefects.length === 0
  );
}

async function callBioService<T>(endpoint: string, payload: unknown): Promise<T> {
  const res = await fetch(`${BIO_SERVICE_URL}${endpoint}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error(`BioService ${endpoint} failed: ${res.status} ${await res.text()}`);
  return res.json() as Promise<T>;
}

async function compileOrRefineGuidance(params: {
  objective: string;
  chains: Array<{ id: string; sequence: string }>;
  dbContext: unknown;
  previousAudit?: { validation: ValidationReport; analysis: unknown; spec: GuidancePotentialSpec };
}): Promise<GuidancePotentialSpec> {
  const kimiUrl = process.env.GARDEN_BACKEND_URL || "http://127.0.0.1:3001";
  const prompt = params.previousAudit
    ? `上一轮折叠未通过验收门禁。请据审计修正 GuidancePotentialSpec，严格输出合法 JSON。\n审计: ${JSON.stringify(params.previousAudit)}`
    : `结合数据库先验，将研究目标编译为 GuidancePotentialSpec（每条 term 必含 rationale+citation+precisionClass），严格输出合法 JSON。\n目标: ${params.objective}\n序列: ${JSON.stringify(params.chains)}\n先验: ${JSON.stringify(params.dbContext)}`;
  const res = await fetch(`${kimiUrl}/api/dialog/complete`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${process.env.GARDEN_AGENT_TOKEN || ""}` },
    body: JSON.stringify({
      systemPrompt: "你是计算结构生物学专家，仅输出符合 GuidancePotentialSpec v1 的纯 JSON。",
      message: prompt,
      responseFormat: "json_object",
    }),
  });
  if (!res.ok) throw new Error(`LLM guidance compile failed: ${res.status}`);
  const data = await res.json();
  return JSON.parse(data.content) as GuidancePotentialSpec;
}

export async function POST(req: NextRequest) {
  const body = (await req.json()) as BioLoopRequest;
  if (!body.confirm) {
    return NextResponse.json({ success: false, error: "GPU folding loop requires explicit confirm: true" }, { status: 400 });
  }
  const maxIter = Math.min(Math.max(body.maxIterations ?? 3, 1), 5);
  const lineageTrace: Array<Record<string, unknown>> = [];

  const dbContext = await callBioService("/db-query", { sequences: body.chains, ligands: body.ligands ?? [] });
  let guidanceSpec = await compileOrRefineGuidance({ objective: body.objective, chains: body.chains, dbContext });
  let currentPdbPath = "";
  let inpaintMask: InpaintingMask | undefined;

  for (let iter = 1; iter <= maxIter; iter++) {
    const foldResult = await callBioService<{ pdbPath: string; plddtMean: number; corePlddt: number; smcTelemetry: unknown[] }>("/fold", {
      chains: body.chains, ligands: body.ligands ?? [], guidance: guidanceSpec, inpaint: inpaintMask, relaxWithOpenMM: true,
    });
    currentPdbPath = foldResult.pdbPath;
    const [analysis, validation] = await Promise.all([
      callBioService<Record<string, unknown>>("/analyze", { pdbPath: currentPdbPath, tasks: ["dssp", "contact_map", "pockets", "vectors"] }),
      callBioService<ValidationReport>("/validate", { pdbPath: currentPdbPath, guidance: guidanceSpec, corePlddt: foldResult.corePlddt }),
    ]);
    const passed = passesAcceptanceGates(validation);
    lineageTrace.push({ iteration: iter, pdbPath: currentPdbPath, guidanceSpec, inpaintMask: inpaintMask ?? null, smcTelemetry: foldResult.smcTelemetry, validation, passed });
    if (passed) {
      return NextResponse.json({ success: true, status: "CONVERGED", iterations: iter, finalPdbPath: currentPdbPath, analysis, validation, lineageTrace });
    }
    if (validation.restraintSatisfactionPct >= 95.0 && validation.clashScore >= 10.0 && validation.localDefects.length === 0) {
      const relaxed = await callBioService<{ pdbPath: string }>("/relax", { pdbPath: currentPdbPath, guidance: guidanceSpec });
      currentPdbPath = relaxed.pdbPath;
      inpaintMask = undefined;
    } else if (validation.localDefects.length > 0 && validation.ramachandranOutliersPct < 1.5) {
      const defectSet = new Set(validation.localDefects.flatMap((d) => Array.from({ length: d.end - d.start + 1 }, (_, i) => `${d.chain}:${d.start + i}`)));
      const fixedResidues: NonNullable<InpaintingMask["fixedResidues"]> = [];
      for (const ch of body.chains) {
        let segStart: number | null = null;
        for (let r = 1; r <= ch.sequence.length; r++) {
          const isDefect = defectSet.has(`${ch.id}:${r}`);
          if (!isDefect && segStart === null) segStart = r;
          if ((isDefect || r === ch.sequence.length) && segStart !== null) {
            const segEnd = isDefect ? r - 1 : r;
            if (segEnd >= segStart) fixedResidues.push({ chain: ch.id, start: segStart, end: segEnd });
            segStart = null;
          }
        }
      }
      inpaintMask = { fixedResidues, resampleResidues: validation.localDefects.map(({ chain, start, end }) => ({ chain, start, end })), initialPdbPath: currentPdbPath, noiseLevel: 0.65 };
    } else {
      inpaintMask = undefined;
      guidanceSpec = await compileOrRefineGuidance({ objective: body.objective, chains: body.chains, dbContext, previousAudit: { validation, analysis, spec: guidanceSpec } });
    }
  }
  return NextResponse.json({ success: false, status: "MAX_ITERATIONS_REACHED", iterations: maxIter, finalPdbPath: currentPdbPath, lineageTrace });
}
