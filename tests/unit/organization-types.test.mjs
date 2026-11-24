import { expect, test } from "bun:test";
import { parseTaskSpec } from "../../src/lib/organization/types.ts";

test("accepts a bounded literature task", () => {
  const task = parseTaskSpec({ taskKind: "literature_review", objective: "核查 Clifford 源", deliverables: ["来源表"], budget: { maxModelCalls: 4 } });
  expect(task.risk).toBe("low");
  expect(task.privacy).toBe("cloud_allowed");
});

test("rejects empty objectives and invalid budgets", () => {
  expect(() => parseTaskSpec({ taskKind: "custom", objective: "", deliverables: [], budget: { maxModelCalls: 0 } })).toThrow("objective");
  expect(() => parseTaskSpec({ taskKind: "unknown", objective: "任务", deliverables: ["结果"], budget: { maxModelCalls: 1 } })).toThrow("taskKind");
});
