import { POLICY_MATRIX, POLICY_VERSION } from "@/lib/organization/policies";

export async function GET() {
  return Response.json({ success: true, data: { policyVersion: POLICY_VERSION, policies: POLICY_MATRIX, modelCalls: 0 } });
}
