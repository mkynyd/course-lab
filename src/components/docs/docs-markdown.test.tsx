import { render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { DocsMarkdown } from "./docs-markdown";

class ResizeObserverStub {
  observe() {}
  unobserve() {}
  disconnect() {}
}

describe("DocsMarkdown", () => {
  it("replaces the smart UI demo fence with the real component", async () => {
    vi.stubGlobal("ResizeObserver", ResizeObserverStub);
    render(<DocsMarkdown content={"```smart-ui-demo\n交互示例：时钟频率与动态功耗。\n```"} />);
    await waitFor(() => {
      expect(screen.getByText("可交互示例 · CMOS 动态功耗")).toBeTruthy();
    }, { timeout: 5000 });
    expect(screen.queryByText("交互示例：时钟频率与动态功耗。")).toBeNull();
  });
});
