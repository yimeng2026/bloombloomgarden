import { createHash } from "node:crypto";
import { POLICY_MATRIX, POLICY_VERSION } from "./policies";
import { ARCHITECTURE_PATCHES, decorateWithPatches } from "./patches";
import type { ArchitecturePatchId, OrganizationPlan, TaskSpec } from "./types";

export interface OrganizationOverrides {
  swarmMode?: OrganizationPlan["swarmMode"];
  architecturePatches?: Array<ArchitecturePatchId | { id: ArchitecturePatchId; version?: string; config?: Record<string, unknown> }>;
}

export function routeOrganization(task: TaskSpec, overrides: OrganizationOverrides = {}): OrganizationPlan {
  const rule = POLICY_MATRIX[task.taskKind];
  const swarmMode = overrides.swarmMode ?? rule.swarmMode;
  if (!(swarmMode in { basic: 1, stigmergy: 1, hierarchical: 1, pipeline: 1, consensus: 1, adversarial: 1, mentor: 1 })) throw new Error("Unknown swarmMode");
  const architecturePatches = (overrides.architecturePatches ?? []).map(patch => {
    const id = typeof patch === "string" ? patch : patch.id;
    return {
      id,
      version: typeof patch === "object" && patch.version ? patch.version : ARCHITECTURE_PATCHES[id]?.version ?? "unknown",
      config: typeof patch === "object" ? patch.config ?? {} : {},
    };
  });
  const gateIds: string[] = [...rule.gates];
  const roles = [
    { roleId: "contributor", responsibility: "独立完成任务", required: true },
    { roleId: "reviewer", responsibility: "核对证据与反例", required: true },
  ];
  if (gateIds.includes("human-approval")) roles.push({ roleId: "approver", responsibility: "人工批准", required: true });
  const gates = gateIds.map(gateId => ({
    gateId,
    kind: gateId === "human-approval" ? "human" as const : gateId.match(/lean|tests|reproduction/) ? "machine" as const : "evidence" as const,
    required: true,
  }));
  const stable = JSON.stringify({ task, rule, swarmMode, architecturePatches });
  return decorateWithPatches({
    planId: createHash("sha256").update(stable).digest("hex").slice(0, 24),
    policyVersion: POLICY_VERSION,
    taskSpec: task,
    collaborationType: rule.collaborationType,
    swarmMode,
    ...("baseMode" in rule ? { baseMode: rule.baseMode } : {}),
    roles,
    stages: [
      { stageId: "execute", assigneeRoles: ["contributor"], expectedOutput: task.deliverables.join("；"), gateIds: [...gateIds] },
      { stageId: "review", assigneeRoles: ["reviewer"], expectedOutput: "证据、反例和未解决问题", gateIds: [...gateIds] },
    ],
    gates,
    stopConditions: ["必需门禁失败", "预算耗尽", "用户停止"],
    humanControl: task.risk === "high" ? "approve" : task.risk === "medium" ? "copilot" : "observe",
    rationale: [`任务类型 ${task.taskKind} 使用 ${swarmMode}`, `必需门禁：${gateIds.join("、")}`],
    estimatedModelCalls: { min: Math.min(2, task.budget.maxModelCalls), max: Math.min(8, task.budget.maxModelCalls) },
    architecturePatches,
  });
}
