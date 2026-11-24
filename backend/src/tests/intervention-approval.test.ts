import test from "node:test";
import assert from "node:assert/strict";
import { InterventionService, InterventionLevel, InterventionAction, InterventionStatus } from "../services/CollabFramework/InterventionService";

test("pending high-risk intervention cannot execute", async () => {
  const service = new InterventionService();
  const record = await service.requestIntervention({ agentId: "system", level: InterventionLevel.L1_SYSTEM, action: InterventionAction.SYSTEM_SHUTDOWN, payload: {}, requesterId: "tester" });
  assert.equal(record.status, InterventionStatus.PENDING);
  await assert.rejects(() => service.executeIntervention(record.id), /Cannot execute intervention in status pending/);
});

test("auto-approved low-risk intervention still executes", async () => {
  const service = new InterventionService();
  const record = await service.pause("agent-1", "tester");
  assert.equal(record.status, InterventionStatus.COMPLETED);
});
