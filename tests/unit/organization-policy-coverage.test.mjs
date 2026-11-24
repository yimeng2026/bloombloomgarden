import { expect, test } from "bun:test";
import { POLICY_MATRIX } from "../../src/lib/organization/policies.ts";
import { ARCHITECTURE_PATCHES } from "../../src/lib/organization/patches.ts";
import { readFileSync } from "node:fs";

test("playbook covers every policy and patch", () => {
  const text = readFileSync("docs/ORGANIZATION_PLAYBOOK.md", "utf8");
  for (const id of Object.keys(POLICY_MATRIX)) expect(text).toContain(id);
  for (const id of Object.keys(ARCHITECTURE_PATCHES)) expect(text).toContain(id);
  for (const id of ["basic", "stigmergy", "hierarchical", "pipeline", "consensus", "adversarial", "mentor"]) expect(text).toContain(id);
  expect(text).toContain("不收敛");
  expect(text).toContain("预览不调用模型");
});
