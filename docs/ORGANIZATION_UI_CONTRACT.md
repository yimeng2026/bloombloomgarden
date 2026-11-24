# 组织方案界面接入契约

当前分支没有前端页面目录。本文件只定义后续界面可调用的真实 API 和状态，不表示页面已经实现。

## 1. 策略与预览

- `GET /api/research/organization-policies`：显示策略版本、任务类型、默认组织方式和门禁。
- `POST /api/research/organization-preview`：提交 `taskSpec` 与可选 `overrides.swarmMode`、`overrides.architecturePatches`。
- 预览响应中的 `modelCalls` 必须为 0；界面不得把预览标记为“已执行”。
- 推荐区域应展示推荐理由、角色、阶段、门禁、停止条件和预计调用范围。
- 手动覆盖需要显示原方案和覆盖结果；安全门禁与高风险审批不可删除。

## 2. 启动与批准

- 启动使用现有 `POST /api/chat/group`，输入 `conversationId`、`content`，可选 `taskSpec`、`architecturePatches`。
- 高风险方案未提供 `approvalConfirmed: true` 时返回 409 和 `approval_required`；界面必须先显示确认步骤。
- 旧请求不含任务描述时，仍按群组原有 `swarmMode` 与 `mode` 执行。

## 3. SSE 状态

- `start`：包含成员数、模式及冻结的 `organizationPlan`。
- `agent_reply`：真实成员回复和消息 ID。
- `agent_error`：保留成员错误，不得改写为正文。
- `vote_summary`：真实权重、法定人数、无效票与结果状态。
- `pheromone_summary`：结构化摘要、完整制品引用和未解决事项。
- `pipeline_blocked`：流水线已停止，显示已完成阶段数。
- `consensus_summary`：显示未解决异议与证据门禁状态。
- `adversarial_summary`：显示异议与回应数量，默认仍需证据验收。
- `mentor_summary`：显示尝试次数及 `trainedWeights=false`。
- `patch_gates`：逐类显示补丁通过或不确定及未解决原因。
- `done.status`：`completed` 或 `inconclusive`；后者必须显示失败和未满足门禁。

## 4. 运行记录

`GET /api/research/runs?id=<runId>` 返回运行及步骤；省略 ID 时返回最近 20 条。界面应提供空状态、加载失败、权限失败和制品缺失状态，不得用模拟记录填充真实统计。

## 5. 安全显示

不得展示 API Key、Secret、认证头或隐私制品。模型意见、机器验证和未验证主张使用不同标签；任何“共识”“最佳”或“通过”都必须能追溯到真实门禁。
