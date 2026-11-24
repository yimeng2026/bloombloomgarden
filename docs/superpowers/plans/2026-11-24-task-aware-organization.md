# 千界花园任务感知组织内核实施计划

> **For agentic workers:** REQUIRED SUB-SKILL: 仅使用 `superpowers:executing-plans` 在当前会话逐项内联实施；不使用子代理。步骤使用复选框跟踪。

**Goal:** 建立可解释的任务—组织方式路由，修复七种蜂群的执行与验收语义，并加入七类可组合架构补丁，同时保持存量科研与群聊接口兼容。

**Architecture:** 以 `TaskSpec → OrganizationPlan → ExecutionRecord/GateResult` 为主契约。确定性策略、决策算法、蜂群执行器、架构补丁和持久化分别放在小文件中；现有提示词与模型适配器继续复用。

**Tech Stack:** Next.js 16.2.9 Route Handlers、TypeScript 5、Express、Prisma 7、Bun 测试、Node `crypto`、现有 Kimi/LLM 适配器。

## Global Constraints

- 所有新测试使用合成响应，不发起真实模型调用，不消耗接口额度。
- 旧式 `/api/chat/group` 请求不携带 `taskSpec` 时保持现有手动模式行为。
- 预览不得调用模型；只有明确启动执行才允许进入模型适配器。
- 不得覆盖或回滚分支中已有的研究修改；每次提交只暂存本任务明确列出的文件。
- 不得把 API Key、Secret、认证头或隐私制品写入日志、执行记录和测试。
- 失败、无效选票、证据不足、关键异议和不收敛均不得包装成成功。
- 当前分支没有 `frontend/` 或 TSX 页面；本轮交付 API 和交互契约，不宣称界面已经实现。
- 修改 Next.js 路由前已阅读 `node_modules/next/dist/docs/01-app/03-api-reference/03-file-conventions/route.md`。
- 每阶段先写失败测试，再写最小实现；最后运行该测试及存量回归。

---

## 文件结构与职责

- `src/lib/organization/types.ts`：公共输入、计划、记录和门禁类型。
- `src/lib/organization/policies.ts`：确定性任务—组织方式注册表。
- `src/lib/organization/router.ts`：校验、推荐、覆盖和调用量估计。
- `src/lib/organization/artifacts.ts`：完整制品、哈希和结构化共享信号。
- `src/lib/organization/decision.ts`：真实计票与共识状态。
- `src/lib/organization/patches.ts`：七类补丁的注册、兼容检查和无副作用装饰。
- `src/lib/swarm/artifacts.ts` 仅负责制品；`src/lib/swarm/executors.ts` 负责可注入执行器；不另建重复类型。
- `src/app/api/research/organization-policies/route.ts`：策略只读接口。
- `src/app/api/research/organization-preview/route.ts`：无模型预览接口。
- `src/app/api/research/runs/route.ts`：运行记录只读接口。
- `backend/src/services/SwarmCoordinator.ts`：后端质量中立聚合和真实流式结果。
- `backend/src/services/CollabFramework/InterventionService.ts`：仅批准记录可执行。
- `prisma/schema.prisma`：最小运行和步骤持久化。
- `tests/unit/`：纯函数、API、执行器和补丁离线测试。
- `backend/src/tests/`：后端聚合、流式和审批离线测试。

### Task 1: 公共契约与输入校验

**Files:**
- Create: `src/lib/organization/types.ts`
- Test: `tests/unit/organization-types.test.mjs`

**Interfaces:**
- Produces: `TaskSpec`、`OrganizationPlan`、`ExecutionRecord`、`GateResult`、`ArchitecturePatchId`、`parseTaskSpec(input: unknown): TaskSpec`。

- [ ] **Step 1: 写失败测试**

```js
import { expect, test } from "bun:test";
import { parseTaskSpec } from "../../src/lib/organization/types.ts";

test("accepts a bounded literature task", () => {
  const task = parseTaskSpec({ taskKind: "literature_review", objective: "核查 Clifford 源", deliverables: ["来源表"], budget: { maxModelCalls: 4 } });
  expect(task.risk).toBe("low");
  expect(task.privacy).toBe("cloud_allowed");
});
test("rejects empty objectives and invalid budgets", () => {
  expect(() => parseTaskSpec({ taskKind: "custom", objective: "", deliverables: [], budget: { maxModelCalls: 0 } })).toThrow("objective");
});
```

- [ ] **Step 2: 验证失败**

Run: `npx --yes bun test tests/unit/organization-types.test.mjs`
Expected: FAIL，因 `types.ts` 尚不存在。

- [ ] **Step 3: 实现完整契约与校验**

```ts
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
  planId: string; policyVersion: string; taskSpec: TaskSpec; collaborationType: string;
  swarmMode: "basic" | "stigmergy" | "hierarchical" | "pipeline" | "consensus" | "adversarial" | "mentor";
  baseMode?: "relay" | "debate" | "vote" | "parallel" | "roundtable";
  roles: Array<{ roleId: string; responsibility: string; required: boolean }>;
  stages: Array<{ stageId: string; assigneeRoles: string[]; expectedOutput: string; gateIds: string[] }>;
  gates: Array<{ gateId: string; kind: "machine" | "evidence" | "human"; required: boolean }>;
  stopConditions: string[]; humanControl: "observe" | "approve" | "copilot" | "veto";
  rationale: string[]; estimatedModelCalls: { min: number; max: number };
  architecturePatches: Array<{ id: ArchitecturePatchId; version: string; config: Record<string, unknown> }>;
}
export interface ExecutionRecord {
  runId: string; planId: string; stageId: string; agentId: string; roleId: string;
  provider: string; model: string; content: string;
  artifacts: Array<{ artifactId: string; uri: string; sha256: string; mediaType: string }>;
  evidence: Array<{ claim: string; sourceArtifactIds: string[]; status: "supported" | "unsupported" | "disputed" }>;
  status: "succeeded" | "failed" | "blocked" | "inconclusive";
  usage: { promptTokens?: number; completionTokens?: number; totalTokens?: number };
  error?: { code: string; message: string; retryable: boolean };
}
export interface GateResult { gateId: string; status: "passed" | "failed" | "inconclusive"; checker: string; evidenceArtifactIds: string[]; unresolved: string[]; }

export function parseTaskSpec(input: unknown): TaskSpec {
  if (!input || typeof input !== "object") throw new Error("taskSpec must be an object");
  const raw = input as Record<string, unknown>;
  const taskKinds = ["literature_review", "hypothesis_exploration", "math_proof", "empirical_validation", "paper_production", "repository_audit", "method_comparison", "external_action", "custom"];
  if (!taskKinds.includes(String(raw.taskKind ?? "custom"))) throw new Error("unknown taskKind");
  if (typeof raw.objective !== "string" || !raw.objective.trim()) throw new Error("objective is required");
  const budget = (raw.budget ?? {}) as Record<string, unknown>;
  if (!Number.isInteger(budget.maxModelCalls) || Number(budget.maxModelCalls) < 1) throw new Error("budget.maxModelCalls must be a positive integer");
  if (!Array.isArray(raw.deliverables) || raw.deliverables.length === 0 || raw.deliverables.some(x => typeof x !== "string" || !x.trim())) throw new Error("deliverables must contain non-empty strings");
  return {
    taskKind: (raw.taskKind ?? "custom") as TaskSpec["taskKind"], domain: String(raw.domain ?? "interdisciplinary"),
    objective: raw.objective.trim(), deliverables: raw.deliverables.map(x => x.trim()),
    dependencies: Array.isArray(raw.dependencies) ? raw.dependencies as TaskSpec["dependencies"] : [],
    evidenceRequirements: Array.isArray(raw.evidenceRequirements) ? raw.evidenceRequirements as TaskSpec["evidenceRequirements"] : [],
    risk: raw.risk === "high" || raw.risk === "medium" ? raw.risk : "low",
    privacy: raw.privacy === "local_only" ? "local_only" : "cloud_allowed",
    budget: { maxModelCalls: Number(budget.maxModelCalls), ...(typeof budget.maxTokens === "number" ? { maxTokens: budget.maxTokens } : {}) },
  };
}
```

- [ ] **Step 4: 验证通过**

Run: `npx --yes bun test tests/unit/organization-types.test.mjs`
Expected: 2 tests PASS。

- [ ] **Step 5: 提交**

```bash
git add src/lib/organization/types.ts tests/unit/organization-types.test.mjs
git commit -m "feat: add organization task contracts"
```

### Task 2: 确定性策略注册表与路由器

**Files:**
- Create: `src/lib/organization/policies.ts`
- Create: `src/lib/organization/router.ts`
- Test: `tests/unit/organization-router.test.mjs`

**Interfaces:**
- Consumes: `TaskSpec`、`OrganizationPlan`。
- Produces: `POLICY_VERSION="2026-11-24.1"`、`routeOrganization(task: TaskSpec, overrides?: { swarmMode?: OrganizationPlan["swarmMode"] }): OrganizationPlan`。

- [ ] **Step 1: 写全任务类型失败测试**

```js
import { expect, test } from "bun:test";
import { parseTaskSpec } from "../../src/lib/organization/types.ts";
import { routeOrganization } from "../../src/lib/organization/router.ts";
const expected = { literature_review: ["basic", "parallel"], hypothesis_exploration: ["adversarial", "parallel"], math_proof: ["adversarial", "debate"], empirical_validation: ["consensus", "parallel"], paper_production: ["pipeline"], repository_audit: ["hierarchical"], method_comparison: ["basic", "vote"], external_action: ["basic", "relay"], custom: ["basic", "relay"] };
for (const [taskKind, modes] of Object.entries(expected)) test(`${taskKind} routes deterministically`, () => {
  const task = parseTaskSpec({ taskKind, objective: "测试任务", deliverables: ["结果"], budget: { maxModelCalls: 8 } });
  const plan = routeOrganization(task);
  expect(plan.swarmMode).toBe(modes[0]);
  if (modes[1]) expect(plan.baseMode).toBe(modes[1]);
  expect(plan.estimatedModelCalls.max).toBeLessThanOrEqual(8);
  expect(routeOrganization(task).planId).toBe(plan.planId);
});
```

- [ ] **Step 2: 验证失败**

Run: `npx --yes bun test tests/unit/organization-router.test.mjs`
Expected: FAIL，因路由器不存在。

- [ ] **Step 3: 实现策略与计划冻结**

```ts
import type { OrganizationPlan } from "./types";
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
```

```ts
import { createHash } from "node:crypto";
import { POLICY_MATRIX, POLICY_VERSION } from "./policies";
import type { OrganizationPlan, TaskSpec } from "./types";

export function routeOrganization(task: TaskSpec, overrides: { swarmMode?: OrganizationPlan["swarmMode"] } = {}): OrganizationPlan {
  const rule = POLICY_MATRIX[task.taskKind];
  const swarmMode = overrides.swarmMode ?? rule.swarmMode;
  if (!(swarmMode in { basic: 1, stigmergy: 1, hierarchical: 1, pipeline: 1, consensus: 1, adversarial: 1, mentor: 1 })) throw new Error("Unknown swarmMode");
  const roles = [{ roleId: "contributor", responsibility: "独立完成任务", required: true }, { roleId: "reviewer", responsibility: "核对证据与反例", required: true }];
  if (rule.gates.includes("human-approval")) roles.push({ roleId: "approver", responsibility: "人工批准", required: true });
  const gates = rule.gates.map(gateId => ({ gateId, kind: gateId === "human-approval" ? "human" as const : gateId.match(/lean|tests|reproduction/) ? "machine" as const : "evidence" as const, required: true }));
  const stable = JSON.stringify({ task, rule, swarmMode });
  return {
    planId: createHash("sha256").update(stable).digest("hex").slice(0, 24), policyVersion: POLICY_VERSION,
    taskSpec: task, collaborationType: rule.collaborationType, swarmMode,
    ...("baseMode" in rule ? { baseMode: rule.baseMode } : {}), roles,
    stages: [{ stageId: "execute", assigneeRoles: ["contributor"], expectedOutput: task.deliverables.join("；"), gateIds: rule.gates.slice() }, { stageId: "review", assigneeRoles: ["reviewer"], expectedOutput: "证据、反例和未解决问题", gateIds: rule.gates.slice() }],
    gates, stopConditions: ["必需门禁失败", "预算耗尽", "用户停止"],
    humanControl: task.risk === "high" ? "approve" : task.risk === "medium" ? "copilot" : "observe",
    rationale: [`任务类型 ${task.taskKind} 使用 ${swarmMode}`, `必需门禁：${rule.gates.join("、")}`],
    estimatedModelCalls: { min: Math.min(2, task.budget.maxModelCalls), max: Math.min(8, task.budget.maxModelCalls) },
    architecturePatches: [],
  };
}
```

- [ ] **Step 4: 验证通过**

Run: `npx --yes bun test tests/unit/organization-router.test.mjs`
Expected: 9 tests PASS。

- [ ] **Step 5: 提交**

```bash
git add src/lib/organization/policies.ts src/lib/organization/router.ts tests/unit/organization-router.test.mjs
git commit -m "feat: route tasks to explicit organization plans"
```

### Task 3: 无模型策略与预览 API

**Files:**
- Create: `src/app/api/research/organization-policies/route.ts`
- Create: `src/app/api/research/organization-preview/route.ts`
- Test: `tests/unit/organization-preview.test.mjs`

**Interfaces:**
- Consumes: `routeOrganization`、`parseTaskSpec`。
- Produces: `GET /api/research/organization-policies`、`POST /api/research/organization-preview`。

- [ ] **Step 1: 写失败 API 测试**

```js
import { expect, test } from "bun:test";
import { GET } from "../../src/app/api/research/organization-policies/route.ts";
import { POST } from "../../src/app/api/research/organization-preview/route.ts";
test("policies are readable without a model", async () => { const response = await GET(); expect(response.status).toBe(200); expect((await response.json()).data.policyVersion).toBe("2026-11-24.1"); });
test("preview returns a frozen plan without an adapter", async () => {
  const response = await POST(new Request("http://local/api/research/organization-preview", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ taskSpec: { taskKind: "math_proof", objective: "检验命题", deliverables: ["证明"], budget: { maxModelCalls: 4 } } }) }));
  expect(response.status).toBe(200); const body = await response.json(); expect(body.data.swarmMode).toBe("adversarial"); expect(body.data.architecturePatches).toEqual([]);
});
```

- [ ] **Step 2: 验证失败**

Run: `npx --yes bun test tests/unit/organization-preview.test.mjs`
Expected: FAIL，因两个路由不存在。

- [ ] **Step 3: 实现路由**

```ts
import { POLICY_MATRIX, POLICY_VERSION } from "@/lib/organization/policies";
export async function GET() { return Response.json({ success: true, data: { policyVersion: POLICY_VERSION, policies: POLICY_MATRIX, modelCalls: 0 } }); }
```

```ts
import { parseTaskSpec } from "@/lib/organization/types";
import { routeOrganization } from "@/lib/organization/router";
export async function POST(request: Request) {
  try { const body = await request.json(); const taskSpec = parseTaskSpec(body.taskSpec); return Response.json({ success: true, data: routeOrganization(taskSpec, body.overrides), modelCalls: 0 }); }
  catch (error) { return Response.json({ success: false, error: error instanceof Error ? error.message : "Invalid task" }, { status: 400 }); }
}
```

- [ ] **Step 4: 验证通过**

Run: `npx --yes bun test tests/unit/organization-preview.test.mjs`
Expected: 2 tests PASS；没有网络或模型调用。

- [ ] **Step 5: 提交**

```bash
git add src/app/api/research/organization-policies src/app/api/research/organization-preview tests/unit/organization-preview.test.mjs
git commit -m "feat: preview organization plans without model calls"
```

### Task 4: 完整制品与结构化共享信号

**Files:**
- Create: `src/lib/organization/artifacts.ts`
- Test: `tests/unit/organization-artifacts.test.mjs`

**Interfaces:**
- Produces: `createArtifact(content: string, mediaType?: string): Artifact`、`createSignal(record: ExecutionRecord): SharedSignal`。

- [ ] **Step 1: 写失败测试**

```js
import { expect, test } from "bun:test";
import { createArtifact, createSignal } from "../../src/lib/organization/artifacts.ts";
test("signals retain complete artifact references instead of truncating evidence", () => {
  const content = "公式".repeat(200); const artifact = createArtifact(content);
  const record = { runId: "r", planId: "p", stageId: "s", agentId: "a", roleId: "reviewer", provider: "test", model: "fake", content, artifacts: [artifact], evidence: [], status: "succeeded", usage: {} };
  const signal = createSignal(record); expect(signal.artifactIds).toEqual([artifact.artifactId]); expect(signal.contentLength).toBe(content.length); expect(artifact.content).toBe(content);
});
```

- [ ] **Step 2: 验证失败**

Run: `npx --yes bun test tests/unit/organization-artifacts.test.mjs`
Expected: FAIL，因制品模块不存在。

- [ ] **Step 3: 实现制品与信号**

```ts
import { createHash, randomUUID } from "node:crypto";
import type { ExecutionRecord } from "./types";
export interface Artifact { artifactId: string; uri: string; sha256: string; mediaType: string; content: string; }
export interface SharedSignal { summary: string; artifactIds: string[]; contentLength: number; status: ExecutionRecord["status"]; unresolved: string[]; }
export function createArtifact(content: string, mediaType = "text/markdown"): Artifact {
  const sha256 = createHash("sha256").update(content).digest("hex"); const artifactId = randomUUID();
  return { artifactId, uri: `artifact://${artifactId}`, sha256, mediaType, content };
}
export function createSignal(record: ExecutionRecord): SharedSignal {
  return { summary: record.content.slice(0, 500), artifactIds: record.artifacts.map(x => x.artifactId), contentLength: record.content.length, status: record.status, unresolved: record.evidence.filter(x => x.status !== "supported").map(x => x.claim) };
}
```

- [ ] **Step 4: 验证通过**

Run: `npx --yes bun test tests/unit/organization-artifacts.test.mjs`
Expected: 1 test PASS，完整正文仍保存在制品中。

- [ ] **Step 5: 提交**

```bash
git add src/lib/organization/artifacts.ts tests/unit/organization-artifacts.test.mjs
git commit -m "feat: preserve full artifacts in shared signals"
```

### Task 5: 真实投票与可判定不收敛的共识

**Files:**
- Create: `src/lib/organization/decision.ts`
- Test: `tests/unit/organization-decision.test.mjs`

**Interfaces:**
- Produces: `tallyBallots(ballots, options): VoteResult`、`evaluateConsensus(input): ConsensusResult`。

- [ ] **Step 1: 写失败测试**

```js
import { expect, test } from "bun:test";
import { tallyBallots, evaluateConsensus } from "../../src/lib/organization/decision.ts";
test("vote handles weights, abstention and ties", () => {
  const tied = tallyBallots([{ voterId: "a", vote: "support", weight: 1 }, { voterId: "b", vote: "oppose", weight: 1 }, { voterId: "c", vote: "abstain", weight: 4 }], { quorum: 1, threshold: 0.5 });
  expect(tied.status).toBe("inconclusive"); expect(tied.supportWeight).toBe(1); expect(tied.quorumWeight).toBe(6);
});
test("invalid and duplicate ballots do not decide", () => { const result = tallyBallots([{ voterId: "a", vote: "bad" }, { voterId: "a", vote: "support" }], { quorum: 1, threshold: 0.5 }); expect(result.status).toBe("inconclusive"); expect(result.invalidVoters).toEqual(["a"]); });
test("consensus distinguishes convergence and unresolved objections", () => { expect(evaluateConsensus({ unresolvedCritical: [], evidenceGatePassed: true, roundsUsed: 2, maxRounds: 3, repeatedRounds: 0 }).status).toBe("converged"); expect(evaluateConsensus({ unresolvedCritical: ["符号"], evidenceGatePassed: true, roundsUsed: 3, maxRounds: 3, repeatedRounds: 2 }).status).toBe("deadlocked"); });
```

- [ ] **Step 2: 验证失败**

Run: `npx --yes bun test tests/unit/organization-decision.test.mjs`
Expected: FAIL，因决策模块不存在。

- [ ] **Step 3: 实现决策算法**

```ts
export interface Ballot { voterId: string; vote: "support" | "oppose" | "abstain"; weight: number; }
export function tallyBallots(ballots: Ballot[], options: { quorum: number; threshold: number }) {
  const seen = new Set<string>(); const invalidVoters: string[] = []; const valid: Ballot[] = [];
  for (const ballot of ballots) {
    if (seen.has(ballot.voterId) || !["support", "oppose", "abstain"].includes(ballot.vote) || !Number.isFinite(ballot.weight) || ballot.weight < 0) { if (!invalidVoters.includes(ballot.voterId)) invalidVoters.push(ballot.voterId); continue; }
    seen.add(ballot.voterId); valid.push(ballot);
  }
  const supportWeight = valid.filter(x => x.vote === "support").reduce((n, x) => n + x.weight, 0);
  const opposeWeight = valid.filter(x => x.vote === "oppose").reduce((n, x) => n + x.weight, 0);
  const abstainWeight = valid.filter(x => x.vote === "abstain").reduce((n, x) => n + x.weight, 0);
  const quorumWeight = supportWeight + opposeWeight + abstainWeight;
  const denominator = supportWeight + opposeWeight;
  const status = invalidVoters.length || quorumWeight < options.quorum || denominator === 0 || supportWeight / denominator === options.threshold ? "inconclusive" : supportWeight / denominator > options.threshold ? "accepted" : "rejected";
  return { status, supportWeight, opposeWeight, abstainWeight, quorumWeight, invalidVoters };
}
export function evaluateConsensus(input: { unresolvedCritical: string[]; evidenceGatePassed: boolean; roundsUsed: number; maxRounds: number; repeatedRounds: number }) {
  if (input.unresolvedCritical.length === 0 && input.evidenceGatePassed) return { status: "converged" as const, unresolved: [] };
  if (input.unresolvedCritical.length && input.repeatedRounds >= 2) return { status: "deadlocked" as const, unresolved: input.unresolvedCritical };
  return { status: "inconclusive" as const, unresolved: input.unresolvedCritical, reason: input.evidenceGatePassed ? "rounds-or-budget" : "evidence-missing" };
}
```

- [ ] **Step 4: 验证通过**

Run: `npx --yes bun test tests/unit/organization-decision.test.mjs`
Expected: 3 tests PASS。

- [ ] **Step 5: 提交**

```bash
git add src/lib/organization/decision.ts tests/unit/organization-decision.test.mjs
git commit -m "feat: add truthful voting and consensus outcomes"
```

### Task 6: 流水线失败关闭与完整信号传递

**Files:**
- Create: `src/lib/swarm/executors.ts`
- Test: `tests/unit/swarm-executors.test.mjs`

**Interfaces:**
- Produces: `AgentRunner = (agentId: string, input: string) => Promise<ExecutionRecord>`、`runPipeline`、`runStigmergy`。

- [ ] **Step 1: 写失败测试**

```js
import { expect, test } from "bun:test";
import { runPipeline, runStigmergy } from "../../src/lib/swarm/executors.ts";
const record = (agentId, status, content) => ({ runId: "r", planId: "p", stageId: agentId, agentId, roleId: "member", provider: "test", model: "fake", content, artifacts: [], evidence: [], status, usage: {} });
test("pipeline does not feed failures downstream", async () => { let calls = 0; const result = await runPipeline(["a", "b"], "输入", async id => { calls++; return record(id, "failed", "错误"); }); expect(calls).toBe(1); expect(result.status).toBe("failed"); });
test("stigmergy passes full artifact-backed signals", async () => { const result = await runStigmergy(["a", "b"], "输入", async id => record(id, "succeeded", "内容".repeat(400))); expect(result.records).toHaveLength(2); expect(result.signals[0].contentLength).toBe(800); });
```

- [ ] **Step 2: 验证失败**

Run: `npx --yes bun test tests/unit/swarm-executors.test.mjs`
Expected: FAIL，因执行器不存在。

- [ ] **Step 3: 实现最小执行器**

```ts
import type { ExecutionRecord } from "../organization/types";
import { createArtifact, createSignal, type SharedSignal } from "../organization/artifacts";
export type AgentRunner = (agentId: string, input: string) => Promise<ExecutionRecord>;
export async function runPipeline(agentIds: string[], input: string, run: AgentRunner) {
  const records: ExecutionRecord[] = []; let current = input;
  for (const agentId of agentIds) { const record = await run(agentId, current); records.push(record); if (record.status !== "succeeded") return { status: "failed" as const, records }; current = record.content; }
  return { status: "succeeded" as const, records };
}
export async function runStigmergy(agentIds: string[], input: string, run: AgentRunner) {
  const records: ExecutionRecord[] = []; const signals: SharedSignal[] = [];
  for (const agentId of agentIds) { const context = signals.length ? `\n${JSON.stringify(signals)}` : ""; const record = await run(agentId, input + context); records.push(record); const stored = record.artifacts.length ? record : { ...record, artifacts: [createArtifact(record.content)] }; signals.push(createSignal(stored)); }
  return { status: records.every(x => x.status === "succeeded") ? "succeeded" as const : "inconclusive" as const, records, signals };
}
```

- [ ] **Step 4: 验证通过**

Run: `npx --yes bun test tests/unit/swarm-executors.test.mjs`
Expected: 2 tests PASS。

- [ ] **Step 5: 提交**

```bash
git add src/lib/swarm/executors.ts tests/unit/swarm-executors.test.mjs
git commit -m "feat: fail closed pipelines and share full signal artifacts"
```

### Task 7: 层级、红蓝与导师执行语义

**Files:**
- Modify: `src/lib/swarm/executors.ts`
- Test: `tests/unit/swarm-roles.test.mjs`

**Interfaces:**
- Produces: `runHierarchical`、`runAdversarial`、`runMentor`，均复用 `AgentRunner`。

- [ ] **Step 1: 写失败测试**

```js
import { expect, test } from "bun:test";
import { runAdversarial, runHierarchical, runMentor } from "../../src/lib/swarm/executors.ts";
const make = (status = "succeeded") => async (id, input) => ({ runId: "r", planId: "p", stageId: id, agentId: id, roleId: id, provider: "test", model: "fake", content: `${id}:${input}`, artifacts: [], evidence: [], status, usage: {} });
test("leader aggregation uses actual worker records", async () => { const result = await runHierarchical("leader", ["w1", "w2"], "任务", make()); expect(result.summary.content).toContain("w1"); expect(result.summary.content).toContain("w2"); });
test("adversarial passes only current red objections to blue", async () => { const result = await runAdversarial(["red"], ["blue"], "理论", make()); expect(result.defenses[0].content).toContain("red:"); expect(result.status).toBe("inconclusive"); });
test("mentor path returns demonstration, attempts and feedback", async () => { const result = await runMentor("mentor", ["student"], "方法", make()); expect(result.attempts).toHaveLength(1); expect(result.feedback.content).toContain("mentor:"); });
```

- [ ] **Step 2: 验证失败**

Run: `npx --yes bun test tests/unit/swarm-roles.test.mjs`
Expected: FAIL，提示三个导出不存在。

- [ ] **Step 3: 实现角色执行器**

```ts
export async function runHierarchical(leader: string, workers: string[], input: string, run: AgentRunner) {
  const decomposition = await run(leader, `分解任务：${input}`); if (decomposition.status !== "succeeded") return { status: "failed" as const, decomposition, workers: [], summary: decomposition };
  const workerRecords = []; for (const worker of workers) workerRecords.push(await run(worker, decomposition.content));
  const summary = workerRecords.every(x => x.status === "succeeded") ? await run(leader, workerRecords.map(x => x.content).join("\n")) : { ...decomposition, status: "inconclusive" as const, content: workerRecords.filter(x => x.status !== "succeeded").map(x => x.error?.message ?? "成员未完成").join("；") };
  return { status: summary.status, decomposition, workers: workerRecords, summary };
}
export async function runAdversarial(red: string[], blue: string[], input: string, run: AgentRunner) {
  const objections = []; for (const agent of red) objections.push(await run(agent, `找出漏洞：${input}`));
  const defenses = []; for (const agent of blue) defenses.push(await run(agent, objections.map(x => x.content).join("\n")));
  return { status: "inconclusive" as const, objections, defenses, note: "需要证据门禁判定反对意见是否解决" };
}
export async function runMentor(mentor: string, mentees: string[], input: string, run: AgentRunner) {
  const demonstration = await run(mentor, `示范并给出评分量规：${input}`); const attempts = [];
  for (const mentee of mentees) attempts.push(await run(mentee, demonstration.content));
  const feedback = await run(mentor, `按量规点评：${attempts.map(x => x.content).join("\n")}`);
  return { demonstration, attempts, feedback, trainedWeights: false };
}
```

- [ ] **Step 4: 验证通过**

Run: `npx --yes bun test tests/unit/swarm-roles.test.mjs`
Expected: 3 tests PASS；红蓝结果在证据门禁前始终为不确定。

- [ ] **Step 5: 提交**

```bash
git add src/lib/swarm/executors.ts tests/unit/swarm-roles.test.mjs
git commit -m "feat: add evidence-bounded role executors"
```

### Task 8: 群聊路由接入与兼容回归

**Files:**
- Modify: `src/app/api/chat/group/route.ts`
- Modify: `src/lib/swarm/executors.ts`
- Test: `tests/unit/group-organization-routing.test.mjs`

**Interfaces:**
- Consumes: 前述执行器和 `routeOrganization`。
- Produces: 可选 `taskSpec`；旧请求继续使用 `swarmMode` 和 `mode`。

- [ ] **Step 1: 写失败兼容测试**

```js
import { expect, test } from "bun:test";
import { selectOrganizationMode } from "../../src/lib/swarm/executors.ts";
test("legacy requests preserve manual modes", () => { expect(selectOrganizationMode({ swarmMode: "mentor", mode: "relay" })).toEqual({ swarmMode: "mentor", baseMode: "relay", routed: false }); });
test("taskSpec selects a validated plan", () => { const result = selectOrganizationMode({ swarmMode: "basic", mode: "relay", taskSpec: { taskKind: "paper_production", objective: "论文", deliverables: ["终稿"], budget: { maxModelCalls: 4 } } }); expect(result.swarmMode).toBe("pipeline"); expect(result.routed).toBe(true); });
```

- [ ] **Step 2: 验证失败**

Run: `npx --yes bun test tests/unit/group-organization-routing.test.mjs`
Expected: FAIL，因 `selectOrganizationMode` 不存在。

- [ ] **Step 3: 实现选择器并接入路由**

```ts
import { parseTaskSpec, type TaskSpec } from "../organization/types";
import { routeOrganization } from "../organization/router";
export function selectOrganizationMode(input: { swarmMode: string; mode: string; taskSpec?: unknown }) {
  if (input.taskSpec === undefined) return { swarmMode: input.swarmMode, baseMode: input.mode, routed: false, plan: null };
  const plan = routeOrganization(parseTaskSpec(input.taskSpec));
  return { swarmMode: plan.swarmMode, baseMode: plan.baseMode ?? "relay", routed: true, plan };
}
```

在 `POST` 中把现有 `const mode = group?.mode || "relay"; const swarmMode = group?.swarmMode || "basic";` 替换为：

```ts
const selected = selectOrganizationMode({ swarmMode: group?.swarmMode || "basic", mode: group?.mode || "relay", taskSpec: body.taskSpec });
const mode = selected.baseMode;
const swarmMode = selected.swarmMode;
const organizationPlan = selected.plan;
```

在 `start` 事件中新增 `organizationPlan`，不改变原事件中的 `agentCount`、`mode` 和 `swarmMode` 字段。现有七个 `case` 保持原名，逐步把其内部输出替换为 Task 6–7 的执行器。

- [ ] **Step 4: 验证通过**

Run: `npx --yes bun test tests/unit/group-organization-routing.test.mjs tests/unit/panel-execution.test.js`
Expected: 新测试 2 项及现有 panel 测试全部 PASS。

- [ ] **Step 5: 提交**

```bash
git add src/app/api/chat/group/route.ts src/lib/swarm/executors.ts tests/unit/group-organization-routing.test.mjs
git commit -m "feat: route compatible group chats from task specifications"
```

### Task 9: 后端质量中立聚合与流式结果一致性

**Files:**
- Modify: `backend/src/services/SwarmCoordinator.ts`
- Modify: `backend/src/services/CollabFramework/SwarmCoordinator.ts`
- Test: `backend/src/tests/swarm-aggregation.test.ts`

**Interfaces:**
- Produces: 聚合返回 `best: undefined`、原始排序输入、明确共识状态；流式完成事件包含真实聚合结果。

- [ ] **Step 1: 写失败测试**

```ts
import { getSwarmCoordinator } from "../services/SwarmCoordinator";
const coordinator = getSwarmCoordinator();
const results = [{ taskId: "short", engineId: "a", content: "正确", latency: 1, tokens: 1 }, { taskId: "long", engineId: "b", content: "未经证明的长篇", latency: 2, tokens: 2 }];
const aggregate = coordinator.aggregateResults(results as any);
if (aggregate.best !== undefined) throw new Error("token efficiency must not select best evidence");
if (aggregate.ranked.map(x => x.taskId).join(",") !== "short,long") throw new Error("input order must be stable");
console.log("quality-neutral aggregation passed");
```

- [ ] **Step 2: 验证失败**

Run: `node --import tsx --test backend/src/tests/swarm-aggregation.test.ts`
Expected: FAIL，因为当前实现把 token 效率最高者选为 best。

- [ ] **Step 3: 修复聚合与流式完成事件**

将 `aggregateResults` 的排序和共识段替换为：

```ts
const ranked = [...results];
const firstSentences = results.map(r => r.content.split(/[。！？.!?]/)[0].trim());
const consensus = firstSentences.every(s => s === firstSentences[0]) ? firstSentences[0] : undefined;
const merged = results.map((r, i) => `--- 结果 ${i + 1} [${r.engineId}] ---\n${r.content}`).join("\n\n");
this.emit("swarm:aggregate", { count: results.length, hasConsensus: !!consensus, qualityJudgment: "not_attempted" });
return { best: undefined, ranked, consensus, merged };
```

将四个模式生成器的返回类型改为 `AsyncGenerator<对应事件, TaskResult>`，在每个生成器末尾返回真实聚合结果；`executeStream` 用 `yield*` 捕获该返回值，且只执行一次：

```ts
let result: TaskResult | undefined;
switch (mode) {
  case ExecutionMode.SEQUENTIAL: result = yield* this.executeSequentialStream(agentIds, task); break;
  case ExecutionMode.PARALLEL: result = yield* this.executeParallelStream(agentIds, task); break;
  case ExecutionMode.HIERARCHICAL: result = yield* this.executeHierarchicalStream(chariot, agentIds, task); break;
  case ExecutionMode.DYNAMIC: result = yield* this.executeDynamicStream(agentIds, task); break;
}
if (!result) {
  yield { type: "error", error: "incomplete_stream" };
  return;
}
yield { type: "complete", result, totalElapsedMs: Date.now() - startTime };
```

各模式生成器在每个 `subtask_complete`／`subtask_error` 事件中追加对应 `SubtaskResult`，末尾调用一次 `aggregateResults(results)` 并 `return`。删除末尾硬编码的空数组、`completedSubtasks: 0` 和无条件 `success: true`；不再为取得最终结果而重跑非流式版本。

- [ ] **Step 4: 验证通过**

Run: `node --import tsx --test backend/src/tests/swarm-aggregation.test.ts`
Expected: PASS；补充的流式失败测试不得再出现空成功。

- [ ] **Step 5: 提交**

```bash
git add backend/src/services/SwarmCoordinator.ts backend/src/services/CollabFramework/SwarmCoordinator.ts backend/src/tests/swarm-aggregation.test.ts
git commit -m "fix: keep swarm aggregation evidence neutral"
```

### Task 10: 七类架构补丁注册表与组合检查

**Files:**
- Create: `src/lib/organization/patches.ts`
- Test: `tests/unit/organization-patches.test.mjs`

**Interfaces:**
- Consumes: `TaskSpec`、`OrganizationPlan`。
- Produces: `ARCHITECTURE_PATCHES`、`validatePatchSelection(task, patchIds)`、`decorateWithPatches(plan)`、`applyPatchGates(plan, records)`。

- [ ] **Step 1: 写七补丁及非法组合失败测试**

```js
import { expect, test } from "bun:test";
import { ARCHITECTURE_PATCHES, validatePatchSelection, applyPatchGates } from "../../src/lib/organization/patches.ts";
test("all seven patches are registered", () => expect(Object.keys(ARCHITECTURE_PATCHES).sort()).toEqual(["blackboard", "contract_net", "dataflow", "ecosystem", "federation", "immune", "lineage"]));
test("duplicate patches are blocked", () => { const issues = validatePatchSelection({ taskKind: "custom" }, ["blackboard", "blackboard"]); expect(issues[0].code).toBe("duplicate_patch"); });
test("contract net cannot establish mathematical truth", () => { const issues = validatePatchSelection({ taskKind: "math_proof" }, ["contract_net"]); expect(issues.some(x => x.code === "market_cannot_prove")).toBe(true); });
test("federation requires translation maps", () => { const issues = validatePatchSelection({ taskKind: "custom", translationMaps: [] }, ["federation"]); expect(issues.some(x => x.code === "translation_map_required")).toBe(true); });
test("every patch gate is offline and reports missing evidence", () => {
  const record = { runId: "r", planId: "p", stageId: "s", agentId: "a", roleId: "only", provider: "test", model: "fake", content: "", artifacts: [], evidence: [], status: "blocked", usage: {} };
  for (const id of Object.keys(ARCHITECTURE_PATCHES)) {
    const result = applyPatchGates({ architecturePatches: [{ id, version: "1", config: {} }] }, [record]);
    expect(result[0].gateId).toBe(`patch:${id}`); expect(result[0].status).toBe("inconclusive");
  }
});
```

- [ ] **Step 2: 验证失败**

Run: `npx --yes bun test tests/unit/organization-patches.test.mjs`
Expected: FAIL，因补丁注册表不存在。

- [ ] **Step 3: 实现补丁目录与纯校验**

```ts
import type { ArchitecturePatchId, OrganizationPlan, TaskSpec } from "./types";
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
  if (ids.includes("federation") && (!Array.isArray(task.translationMaps) || task.translationMaps.length === 0)) issues.push({ code: "translation_map_required", message: "领域联邦需要显式翻译表", blocking: true });
  if (ids.includes("dataflow") && task.budget.maxModelCalls < 1) issues.push({ code: "iteration_budget_required", message: "数据流需要正迭代预算", blocking: true });
  return issues;
}
export function decorateWithPatches(plan: OrganizationPlan): OrganizationPlan {
  const ids = plan.architecturePatches.map(x => x.id); const issues = validatePatchSelection(plan.taskSpec, ids);
  if (issues.some(x => x.blocking)) throw new Error(issues.map(x => x.code).join(","));
  return { ...plan, rationale: [...plan.rationale, ...ids.map(id => `${id}：${ARCHITECTURE_PATCHES[id].responsibility}`)] };
}
export function applyPatchGates(plan: OrganizationPlan, records: import("./types").ExecutionRecord[]) {
  return plan.architecturePatches.map(({ id }) => {
    const unresolved: string[] = [];
    if (id === "blackboard" && records.some(x => x.artifacts.length === 0)) unresolved.push("blackboard_artifact_missing");
    if (id === "contract_net" && records.some(x => x.usage.totalTokens === undefined)) unresolved.push("allocation_usage_missing");
    if (id === "ecosystem" && new Set(records.map(x => x.roleId)).size < 2) unresolved.push("diversity_not_demonstrated");
    if (id === "lineage" && records.some(x => x.artifacts.length === 0 || x.artifacts.some(a => !/^[a-f0-9]{64}$/.test(a.sha256)))) unresolved.push("lineage_hash_missing");
    if (id === "federation" && records.some(x => x.evidence.length === 0 || x.evidence.some(e => e.status !== "supported" || e.sourceArtifactIds.length === 0))) unresolved.push("translation_evidence_missing");
    if (id === "dataflow" && records.some(x => x.status !== "succeeded")) unresolved.push("dataflow_incomplete");
    if (id === "immune" && records.some(x => x.status === "blocked" || x.error?.code === "approval_required")) unresolved.push("approval_or_quarantine_open");
    return { gateId: `patch:${id}`, status: unresolved.length ? "inconclusive" as const : "passed" as const, checker: `patch:${id}:offline`, evidenceArtifactIds: records.flatMap(x => x.artifacts.map(a => a.artifactId)), unresolved };
  });
}
```

- [ ] **Step 4: 验证通过**

Run: `npx --yes bun test tests/unit/organization-patches.test.mjs`
Expected: 5 tests PASS；合成 `ExecutionRecord` 已逐类验证补丁门禁，全程不增加模型调用。

- [ ] **Step 5: 提交**

```bash
git add src/lib/organization/patches.ts tests/unit/organization-patches.test.mjs
git commit -m "feat: add bounded organization architecture patches"
```

### Task 11: 科研模板适配与策略快照

**Files:**
- Create: `src/lib/organization/research-adapter.ts`
- Modify: `src/app/api/research/panels/route.ts`
- Test: `tests/unit/research-organization-adapter.test.mjs`

**Interfaces:**
- Consumes: `OrganizationPlan`、现有 `COLLABORATION_PROMPTS`。
- Produces: `toResearchContext(plan): PromptContext`；panel `strategy` 可保存 `organizationPlan` JSON。

- [ ] **Step 1: 写失败测试**

```js
import { expect, test } from "bun:test";
import { parseTaskSpec } from "../../src/lib/organization/types.ts";
import { routeOrganization } from "../../src/lib/organization/router.ts";
import { toResearchContext } from "../../src/lib/organization/research-adapter.ts";
test("existing prompt contexts receive the frozen plan", () => { const task = parseTaskSpec({ taskKind: "paper_production", objective: "形成论文", deliverables: ["终稿"], budget: { maxModelCalls: 4 } }); const context = toResearchContext(routeOrganization(task)); expect(context.topic).toBe("形成论文"); expect(context.mode).toBe("pipeline"); expect(context.organizationPlan.planId).toBe(routeOrganization(task).planId); });
```

- [ ] **Step 2: 验证失败**

Run: `npx --yes bun test tests/unit/research-organization-adapter.test.mjs`
Expected: FAIL，因适配器不存在。

- [ ] **Step 3: 实现适配器与快照白名单**

```ts
import type { OrganizationPlan } from "./types";
export function toResearchContext(plan: OrganizationPlan) {
  return { topic: plan.taskSpec.objective, domain: plan.taskSpec.domain, mode: plan.collaborationType === "pipeline" ? "pipeline" : plan.baseMode ?? "committee", previousContent: "", organizationPlan: plan };
}
```

在 panel 创建路由中，只有 `strategy.organizationPlan` 同时具有字符串 `planId`、字符串 `policyVersion` 和合法 `taskSpec` 时才保留；用 `parseTaskSpec` 校验后重新调用 `routeOrganization` 生成快照，不信任客户端提交的角色、门禁或调用预算。

- [ ] **Step 4: 验证通过**

Run: `npx --yes bun test tests/unit/research-organization-adapter.test.mjs tests/unit/panel-filter.test.js`
Expected: 新测试和现有过滤测试全部 PASS，无模型调用。

- [ ] **Step 5: 提交**

```bash
git add src/lib/organization/research-adapter.ts src/app/api/research/panels/route.ts tests/unit/research-organization-adapter.test.mjs
git commit -m "feat: adapt research panels to frozen organization plans"
```

### Task 12: 人工干预只能执行已批准记录

**Files:**
- Modify: `backend/src/services/CollabFramework/InterventionService.ts:276-300`
- Test: `backend/src/tests/intervention-approval.test.ts`

**Interfaces:**
- Produces: `executeIntervention` 对 `PENDING` 始终抛出 `Cannot execute intervention in status pending`。

- [ ] **Step 1: 写失败测试**

```ts
import { InterventionService, InterventionLevel, InterventionAction, InterventionStatus } from "../services/CollabFramework/InterventionService";
const service = new InterventionService();
const record = await service.requestIntervention({ agentId: "system", level: InterventionLevel.L1_SYSTEM, action: InterventionAction.SYSTEM_SHUTDOWN, payload: {}, requesterId: "tester" });
if (record.status !== InterventionStatus.PENDING) throw new Error("system shutdown must remain pending");
let blocked = false; try { await service.executeIntervention(record.id); } catch { blocked = true; }
if (!blocked) throw new Error("pending intervention executed");
console.log("pending intervention is blocked");
```

- [ ] **Step 2: 验证失败**

Run: `node --import tsx --test backend/src/tests/intervention-approval.test.ts`
Expected: FAIL，因为当前执行入口接受 `PENDING`。

- [ ] **Step 3: 修改唯一状态判断**

```ts
if (record.status !== InterventionStatus.APPROVED) {
  throw new Error(`Cannot execute intervention in status ${record.status}`);
}
```

- [ ] **Step 4: 验证通过**

Run: `node --import tsx --test backend/src/tests/intervention-approval.test.ts`
Expected: PASS；自动批准的低风险记录仍可执行。

- [ ] **Step 5: 提交**

```bash
git add backend/src/services/CollabFramework/InterventionService.ts backend/src/tests/intervention-approval.test.ts
git commit -m "fix: require approval before executing interventions"
```

### Task 13: 运行与步骤持久化

**Files:**
- Modify: `prisma/schema.prisma`
- Create: `src/lib/organization/run-store.ts`
- Create: `src/app/api/research/runs/route.ts`
- Test: `tests/unit/organization-run-store.test.mjs`

**Interfaces:**
- Produces: `CollaborationRun`、`CollaborationStep`、`createRun(store, plan)`、`GET /api/research/runs?id=...`。

- [ ] **Step 1: 写失败存储测试**

```js
import { expect, test } from "bun:test";
import { createRun } from "../../src/lib/organization/run-store.ts";
test("run store persists frozen JSON without secrets", async () => { const calls = []; const store = { collaborationRun: { create: async x => { calls.push(x); return { id: "run-1", ...x.data }; } } }; const run = await createRun(store, { planId: "p", policyVersion: "v", taskSpec: { objective: "研究" }, swarmMode: "basic" }); expect(run.id).toBe("run-1"); expect(calls[0].data.status).toBe("planned"); expect(calls[0].data.taskSpec).toContain("研究"); });
```

- [ ] **Step 2: 验证失败**

Run: `npx --yes bun test tests/unit/organization-run-store.test.mjs`
Expected: FAIL，因存储模块不存在。

- [ ] **Step 3: 添加模型与存储实现**

```prisma
model CollaborationRun {
  id           String   @id @default(uuid())
  planId       String
  policyVersion String
  taskSpec     String
  organizationPlan String
  status       String   @default("planned")
  gateSummary  String   @default("{}")
  usageSummary String   @default("{}")
  error        String   @default("")
  createdAt    DateTime @default(now())
  updatedAt    DateTime @updatedAt
  steps        CollaborationStep[]
}
model CollaborationStep {
  id          String   @id @default(uuid())
  runId       String
  stageId     String
  agentId     String
  roleId      String
  status      String
  content     String
  artifacts   String   @default("[]")
  evidence    String   @default("[]")
  usage       String   @default("{}")
  error       String   @default("")
  createdAt   DateTime @default(now())
  run         CollaborationRun @relation(fields: [runId], references: [id], onDelete: Cascade)
  @@index([runId, stageId])
}
```

```ts
export async function createRun(store: any, plan: any) {
  return store.collaborationRun.create({ data: { planId: plan.planId, policyVersion: plan.policyVersion, taskSpec: JSON.stringify(plan.taskSpec), organizationPlan: JSON.stringify(plan), status: "planned" } });
}
```

```ts
import { prisma } from "@/lib/prisma";
export async function GET(request: Request) {
  const id = new URL(request.url).searchParams.get("id");
  const data = await prisma.collaborationRun.findMany({ where: id ? { id } : {}, include: { steps: true }, orderBy: { createdAt: "desc" }, take: 20 });
  return Response.json({ success: true, data });
}
```

运行 `npx prisma generate` 和 `npx prisma db push` 仅针对当前开发库；执行前保存当前 `dev.db` 到工作区备份目录，不使用 `--accept-data-loss`。存储测试仍使用内存假对象。

- [ ] **Step 4: 验证通过**

Run: `npx --yes bun test tests/unit/organization-run-store.test.mjs`
Expected: PASS；再执行 `npx prisma validate`，预期显示 schema valid。

- [ ] **Step 5: 提交**

```bash
git add prisma/schema.prisma src/lib/organization/run-store.ts src/app/api/research/runs tests/unit/organization-run-store.test.mjs
git commit -m "feat: persist collaboration runs and evidence steps"
```

### Task 14: 文档、完整回归与交付边界

**Files:**
- Create: `docs/ORGANIZATION_PLAYBOOK.md`
- Create: `docs/ORGANIZATION_UI_CONTRACT.md`
- Modify: `README.md`
- Test: `tests/unit/organization-policy-coverage.test.mjs`

**Interfaces:**
- Produces: 每个任务／蜂群／补丁的场景、输入、输出、门禁、失败状态和人工控制说明；界面接入契约。

- [ ] **Step 1: 写覆盖测试**

```js
import { expect, test } from "bun:test";
import { POLICY_MATRIX } from "../../src/lib/organization/policies.ts";
import { ARCHITECTURE_PATCHES } from "../../src/lib/organization/patches.ts";
import { readFileSync } from "node:fs";
test("playbook covers every policy and patch", () => { const text = readFileSync("docs/ORGANIZATION_PLAYBOOK.md", "utf8"); for (const id of Object.keys(POLICY_MATRIX)) expect(text).toContain(id); for (const id of Object.keys(ARCHITECTURE_PATCHES)) expect(text).toContain(id); expect(text).toContain("不收敛"); expect(text).toContain("预览不调用模型"); });
```

- [ ] **Step 2: 验证失败**

Run: `npx --yes bun test tests/unit/organization-policy-coverage.test.mjs`
Expected: FAIL，因手册不存在。

- [ ] **Step 3: 写使用手册和界面契约**

手册逐项列出 `Task 2` 的九类任务、七种蜂群、`Task 10` 的七类补丁，并固定写明：预览不调用模型、手动覆盖不删除安全门禁、投票不是证明、共识可以不收敛、失败制品保留、待审批不得执行。

界面契约只描述当前分支可供未来页面使用的两个预览接口、运行记录接口、字段、空状态、错误状态、覆盖提示和启动确认；不得写成“页面已完成”。

- [ ] **Step 4: 运行全部验证**

```bash
npx --yes bun test tests/unit
node --import tsx --test backend/src/tests/swarm-aggregation.test.ts
node --import tsx --test backend/src/tests/intervention-approval.test.ts
npm run lint
npm run build
```

Expected: 所有新增与存量测试通过；lint 和 build 无新增错误。若存量问题阻塞，记录准确命令、错误和文件，不把本任务标记完成。

- [ ] **Step 5: 提交**

```bash
git add docs/ORGANIZATION_PLAYBOOK.md docs/ORGANIZATION_UI_CONTRACT.md README.md tests/unit/organization-policy-coverage.test.mjs
git commit -m "docs: define task-specific organization playbooks"
```

## 自查结果

- 规格覆盖：公共契约、策略、预览、制品、七种蜂群、七类补丁、科研模板、干预、持久化、文档和回归均有对应任务。
- 类型一致性：统一使用 `TaskSpec`、`OrganizationPlan`、`ExecutionRecord`、`GateResult`、`ArchitecturePatchId`；补丁 ID 与设计文档一致。
- 范围限制：当前分支无前端目录，因此只交付 `ORGANIZATION_UI_CONTRACT.md`，不创建虚称完整的页面。
- 测试边界：所有模型响应均为合成数据；真实模型执行不在离线验收内。
- 提交纪律：每个任务只暂存明确列出的文件，现有研究修改保持不动。
