# 0012 Execution Profile 与推理强度分离

状态：已接受（2026-11-29）

## 决策

自动模式滑块表达快速、均衡、深度三档 Execution Profile，控制主模型选择、规划、子任务、检索、验证、修复和预算倾向。手动模式滑块表达所选模型的 `reasoningLevel`。

两者共用视觉滑块，但状态字段独立：`selectionMode`、`executionProfile`、`reasoningLevel`、`resolvedMainModel`、`resolvedDeployment` 和 `effectiveExecutionPolicy`。

快速模式不能以减少用户要求的资料覆盖、必要验证或交付物来降低成本。模式预算与任务要求冲突时，优先提高执行效率；无法满足时暂停并请求预算调整，不能伪造完成。

## 后果

同一会话保留自动档位和各模型推理档位；切换模型恢复兼容档位。请求发出时冻结执行配置快照，运行中调整只影响下一次请求。
