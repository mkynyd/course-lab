# 0009 双生成式供应商与轻量 Adapter

状态：已被 0022 取代（2026-11-29）

## 决策

生产生成式模型只使用火山方舟和阿里云百炼。两者以 OpenAI 兼容 Responses API 为主要协议，复用现有 HTTP Transport、SSE 解析、工具执行器和 Agent Loop，不引入 Volcengine/DashScope SDK，不建立第二套协议实现。

Adapter 只承担配置与差异适配：Base URL、鉴权、Model ID、Endpoint、`reasoning.effort` 映射、`service_tier`、供应商扩展参数和错误规范化。Embedding、Reranker、Batch 使用独立轻量 Client。

旧 DeepSeek/MiniMax Adapter 保留为迁移兼容资产，不再作为生产自动路由目标。MiniMax 适配器停用并直接报配置错误。

## 后果

接入新模型优先改配置和注册表；只有真实不兼容行为才增加转换函数。业务模块不直接处理供应商鉴权、端点、计费和错误差异。
