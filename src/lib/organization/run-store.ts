import type { OrganizationPlan } from "./types";

interface RunStore {
  collaborationRun: {
    create(input: {
      data: {
        planId: string;
        policyVersion: string;
        taskSpec: string;
        organizationPlan: string;
        status: "planned";
      };
    }): Promise<{ id: string } & Record<string, unknown>>;
  };
}

export async function createRun(store: RunStore, plan: OrganizationPlan) {
  return store.collaborationRun.create({
    data: {
      planId: plan.planId,
      policyVersion: plan.policyVersion,
      taskSpec: JSON.stringify(plan.taskSpec),
      organizationPlan: JSON.stringify(plan),
      status: "planned",
    },
  });
}
