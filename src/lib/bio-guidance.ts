// src/lib/bio-guidance.ts
// FLORA · Language-Prior Guided Biomolecular Sampling —— 契约层 (L1) 自包含实现。
// 由 github.com/yimeng2026/FLORA 集成而来；本文件不 import 任何外部模块，保证可独立编译。
// 作用：把「大模型读文献得到的先验」编译为可微势能规范 GuidancePotentialSpec，并实现 G0 门禁。

export type RestraintType =
  | "distance_bound"
  | "angle_bound"
  | "pocket_enclosure"
  | "interface_contact"
  | "rg_compaction";

export type PrecisionClass = "exact" | "bounded" | "vague";

export interface AtomSelector {
  chain: string;
  resIndex: number; // 1-based
  atomName?: string; // 默认 "CA"
}

export interface PotentialTerm {
  id: string;
  type: RestraintType;
  weight: number;
  selectors: AtomSelector[];
  params: { min?: number; max?: number; target?: number; kFlatBottom?: number };
  precisionClass: PrecisionClass;
  rationale: string; // 必填，G0 强制
  citation: string; // 必填，PMID/DOI/UniProt
  sourceSpan?: string;
}

export interface InpaintingMask {
  fixedResidues: Array<{ chain: string; start: number; end: number }>;
  resampleResidues: Array<{ chain: string; start: number; end: number }>;
  initialPdbPath: string;
  noiseLevel: number; // (0,1]
}

export interface GuidancePotentialSpec {
  version: 1;
  targetId: string;
  sequenceHash: string; // sha256(SEQRES)
  terms: PotentialTerm[];
  guidanceScale: number;
  schedule: "cosine_warmup" | "late_stage" | "constant";
  smcParticles: number;
  smcCheckpoints: number[];
  inpainting?: InpaintingMask;
}

export interface ValidationReport {
  version: 1;
  targetId: string;
  engineId: string;
  engineVersion: string;
  clashScore: number;
  ramachandranOutliersPct: number;
  restraintSatisfactionPct: number;
  corePlddt: number;
  localDefects: Array<{ chain: string; start: number; end: number; reason: string }>;
  calibrationSetId: string;
  thresholds: Record<string, number>;
  lineageId: string;
}

export type AuditStatus = "applied" | "dropped" | "overridden" | "degraded";
export interface AuditFinding {
  termId: string;
  status: AuditStatus;
  evidence: string;
}
export interface FightingRecord {
  termId: string;
  checkpoint: number;
  cosSim: number; // cos(∇E_guidance, v_theta)，< 0 即对抗
  consecutiveNegatives: number;
}

// —— garden_catalog：新增 4 个生物工具，权限沿用 kimi-control 读写隔离 ——
export type BioToolName =
  | "bio-db-query"
  | "bio-fold"
  | "bio-structure-analyze"
  | "bio-validate";

export interface BioCatalogEntry {
  name: BioToolName;
  permission: "read" | "write-heavy";
  needsConfirm: boolean;
  input: string;
  output: string;
}

export const BIO_CATALOG: BioCatalogEntry[] = [
  { name: "bio-db-query", permission: "read", needsConfirm: false,
    input: "{ db, query, limit }", output: "序列/已知PDB/结合位点/文献DOI" },
  { name: "bio-fold", permission: "write-heavy", needsConfirm: true,
    input: "{ sequences, ligands?, guidance?, inpaint?, relaxWithOpenMM }",
    output: "pdbPath, cifPath, plddtPerResidue, ptm, smcTelemetry" },
  { name: "bio-structure-analyze", permission: "read", needsConfirm: false,
    input: "{ pdbPath, tasks, querySelectors? }", output: "精确数值JSON(Å/度)" },
  { name: "bio-validate", permission: "read", needsConfirm: false,
    input: "{ pdbPath, guidance? }",
    output: "clashScore, ramachandranOutliersPct, restraintSatisfactionPct, localDefects" },
];

// —— G0 门禁（R1–R5）——
export interface G0Violation { rule: "R1" | "R2" | "R3" | "R4" | "R5"; termId?: string; message: string }

function citationResolvable(c: string): boolean {
  return /^(PMID[: ]?\d+|\d{4}\/[^\s]+|PMCD?\d+|[OPQ][0-9][A-Z0-9]{3}[0-9]|[A-NR-Z][0-9]([A-Z][a-z0-9]{2}[0-9]){1,2})/i.test(
    (c ?? "").trim()
  );
}

export function validateSpec(
  spec: GuidancePotentialSpec,
  seqLen: Record<string, number>,
  sequenceHashActual: string
): G0Violation[] {
  const v: G0Violation[] = [];
  if (spec.sequenceHash !== sequenceHashActual)
    v.push({ rule: "R4", message: "sequenceHash 与实际 SEQRES 不匹配" });
  if (!spec.smcCheckpoints?.length) v.push({ rule: "R5", message: "smcCheckpoints 不能为空" });
  spec.smcCheckpoints.forEach((cp, i) => {
    if (cp <= 0 || cp > 1) v.push({ rule: "R5", message: `checkpoint ${cp} 越界 (0,1]` });
    if (i > 0 && cp <= spec.smcCheckpoints[i - 1]) v.push({ rule: "R5", message: "checkpoint 非单调" });
  });
  const maxW = Math.max(0, ...spec.terms.map((t) => t.weight));
  for (const t of spec.terms) {
    if (!t.rationale || t.rationale.trim().length < 20)
      v.push({ rule: "R1", termId: t.id, message: "rationale 缺失或过短" });
    if (t.precisionClass === "vague") {
      if (maxW > 0 && t.weight > 0.2 * maxW) v.push({ rule: "R2", termId: t.id, message: "vague 权重超 0.2×max" });
      if (t.type === "angle_bound") v.push({ rule: "R2", termId: t.id, message: "vague 不得用于精确几何约束" });
    }
    if (!citationResolvable(t.citation)) v.push({ rule: "R3", termId: t.id, message: "citation 无法解析" });
    for (const s of t.selectors) {
      const len = seqLen[s.chain];
      if (len == null) v.push({ rule: "R4", termId: t.id, message: `未知链 ${s.chain}` });
      else if (s.resIndex < 1 || s.resIndex > len) v.push({ rule: "R4", termId: t.id, message: `resIndex 越界` });
    }
  }
  return v;
}

export function gateG0(spec: GuidancePotentialSpec, seqLen: Record<string, number>, hash: string) {
  const violations = validateSpec(spec, seqLen, hash);
  return { pass: violations.length === 0, violations };
}
