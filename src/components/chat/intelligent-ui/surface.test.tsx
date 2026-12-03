import { useRef } from "react";
import { MarkdownContent } from "@/components/markdown/markdown-content";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { makeSurface, readStoredUI, readUIGroup, type UIGroup } from "@/lib/chat/intelligent-ui/catalog";
import IntelligentSurface from "./surface";

function surface(...descriptions: unknown[]) {
  const groups: UIGroup[] = [];
  for (const description of descriptions) {
    const group = readUIGroup(description, groups);
    if (!group) throw new Error("Invalid test group");
    groups.push(group);
  }
  return makeSurface("test-assistant", groups);
}

const control = {
  id: "control",
  state: [{ name: "power", kind: "number", initial: 4, min: 1, max: 10, step: 1 }],
  nodes: [
    { id: "input", type: "input", props: { label: "输入", bind: "power" } },
    { id: "reset", type: "button", props: { label: "重置", action: { kind: "reset" } } },
  ],
};
const calculator = {
  id: "results",
  nodes: [{ id: "total", type: "value", props: { label: "响应值", value: { op: "*", args: [{ ref: "power" }, 2] } } },
    { id: "ask", type: "button", props: { label: "带入追问", action: { kind: "draft", text: "解释当前值", values: [{ ref: "power" }] } } }],
};

it("steps update a shared dataset, matrix highlight and code line across groups", () => {
  render(<IntelligentSurface reportInp={false} surface={surface({
    id: "controls", state: [{ kind: "number", name: "step", initial: 0, min: 0, max: 2, step: 1 }],
    datasets: [{ name: "offset", value: { op: "+", args: [{ ref: "step" }, 1] } }],
    nodes: [{ id: "stepper", type: "steps", props: { items: ["开始", "继续", "完成"], bind: "step" } }],
  }, {
    id: "output", nodes: [
      { id: "matrix", type: "matrixCells", props: { label: "字节", cells: [[3, { ref: "offset" }, 7]],
        highlight: { op: "array", args: [0, { ref: "step" }] } } },
      { id: "snippet", type: "code", props: { label: "代码", snippets: ["one\ntwo\nthree"], line: { ref: "offset" } } },
      { id: "increment", type: "button", props: { label: "快进", action: { kind: "increment", name: "step", delta: 10 } } },
    ],
  })} />);
  expect(screen.getByText("one")).toHaveAttribute("aria-current", "step");
  fireEvent.click(screen.getByRole("button", { name: "下一步" }));
  expect(screen.getByText("two")).toHaveAttribute("aria-current", "step");
  expect(screen.getByRole("cell", { name: /2\s*（当前单元）/ })).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "快进" }));
  expect(screen.getByText("three")).toHaveAttribute("aria-current", "step");
  expect(screen.getByRole("button", { name: "下一步" })).toBeDisabled();
});

it("keeps logarithmic tick labels and table values compact at cryptographic magnitudes", async () => {
  render(<IntelligentSurface reportInp={false} surface={surface({
    id: "key_sizes", nodes: [{ id: "line", type: "line", props: {
      label: "密钥空间", unit: "个", source: "demo", yScale: "log", labels: ["56 位", "256 位"],
      series: [{ label: "候选值", values: [2 ** 56, 2 ** 256] }],
    } }],
  })} />);
  await screen.findByText("纵轴为对数，图中仅绘制正值。");
  expect(screen.getAllByText("1.16E77").length).toBeGreaterThanOrEqual(1);
  expect(screen.queryByText(/115,79/u)).not.toBeInTheDocument();
});

describe("one host renderer for unrelated chat output", () => {
  it("keeps local input and focus when a dependent group arrives", () => {
    const onDraft = vi.fn();
    const first = surface(control);
    const { rerender } = render(<IntelligentSurface surface={first} onDraft={onDraft} />);
    const input = screen.getByRole("spinbutton", { name: "输入" });
    input.focus();
    fireEvent.change(input, { target: { value: "6" } });
    const second = readUIGroup(calculator, first.groups)!;
    rerender(<IntelligentSurface surface={makeSurface(first.surfaceId, [...first.groups, second])} onDraft={onDraft} />);
    expect(document.activeElement).toBe(input);
    expect(screen.getByLabelText("响应值").textContent).toBe("12");
    fireEvent.click(screen.getByRole("button", { name: "带入追问" }));
    expect(onDraft).toHaveBeenCalledWith("解释当前值 6");
    fireEvent.click(screen.getByRole("button", { name: "重置" }));
    expect(screen.getByLabelText("响应值").textContent).toBe("8");
  });

  it("renders a comparison with a demo table and separate educational steps", () => {
    render(<IntelligentSurface surface={surface({
      id: "compare",
      nodes: [{ id: "layout", type: "compare", props: { title: "比较缓存" }, children: [
        { id: "table", type: "table", props: { label: "命中", source: "demo", columns: ["方案", "命中数"], rows: [["LRU", 6], ["FIFO", 3]] } },
        { id: "steps", type: "steps", props: { items: ["选取中点", "缩小范围", "找到目标"], current: 1 } },
      ] }],
    })} />);
    expect(screen.getByRole("table", { name: "命中 （演示数据）" })).toBeTruthy();
    expect(screen.getByText("缩小范围").getAttribute("aria-current")).toBe("step");
  });

  it("presents a changing partition with compact controls and current values", () => {
    const group = {
      id: "partition",
      state: [{ name: "phase", kind: "number", initial: 0, min: 0, max: 1, step: 1 }],
      nodes: [{ id: "allocation", type: "sequence", props: { bind: "phase", label: "内存分配", frames: [
        { segments: [{ label: "初始区间", span: 16, detail: "16 MiB" }] },
        { segments: [{ label: "第一块", span: 4, detail: "4 MiB" }, { label: "剩余区间", span: 12, detail: "12 MiB" }] },
      ] } }],
    };
    render(<IntelligentSurface surface={surface(group)} />);
    const previous = screen.getByRole("button", { name: "上一步" }) as HTMLButtonElement;
    const next = screen.getByRole("button", { name: "下一步" }) as HTMLButtonElement;
    const segments = screen.getByRole("list", { name: "当前分段" });
    expect(previous.disabled).toBe(true);
    expect(within(segments).getByText("16 MiB")).toBeTruthy();
    fireEvent.click(next);
    expect(screen.getByRole("status", { name: "步骤 2，共 2 步" }).textContent).toBe("2/2");
    expect(within(segments).getByText("12 MiB")).toBeTruthy();
    expect(next.disabled).toBe(true);
    fireEvent.click(previous);
    expect(within(segments).getByText("16 MiB")).toBeTruthy();
  });

  it("combines a chart and local state without a scenario-specific component", async () => {
    render(<IntelligentSurface surface={surface(control, {
      id: "chart",
      nodes: [{ id: "points", type: "line", props: {
        label: "实验参数敏感度", unit: "mV", source: "demo", labels: ["A", "B"],
        series: [{ label: "响应值", values: [{ ref: "power" }, { op: "*", args: [{ ref: "power" }, 2] }] }],
      } }],
    })} />);
    await waitFor(() => { expect(screen.getByRole("figure", { name: /实验参数敏感度/ })).toBeTruthy(); });
    const table = screen.getByRole("figure").querySelector("table")!;
    fireEvent.click(screen.getByText("数据表"));
    expect(within(table).getByText("8")).toBeTruthy();
    fireEvent.change(screen.getByRole("spinbutton", { name: "输入" }), { target: { value: "7" } });
    expect(within(table).getByText("14")).toBeTruthy();
  });

  it("renders a merged LumenFlow as a vertical chain", () => {
    render(<IntelligentSurface surface={surface({
      id: "flowg",
      nodes: [{ id: "f", type: "flow", props: { title: "实验闭环", nodes: [
        { id: "a", label: "收集资料" }, { id: "b", label: "运行 Agent", tone: "primary" }, { id: "c", label: "审阅结果" },
      ] } }],
    })} />);
    expect(screen.getByText("收集资料")).toBeTruthy();
    expect(screen.getByText("审阅结果")).toBeTruthy();
    const figure = screen.getByText("实验闭环").closest("figure")!;
    expect(figure.querySelector(".flex-col")).toBeTruthy();
  });

  it("renders an embedded flow with a single frame even for older long labels", () => {
    const label = "等待对方完成手头工作，随后发出结束通知，并在收到确认以后关闭连接";
    render(<IntelligentSurface surface={surface({
      id: "flowg",
      nodes: [{ id: "steps", type: "flow", props: { title: "关闭过程", nodes: [{ id: "wait", label }] } }],
    })} />);
    const figure = screen.getByText("关闭过程").closest("figure")!;
    expect(figure.classList.contains("min-w-0")).toBe(true);
    expect(figure.className).not.toContain("bg-");
    expect(screen.queryByText(/图表文字超出长度限制/)).toBeNull();
    expect(within(figure).getByText(label)).toBeTruthy();
  });

  it("replays native scenarios and switches the whole panel", () => {
    const saved = surface({
      id: "outcomes",
      nodes: [{ id: "tabs", type: "scenarios", props: { label: "提交结果", labels: ["资料齐全", "缺少附件"] }, children: [
        { id: "approved", type: "exchange", props: { participants: ["提交人", "审核员"], events: [
          { from: 1, label: "审核通过", states: [null, "已完成"] },
        ] } },
        { id: "retry", type: "stack", props: {}, children: [
          { id: "blocked", type: "exchange", props: { participants: ["提交人", "审核员"], events: [
            { from: 0, label: "提交附件", outcome: "blocked", detail: "附件缺失" },
          ] } },
          { id: "note", type: "text", props: { text: "请补交附件" } },
        ] },
      ] }],
    });
    const replay = readStoredUI(JSON.stringify(saved));
    expect(replay).toEqual(saved);
    render(<IntelligentSurface surface={replay!} />);
    const tabs = screen.getByRole("tablist", { name: "提交结果" });
    expect(within(tabs).getByRole("tab", { name: "资料齐全", selected: true })).toBeTruthy();
    expect(within(screen.getByRole("tabpanel")).getByText("已完成")).toBeTruthy();
    fireEvent.mouseDown(within(tabs).getByRole("tab", { name: "缺少附件" }), { button: 0, ctrlKey: false });
    expect(within(tabs).getByRole("tab", { name: "缺少附件", selected: true })).toBeTruthy();
    expect(within(screen.getByRole("tabpanel")).getByText("请补交附件")).toBeTruthy();
    expect(screen.getByText(/未到达/)).toBeTruthy();
    expect(screen.queryByText("审核通过")).toBeNull();
  });

  it("discards an invalid scenario but keeps valid sibling content", () => {
    const group = readUIGroup({
      id: "mixed",
      nodes: [
        { id: "cases", type: "scenarios", props: { label: "结果", labels: ["A", "B"] }, children: [
          { id: "reused", type: "text", props: { text: "有效场景" } },
          { id: "bad", type: "exchange", props: { participants: ["A", "B"], events: [{ from: 3, label: "无效发送者" }] } },
        ] },
        { id: "reused", type: "text", props: { text: "保留说明" } },
      ],
    }, []);
    expect(group?.nodes.map(({ id }) => id)).toEqual(["reused"]);
  });

  it("draws comparable bars at the supplied values, including zero", () => {
    render(<IntelligentSurface surface={surface({
      id: "schedule",
      nodes: [{ id: "time", type: "measures", props: { title: "时间安排", unit: "分钟", items: [
        { label: "准备", value: 5 }, { label: "练习", value: 10, detail: "独立完成" }, { label: "等待", value: 0 },
      ] } }],
    })} />);
    const figure = screen.getByRole("figure", { name: "时间安排" });
    const rows = within(figure).getAllByRole("listitem");
    expect(rows.map((row) => row.querySelector<HTMLElement>('[style]')?.style.width)).toEqual(["50%", "100%", "0%"]);
    expect(within(rows[1]).getByText("独立完成")).toBeTruthy();
  });

  it("anchors a validated matrix at the first matching Markdown slot", async () => {
    const matrix = {
      title: "注意力维度",
      inputs: [{ id: "q", label: "Q", rows: 4, cols: 64 }, { id: "kt", label: "Kᵀ", rows: 64, cols: 4 }],
      steps: [{ id: "scores", label: "分数", op: "multiply", args: ["q", "kt"], shape: [4, 4] }],
    };
    const group = { id: "attention", nodes: [{ id: "matrix", type: "matrix", props: matrix }] };
    const saved = surface(group, {
      id: "trailing", nodes: [{ id: "note", type: "text", props: { text: "保留在末尾" } }],
    });
    function Reply() {
      const markdown = useRef<HTMLDivElement>(null);
      return <>
        <div ref={markdown}>
          <MarkdownContent intelligentUISlots content={[
            "前面的正文", "```lumenui\nattention\n```", "后面的正文",
            "```lumenui\nattention\n```", "```lumenui\nmissing\n```",
          ].join("\n\n")} />
        </div>
        <IntelligentSurface surface={saved} anchorRoot={markdown} inlineMarkup reportInp={false} />
      </>;
    }
    const { container } = render(<Reply />);
    await waitFor(() => {
      const slots = container.querySelectorAll("[data-lumen-ui-slot]");
      expect(within(slots[0] as HTMLElement).getByRole("figure", { name: "注意力维度" })).toBeTruthy();
      expect(slots[1]).toBeEmptyDOMElement();
      expect(slots[2]).toBeEmptyDOMElement();
    });
    expect(screen.getByText("4 × 4")).toBeTruthy();
    expect(within(screen.getByRole("region", { name: "交互内容" })).getByText("保留在末尾")).toBeTruthy();
    const groupWith = (props: unknown) => ({ ...group, nodes: [{ ...group.nodes[0], props }] });
    expect(readUIGroup(groupWith({ ...matrix, steps: [{ ...matrix.steps[0], shape: [4, 64] }] }), [])).toBeNull();
    expect(readUIGroup(groupWith({
      ...matrix, inputs: [matrix.inputs[0], { ...matrix.inputs[1], rows: 32 }],
    }), [])).toBeNull();
  });

  it("checks that diagram edges link declared nodes downwards or to the right", () => {
    const stages = [[{ id: "a", label: "输入" }], [{ id: "b", label: "输出" }]];
    const diagram = (from: string, to: string) => ({
      id: "map", nodes: [{ id: "fig", type: "diagram", props: { stages, edges: [{ from, to }] } }],
    });
    expect(readUIGroup(diagram("a", "b"), [])).toBeTruthy();
    expect(readUIGroup(diagram("b", "a"), [])).toBeNull();
    expect(readUIGroup(diagram("a", "c"), [])).toBeNull();
    const lateral = diagram("a", "b");
    lateral.nodes[0].props.stages = [[...stages.flat()], [{ id: "c", label: "预测" }]];
    expect(readUIGroup(lateral, [])).toBeTruthy();
    const wide = diagram("a", "head8");
    const lanes = Array.from({ length: 8 }, (_, index) => `头 ${index + 1}`);
    Object.assign(wide.nodes[0].props, {
      lanes, stages: [stages[0], lanes.map((label, lane) => ({ id: `head${lane + 1}`, label, lane }))],
    });
    expect(readUIGroup(wide, [])).toBeTruthy();
  });

  it("runs a custom app in an opaque-origin sandbox without same-origin or network", () => {
    render(<IntelligentSurface surface={surface({
      id: "appg",
      nodes: [{ id: "a", type: "app", props: { label: "单摆", html: "<canvas id=c></canvas>", height: 300 } }],
    })} />);
    const frame = screen.getByTitle("单摆") as HTMLIFrameElement;
    expect(frame.getAttribute("sandbox")).toBe("allow-scripts");
    expect(frame.srcdoc).toContain("Content-Security-Policy");
    expect(frame.srcdoc).toContain("connect-src 'none'");
    fireEvent.click(screen.getByRole("button", { name: "显示代码" }));
    expect(screen.getByText("<canvas id=c></canvas>")).toBeTruthy();
  });
});
