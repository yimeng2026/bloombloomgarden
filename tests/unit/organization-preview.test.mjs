import { expect, test } from "bun:test";
import { GET } from "../../src/app/api/research/organization-policies/route.ts";
import { POST } from "../../src/app/api/research/organization-preview/route.ts";

test("policies are readable without a model", async () => {
  const response = await GET();
  expect(response.status).toBe(200);
  expect((await response.json()).data.policyVersion).toBe("2026-11-24.1");
});

test("preview returns a frozen plan without an adapter", async () => {
  const response = await POST(new Request("http://local/api/research/organization-preview", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ taskSpec: { taskKind: "math_proof", objective: "检验命题", deliverables: ["证明"], budget: { maxModelCalls: 4 } } }),
  }));
  expect(response.status).toBe(200);
  const body = await response.json();
  expect(body.data.swarmMode).toBe("adversarial");
  expect(body.data.architecturePatches).toEqual([]);
  expect(body.modelCalls).toBe(0);
});

test("preview accepts bounded architecture patches without model calls", async () => {
  const response = await POST(new Request("http://local/api/research/organization-preview", {
    method: "POST", headers: { "content-type": "application/json" },
    body: JSON.stringify({
      taskSpec: { taskKind: "hypothesis_exploration", objective: "检查新理论", deliverables: ["反例表"], budget: { maxModelCalls: 4 } },
      overrides: { architecturePatches: ["blackboard", { id: "lineage", config: { promotion: "gated" } }] },
    }),
  }));
  expect(response.status).toBe(200);
  const body = await response.json();
  expect(body.data.architecturePatches.map(patch => patch.id)).toEqual(["blackboard", "lineage"]);
  expect(body.modelCalls).toBe(0);
});

test("invalid preview fails without model calls", async () => {
  const response = await POST(new Request("http://local/api/research/organization-preview", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ taskSpec: { taskKind: "bad", objective: "无效", deliverables: [], budget: { maxModelCalls: 0 } } }),
  }));
  expect(response.status).toBe(400);
  expect((await response.json()).success).toBe(false);
});
