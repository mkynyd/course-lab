import { expect, it } from "vitest";
import { researchDeliveryLabel } from "./delivery";

it("distinguishes a verified report, a legacy partial report and an unaudited run", () => {
  expect(researchDeliveryLabel({ reportAuditPass: true, verifierAvailable: true })).toBe("研究报告已完成");
  expect(researchDeliveryLabel(null, { body: "综合阶段未执行", qualityState: "degraded" })).toBe("已收集材料，报告未完成");
  expect(researchDeliveryLabel({ reportAuditPass: false })).toBe("已保存研究结果，核验有限");
  expect(researchDeliveryLabel(null)).toBe("核验状态未知");
});
