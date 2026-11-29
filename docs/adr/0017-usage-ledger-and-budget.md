# 0017 Usage Ledger 与预算控制

状态：已接受（2026-11-29）

## 决策

统一记录调用归属：用户、项目、Conversation、AgentExecution、TaskRun、TaskNode、Provider、Model、Endpoint、ServiceTier、调用角色和价格版本。记录输入、非缓存输入、缓存命中/写入、输出、reasoning、图片 Token、费用、延迟、结束原因、重试、Provider Request ID 和绑定信息。

建立任务、用户日/月、全站预算。预算不只限制 Token，也覆盖货币费用、推理调用、工具调用、并发、存储、Worker 资源和墙钟时间。并行子任务启动前预留预算，结束后按实际结算；失败和取消也可能产生费用。

预算耗尽时保存 Workspace 与 Checkpoint，保留合法中间成果，暂停未执行节点，展示明确状态，支持追加预算或调整策略后继续，不重复成功步骤，不静默降低交付标准。

## 后果

当前只做成本计量、预算闸门和管理能力，不自动扣用户余额。内部执行预算与商业计费分离。
