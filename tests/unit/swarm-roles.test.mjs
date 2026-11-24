import { expect, test } from "bun:test";
import { runAdversarial, runHierarchical, runMentor } from "../../src/lib/swarm/executors.ts";

const make = (status = "succeeded") => async (id, input) => ({ runId: "r", planId: "p", stageId: id, agentId: id, roleId: id, provider: "test", model: "fake", content: `${id}:${input}`, artifacts: [], evidence: [], status, usage: {} });

test("leader aggregation uses actual worker records", async () => {
  const result = await runHierarchical("leader", ["w1", "w2"], "任务", make());
  expect(result.summary.content).toContain("w1");
  expect(result.summary.content).toContain("w2");
});

test("failed workers make the hierarchy inconclusive", async () => {
  const base = make();
  const workerFails = async (id, input) => ({ ...await base(id, input), status: id === "w1" ? "failed" : "succeeded" });
  const result = await runHierarchical("leader", ["w1"], "任务", workerFails);
  expect(result.status).toBe("inconclusive");
});

test("adversarial passes only current red objections to blue", async () => {
  const result = await runAdversarial(["red"], ["blue"], "理论", make());
  expect(result.defenses[0].content).toContain("red:");
  expect(result.status).toBe("inconclusive");
});

test("mentor path returns demonstration, attempts and feedback", async () => {
  const result = await runMentor("mentor", ["student"], "方法", make());
  expect(result.attempts).toHaveLength(1);
  expect(result.feedback.content).toContain("mentor:");
  expect(result.trainedWeights).toBe(false);
});
