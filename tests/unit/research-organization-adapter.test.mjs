import { expect, test } from "bun:test";
import { parseTaskSpec } from "../../src/lib/organization/types.ts";
import { routeOrganization } from "../../src/lib/organization/router.ts";
import { toResearchContext, normalizePanelStrategy, serializePanelStrategy } from "../../src/lib/organization/research-adapter.ts";

test("existing prompt contexts receive the frozen plan", () => {
  const task = parseTaskSpec({ taskKind: "paper_production", objective: "形成论文", deliverables: ["终稿"], budget: { maxModelCalls: 4 } });
  const plan = routeOrganization(task);
  const context = toResearchContext(plan);
  expect(context.topic).toBe("形成论文");
  expect(context.mode).toBe("pipeline");
  expect(context.organizationPlan.planId).toBe(plan.planId);
});

test("panel strategy recomputes rather than trusting client gates", () => {
  const task = parseTaskSpec({ taskKind: "repository_audit", objective: "审计仓库", deliverables: ["测试报告"], budget: { maxModelCalls: 4 } });
  const expected = routeOrganization(task);
  const result = normalizePanelStrategy({ organizationPlan: { ...expected, gates: [], roles: [] } });
  expect(result.organizationPlan.gates.length).toBeGreaterThan(0);
  expect(result.organizationPlan.roles.map(role => role.roleId)).toEqual(["contributor", "reviewer"]);
});

test("invalid snapshots are removed without model calls", () => {
  expect(normalizePanelStrategy({ organizationPlan: { planId: "forged" } })).toEqual({});
  expect(normalizePanelStrategy(null)).toEqual({});
});


test("legacy strategy strings remain compatible while JSON snapshots are normalized", () => {
  expect(serializePanelStrategy("committee")).toBe("committee");
  const normalized = serializePanelStrategy(JSON.stringify({ organizationPlan: { planId: "forged" } }));
  expect(JSON.parse(normalized)).toEqual({});
});
