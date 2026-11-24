import type { ExecutionRecord } from "../organization/types";
import { createArtifact, createSignal, type SharedSignal } from "../organization/artifacts";

export type AgentRunner = (agentId: string, input: string) => Promise<ExecutionRecord>;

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
