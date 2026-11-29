# 0020 Provider 改造阶段划分

状态：已接受（2026-11-29）

## 决策

P1 与 Document Intelligence 并行完成双供应商 Adapter、Registry、Pricing 基础、Usage Ledger、ModelBinding 契约、流式与结构化错误、健康检查、输出预算修复、Feature Flag、迁移兼容，以及自动/手动基础 Execution Profile 映射。P1 不实现完整动态经济调度、多 Agent 编排、预约执行、商业计费和完整 Artifact Runtime。

P2–P3 接入对象级视觉回退与专项评测、Knowledge Access、精排和覆盖台账。P4 完成动态 TaskGraph、节点级绑定、完整 Capability/Quality/Economic/Health Router、预算预留结算、跨供应商恢复、Context Handoff 和实际使用详情。P5–P6 完成 Artifact、Compute、LaTeX/PDF、独立验证和成本评测。P7 用 191 份原始 PPT 做通用端到端验收。

## 后果

验收分为基础设施验收、阶段集成验收和最终端到端验收，避免在 P1 重复 P3–P6 职责。
