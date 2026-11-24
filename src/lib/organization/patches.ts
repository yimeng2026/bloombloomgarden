import type { ArchitecturePatchId, ExecutionRecord, GateResult, OrganizationPlan, TaskSpec } from "./types";

export const ARCHITECTURE_PATCHES = {
  blackboard: { version: "1.0.0", responsibility: "共享主张、证据、反例和制品" },
  contract_net: { version: "1.0.0", responsibility: "按能力、成本和可用性分配资源" },
  ecosystem: { version: "1.0.0", responsibility: "生态位、多样性和资源预算" },
  lineage: { version: "1.0.0", responsibility: "不可变版本、差异、晋升和回滚" },
  federation: { version: "1.0.0", responsibility: "自治领域和双向翻译表" },
  dataflow: { version: "1.0.0", responsibility: "有类型通道、收敛和最大迭代" },
  immune: { version: "1.0.0", responsibility: "隔离、审批、脱敏和失败模式" },
} satisfies Record<ArchitecturePatchId, { version: string; responsibility: string }>;

export function validatePatchSelection(task: TaskSpec & { translationMaps?: unknown[] }, ids: ArchitecturePatchId[]) {
  const issues: Array<{ code: string; message: string; blocking: boolean }> = [];
  if (new Set(ids).size !== ids.length) issues.push({ code: "duplicate_patch", message: "补丁不得重复", blocking: true });
  for (const id of ids) if (!ARCHITECTURE_PATCHES[id]) issues.push({ code: "unknown_patch", message: `未知补丁 ${id}`, blocking: true });
  if (task.taskKind === "math_proof" && ids.includes("contract_net")) issues.push({ code: "market_cannot_prove", message: "市场分配不能作为数学证明", blocking: true });
  if (ids.includes("federation") && (!Array.isArray(task.translationMaps) || task.translationMaps.length === 0)) {
    issues.push({ code: "translation_map_required", message: "领域联邦需要显式翻译表", blocking: true });
  }
  if (ids.includes("dataflow") && task.budget.maxModelCalls < 1) issues.push({ code: "iteration_budget_required", message: "数据流需要正迭代预算", blocking: true });
  return issues;
}

export function decorateWithPatches(plan: OrganizationPlan): OrganizationPlan {
  const ids = plan.architecturePatches.map(x => x.id);
  const federation = plan.architecturePatches.find(patch => patch.id === "federation");
  const issues = validatePatchSelection({ ...plan.taskSpec, translationMaps: federation?.config.translationMaps as unknown[] | undefined }, ids);
  if (issues.some(x => x.blocking)) throw new Error(issues.map(x => x.code).join(","));
  return { ...plan, rationale: [...plan.rationale, ...ids.map(id => `${id}：${ARCHITECTURE_PATCHES[id].responsibility}`)] };
}

export function applyPatchGates(plan: Pick<OrganizationPlan, "architecturePatches">, records: ExecutionRecord[]): GateResult[] {
  return plan.architecturePatches.map(({ id }) => {
    const unresolved: string[] = [];
    if (records.length === 0) unresolved.push("no_execution_records");
    if (id === "blackboard" && records.some(x => x.artifacts.length === 0)) unresolved.push("blackboard_artifact_missing");
    if (id === "contract_net" && records.some(x => x.usage.totalTokens === undefined)) unresolved.push("allocation_usage_missing");
    if (id === "ecosystem" && new Set(records.map(x => x.roleId)).size < 2) unresolved.push("diversity_not_demonstrated");
    if (id === "lineage" && records.some(x => x.artifacts.length === 0 || x.artifacts.some(a => !/^[a-f0-9]{64}$/.test(a.sha256)))) unresolved.push("lineage_hash_missing");
    if (id === "federation" && records.some(x => x.evidence.length === 0 || x.evidence.some(e => e.status !== "supported" || e.sourceArtifactIds.length === 0))) unresolved.push("translation_evidence_missing");
    if (id === "dataflow" && records.some(x => x.status !== "succeeded")) unresolved.push("dataflow_incomplete");
    if (id === "immune" && records.some(x => x.status === "blocked" || x.error?.code === "approval_required")) unresolved.push("approval_or_quarantine_open");
    return {
      gateId: `patch:${id}`,
      status: unresolved.length ? "inconclusive" : "passed",
      checker: `patch:${id}:offline`,
      evidenceArtifactIds: records.flatMap(x => x.artifacts.map(a => a.artifactId)),
      unresolved,
    };
  });
}
