export function researchDeliveryLabel(verification: unknown, document?: { body?: string; qualityState?: string }) {
  const audit = verification && typeof verification === "object" ? verification : {};
  if (document?.body && /综合阶段未(?:执行|完成)/.test(document.body)) return "已收集材料，报告未完成";
  if ("reportAuditPass" in audit && audit.reportAuditPass === true &&
      "verifierAvailable" in audit && audit.verifierAvailable === true) return "研究报告已完成";
  if (document?.qualityState === "degraded" || "reportAuditPass" in audit) return "已保存研究结果，核验有限";
  return "核验状态未知";
}
