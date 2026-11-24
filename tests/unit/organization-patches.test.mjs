import { expect, test } from "bun:test";
import { ARCHITECTURE_PATCHES, validatePatchSelection, applyPatchGates } from "../../src/lib/organization/patches.ts";

test("all seven patches are registered", () => {
  expect(Object.keys(ARCHITECTURE_PATCHES).sort()).toEqual(["blackboard", "contract_net", "dataflow", "ecosystem", "federation", "immune", "lineage"]);
});

test("duplicate patches are blocked", () => {
  const issues = validatePatchSelection({ taskKind: "custom" }, ["blackboard", "blackboard"]);
  expect(issues[0].code).toBe("duplicate_patch");
});

test("contract net cannot establish mathematical truth", () => {
  const issues = validatePatchSelection({ taskKind: "math_proof" }, ["contract_net"]);
  expect(issues.some(x => x.code === "market_cannot_prove")).toBe(true);
});

test("federation requires translation maps", () => {
  const issues = validatePatchSelection({ taskKind: "custom", translationMaps: [] }, ["federation"]);
  expect(issues.some(x => x.code === "translation_map_required")).toBe(true);
});

test("every patch gate is offline and reports missing evidence", () => {
  const record = { runId: "r", planId: "p", stageId: "s", agentId: "a", roleId: "only", provider: "test", model: "fake", content: "", artifacts: [], evidence: [], status: "blocked", usage: {} };
  for (const id of Object.keys(ARCHITECTURE_PATCHES)) {
    const result = applyPatchGates({ architecturePatches: [{ id, version: "1", config: {} }] }, [record]);
    expect(result[0].gateId).toBe(`patch:${id}`);
    expect(result[0].status).toBe("inconclusive");
  }
});

test("well-formed records can pass patch gates without quality voting", () => {
  const artifact = { artifactId: "a", uri: "artifact://a", sha256: "a".repeat(64), mediaType: "text/plain" };
  const records = ["proposer", "skeptic"].map(roleId => ({ runId: "r", planId: "p", stageId: roleId, agentId: roleId, roleId, provider: "test", model: "fake", content: "记录", artifacts: [artifact], evidence: [{ claim: "可复核", sourceArtifactIds: ["a"], status: "supported" }], status: "succeeded", usage: { totalTokens: 3 } }));
  const gates = applyPatchGates({ architecturePatches: Object.keys(ARCHITECTURE_PATCHES).map(id => ({ id, version: "1", config: {} })) }, records);
  expect(gates.every(gate => gate.status === "passed")).toBe(true);
});
