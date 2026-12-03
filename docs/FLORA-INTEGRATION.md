# FLORA 接入指南（bio-folding-loop）

本 PR 从 [github.com/yimeng2026/FLORA](https://github.com/yimeng2026/FLORA) 引入「语言先验 → 可微势能 → 可审计采样」闭环，仅做**追加式、不破坏现有编译**的改动。

## 本 PR 已自动完成
- `src/lib/bio-guidance.ts` —— L1 契约层（GuidancePotentialSpec / ValidationReport / RestraintAdapter 类型 + G0 门禁 `gateG0` + `BIO_CATALOG`）。**不 import 任何外部模块。**
- `src/app/api/research/bio-folding-loop/route.ts` —— 闭环编排状态机，`import type` 自 `@/lib/bio-guidance`，沿用 `confirm: true` 门禁。
- **`src/lib/tools.ts`** —— `ToolName` 追加 4 名 + 4 个转发实现（`BioDbQuery`/`BioFold`/`BioStructureAnalyze`/`BioValidate`，均 POST 到 `BIO_SERVICE_URL`）+ `TOOL_MAP` 补齐这 4 键，满足 `Record<ToolName, fn>` 穷尽性。
- **`src/lib/generated/kimi-operations.json`** —— 已用 `node scripts/generate-kimi-operations.mjs` 重新生成，收录 `research:POST:/api/research/bio-folding-loop`（risk=write）。`--check` 通过。

## 说明：catalog 与 openapi.yaml 解耦
Kimi operation catalog 由 `scripts/generate-kimi-operations.mjs` **扫描 `src/app/api/**/route.ts` 与 `backend/src/app.ts` 生成**，不读 `openapi.yaml`。因此新路由的生效仅需重跑生成器（本 PR 已做）。`openapi.yaml` 描述的是后端(:3001) REST，本端点属 Next 研究 API，未写入以免语义混淆。

## 部署
- 外部生物计算微服务：把 FLORA `engine/` 挂到 `BIO_SERVICE_URL`（默认 `http://127.0.0.1:8100`）。
- 权限：`bio-fold` / `bio-folding-loop` 为重算力写操作 → 在 `/api/kimi-control` 设 `allowWrites: true` 且 `confirm: true`。
- 预算：闭环轮次由本端点限制（`maxIterations` ≤ 5），单次粒子 `K ≤ 8`，避免无状态循环烧 GPU。

> 契约与生死点判据见 FLORA 仓库 `PREREGISTRATION.md`。TOE-SYLVA 的形式化脊柱见 FLORA `TOE/`。
