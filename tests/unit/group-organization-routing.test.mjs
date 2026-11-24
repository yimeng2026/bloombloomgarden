import { expect, test } from "bun:test";
import { selectOrganizationMode } from "../../src/lib/swarm/executors.ts";

test("legacy requests preserve manual modes", () => {
  expect(selectOrganizationMode({ swarmMode: "mentor", mode: "relay" })).toEqual({ swarmMode: "mentor", baseMode: "relay", routed: false, plan: null });
});

test("taskSpec selects a validated plan", () => {
  const result = selectOrganizationMode({ swarmMode: "basic", mode: "relay", taskSpec: { taskKind: "paper_production", objective: "论文", deliverables: ["终稿"], budget: { maxModelCalls: 4 } } });
  expect(result.swarmMode).toBe("pipeline");
  expect(result.routed).toBe(true);
  expect(result.plan.taskSpec.objective).toBe("论文");
});

test("invalid taskSpec is rejected before execution", () => {
  expect(() => selectOrganizationMode({ swarmMode: "basic", mode: "relay", taskSpec: { taskKind: "unknown", objective: "任务", deliverables: ["结果"], budget: { maxModelCalls: 1 } } })).toThrow("taskKind");
});
