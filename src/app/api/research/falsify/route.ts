// src/app/api/research/falsify/route.ts
// FLORA 可证伪审计协议端点：输入 C1/C2/C0（距离或 precision），输出 PASS/FAIL/KILL。
// 纯本地计算，无外部服务调用。来自 github.com/yimeng2026/FLORA。
import { NextRequest, NextResponse } from "next/server";
import { falsify, type FalsifyParams } from "@/lib/falsify";

export async function POST(req: NextRequest) {
  let body: FalsifyParams;
  try {
    body = (await req.json()) as FalsifyParams;
  } catch {
    return NextResponse.json({ success: false, error: "invalid JSON body" }, { status: 400 });
  }
  if (!body || !Array.isArray(body.targets) || body.targets.length === 0) {
    return NextResponse.json({ success: false, error: "targets[] required" }, { status: 400 });
  }
  const mode = body.mode === "precision" ? "precision" : "distance";
  try {
    const result = falsify({ ...body, mode });
    return NextResponse.json({ success: true, ...result });
  } catch (err) {
    return NextResponse.json(
      { success: false, error: err instanceof Error ? err.message : String(err) },
      { status: 500 },
    );
  }
}
