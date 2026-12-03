"use client";

import { FigureText } from "./figure-text";
import { useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import type { UINode } from "@/lib/chat/intelligent-ui/catalog";

type Props<T extends UINode["type"]> = Extract<UINode, { type: T }>["props"];

export function FigureSource({ attribution }: { attribution: Props<"table">["attribution"] }) {
  if (!attribution) return null;
  return <p className="text-xs text-muted-foreground">{[
    attribution.label,
    attribution.sampleSize && `样本量 ${attribution.sampleSize}`,
    attribution.method,
  ].filter(Boolean).join(" · ")}</p>;
}

export function StepControls({ current, count, onChange }: {
  current: number; count: number; onChange(value: number): void;
}) {
  return <div className="flex items-center gap-2 text-sm">
    <Button variant="ghost" type="button" size="sm" disabled={current <= 0} onClick={() => onChange(current - 1)}>上一步</Button>
    <output aria-live="polite" className="tabular-nums">{current + 1} / {count}</output>
    <Button variant="ghost" type="button" size="sm" disabled={current >= count - 1} onClick={() => onChange(current + 1)}>下一步</Button>
  </div>;
}

export function TeachingSteps({ items, current, onChange, interactive }: Props<"steps"> & {
  current?: number; onChange?: (value: number) => void;
}) {
  const [index, setIndex] = useState(0);
  const active = current ?? (interactive ? index : undefined);
  return <div className="space-y-2">
    <ol className="space-y-1 ps-5 text-sm break-words list-decimal">
      {items.map((text, index) => (
        <li key={index} aria-current={index === active ? "step" : undefined}
          className={index === active ? "font-semibold text-foreground" : "text-muted-foreground"}><FigureText text={text} /></li>
      ))}
    </ol>
    {active !== undefined && (interactive || onChange) && items.length > 1 &&
      <StepControls count={items.length} current={active} onChange={onChange ?? setIndex} />}
  </div>;
}

export function CellMatrix({ label, alt, cells, highlight }: {
  label: string; alt?: string; cells: string[][]; highlight?: [number, number];
}) {
  return <figure className="min-w-0 space-y-2">
    <figcaption className="text-sm font-medium">{label}</figcaption>
    {alt && <p className="text-sm text-muted-foreground">{alt}</p>}
    <div className="overflow-x-auto">
      <table aria-label={label} className="border-separate [border-spacing:0.25rem] font-mono text-sm">
        <tbody>{cells.map((row, rowIndex) => (
          <tr key={rowIndex}>{row.map((value, column) => {
            const active = highlight?.[0] === rowIndex && highlight?.[1] === column;
            return <td key={column} className={`px-2 py-1 text-center ${active ? "bg-primary/15 font-semibold" : ""}`}>
              <FigureText text={value} />{active && <span className="sr-only">（当前单元）</span>}
            </td>;
          })}</tr>
        ))}</tbody>
      </table>
    </div>
  </figure>;
}

export function TeachingCode({ label, language, code, line }: {
  label: string; language?: string; code: string; line?: number;
}) {
  const lines = code.split("\n");
  return <figure className="min-w-0 space-y-2">
    <figcaption className="text-sm font-medium">{label}{language && <span className="ml-2 text-muted-foreground">{language}</span>}</figcaption>
    <pre className="max-h-80 overflow-auto rounded-lg bg-[var(--color-bg)] py-2 text-sm">
      <code>{lines.map((text, index) =>
        <span key={index} className={`block px-3 ${line === index + 1 ? "bg-primary/15" : ""}`}
          aria-current={line === index + 1 ? "step" : undefined}>{text || " "}{index < lines.length - 1 && "\n"}</span>
      )}</code>
    </pre>
  </figure>;
}

export function ResponsiveGrid({ columns, spans, children }: {
  columns: number; spans?: number[]; children?: ReactNode[];
}) {
  return <div className={`grid min-w-0 grid-cols-1 gap-4 ${columns === 2 ? "@[35rem]:grid-cols-2" : "@[35rem]:grid-cols-3"}`}>
    {children?.map((child, index) => (
      <div className={`min-w-0 ${spans?.[index] === 3 ? "@[35rem]:col-span-3" : spans?.[index] === 2 ? "@[35rem]:col-span-2" : ""}`} key={index}>
        {child}
      </div>
    ))}
  </div>;
}
