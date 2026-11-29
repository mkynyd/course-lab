# 0016 Model Pricing Registry

状态：已接受（2026-11-29）

## 决策

独立价格表按 provider、model、endpoint、service tier 和版本记录未缓存输入、缓存输入、输出、reasoning、缓存写入/存储、图片及其他模态价格；支持上下文阶梯、峰谷、Batch、Flex、折扣及叠加规则、生效区间、来源和验证时间。

内部以明确币种的最小货币单位计量，避免浮点累计误差。价格可配置、版本化、可审计。历史 Usage Record 保留原计费版本，不用新价格覆盖历史成本。

调用前按预计输入、缓存命中、reasoning、输出、模态和重试估算；调用后按供应商实际 Usage 结算。无法取得完整 Usage 时标记 estimated、partial 或 unknown，不视为零成本。

## 后果

区分刊例成本、预计折扣成本与实际结算成本。账单对账后续建设，不阻塞 P1。
