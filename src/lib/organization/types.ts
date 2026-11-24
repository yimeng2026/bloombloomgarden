export type ArchitecturePatchId = "blackboard" | "contract_net" | "ecosystem" | "lineage" | "federation" | "dataflow" | "immune";

export interface TaskSpec {
  taskKind: "literature_review" | "hypothesis_exploration" | "math_proof" | "empirical_validation" | "paper_production" | "repository_audit" | "method_comparison" | "external_action" | "custom";
  domain: string;
  objective: string;
  deliverables: string[];
  dependencies: Array<{ from: string; to: string; kind: "input" | "review" | "approval" }>;
  evidenceRequirements: Array<"source" | "symbolic" | "numerical" | "experimental" | "lean" | "test">;
  risk: "low" | "medium" | "high";
  privacy: "local_only" | "cloud_allowed";
  budget: { maxModelCalls: number; maxTokens?: number };
}

export interface OrganizationPlan {
  planId: string;
  policyVersion: string;
  taskSpec: TaskSpec;
  collaborationType: string;
  swarmMode: "basic" | "stigmergy" | "hierarchical" | "pipeline" | "consensus" | "adversarial" | "mentor";
  baseMode?: "relay" | "debate" | "vote" | "parallel" | "roundtable";
  roles: Array<{ roleId: string; responsibility: string; required: boolean }>;
  stages: Array<{ stageId: string; assigneeRoles: string[]; expectedOutput: string; gateIds: string[] }>;
  gates: Array<{ gateId: string; kind: "machine" | "evidence" | "human"; required: boolean }>;
  stopConditions: string[];
  humanControl: "observe" | "approve" | "copilot" | "veto";
  rationale: string[];
  estimatedModelCalls: { min: number; max: number };
  architecturePatches: Array<{ id: ArchitecturePatchId; version: string; config: Record<string, unknown> }>;
}

export interface ExecutionRecord {
  runId: string;
  planId: string;
  stageId: string;
  agentId: string;
  roleId: string;
  provider: string;
  model: string;
  content: string;
  artifacts: Array<{ artifactId: string; uri: string; sha256: string; mediaType: string }>;
  evidence: Array<{ claim: string; sourceArtifactIds: string[]; status: "supported" | "unsupported" | "disputed" }>;
  status: "succeeded" | "failed" | "blocked" | "inconclusive";
  usage: { promptTokens?: number; completionTokens?: number; totalTokens?: number };
  error?: { code: string; message: string; retryable: boolean };
}

export interface GateResult {
  gateId: string;
  status: "passed" | "failed" | "inconclusive";
  checker: string;
  evidenceArtifactIds: string[];
  unresolved: string[];
}

export function parseTaskSpec(input: unknown): TaskSpec {
  if (!input || typeof input !== "object") throw new Error("taskSpec must be an object");
  const raw = input as Record<string, unknown>;
  const taskKinds = ["literature_review", "hypothesis_exploration", "math_proof", "empirical_validation", "paper_production", "repository_audit", "method_comparison", "external_action", "custom"];
  if (!taskKinds.includes(String(raw.taskKind ?? "custom"))) throw new Error("unknown taskKind");
  if (typeof raw.objective !== "string" || !raw.objective.trim()) throw new Error("objective is required");
  const budget = (raw.budget ?? {}) as Record<string, unknown>;
  if (!Number.isInteger(budget.maxModelCalls) || Number(budget.maxModelCalls) < 1) throw new Error("budget.maxModelCalls must be a positive integer");
  if (budget.maxTokens !== undefined && (!Number.isInteger(budget.maxTokens) || Number(budget.maxTokens) < 1)) throw new Error("budget.maxTokens must be a positive integer");
  if (!Array.isArray(raw.deliverables) || raw.deliverables.length === 0 || raw.deliverables.some(x => typeof x !== "string" || !x.trim())) throw new Error("deliverables must contain non-empty strings");
  return {
    taskKind: (raw.taskKind ?? "custom") as TaskSpec["taskKind"],
    domain: String(raw.domain ?? "interdisciplinary"),
    objective: raw.objective.trim(),
    deliverables: raw.deliverables.map(x => x.trim()),
    dependencies: Array.isArray(raw.dependencies) ? raw.dependencies as TaskSpec["dependencies"] : [],
    evidenceRequirements: Array.isArray(raw.evidenceRequirements) ? raw.evidenceRequirements as TaskSpec["evidenceRequirements"] : [],
    risk: raw.risk === "high" || raw.risk === "medium" ? raw.risk : "low",
    privacy: raw.privacy === "local_only" ? "local_only" : "cloud_allowed",
    budget: { maxModelCalls: Number(budget.maxModelCalls), ...(typeof budget.maxTokens === "number" ? { maxTokens: budget.maxTokens } : {}) },
  };
}
