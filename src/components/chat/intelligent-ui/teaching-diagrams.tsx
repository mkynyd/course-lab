"use client";

import { FigureText } from "./figure-text";
import { useId, useLayoutEffect, useRef, useState } from "react";
import type { UINode } from "@/lib/chat/intelligent-ui/catalog";
import { matrixResult, type MatrixShape } from "@/lib/chat/intelligent-ui/matrix-shapes";

type FigureProps<T extends UINode["type"]> = Extract<UINode, { type: T }>["props"];
const tones = [
  "var(--color-accent)", "#0e8498", "#a66919", "#8b56c4",
  "#168052", "#b95835", "#a94879", "#64748b",
] as const;

const roleTones = {
  neutral: "var(--color-text-secondary)",
  primary: "var(--color-accent)",
  success: "var(--color-success)",
  warning: "var(--color-warning)",
} as const;

export function StageDiagram({ title, lanes, stages, edges }: FigureProps<"diagram">) {
  const marker = useId();
  const canvas = useRef<HTMLDivElement>(null);
  const [paths, setPaths] = useState<string[]>([]);
  const columns = lanes && lanes.length <= 3 ? lanes : undefined;
  const stageDetails = stages.map((nodes) => {
    const detail = nodes[0].detail;
    return nodes.length >= 5 && detail && nodes.every((node) => node.detail === detail) ? detail : undefined;
  });
  const nodesById = new Map(stages.flatMap((nodes) => nodes.map((node, index) => [
    node.id, { label: node.label, tone: node.tone ? roleTones[node.tone] : tones[(node.lane ?? index) % tones.length] },
  ] as const)));
  const parentsById = new Map<string, string[]>();
  for (const { from, to } of edges) {
    const parents = parentsById.get(to) ?? [];
    parents.push(from);
    parentsById.set(to, parents);
  }

  useLayoutEffect(() => {
    const root = canvas.current;
    if (!root) return;
    const elements = new Map(Array.from(root.querySelectorAll<HTMLElement>("[data-stage-node]"))
      .map((node) => [node.dataset.stageNode, node]));
    const measure = () => {
      const bounds = root.getBoundingClientRect();
      const next = edges.flatMap(({ from, to }) => {
        const source = elements.get(from)?.getBoundingClientRect();
        const target = elements.get(to)?.getBoundingClientRect();
        if (!source || !target) return [];
        const sourceY = source.top + source.height / 2 - bounds.top;
        const targetY = target.top + target.height / 2 - bounds.top;
        if (source.top < target.bottom && source.bottom > target.top && source.right < target.left) {
          const start = source.right - bounds.left + 1;
          const end = target.left - bounds.left - 4;
          return [`M ${start},${sourceY} L ${end},${targetY}`];
        }
        const x1 = source.left + source.width / 2 - bounds.left;
        const x2 = target.left + target.width / 2 - bounds.left;
        const y1 = source.bottom - bounds.top + 1;
        const y2 = target.top - bounds.top - 4;
        const middle = (y1 + y2) / 2;
        return [`M ${x1},${y1} C ${x1},${middle} ${x2},${middle} ${x2},${y2}`];
      });
      setPaths((previous) => previous.length === next.length && previous.every((path, index) => path === next[index])
        ? previous : next);
    };
    const observer = new ResizeObserver(measure);
    observer.observe(root);
    elements.forEach((node) => observer.observe(node));
    measure();
    return () => observer.disconnect();
  }, [edges, stages]);

  return (
    <figure data-teaching-diagram="diagram" className="@container min-w-0 space-y-3" aria-label={title ?? "结构图"}>
      {title && <figcaption className="text-base leading-snug font-semibold [overflow-wrap:anywhere]">{title}</figcaption>}
      <div ref={canvas} className="relative grid gap-8">
        <svg className="pointer-events-none absolute inset-0 size-full text-[var(--color-text-secondary)]" aria-hidden="true">
          <defs>
            <marker id={marker} markerWidth="5" markerHeight="5" refX="4" refY="2.5" orient="auto">
              <path d="M0 0 L5 2.5 L0 5 Z" fill="currentColor" />
            </marker>
          </defs>
          {paths.map((path, index) => (
            <path key={`${edges[index].from}:${edges[index].to}`} d={path} fill="none"
              stroke="currentColor" strokeWidth="1.4"
              strokeDasharray={edges[index].style === "dashed" ? "4 3" : undefined}
              markerEnd={edges[index].style === "line" ? undefined : `url(#${marker})`} />
          ))}
        </svg>
        {columns && <div className="-mb-5 grid gap-4 @max-sm:gap-1 text-center text-xs font-semibold text-muted-foreground"
          style={{ gridTemplateColumns: `repeat(${columns.length}, minmax(0, 1fr))` }}>
          {columns.map((lane, index) => <span key={index}>{lane}</span>)}
        </div>}
        {stages.map((nodes, stage) => {
          const dense = nodes.length >= 5;
          const gridColumns = columns?.length ?? (dense ? nodes.length : undefined);
          const sharedDetail = stageDetails[stage];
          return (
            <div key={stage}
              className={gridColumns
                ? "relative grid items-stretch gap-4 @max-sm:gap-1"
                : "relative flex flex-wrap justify-center gap-2"}
              style={gridColumns ? { gridTemplateColumns: `repeat(${gridColumns}, minmax(0, 1fr))` } : undefined}>
              {nodes.map(({ id, label, detail, lane, tone }) => {
                const parents = parentsById.get(id) ?? [];
                const color = nodesById.get(id)?.tone;
                const position = columns ? { gridColumn: lane === undefined ? "1 / -1" : lane + 1 }
                  : gridColumns ? { order: lane } : { flex: nodes.length === 1 ? "0 1 16rem" : "1 1 5.5rem", order: lane };
                return (
                  <div key={id} data-stage-node={id}
                    className={dense
                      ? "grid min-w-0 content-center justify-items-center gap-0.5 rounded-lg bg-[var(--color-panel-muted)] px-1 py-2 text-center text-xs leading-snug [overflow-wrap:anywhere]"
                      : "grid min-w-0 content-center justify-items-center gap-0.5 rounded-lg bg-[var(--color-panel-muted)] px-2 py-2 text-center text-sm leading-snug [overflow-wrap:anywhere]"}
                    style={{ ...position, backgroundColor: color ? `color-mix(in oklch, ${color} ${tone === "primary" ? 17 : 10}%, var(--color-surface-solid))` : undefined }}>
                    <span className={tone === "primary" ? "text-base font-semibold" : "font-semibold"}><FigureText text={label} /></span>
                    {detail && <span className={sharedDetail ? "text-xs text-muted-foreground @max-sm:sr-only" : "text-xs text-muted-foreground"}>{detail}</span>}
                    {parents.length >= 3 && (
                      <span className="my-1 flex h-1.5 w-full max-w-36 gap-0.5" aria-hidden="true">
                        {parents.map((parent) => (
                          <span key={parent} className="flex-1 rounded-[2px]" style={{ backgroundColor: nodesById.get(parent)?.tone }} />
                        ))}
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          );
        })}
      </div>
      {[...new Set(stageDetails.filter(Boolean))].map((detail) => (
        <div key={detail} className="hidden text-xs text-muted-foreground @max-sm:block">各并行分支 · {detail}</div>
      ))}
      <ul className="space-y-1 text-xs text-muted-foreground"
        aria-label="节点连接">
        {edges.map(({ from, to, label, style }) => (
          <li key={`${from}:${to}`} className={label ? undefined : "sr-only"}>
            {nodesById.get(from)?.label} {style === "line" ? "—" : "→"} {nodesById.get(to)?.label}{label && ` · ${label}`}
          </li>
        ))}
      </ul>
    </figure>
  );
}

function MatrixTile({ name, shape: [rows, cols], tone }: { name: string; shape: MatrixShape; tone: string }) {
  const gridRows = Math.min(rows, 5);
  const gridCols = Math.min(cols, 5);
  return (
    <div className="grid min-w-[3rem] max-w-full justify-items-center gap-1 text-center">
      <span className="max-w-full text-xs font-semibold [overflow-wrap:anywhere]"><FigureText text={name} /></span>
      <div className="grid gap-0.5" aria-hidden="true" style={{
        gridTemplateColumns: `repeat(${gridCols}, 1fr)`,
        width: cols < rows ? "2rem" : rows === cols ? "2.75rem" : "3.5rem",
        height: rows < cols ? "1.5rem" : rows === cols ? "2.75rem" : "3.5rem",
      }}>
        {Array.from({ length: gridRows * gridCols }, (_, index) => (
          <span key={index} className="rounded-[2px]" style={{ backgroundColor: tone, opacity: 0.48 }} />
        ))}
      </div>
      <span className="text-xs tabular-nums text-muted-foreground">{rows} × {cols}</span>
    </div>
  );
}

const operationLabel = { multiply: "矩阵乘法", softmax: "逐行 softmax", transpose: "转置", scale: "缩放", concat: "按列拼接" };
export function MatrixDiagram({ title, inputs, steps }: FigureProps<"matrix">) {
  const shapes = new Map<string, MatrixShape>(inputs.map(({ id, rows, cols }) => [id, [rows, cols]]));
  const tiles = new Map(inputs.map(({ id, label }, index) => [id, { name: label, tone: tones[index % tones.length] }]));
  return (
    <figure data-teaching-diagram="matrix" className="min-w-0 space-y-3" aria-label={title ?? "矩阵运算图"}>
      {title && <figcaption className="text-base leading-snug font-semibold [overflow-wrap:anywhere]">{title}</figcaption>}
      <ol className="m-0 grid list-none gap-3 p-0">
        {steps.map((step, index) => {
          const shape = matrixResult(step, shapes);
          if (!shape) return null;
          const result = { name: step.label, tone: tones[(inputs.length + index) % tones.length] };
          shapes.set(step.id, shape);
          tiles.set(step.id, result);
          return (
            <li key={step.id} className="space-y-2 px-1 py-2.5 not-first:border-t not-first:border-border/50">
              <div className="text-center text-xs text-muted-foreground">
                {operationLabel[step.op]}{step.divisor !== undefined && ` ÷ ${step.divisor}`}
              </div>
              <div className="flex flex-wrap items-center justify-center gap-x-2 gap-y-2">
                {step.args.map((id, operand) => (
                  <div key={operand} className="flex items-center gap-2">
                    {operand > 0 && <span className="text-muted-foreground">{step.op === "multiply" ? "×" : "∥"}</span>}
                    <MatrixTile {...tiles.get(id)!} shape={shapes.get(id)!} />
                  </div>
                ))}
                <span aria-hidden="true" className="text-lg text-muted-foreground">→</span>
                <MatrixTile {...result} shape={shape} />
              </div>
            </li>
          );
        })}
      </ol>
    </figure>
  );
}
