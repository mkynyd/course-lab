# 0022 百炼单一生产供应商与任务路由

状态：已接受（2026-11-29），取代 0009

## 决策

生产 LLM 统一由阿里云百炼提供，统一走 OpenAI 兼容 Responses API；不再向用户暴露或自动路由火山方舟模型。模型配置、能力声明、可用业务场景、用户可选权限、推理参数、上下文与最大输出、Token 用量与价格集中在 `src/lib/chat/model-catalog.ts`（目录）与 `src/lib/models/registry.ts`（Deployment）、`src/lib/models/task-routing.ts`（任务路由），业务模块不得硬编码模型 ID。

活跃模型与分工：

- `deepseek-flash`（wire `deepseek-v4.1-flash-1017`）：平台默认主力，通用对话、深度思考、数学推理、编程、专业课问答、RAG 问答、LaTeX 生成与修复、学习主解与裁决。
- `qwen3.8-flash`（wire `qwen3.8-flash`）：快速响应与轻量任务，快速对话、OCR、公式识别、基础视觉、自动标题、意图识别及低成本后台任务。
- `qwen4-max`（wire `qwen4-max`）：旗舰，复杂图表、课件分析、长文档、复杂 Agent、PDF/Word/PPT 成果物生成与质量验收、学习第二解。
- `kimi-k3.1-pro`（wire `kimi-k3.1-pro`）：仅 Deep Research 工作流内部可用。`internalOnly`、`userSelectable: false`、`usageScopes: ["deep_research"]`；不出现在选择器或模型接口，用户请求参数无法指定，也不作为其他业务的降级或故障回退。
- `qwen3.8-omni-flash`：`reserved`、`enabled: false`，仅预留音视频课程理解与实时多模态。

用户选择器只提供 DeepSeek V4.1 Flash、Qwen3.8 Flash、Qwen4 Max。用户手动选择只影响主对话绑定；后台专用任务（标题、意图、压缩、索引、论文排版等）始终按任务表路由，用户选择不得覆盖。

Deep Research 独立管理模型配置、预算与执行流程，默认 Kimi，环境覆盖只接受活跃目录模型。

历史模型（deepseek-v4-pro/-vision-exp、qwen3.7-plus、qwen3.8-max、seed-evolving、seed-2.1-lite、minimax-m3/-m3.1）保留展示映射用于历史消息与账单，不再用于新请求；`MODEL_QWEN_ENABLED`、`VOLCENGINE_ENABLED` 等灰度开关已移除。

## 后果

单供应商边界清晰，路由与计价共享同一事实源；Kimi 的费用与调用范围由研究预算单独约束。接入新模型需先补官方契约与实测证据，再改目录与任务表；不得按模型名称猜测能力。
