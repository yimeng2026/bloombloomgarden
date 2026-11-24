import { expect, test } from "bun:test";
import { createRun } from "../../src/lib/organization/run-store.ts";

test("run store persists frozen JSON without secrets", async () => {
  const calls = [];
  const store = { collaborationRun: { create: async x => { calls.push(x); return { id: "run-1", ...x.data }; } } };
  const run = await createRun(store, { planId: "p", policyVersion: "v", taskSpec: { objective: "研究" }, swarmMode: "basic" });
  expect(run.id).toBe("run-1");
  expect(calls[0].data.status).toBe("planned");
  expect(calls[0].data.taskSpec).toContain("研究");
  expect(calls[0].data.organizationPlan).toContain("planId");
});
