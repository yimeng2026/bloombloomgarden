import { expect, test } from "bun:test";
import { parseTaskSpec } from "../../src/lib/organization/types.ts";
import { routeOrganization } from "../../src/lib/organization/router.ts";

const expected = {
  literature_review: ["basic", "parallel"],
  hypothesis_exploration: ["adversarial", "parallel"],
  math_proof: ["adversarial", "debate"],
  empirical_validation: ["consensus", "parallel"],
  paper_production: ["pipeline"],
  repository_audit: ["hierarchical"],
  method_comparison: ["basic", "vote"],
  external_action: ["basic", "relay"],
  custom: ["basic", "relay"],
};

for (const [taskKind, modes] of Object.entries(expected)) {
  test(`${taskKind} routes deterministically`, () => {
    const task = parseTaskSpec({ taskKind, objective: "测试任务", deliverables: ["结果"], budget: { maxModelCalls: 8 } });
    const plan = routeOrganization(task);
    expect(plan.swarmMode).toBe(modes[0]);
    if (modes[1]) expect(plan.baseMode).toBe(modes[1]);
    expect(plan.estimatedModelCalls.max).toBeLessThanOrEqual(8);
    expect(routeOrganization(task).planId).toBe(plan.planId);
  });
}

test("high-risk plans retain execution, review and approval roles", () => {
  const task = parseTaskSpec({ taskKind: "external_action", risk: "high", objective: "外部写入", deliverables: ["审批记录"], budget: { maxModelCalls: 3 } });
  const plan = routeOrganization(task);
  expect(plan.humanControl).toBe("approve");
  expect(plan.roles.map(role => role.roleId)).toEqual(["contributor", "reviewer", "approver"]);
});
