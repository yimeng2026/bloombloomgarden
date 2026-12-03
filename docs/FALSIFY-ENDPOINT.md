# FALSIFY-ENDPOINT —— FLORA 可证伪审计协议接入 bloombloomgarden

把 FLORA 的核心可复用资产 `analysis/falsify.py`（可证伪审计协议）移植为 TypeScript，接入编排引擎：

- `src/lib/falsify.ts` —— 自包含 TS 协议（确定性 mulberry32 PRNG，CI 可复现）。四规则：R1 最少种子、R2 匹配随机零模型 C2、R3 配对 bootstrap + BH、R4 整数 KILL 判据（对齐 FLORA `TOE/Contracts.lean` 的 `enginePass`）。
- `src/app/api/research/falsify/route.ts` —— `POST /api/research/falsify`，纯本地计算、无外部服务、无 GPU。
- `src/lib/tools.ts` —— 新增 `research-falsify` ToolName + 实现 + TOOL_MAP 注册（穷尽，tsc 安全）。
- `src/lib/generated/kimi-operations.json` —— 由 `generate-kimi-operations.mjs` 重算（463 ops，含本端点，risk=write）。

## 请求示例

```bash
curl -X POST $BASE/api/research/falsify -H 'Content-Type: application/json' -d '{
  "mode":"distance",
  "targets":[{"name":"trypsin","c1":[4.13,4.16,4.11],"c2":[4.11,4.08,4.14],"c0":[4.17,4.15,4.19]}]
}'
# -> verdict FAIL（复刻引擎层实测：约束不比随机更紧）
```

`mode:"precision"` 则喂各靶点 C1/C2 precision（残基对层），协议判 PASS。

## 为什么接这个（不是又一个引导器）

FLORA 的"语言先验引导折叠"在引擎层**已证伪**（见 FLORA docs/PILOT_RESULTS.md §4.8）。这个端点交付的是**证伪能力本身**：任何"引导有效"的结论进来，都要经多种子 + 匹配随机 + BH + KILL 判据，拦得住假阳性。这是 FLORA 经得起证伪后唯一站得住的资产。

## 安全

纯计算、只读语义、无密钥、无外部调用、无扣费。`confirm` 不适用（不改任何状态）。
