import type { ExecutionRecord } from "../organization/types";
import { parseTaskSpec } from "../organization/types";
import { routeOrganization } from "../organization/router";
import { createArtifact, createSignal, type SharedSignal } from "../organization/artifacts";

export type AgentRunner = (agentId: string, input: string) => Promise<ExecutionRecord>;

export function selectOrganizationMode(input: { swarmMode: string; mode: string; taskSpec?: unknown; architecturePatches?: Array<import("../organization/types").ArchitecturePatchId | { id: import("../organization/types").ArchitecturePatchId; version?: string; config?: Record<string, unknown> }> }) {
  if (input.taskSpec === undefined) return { swarmMode: input.swarmMode, baseMode: input.mode, routed: false, plan: null };
  const plan = routeOrganization(parseTaskSpec(input.taskSpec), { architecturePatches: input.architecturePatches });
  return { swarmMode: plan.swarmMode, baseMode: plan.baseMode ?? "relay", routed: true, plan };
}

export async function runPipeline(agentIds: string[], input: string, run: AgentRunner) {
  const records: ExecutionRecord[] = [];
  let current = input;
  for (const agentId of agentIds) {
    const record = await run(agentId, current);
    records.push(record);
    if (record.status !== "succeeded") return { status: "failed" as const, records };
    current = record.content;
  }
  return { status: "succeeded" as const, records };
}

export async function runStigmergy(agentIds: string[], input: string, run: AgentRunner) {
  const records: ExecutionRecord[] = [];
  const signals: SharedSignal[] = [];
  for (const agentId of agentIds) {
    const context = signals.length ? `\n${JSON.stringify(signals)}` : "";
    const record = await run(agentId, input + context);
    records.push(record);
    const stored = record.artifacts.length ? record : { ...record, artifacts: [createArtifact(record.content)] };
    signals.push(createSignal(stored));
  }
  return { status: records.every(x => x.status === "succeeded") ? "succeeded" as const : "inconclusive" as const, records, signals };
}


export async function runHierarchical(leader: string, workers: string[], input: string, run: AgentRunner) {
  const decomposition = await run(leader, `分解任务：${input}`);
  if (decomposition.status !== "succeeded") return { status: "failed" as const, decomposition, workers: [], summary: decomposition };
  const workerRecords: ExecutionRecord[] = [];
  for (const worker of workers) workerRecords.push(await run(worker, decomposition.content));
  const summary: ExecutionRecord = workerRecords.every(x => x.status === "succeeded")
    ? await run(leader, workerRecords.map(x => x.content).join("\n"))
    : { ...decomposition, status: "inconclusive", content: workerRecords.filter(x => x.status !== "succeeded").map(x => x.error?.message ?? "成员未完成").join("；") };
  return { status: summary.status, decomposition, workers: workerRecords, summary };
}

export async function runAdversarial(red: string[], blue: string[], input: string, run: AgentRunner) {
  const objections: ExecutionRecord[] = [];
  for (const agent of red) objections.push(await run(agent, `找出漏洞：${input}`));
  const defenses: ExecutionRecord[] = [];
  for (const agent of blue) defenses.push(await run(agent, objections.map(x => x.content).join("\n")));
  return { status: "inconclusive" as const, objections, defenses, note: "需要证据门禁判定反对意见是否解决" };
}

export async function runMentor(mentor: string, mentees: string[], input: string, run: AgentRunner) {
  const demonstration = await run(mentor, `示范并给出评分量规：${input}`);
  const attempts: ExecutionRecord[] = [];
  for (const mentee of mentees) attempts.push(await run(mentee, demonstration.content));
  const feedback = await run(mentor, `按量规点评：${attempts.map(x => x.content).join("\n")}`);
  return { demonstration, attempts, feedback, trainedWeights: false };
}
