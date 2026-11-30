import { describe, expect, it } from "vitest";
import { getDefaultQuickActions, LOGIC_OVERVIEW_PROMPT } from "@/lib/quick-actions";

describe("quick actions", () => {
  it("keeps the logic overview prompt on the intelligent UI with positive examples", () => {
    const overviewAction = getDefaultQuickActions("review").find(
      (action) => action.title === "生成逻辑总览图"
    );

    expect(overviewAction?.prompt).toBe(LOGIC_OVERVIEW_PROMPT);
    expect(LOGIC_OVERVIEW_PROMPT.match(/<example>/g)).toHaveLength(2);
    expect(LOGIC_OVERVIEW_PROMPT).toContain('"type":"flow"');
    expect(LOGIC_OVERVIEW_PROMPT).toContain('"type":"group"');
    expect(LOGIC_OVERVIEW_PROMPT).toContain("不要输出 Mermaid 或 lumenflow 代码块");
  });

  it("keeps the universal project-material tasks for general projects", () => {
    const titles = getDefaultQuickActions("general").map((action) => action.title);

    expect(titles).toContain("总结要点");
    expect(titles).toContain("生成逻辑总览图");
  });
});