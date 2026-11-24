export const POLICY_VERSION = "2026-11-24.1";

export const POLICY_MATRIX = {
  literature_review: { collaborationType: "validation", swarmMode: "basic", baseMode: "parallel", gates: ["source", "deduplication"] },
  hypothesis_exploration: { collaborationType: "task_force", swarmMode: "adversarial", baseMode: "parallel", gates: ["counterexample", "scope"] },
  math_proof: { collaborationType: "task_force", swarmMode: "adversarial", baseMode: "debate", gates: ["symbolic-or-lean", "counterexample"] },
  empirical_validation: { collaborationType: "validation", swarmMode: "consensus", baseMode: "parallel", gates: ["provenance", "reproduction"] },
  paper_production: { collaborationType: "pipeline", swarmMode: "pipeline", gates: ["outline", "review", "revision"] },
  repository_audit: { collaborationType: "code_review", swarmMode: "hierarchical", gates: ["tests", "failure-inventory"] },
  method_comparison: { collaborationType: "competition", swarmMode: "basic", baseMode: "vote", gates: ["same-task", "fixed-metrics"] },
  external_action: { collaborationType: "task_force", swarmMode: "basic", baseMode: "relay", gates: ["human-approval"] },
  custom: { collaborationType: "task_force", swarmMode: "basic", baseMode: "relay", gates: ["deliverables"] },
} as const;
