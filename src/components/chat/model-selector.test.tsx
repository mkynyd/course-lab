import { useState } from "react";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ModelSelector } from "@/components/chat/model-selector";

class ResizeObserverStub {
  observe() {}
  unobserve() {}
  disconnect() {}
}

describe("ModelSelector", () => {
  beforeEach(() => vi.stubGlobal("ResizeObserver", ResizeObserverStub));
  afterEach(() => vi.unstubAllGlobals());

  it("keeps the desktop picker open and reflects the selected model", async () => {
    const user = userEvent.setup();

    function Harness() {
      const [model, setModel] = useState("deepseek-flash");
      return (
        <ModelSelector
          model={model}
          onChange={setModel}
          reasoningEffort="max"
          onReasoningEffortChange={vi.fn()}
          availableModels={["deepseek-flash", "qwen3.8-flash"]}
        />
      );
    }

    render(<Harness />);
    const desktopTrigger = screen.getAllByRole("button", { name: "选择模型" })[0];
    await user.click(desktopTrigger);
    await user.click(screen.getByRole("radio", { name: /Qwen3\.8-Flash/ }));

    expect(screen.getByRole("dialog")).toBeVisible();
    expect(desktopTrigger).toHaveTextContent("Qwen3.8-Flash");
    expect(screen.getByRole("radio", { name: /Qwen3\.8-Flash/ })).toBeChecked();
    expect(screen.getByRole("slider", { name: "思考深度" })).toHaveAttribute("aria-valuetext", "最高");
  });

  it.each(["desktop", "mobile"])("lets users select a model from the default automatic mode on %s", async (viewport) => {
    const user = userEvent.setup();
    function Harness() {
      const [model, setModel] = useState("deepseek-flash");
      const [mode, setMode] = useState<"auto" | "manual">("auto");
      return (
        <ModelSelector
          model={model}
          onChange={setModel}
          selectionMode={mode}
          onSelectionModeChange={setMode}
          onReasoningEffortChange={vi.fn()}
          availableModels={["deepseek-flash", "qwen3.8-flash"]}
        />
      );
    }
    render(<Harness />);
    const desktop = viewport === "desktop";
    const trigger = screen.getAllByRole("button", { name: "选择模型" })[desktop ? 0 : 1];
    const modelRole = desktop ? "radio" : "button";
    await user.click(trigger);
    const model = screen.getByRole(modelRole, { name: /Qwen3\.8-Flash/ });
    await user.click(model);
    expect(trigger).toHaveTextContent("Qwen3.8-Flash");
    expect(model).toHaveAttribute(desktop ? "aria-checked" : "aria-pressed", "true");
    await user.click(screen.getByRole("button", { name: desktop ? /^自动/ : "自动", exact: !desktop }));
    expect(trigger).toHaveTextContent("自动 · 均衡");
    expect(model).toHaveAttribute(desktop ? "aria-checked" : "aria-pressed", "false");
  });

  it("shows the catalog-backed model detail and a three-stop reasoning slider on desktop", async () => {
    const user = userEvent.setup();
    const onReasoningEffortChange = vi.fn();
    render(
      <ModelSelector
        model="deepseek-flash"
        onChange={vi.fn()}
        reasoningEffort="max"
        onReasoningEffortChange={onReasoningEffortChange}
        availableModels={["deepseek-flash", "qwen3.8-flash"]}
      />
    );

    await user.click(screen.getAllByRole("button", { name: "选择模型" })[0]);

    expect(screen.queryByRole("term", { name: "上下文" })).not.toBeInTheDocument();
    const details = screen.getByRole("button", { name: "模型详情" });
    expect(details).toHaveAttribute("aria-expanded", "false");
    await user.click(details);
    expect(details).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByText("1M tokens")).toBeInTheDocument();
    expect(screen.getByText("最大输出")).toBeInTheDocument();
    const slider = screen.getByRole("slider", { name: "思考深度" });
    expect(slider).toHaveAttribute("aria-valuetext", "最高");
    expect(slider).toHaveAttribute("aria-valuemax", "2");

    slider.focus();
    await user.keyboard("{ArrowLeft}");
    expect(onReasoningEffortChange).toHaveBeenLastCalledWith("high");
    await user.keyboard("{Home}");
    expect(onReasoningEffortChange).toHaveBeenLastCalledWith("low");
  });

  it("provides a mobile bottom-sheet selector with touch-sized choices", async () => {
    const user = userEvent.setup();
    render(
      <ModelSelector
        model="qwen3.8-flash"
        onChange={vi.fn()}
        onReasoningEffortChange={vi.fn()}
      />
    );

    const triggers = screen.getAllByRole("button", {
      name: "选择模型",
    });
    await user.click(triggers.at(-1)!);

    expect(screen.getByRole("dialog")).toHaveTextContent("模型与思考");
    const qwenOption = screen.getByRole("button", {
      name: /Qwen3\.8-Flash/,
    });
    expect(qwenOption).toHaveTextContent("Qwen3.8-Flash");
    expect(screen.queryByText("最大输出")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "模型详情" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Close" })).toBeInTheDocument();
    expect(screen.getByRole("slider", { name: "思考深度" })).toHaveAttribute("aria-valuetext", "最高");
  });

  it("keeps model and reasoning effort independent", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    const onReasoningEffortChange = vi.fn();
    render(
      <ModelSelector
        model="deepseek-v4-pro"
        availableModels={["deepseek-flash", "qwen3.8-flash"]}
        onChange={onChange}
        reasoningEffort="max"
        onReasoningEffortChange={onReasoningEffortChange}
      />
    );

    const triggers = screen.getAllByRole("button", { name: "选择模型" });
    await user.click(triggers.at(-1)!);
    await user.click(screen.getByRole("button", { name: /Qwen3\.8-Flash/ }));

    expect(onChange).toHaveBeenCalledWith("qwen3.8-flash");
    expect(onReasoningEffortChange).not.toHaveBeenCalled();
  });
});
