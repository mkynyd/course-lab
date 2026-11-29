# 0014 Model Affinity

状态：已接受（2026-11-29）

## 决策

一个连续 Agent Loop 建立 ModelBinding，冻结逻辑模型、供应商、原生模型、Endpoint、版本、协议、服务等级、推理配置、供应商会话状态、亲和域和绑定版本。

运行期间不因峰谷价格、优惠或其他模型更便宜而逐轮切换。只在新的用户请求、独立子 Agent、独立 TaskNode、完成阶段、带 Checkpoint 的重新规划、已验证恢复等安全边界重新路由；且不依赖原供应商未完成工具调用或私有推理状态。

主控 Agent 连续接收不同模型的子任务结果时，保持自身绑定。`previous_response_id`、供应商 Session ID、缓存 ID 和私有 reasoning state 不跨供应商或不兼容模型复用。Workspace、Checkpoint、任务台账和规范化消息历史是恢复的真实依据。

## 后果

成本优化不能破坏执行连续性。绑定写入运行记录，切换需记录原因、前后模型、上下文重建成本和恢复结果。
