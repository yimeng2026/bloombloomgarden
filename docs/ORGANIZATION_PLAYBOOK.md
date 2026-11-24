# 千界花园任务—组织方式使用手册

版本：2026-11-24。本手册对应当前分支的实际 TypeScript 实现；它描述组织能力，不证明科学结论，也不表示已经提供前端页面。

## 1. 基本原则

- **预览不调用模型**：策略读取和组织预览均为本地确定性计算。
- **特定任务使用特定组织方式**：系统先读取交付物、证据、风险和预算，再冻结方案。
- **手动覆盖可解释**：覆盖不得删除机器安全门禁或人工审批。
- **失败不伪装成功**：失败、缺证据、无效票、关键异议和不收敛均保留。
- **多数票不是证明**：数学、数值和代码结论仍需 Lean、符号计算、测试或实验。

## 2. 任务类型与默认组织方式

| 任务 ID | 场景 | 默认组织 | 必需验收 |
|---|---|---|---|
| `literature_review` | 文献与前沿调研 | `basic`＋`parallel` | 来源、去重、冲突记录 |
| `hypothesis_exploration` | 新理论与直觉探索 | `adversarial`＋`parallel` | 反例、适用范围、猜想标记 |
| `math_proof` | 数学推导与证明 | `adversarial`＋`debate` | 符号／Lean 与反例；投票不能代替证明 |
| `empirical_validation` | 数值与经验主张 | `consensus`＋`parallel` | 数据出处、复现、误差和负结果 |
| `paper_production` | 论文与长文生产 | `pipeline` | 大纲、评审、修订和终稿 |
| `repository_audit` | 仓库审计和大型开发 | `hierarchical` | 真实测试与失败清单 |
| `method_comparison` | 模型或方法比较 | `basic`＋`vote` | 同题、固定指标、真实计票与成本 |
| `external_action` | 外部写入和高风险操作 | `basic`＋`relay`＋人工批准 | 明确批准、审计和停止条件 |
| `custom` | 其他任务 | `basic`＋`relay` | 交付物与自定义证据门禁 |

## 3. 七种蜂群的实际职责

| 模式 ID | 输入与组织 | 输出与限制 |
|---|---|---|
| `basic` | 并行、接力、辩论、圆桌或显式选票 | 并行保留单成员失败；投票支持权重、弃权、法定人数、平局与无效票 |
| `stigmergy` | 后续成员接收有界摘要、未解决事项和制品引用 | 完整正文仍保留在带 SHA-256 的制品中；100 字不是唯一共享信息 |
| `hierarchical` | 组长分解，成员执行，组长读取真实成员记录后汇总 | 成员失败时只能得到不确定结果，不能凭空汇总 |
| `pipeline` | 成功制品按依赖顺序传递 | 必需成员失败后停止，不把错误文本传给下游 |
| `consensus` | 多轮讨论并收集 `UNRESOLVED:` 条目 | 输出 converged／deadlocked／inconclusive；当前群聊没有独立机器证据门禁，因此不得自动宣称收敛 |
| `adversarial` | 红队提出本次运行的异议，蓝队逐条回应 | 在证据门禁前保持不确定；不得误读其他运行的红队消息 |
| `mentor` | 导师示范和量规，学徒尝试，导师反馈 | `trainedWeights=false`；不表示发生权重训练或获得训练许可 |

## 4. 七类架构补丁

| 补丁 ID | 加强能力 | 独立门禁与边界 |
|---|---|---|
| `blackboard` | 黑板研究院：共享主张、证据、反例和制品 | 缺少制品即不确定 |
| `contract_net` | 契约市场：按能力、成本、延迟和可用性分配资源 | 缺少真实用量即不确定；不得用价格或票数证明数学 |
| `ecosystem` | 生态位：保留多样性和关键少数角色 | 少于两个实际角色不能声称多样性 |
| `lineage` | 理论谱系：不可变版本、差异、晋升和回滚 | 制品必须有有效哈希；不自动部署变异版本 |
| `federation` | 领域联邦：自治领域通过显式翻译表协作 | 无翻译表不能启用；无支持证据不能通过 |
| `dataflow` | 细胞数据流：有类型制品和受控循环 | 任一记录未成功即不确定；循环必须受预算限制 |
| `immune` | 免疫防线：隔离、审批、脱敏和失败模式 | 未解决审批或隔离状态即不确定；不承诺识别所有风险 |

推荐组合：

- TOE／CNF：`federation + lineage + blackboard + immune`，并使用红蓝对抗。
- 数学证明：`dataflow + lineage`，配合真实 Lean 或符号验证。
- 前沿扫描：`blackboard + ecosystem`，配合并行检索。
- 模型选择：`contract_net`，配合客观指标和成本限制。
- 仓库开发：`dataflow + immune`，配合层级委派和真实测试。

## 5. 最小调用方式

### 读取策略

`GET /api/research/organization-policies`

### 无模型预览

`POST /api/research/organization-preview`

```json
{
  "taskSpec": {
    "taskKind": "hypothesis_exploration",
    "objective": "核查独立 Clifford 耦合",
    "deliverables": ["来源表", "反例清单"],
    "evidenceRequirements": ["source", "numerical"],
    "risk": "low",
    "budget": { "maxModelCalls": 6 }
  },
  "overrides": {
    "architecturePatches": ["blackboard", "lineage"]
  }
}
```

响应包含冻结的 `OrganizationPlan`、理由、角色、门禁、调用范围和 `modelCalls: 0`。

### 执行群聊

现有 `/api/chat/group` 保留 `conversationId` 和 `content`。可选增加 `taskSpec` 与 `architecturePatches`；未提供时保留原手动模式。高风险方案需要显式 `approvalConfirmed: true`，否则返回 409。

执行事件新增组织方案、补丁门禁和最终 `status`。`inconclusive` 表示存在失败、缺证据或未满足门禁，不应当作完整成功。

### 读取运行记录

`GET /api/research/runs?id=<runId>`；省略 ID 时返回最近 20 条。运行与步骤记录保存冻结方案、状态、正文、制品、证据、用量和错误，不保存密钥。

## 6. 证据与停止条件

- 任一必需门禁失败、预算耗尽或用户停止时停止相关分支。
- 无效选票、重复选票、法定人数不足和平局均为不确定。
- 相同关键争议连续出现且没有新证据可判为僵局。
- 高风险任务未明确批准不得执行；待审批的干预记录不能进入执行。
- 所有科研文本必须区分机器验证、模型意见和未验证内容。
