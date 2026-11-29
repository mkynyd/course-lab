# Task Runtime

> 面向开发者：长任务按 DAG 节点执行，节点级冻结模型、预算与超时，崩溃可恢复。

## 图与调度

`src/lib/task-runtime/graph.ts`：

- `validateGraph` 拒绝重复 key、未知依赖与环。
- `topologicalOrder` 为 Kahn 算法；`readyNodes` 只返回依赖全部 completed 的 pending 节点。
- 节点可带 `model`、`budgetMicros`、`maxAttempts`、`timeoutMs`。

`engine.ts`：

- 并发上限 `concurrency`，每节点独立 AbortController + 超时。
- 失败未达 `maxAttempts` 回到 `pending`；达上限标 `failed`。
- 任务总预算耗尽时后续节点标 `budget_exceeded`，不超额执行。
- 取消信号向下传播，节点标 `cancelled`，任务终止。

## 模型绑定

每个节点通过 `createModelBinding` 冻结 logical model/provider/endpoint/tier/reasoning，`affinityScopeId = runId:nodeKey`；连续 Loop 内不因价格切模。

## 检查点

`prisma-store.ts` 把状态写入 `TaskGraphRun` / `TaskGraphNode`。worker 重启后 `running` 节点回到 `pending` 并记 `worker_restarted`，`completed` 节点保留；`resumeRunId` 从最后节点继续，不重跑已完成节点。

## 项目资料任务

项目 Agent 的 `artifact.compose` 为每份选定资料建立节点，再按依赖执行初稿、独立复核、构建、修订和交付。`document-generation.ts` 保存资料清单与解析版本，工作区正文保存在用户命名空间的对象存储中。检查点保留引用与可追踪的覆盖数据。小型资料集把全文放入生成上下文，大型资料集由 `corpus-plan.ts` 无遗漏地分段读取，再传入分段提要。

任务用 ToolExecution ID 关联到 Durable Execution。重启时在同一任务图继续，已完成节点、已记录用量及已构建文件可复用。模型请求前检查预算与账户额度，并在 Usage Ledger 中记录节点、模型和实际用量。
