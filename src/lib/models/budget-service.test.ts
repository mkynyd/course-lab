import { describe, expect, it } from "vitest";
import { estimateRequestMicros, startOfShanghaiDay, startOfShanghaiMonth } from "./budget-service";

describe("budget calendar and estimate", () => {
  it("uses Shanghai day and month boundaries", () => {
    expect(startOfShanghaiDay(new Date("2026-11-29T16:30:00Z")).toISOString()).toBe("2026-11-29T16:00:00.000Z");
    expect(startOfShanghaiMonth(new Date("2026-11-29T16:30:00Z")).toISOString()).toBe("2026-10-31T16:00:00.000Z");
  });

  it("estimates integer cost for a known model", () => {
    const micros = estimateRequestMicros({ model: "deepseek-flash", inputText: "a".repeat(3000), maxOutputTokens: 1000, now: new Date("2026-11-28T02:00:00Z") });
    expect(micros).toBeGreaterThan(0);
    expect(estimateRequestMicros({ model: "unknown-model", inputText: "a" })).toBeNull();
  });
});
