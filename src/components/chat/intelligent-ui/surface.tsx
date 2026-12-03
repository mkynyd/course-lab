"use client";

import { Tabs } from "radix-ui";
import { createPortal } from "react-dom";
import type { RefObject } from "react";
import ReactMarkdown from "react-markdown";
import remarkMath from "remark-math";
import rehypeKatex from "rehype-katex";
import { lazy, memo, Suspense, useCallback, useEffect, useLayoutEffect, useMemo, useState, useSyncExternalStore } from "react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Slider } from "@/components/ui/slider";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { Expression, StateValue, UIGroup, UINode, UISurface, Variable } from "@/lib/chat/intelligent-ui/catalog";
import { acceptsValue, stateDependencies, type Datasets } from "@/lib/chat/intelligent-ui/surface-data";
import { datasetReader, evaluate, formatValue } from "@/lib/chat/intelligent-ui/expression";
import { startChatInpReporter } from "@/lib/chat/intelligent-ui/inp-reporter";

import { MatrixDiagram, StageDiagram } from "./teaching-diagrams";
import { Sequence } from "./sequence";
import { Exchange, Measures } from "./structured-figures";
import { SandboxApp } from "./sandbox-app";
import { LumenFlowDiagram } from "@/components/markdown/lumenflow-diagram";
import { loadChart } from "./loaders";
import { CellMatrix, FigureSource, ResponsiveGrid, TeachingCode, TeachingSteps } from "./teaching-content";
import { ScatterPlot } from "./scatter-plot";
import { UIRenderBoundary } from "./render-boundary";
const Chart = lazy(loadChart);
type Variables = ReadonlyMap<string, Variable>;
type Draft = (text: string) => void;

class SurfaceState {
  private values = new Map<string, StateValue>();
  private versions = new Map<string, number>();
  private listeners = new Map<string, Set<() => void>>();

  read(name: string, variables: Variables) {
    const variable = variables.get(name);
    if (!variable) return undefined;
    const value = this.values.get(name);
    return acceptsValue(variable, value) ? value : variable.initial;
  }

  subscribe(names: ReadonlySet<string>, listener: () => void) {
    for (const name of names) {
      if (!this.listeners.has(name)) this.listeners.set(name, new Set());
      this.listeners.get(name)?.add(listener);
    }
    return () => {
      for (const name of names) {
        const set = this.listeners.get(name);
        set?.delete(listener);
        if (!set?.size) this.listeners.delete(name);
      }
    };
  }

  version(names: ReadonlySet<string>) {
    let version = 0;
    for (const name of names) version += this.versions.get(name) ?? 0;
    return version;
  }

  set(variable: Variable, value: StateValue | undefined, variables: Variables) {
    if (!acceptsValue(variable, value) || this.read(variable.name, variables) === value) return;
    this.values.set(variable.name, value);
    this.notify([variable.name]);
  }

  reset() {
    const names = [...this.values.keys()];
    this.values.clear();
    this.notify(names);
  }

  private notify(names: string[]) {
    const listeners = new Set<() => void>();
    for (const name of names) {
      this.versions.set(name, (this.versions.get(name) ?? 0) + 1);
      this.listeners.get(name)?.forEach((listener) => listeners.add(listener));
    }
    listeners.forEach((listener) => listener());
  }
}

const NumberField = memo(function NumberField({
  id, label, value, variable, onChange,
}: {
  id: string;
  label: string;
  value: number;
  variable: Extract<Variable, { kind: "number" }>;
  onChange: (value: number) => void;
}) {
  const [editing, setEditing] = useState<string | null>(null);
  return (
    <label htmlFor={id} className="flex min-w-0 flex-1 flex-col gap-1.5 text-sm">
      <span>{label}</span>
      <Input id={id} aria-describedby={editing !== null ? `${id}-error` : undefined} aria-invalid={editing !== null} type="number" min={variable.min} max={variable.max} step={variable.step}
        value={editing ?? value}
        onChange={(event) => {
          const next = event.currentTarget.valueAsNumber;
          const valid = acceptsValue(variable, next);
          setEditing(valid ? null : event.currentTarget.value);
          if (valid) onChange(next);
        }}
        onBlur={() => setEditing(null)} className="w-full min-w-0 bg-[var(--color-bg)] tabular-nums" />
      {editing !== null && <span id={`${id}-error`} className="text-xs text-muted-foreground">请输入 {variable.min} 至 {variable.max} 内的数值</span>}
    </label>
  );
});

const Node = memo(function Node({
  node, variables, datasets, state, prefix, onDraft,
}: {
  node: UINode;
  variables: Variables;
  datasets: Datasets;
  state: SurfaceState;
  prefix: string;
  onDraft?: Draft;
}) {
  const refs = useMemo(() => stateDependencies(node, datasets), [node, datasets]);
  const subscribe = useCallback((listener: () => void) => state.subscribe(refs, listener), [refs, state]);
  const getVersion = useCallback(() => state.version(refs), [refs, state]);
  useSyncExternalStore(subscribe, getVersion, getVersion);
  const read = datasetReader(datasets, (name) => state.read(name, variables));
  const evalValue = (expr: Expression) => evaluate(expr, read);
  if (node.when !== undefined && evalValue(node.when) !== true) return null;

  const children = node.children?.map((child) => <Node key={child.id} node={child} variables={variables} datasets={datasets} state={state} prefix={prefix} onDraft={onDraft} />);
  const id = `${prefix}-${node.id}`;
  switch (node.type) {
    case "grid": case "stack": case "group": case "compare": {
      const classes = node.type === "compare" ? "grid grid-cols-1 gap-5 @[35rem]:grid-cols-2" :
        node.type === "group" ? "flex flex-wrap items-start gap-4 [&>*]:min-w-0 [&>*]:basis-44" : "space-y-3";
      return (
        <div className="min-w-0 space-y-2">
          {node.props.title && <h3 className="text-base leading-snug font-semibold break-words">{node.props.title}</h3>}
          {node.type === "grid" ? <ResponsiveGrid columns={node.props.columns} spans={node.props.spans}>{children}</ResponsiveGrid> : <div className={classes}>{children}</div>}
        </div>
      );
    }
    case "scenarios": {
      if (!node.children?.length) return null;
      return (
        <Tabs.Root defaultValue={node.children[0].id} className="min-w-0 space-y-4">
          <Tabs.List aria-label={node.props.label} className="flex flex-wrap gap-1 border-b border-border/50 pb-2">
            {node.children.map((child, index) => (
              <Tabs.Trigger key={child.id} value={child.id}
                className="min-h-11 min-w-0 cursor-pointer rounded-full px-3 py-1.5 text-left text-sm font-medium break-words text-muted-foreground outline-none hover:bg-[var(--color-interaction-hover)] data-[state=active]:bg-[var(--color-accent-soft)] data-[state=active]:text-foreground focus-visible:underline focus-visible:underline-offset-4">
                {node.props.labels[index]}
              </Tabs.Trigger>
            ))}
          </Tabs.List>
          {node.children.map((child, index) => (
            <Tabs.Content key={child.id} value={child.id} className="min-w-0 focus-visible:outline-offset-4">
              {children?.[index]}
            </Tabs.Content>
          ))}
        </Tabs.Root>
      );
    }
    case "exchange": return <Exchange {...node.props} />;
    case "measures": return <Measures {...node.props} items={node.props.items.map((item) => {
      const value = evalValue(item.value);
      return { ...item, value: typeof value === "number" && value >= 0 ? value : null };
    })} />;
    case "disclosure": return (
      <details className="min-w-0">
        <summary className="w-fit cursor-pointer rounded-md px-1.5 py-1 text-sm font-medium break-words outline-none hover:bg-[var(--color-interaction-hover)] focus-visible:bg-primary/15">{node.props.label}</summary>
        <div className="mt-2 space-y-3">{children}</div>
      </details>
    );
    case "text": return (
      <div className="text-sm leading-relaxed break-words [&_ol]:list-decimal [&_ul]:list-disc [&_li]:ms-5 [&_code]:rounded [&_code]:bg-[var(--color-panel-muted)] [&_code]:px-1">
        <ReactMarkdown remarkPlugins={[remarkMath]} rehypePlugins={[rehypeKatex]} disallowedElements={["a", "img", "table", "input"]} skipHtml unwrapDisallowed>{formatValue(evalValue(node.props.text))}</ReactMarkdown>
      </div>
    );
    case "value": return (
      <div className="min-w-0 space-y-0.5 break-words">
        <div className="text-sm text-muted-foreground">{node.props.label}</div>
        <output aria-label={node.props.label} className="text-lg font-semibold tabular-nums">
          {formatValue(evalValue(node.props.value), node.props.digits)}
          {node.props.unit && <span className="ms-1 text-xs font-normal text-muted-foreground">{node.props.unit}</span>}
        </output>
      </div>
    );
    case "list": {
      if (!node.props.items.length) return <p className="text-sm text-muted-foreground">没有可显示的条目</p>;
      const List = node.props.ordered ? "ol" : "ul";
      return (
        <List className={`space-y-1 ps-5 text-sm break-words ${node.props.ordered ? "list-decimal" : "list-disc"}`}>
          {node.props.items.map((value, index) => <li key={index}>{formatValue(evalValue(value))}</li>)}
        </List>
      );
    }
    case "sequence": {
      const variable = node.props.bind ? variables.get(node.props.bind) : undefined;
      if (!variable) return <Sequence id={id} {...node.props} />;
      if (variable.kind !== "number") return null;
      const index = read(variable.name);
      const current = typeof index === "number" && Number.isInteger(index) ? index : variable.initial;
      return <Sequence id={id} {...node.props} current={current}
        onChange={(next) => state.set(variable, next, variables)} />;
    }
    case "steps": {
      const variable = node.props.bind ? variables.get(node.props.bind) : undefined;
      const current = variable ? read(variable.name) : node.props.current === undefined ? undefined : evalValue(node.props.current);
      return <TeachingSteps items={node.props.items} current={typeof current === "number" ? current : undefined}
        interactive={node.props.interactive} onChange={variable ? (value) => state.set(variable, value, variables) : undefined} />;
    }
    case "matrixCells": {
      const selected = node.props.highlight === undefined ? undefined : evalValue(node.props.highlight);
      const highlight = Array.isArray(selected) && selected.length === 2 && selected.every((value) => typeof value === "number")
        ? selected as [number, number] : undefined;
      return <CellMatrix label={node.props.label} alt={node.props.alt} highlight={highlight}
        cells={node.props.cells.map((row) => row.map((value) => formatValue(evalValue(value))))} />;
    }
    case "code": {
      const index = node.props.current === undefined ? 0 : evalValue(node.props.current);
      const line = node.props.line === undefined ? undefined : evalValue(node.props.line);
      const code = typeof index === "number" && Number.isInteger(index) ? node.props.snippets[index] : undefined;
      return code !== undefined ? <TeachingCode label={node.props.label} language={node.props.language}
        code={code} line={typeof line === "number" ? line : undefined} /> : <p className="text-sm text-muted-foreground">没有可显示的代码片段</p>;
    }
    case "scatter": return <ScatterPlot {...node.props} series={node.props.series.map(({ label, points }) => ({
      label, points: points.map((point) => {
        const x = evalValue(point.x);
        const y = evalValue(point.y);
        return { label: point.label, x: typeof x === "number" ? x : null, y: typeof y === "number" ? y : null };
      }),
    }))} />;
    case "table": return (
      <div className="min-w-0 max-w-full overflow-x-auto">
        <table className="w-full min-w-max text-left text-sm">
          <caption className="mb-2 text-left font-medium">{node.props.label} <span className="text-muted-foreground">（{node.props.source === "demo" ? "演示数据" : node.props.source === "cited" ? "引用数据" : "当前项目"}）</span></caption>
          <thead><tr>{node.props.columns.map((name, index) => <th key={index} scope="col" className="max-w-48 px-2 py-1.5 break-words">{name}</th>)}</tr></thead>
          <tbody>{node.props.rows.length ? node.props.rows.map((row, rowIndex) => (
            <tr key={rowIndex} className="border-t border-border/60">
              {row.map((value, index) => <td key={index} className="max-w-48 px-2 py-1.5 break-words tabular-nums">{formatValue(evalValue(value))}</td>)}
            </tr>
          )) : <tr><td colSpan={node.props.columns.length} className="px-2 py-1.5 text-muted-foreground">没有可显示的数据</td></tr>}</tbody>
        </table>
        {node.props.alt && <p className="text-sm text-muted-foreground">{node.props.alt}</p>}
        <FigureSource attribution={node.props.attribution} />
      </div>
    );
    case "bar": case "line": return (
      <UIRenderBoundary fallback={<p className="text-sm text-muted-foreground">图表暂时无法加载</p>}>
        <Suspense fallback={<p className="text-sm text-muted-foreground" role="status">正在加载图表…</p>}>
          <Chart kind={node.type} label={node.props.label} unit={node.props.unit} source={node.props.source} labels={node.props.labels}
          alt={node.props.alt} attribution={node.props.attribution} yScale={node.props.yScale} annotations={node.props.annotations}
          series={node.props.series.map(({ label, values }) => ({ label, values: values.map((expr) => {
            const result = evalValue(expr);
            return typeof result === "number" ? result : null;
          }) }))} />
        </Suspense>
      </UIRenderBoundary>
    );
    case "flow": {
      const { title, nodes, edges, returnFlow } = node.props;
      const chain = edges ?? nodes.slice(1).map((next, index) => [nodes[index].id, next.id] as [string, string]);
      const code = JSON.stringify({ version: 1, title, nodes, edges: chain, returnFlow });
      return <LumenFlowDiagram code={code} embedded />;
    }
    case "diagram": return <StageDiagram {...node.props} />;
    case "matrix": return <MatrixDiagram {...node.props} />;
    case "app": return (
      <SandboxApp id={id} label={node.props.label} html={node.props.html} height={node.props.height} onDraft={onDraft} />
    );
    case "input": case "slider": {
      const variable = variables.get(node.props.bind);
      if (variable?.kind !== "number") return null;
      const value = read(variable.name) as number;
      const change = (value: number) => state.set(variable, value, variables);
      if (node.type === "input") return <NumberField id={id} label={node.props.label} value={value} variable={variable} onChange={change} />;
      return (
        <div className="min-w-0 flex-1 space-y-2">
          <div className="flex justify-between gap-2 text-sm break-words"><span id={id}>{node.props.label}</span><span className="tabular-nums">{formatValue(value)}</span></div>
          <Slider thumbLabelledBy={id} value={[value]} min={variable.min} max={variable.max} step={variable.step} onValueChange={([next]) => change(next)} className="min-h-6" />
        </div>
      );
    }
    case "select": {
      const variable = variables.get(node.props.bind);
      if (variable?.kind !== "choice") return null;
      return (
        <div className="min-w-0 flex-1 space-y-1.5">
          <label htmlFor={id} className="text-sm break-words">{node.props.label}</label>
          <Select value={read(variable.name) as string} onValueChange={(value) => state.set(variable, value, variables)}>
            <SelectTrigger id={id} className="w-full min-w-0 focus-visible:bg-primary/15 dark:focus-visible:bg-primary/15"><SelectValue /></SelectTrigger>
            <SelectContent>{variable.options.map((option) => <SelectItem key={option.value} value={option.value}>{option.label}</SelectItem>)}</SelectContent>
          </Select>
        </div>
      );
    }
    case "checkbox": {
      const variable = variables.get(node.props.bind);
      if (variable?.kind !== "boolean") return null;
      return (
        <label htmlFor={id} className="inline-flex w-fit items-center gap-2 py-1 text-sm break-words">
          <Checkbox id={id} checked={read(variable.name) === true} onCheckedChange={(value) => state.set(variable, value, variables)} />
          {node.props.label}
        </label>
      );
    }
    case "button": {
      const { action, label, disabled } = node.props;
      const activate = () => {
        if (action.kind === "reset") state.reset();
        if (action.kind === "set") {
          const variable = variables.get(action.name);
          if (variable) state.set(variable, evalValue(action.value), variables);
        }
        if (action.kind === "increment") {
          const variable = variables.get(action.name);
          const value = read(action.name);
          if (variable?.kind === "number" && typeof value === "number") {
            const next = Math.min(variable.max, Math.max(variable.min, value + (action.delta ?? variable.step)));
            state.set(variable, next, variables);
          }
        }
        if (action.kind === "draft") {
          const values = action.values?.map((value) => formatValue(evalValue(value))) ?? [];
          onDraft?.([action.text, ...values].join(" ").slice(0, 900));
        }
      };
      return (
        <Button type="button" variant="ghost" size="sm" onClick={activate}
          className="h-auto min-h-9 w-fit min-w-0 justify-start px-2.5 py-1.5 text-left break-words whitespace-normal border-0 shadow-none outline-none ring-0 focus-visible:bg-primary/15 focus-visible:ring-0"
          disabled={(disabled !== undefined && evalValue(disabled) !== false) || (action.kind === "draft" && !onDraft)}>
          {label}
        </Button>
      );
    }
  }
});

const Group = memo(function Group({
  group, variables, datasets, state, prefix, onDraft,
}: {
  group: UIGroup; variables: Variables; datasets: Datasets; state: SurfaceState; prefix: string; onDraft?: Draft;
}) {
  return group.nodes.map((node) => <Node key={node.id} node={node} variables={variables} datasets={datasets} state={state} prefix={prefix} onDraft={onDraft} />);
}, (previous, next) => previous.group === next.group && previous.state === next.state &&
  previous.prefix === next.prefix && previous.onDraft === next.onDraft);

export default memo(function IntelligentSurface({
  surface, onDraft, reportInp = true, anchorRoot, inlineMarkup,
}: { surface: UISurface; onDraft?: Draft; reportInp?: boolean; anchorRoot?: RefObject<HTMLDivElement | null>; inlineMarkup?: boolean }) {
  useEffect(() => {
    if (reportInp) startChatInpReporter();
  }, [reportInp]);
  const [state] = useState(() => new SurfaceState());
  const [slots, setSlots] = useState<Map<string, HTMLElement> | null>(null);
  useLayoutEffect(() => {
    const root = anchorRoot?.current;
    if (!root || inlineMarkup === false) return;
    const updateSlots = () => {
      const next = new Map<string, HTMLElement>();
      for (const element of root.querySelectorAll<HTMLElement>("[data-lumen-ui-slot]")) {
        // A duplicate anchor renders its group only at the first occurrence.
        const id = element.dataset.lumenUiSlot;
        if (id && !next.has(id)) next.set(id, element);
      }
      setSlots((previous) => previous?.size === next.size && [...next].every(([id, element]) => previous.get(id) === element)
        ? previous : next);
    };
    const observer = new MutationObserver(updateSlots);
    observer.observe(root, { childList: true, subtree: true, attributes: true, attributeFilter: ["data-lumen-ui-slot"] });
    updateSlots();
    return () => observer.disconnect();
  }, [anchorRoot, inlineMarkup]);
  const groups = useMemo(() => {
    const variables = new Map<string, Variable>();
    const datasets = new Map<string, Expression>();
    return surface.groups.map((group) => {
      group.state?.forEach((variable) => variables.set(variable.name, variable));
      group.datasets?.forEach(({ name, value }) => datasets.set(name, value));
      return { group, variables: new Map(variables), datasets: new Map(datasets) };
    });
  }, [surface.groups]);

  if (inlineMarkup && !slots) return null;
  const frame = "@container min-w-0 max-w-full space-y-4 rounded-xl bg-[var(--color-surface)] px-3.5 py-4 sm:px-5 sm:py-5";
  const inline = [];
  const trailing = [];
  for (const { group, variables, datasets } of groups) {
    const body = <Group key={group.id} group={group} variables={variables} datasets={datasets} state={state} prefix={surface.surfaceId} onDraft={onDraft} />;
    const slot = inlineMarkup === false ? undefined : slots?.get(group.id);
    if (slot) {
      inline.push(createPortal(
        <section data-intelligent-ui aria-label={group.fallback ?? "图示与交互"} className={`my-4 ${frame}`}>{body}</section>,
        slot,
        group.id,
      ));
    } else {
      trailing.push(body);
    }
  }
  return (
    <>
      {inline}
      {trailing.length > 0 && (
        <section data-intelligent-ui aria-label="交互内容" className={anchorRoot ? `mt-3 ${frame}` : frame}>
          {trailing}
        </section>
      )}
    </>
  );
});
