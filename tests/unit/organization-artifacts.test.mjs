import { expect, test } from "bun:test";
import { createArtifact, createSignal } from "../../src/lib/organization/artifacts.ts";

test("signals retain complete artifact references instead of truncating evidence", () => {
  const content = "公式".repeat(200);
  const artifact = createArtifact(content);
  const record = { runId: "r", planId: "p", stageId: "s", agentId: "a", roleId: "reviewer", provider: "test", model: "fake", content, artifacts: [artifact], evidence: [], status: "succeeded", usage: {} };
  const signal = createSignal(record);
  expect(signal.artifactIds).toEqual([artifact.artifactId]);
  expect(signal.contentLength).toBe(content.length);
  expect(artifact.content).toBe(content);
  expect(artifact.sha256).toMatch(/^[a-f0-9]{64}$/);
});

test("unsupported evidence remains an unresolved signal", () => {
  const artifact = createArtifact("反例记录");
  const record = { runId: "r", planId: "p", stageId: "s", agentId: "a", roleId: "reviewer", provider: "test", model: "fake", content: "内容", artifacts: [artifact], evidence: [{ claim: "全域成立", sourceArtifactIds: [], status: "disputed" }], status: "inconclusive", usage: {} };
  expect(createSignal(record).unresolved).toEqual(["全域成立"]);
});
