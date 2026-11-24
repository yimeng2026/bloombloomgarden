import { expect, test } from "bun:test";
import { runPipeline, runStigmergy } from "../../src/lib/swarm/executors.ts";

const record = (agentId, status, content) => ({ runId: "r", planId: "p", stageId: agentId, agentId, roleId: "member", provider: "test", model: "fake", content, artifacts: [], evidence: [], status, usage: {} });

test("pipeline does not feed failures downstream", async () => {
  let calls = 0;
  const result = await runPipeline(["a", "b"], "输入", async id => { calls++; return record(id, "failed", "错误"); });
  expect(calls).toBe(1);
  expect(result.status).toBe("failed");
});

test("pipeline feeds only successful output to the next stage", async () => {
  const inputs = [];
  const result = await runPipeline(["a", "b"], "输入", async (id, input) => { inputs.push(input); return record(id, "succeeded", `${id}输出`); });
  expect(inputs).toEqual(["输入", "a输出"]);
  expect(result.status).toBe("succeeded");
});

test("stigmergy passes full artifact-backed signals", async () => {
  const result = await runStigmergy(["a", "b"], "输入", async id => record(id, "succeeded", "内容".repeat(400)));
  expect(result.records).toHaveLength(2);
  expect(result.signals[0].contentLength).toBe(800);
  expect(result.signals[0].artifactIds).toHaveLength(1);
});
