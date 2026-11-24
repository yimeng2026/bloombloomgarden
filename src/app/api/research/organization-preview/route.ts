import { parseTaskSpec } from "@/lib/organization/types";
import { routeOrganization } from "@/lib/organization/router";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const taskSpec = parseTaskSpec(body.taskSpec);
    return Response.json({ success: true, data: routeOrganization(taskSpec, body.overrides), modelCalls: 0 });
  } catch (error) {
    return Response.json({ success: false, error: error instanceof Error ? error.message : "Invalid task" }, { status: 400 });
  }
}
