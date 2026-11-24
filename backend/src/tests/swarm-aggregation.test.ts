import test from "node:test";
import assert from "node:assert/strict";
import { getSwarmCoordinator } from "../services/SwarmCoordinator";
import {
  SwarmCoordinator as CollabCoordinator,
  SwarmMessageBus,
  SnapshotEngine,
  ExecutionMode,
  GroupStatus,
} from "../services/CollabFramework/SwarmCoordinator";

test("aggregation never treats token efficiency as evidence quality", () => {
  const coordinator = getSwarmCoordinator();
  const results = [
    { taskId: "short", engineId: "a", content: "正确", latency: 1, tokens: 1 },
    { taskId: "long", engineId: "b", content: "未经证明的长篇", latency: 2, tokens: 2 },
  ];
  const aggregate = coordinator.aggregateResults(results as any);
  assert.equal(aggregate.best, undefined);
  assert.deepEqual(aggregate.ranked.map(x => x.taskId), ["short", "long"]);
});

test("stream completion carries the real sequential results once", async () => {
  let calls = 0;
  const agentService = { getById: async (id: string) => ({ id, description: "合成审查员", config: { llmConfig: { provider: "test", model: "fake" } } }) };
  const backendRouter = { chat: async () => { calls++; return { content: `结论-${calls}` }; } };
  const coordinator = new CollabCoordinator(new SwarmMessageBus(), new SnapshotEngine(), agentService as any, undefined, backendRouter as any);
  const chariot = coordinator.registerChariot({ name: "离线组", executionMode: ExecutionMode.SEQUENTIAL, agentIds: ["a", "b"], status: GroupStatus.ACTIVE, maxDepth: 1 });
  const events: any[] = [];
  for await (const event of coordinator.executeStream(chariot.id, { id: "task", type: "sequential", payload: { input: "合成输入" } })) events.push(event);
  const complete = events.find(event => event.type === "complete");
  assert.equal(calls, 2);
  assert.equal(complete.result.metadata.completedSubtasks, 2);
  assert.deepEqual(complete.result.data, ["结论-1", "结论-2"]);
});
