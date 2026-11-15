# 几何配边工具卡与唯一博弈证明：证据登记

**日期**：2026-11-15
**用途**：数学工具接口与研究证据治理；不是新的统一理论或独立数学复核。
**固定状态**：`evidenceUpgrade=false`。

## 1. 几何配边假设：工具卡边界

花园新增结构键 `geometric_cobordism`，触发字段为 `triggers.geometricFieldTheory`。它只会在相应线索下产生候选，默认 `mathStatus=proposal`、`physicalStatus=analogy`。

卡片要求分别检查：配边与边界、局域粘合、可对偶性、观测量映射和适用范畴。其历史依据是 Grady 与 Pavlov 关于带任意几何结构的配边及完全延展函子场论的工作；不能由此推出某个具体 TOE、统一场论或粒子参数已被证明。[Grady–Pavlov 原文](kimi-cite://web?url=https%3A%2F%2Farxiv.org%2Fabs%2F2111.01095 "citation")

## 2. 唯一博弈猜想：案例边界

### 已核对的公开材料

OpenAI 的数学仓库提供《The Unique Games Theorem》及 Lean 相关说明。形式化说明所述范围包括从 binary 3SAT 到唯一游戏的确定性多项式时间归约，以及 Max-Cut 等问题的困难度推论。[OpenAI Lean 说明](kimi-cite://web?url=https%3A%2F%2Fgithub.com%2Fopenai%2Fmath%2Fblob%2Fmain%2Flean%2Fdocs%2F102.md "citation")

### 证据状态

- `claim`: OpenAI 发布 AI 生成的唯一博弈猜想证明及相关材料。
- `verificationStage`: `formalization_available`。
- `notEstablished`: 本次读取不能替代完整编译、公理依赖审计、命题忠实性检查或独立专家复核。
- `scope`: 唯一博弈与近似复杂度；不自动解决 P vs NP，也不证明任意 AI 数学成果正确。
- `trainingUse`: 只作为证据治理案例，不作为经过许可的学生训练数据。

Quanta 对相关人类研究与 AI 发布过程作了区分：Minzer、费雨缪、王硕的相关 4-to-1 成果不是完整唯一博弈猜想的同义改写；AI 稿件的自然语言、形式化范围与独立复核需要分别评价。[Quanta Magazine](kimi-cite://web?url=https%3A%2F%2Fwww.quantamagazine.org%2Fas-ai-closed-in-on-unique-games-proof-researchers-raced-to-beat-the-machines-20261007%2F "citation")

## 3. 花园使用规则

1. 把数学结构的潜在用途标为 `historical / candidate / analogy / rejected`，不混成事实。
2. 把证明的生成、形式化、编译、语义忠实性和独立复核分轨记录。
3. 不以模型自报置信度或多次投票代替证明与实验。
4. 只有实际检查返回的证据才能改变对应范围的状态；任何全局 `evidenceUpgrade` 都保持为 `false`。
