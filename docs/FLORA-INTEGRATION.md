# FLORA 接入指南（bio-folding-loop）

本 PR 从 [github.com/yimeng2026/FLORA](https://github.com/yimeng2026/FLORA) 引入「语言先验 → 可微势能 → 可审计采样」闭环，仅做**追加式、不破坏现有编译**的改动。

## 本 PR 已自动完成（新增文件，零风险）
- `src/lib/bio-guidance.ts` —— L1 契约层（GuidancePotentialSpec / ValidationReport / RestraintAdapter 类型 + G0 门禁 `gateG0` + `BIO_CATALOG`）。**不 import 任何外部模块。**
- `src/app/api/research/bio-folding-loop/route.ts` —— 闭环编排状态机，`import type` 自 `@/lib/bio-guidance`，沿用 `confirm: true` 门禁。

## 需维护者拍板的 3 处编辑（为避免破坏 `Record<ToolName,...>` 的穷尽性检查，未自动改）

1. **`src/lib/tools.ts`**：在 `ToolName` 联合类型末尾追加 4 个名字，**并同步为每个补一个实现函数 + 加入 `TOOL_MAP`**（否则 `Record<ToolName, fn>` 缺键 → `tsc` 报错）：
   ```ts
   // 联合类型追加
   | "bio-db-query" | "bio-fold" | "bio-structure-analyze" | "bio-validate";
   // 新增实现（全部转发到 BIO_SERVICE_URL，与 route.ts 一致）
   async function BioFold(params) { return post("/fold", params); }  // 需 allowWrites+confirm
   // 并在 TOOL_MAP 中补齐这 4 个键
   ```
   实现骨架见 FLORA `engine/tools-bio.ts` 与 `engine/service.py`。
2. **`openapi.yaml`**：新增 `POST /api/research/bio-folding-loop`，body 含 `objective/chains/ligands?/maxIterations?/confirm`。
3. 运行 **`node scripts/generate-kimi-operations.mjs`**，让 `garden_catalog` 自动发现该闭环能力。

## 部署
- 外部生物计算微服务：把 FLORA `engine/` 挂到 `BIO_SERVICE_URL`（默认 `http://127.0.0.1:8100`）。
- 权限：`/fold` 为重算力写操作 → 在 `/api/kimi-control` 设 `allowWrites: true` 且 `confirm: true`。
- 预算：闭环轮次由本端点限制（`maxIterations` ≤ 5），单次粒子 `K ≤ 8`，避免无状态循环烧 GPU。

> 契约与生死点判据见 FLORA 仓库 `PREREGISTRATION.md`。TOE-SYLVA 的形式化脊柱见 FLORA `TOE/`。
