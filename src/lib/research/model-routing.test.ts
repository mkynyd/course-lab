import { afterEach, describe, expect, it, vi } from "vitest";
import { researchModelConfiguration, resolveCommanderModel, selectResearchModel } from "./model-routing";

describe("research model routing", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("reserves the Deep Research-only model for synthesis", () => {
    expect(selectResearchModel("research.worker")).toMatchObject({ provider: "bailian", model: "qwen3.8-flash", source: "default" });
    expect(selectResearchModel("research.synthesizer")).toMatchObject({ provider: "bailian", model: "kimi-k3.1-pro", reasoningEffort: "max" });
    expect(selectResearchModel("research.claim_extractor")).toMatchObject({ provider: "bailian", model: "qwen3.8-flash", reasoningEffort: "high" });
    expect(selectResearchModel("research.visual_evaluator")).toMatchObject({ provider: "bailian", model: "qwen3.8-flash", reasoningEffort: "high" });
    expect(selectResearchModel("research.report_auditor")).toMatchObject({ provider: "bailian", model: "deepseek-flash" });
  });

  it("exposes all role assignments as structured configuration", () => {
    const configuration = researchModelConfiguration();
    expect(Object.keys(configuration)).toHaveLength(10);
    expect(configuration["research.verifier"].role).toBe("research.verifier");
    expect(configuration["research.claim_extractor"].role).toBe("research.claim_extractor");
    expect(configuration["research.visual_evaluator"].role).toBe("research.visual_evaluator");
    expect(configuration["research.source_triage"].role).toBe("research.source_triage");
    expect(configuration["research.report_architect"].role).toBe("research.report_architect");
    expect(configuration["research.report_auditor"].role).toBe("research.report_auditor");
  });

  it("allows active overrides, upgrades legacy IDs, and rejects unknown models", () => {
    vi.stubEnv("RESEARCH_MODEL_RESEARCH_WORKER", "minimax-m3.1");
    expect(selectResearchModel("research.worker")).toMatchObject({ provider: "bailian", model: "kimi-k3.1-pro", source: "environment" });
    vi.stubEnv("RESEARCH_MODEL_RESEARCH_VERIFIER", "deepseek-v4-pro");
    expect(selectResearchModel("research.verifier")).toMatchObject({ provider: "bailian", model: "kimi-k3.1-pro", source: "environment" });
    // 活跃模型是显式覆盖，按配置生效，不再被拉回研究默认。
    vi.stubEnv("RESEARCH_MODEL_RESEARCH_CLAIM_EXTRACTOR", "qwen3.8-flash");
    expect(selectResearchModel("research.claim_extractor")).toMatchObject({ provider: "bailian", model: "qwen3.8-flash", reasoningEffort: "high", source: "environment" });
    vi.stubEnv("RESEARCH_MODEL_RESEARCH_PLANNER", "unknown-model");
    expect(() => selectResearchModel("research.planner")).toThrow(
      "RESEARCH_MODEL_RESEARCH_PLANNER"
    );
  });

  it("prefers the per-run override over environment and default routing", () => {
    expect(selectResearchModel("research.worker", "qwen4-max")).toMatchObject({ provider: "bailian", model: "qwen4-max", source: "run_override" });
    vi.stubEnv("RESEARCH_MODEL_RESEARCH_WORKER", "minimax-m3.1");
    expect(selectResearchModel("research.worker", "qwen4-max")).toMatchObject({ provider: "bailian", model: "qwen4-max", source: "run_override" });
    expect(selectResearchModel("research.worker", null)).toMatchObject({ provider: "bailian", model: "kimi-k3.1-pro", source: "environment" });
  });

  it("keeps role reasoning rules under the per-run override", () => {
    expect(selectResearchModel("research.synthesizer", "qwen4-max")).toMatchObject({ model: "qwen4-max", reasoningEffort: "max" });
    expect(selectResearchModel("research.visual_evaluator", "qwen4-max")).toMatchObject({ model: "qwen4-max", reasoningEffort: "high" });
    const configuration = researchModelConfiguration("qwen4-max");
    expect(Object.values(configuration).every((selection) => selection.source === "run_override" && selection.model === "qwen4-max")).toBe(true);
    expect(configuration["research.synthesizer"].reasoningEffort).toBe("max");
  });

  it("accepts only active catalog models as commander model", () => {
    expect(resolveCommanderModel("qwen4-max")).toBe("qwen4-max");
    expect(resolveCommanderModel("deepseek-flash")).toBe("deepseek-flash");
    expect(resolveCommanderModel("kimi-k3.1-pro")).toBeNull();
    // 历史别名、未知 ID 与非字符串一律拒绝，不走 legacy 升级。
    expect(resolveCommanderModel("qwen3.7-plus")).toBeNull();
    expect(resolveCommanderModel("unknown-model")).toBeNull();
    expect(resolveCommanderModel(null)).toBeNull();
    expect(resolveCommanderModel(undefined)).toBeNull();
    expect(resolveCommanderModel(42)).toBeNull();
  });
});
