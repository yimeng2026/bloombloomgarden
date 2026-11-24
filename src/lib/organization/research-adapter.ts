import type { PromptContext } from "../research-prompts";
import { parseTaskSpec } from "./types";
import { routeOrganization } from "./router";
import type { OrganizationPlan } from "./types";

export function toResearchContext(plan: OrganizationPlan): PromptContext {
  return {
    topic: plan.taskSpec.objective,
    domain: plan.taskSpec.domain,
    mode: plan.collaborationType === "pipeline" ? "pipeline" : plan.baseMode ?? "committee",
    previousContent: "",
    organizationPlan: plan,
  };
}

export function normalizePanelStrategy(input: unknown): Record<string, unknown> {
  if (!input || typeof input !== "object" || Array.isArray(input)) return {};
  const strategy = { ...input } as Record<string, unknown>;
  if (strategy.organizationPlan === undefined) return strategy;
  try {
    const candidate = strategy.organizationPlan as Record<string, unknown>;
    if (typeof candidate.planId !== "string" || typeof candidate.policyVersion !== "string") {
      delete strategy.organizationPlan;
      return strategy;
    }
    // 只信任任务输入；角色、门禁、预算和补丁由服务端重新生成。
    strategy.organizationPlan = routeOrganization(parseTaskSpec(candidate.taskSpec));
  } catch {
    delete strategy.organizationPlan;
  }
  return strategy;
}


export function serializePanelStrategy(input: unknown): string {
  if (typeof input === "string") {
    try {
      return JSON.stringify(normalizePanelStrategy(JSON.parse(input)));
    } catch {
      return input;
    }
  }
  return JSON.stringify(normalizePanelStrategy(input));
}
