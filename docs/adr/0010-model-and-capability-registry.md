# 0010 Model Registry 与 Capability Registry

状态：已接受（2026-11-29）

## 决策

逻辑模型与 Deployment 分离。Registry 保存 `logicalModelId`、`providerId`、`providerModelId`、`endpointId`、`modelRevision`、能力、协议、模态、上下文、最大输出、推理档位映射、服务等级、结构化输出、工具调用、缓存、限流、价格引用、健康状态和生命周期。

用户可见模型由 `ALL_CHAT_MODELS` 和 Registry 驱动，前端不写死。标准版、经济版等同逻辑模型的 Deployment 各自保留真实版本、价格、服务等级和延迟；只有在权重与用户选择语义兼容时才自动映射。

能力必须同时依据官方文档与 LumenLab 实测，不能由模型名称推断。

## 后果

路由、预算、前端选择和能力判断共享同一配置源。未验证能力标记为未验证，不伪造档位或参数。
