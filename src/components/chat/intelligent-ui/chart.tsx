"use client";

import { useId } from "react";
import type { UINode } from "@/lib/chat/intelligent-ui/catalog";
import { plotScale } from "./scatter-plot";
import { FigureSource } from "./teaching-content";

type ChartProps = Extract<UINode, { type: "line" }>["props"];

const significantDigits = new Intl.NumberFormat("zh-CN", { maximumSignificantDigits: 5 });
const scientific = new Intl.NumberFormat("zh-CN", { notation: "scientific", maximumFractionDigits: 2 });
function formatChartNumber(value: number) {
  const magnitude = Math.abs(value);
  return (magnitude >= 1e7 || (magnitude > 0 && magnitude < 1e-3) ? scientific : significantDigits).format(value);
}

const SERIES = [
  "var(--color-accent)",
  "color-mix(in oklch, var(--foreground) 70%, var(--chart-2))",
  "color-mix(in oklch, var(--foreground) 50%, var(--color-accent))",
];

type Series = { label: string; values: (number | null)[] }[];

export default function Chart({
  kind, label, unit, source, labels, series, alt, attribution, yScale, annotations,
}: {
  kind: "bar" | "line";
  label: string;
  unit: string;
  source: ChartProps["source"];
  alt?: string;
  attribution?: ChartProps["attribution"];
  yScale?: ChartProps["yScale"];
  annotations?: ChartProps["annotations"];
  labels: string[];
  series: Series;
}) {
  const caption = useId();
  const useLog = kind === "line" && yScale === "log";
  const scale = plotScale(useLog);
  const plotSeries = series.map((row) => ({ ...row, values: row.values.map((value) => scale.accepts(value) ? scale.project(value) : null) }));
  const values = plotSeries.flatMap((row) => row.values.filter((value): value is number => value !== null));
  const lower = Math.min(...(useLog ? values : [0, ...values]));
  const upper = Math.max(...(useLog ? values : [0, ...values]));

  return (
    <figure aria-labelledby={caption} className="min-w-0 space-y-2">
      <figcaption id={caption} className="text-sm font-medium">
        {label} <span className="text-muted-foreground">（{unit} · {source === "demo" ? "演示数据" : source === "cited" ? "引用数据" : "当前项目"}）</span>
      </figcaption>
      {alt && <p className="text-sm text-muted-foreground">{alt}</p>}
      {useLog && <p className="text-xs text-muted-foreground">纵轴为对数，图中仅绘制正值。</p>}
      {values.length > 0 ? (
        kind === "bar"
          ? <HorizontalBars labels={labels} series={series} lower={lower} upper={upper} />
          : <LinePlot labels={labels} series={plotSeries} lower={lower} upper={upper} tickLabel={(value) => formatChartNumber(scale.unproject(value))} annotations={annotations} />
      ) : <p className="text-sm text-muted-foreground">没有可绘制的数据</p>}
      <ul aria-label="数据系列" className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
        {series.map((row, index) => (
          <li key={index} className="inline-flex items-center gap-1.5">
            <span aria-hidden="true" className="size-2 rounded-full" style={{ backgroundColor: SERIES[index] }} />{row.label}
          </li>
        ))}
      </ul>
      <details>
        <summary className="w-fit cursor-pointer rounded-md px-1.5 py-1 text-sm text-muted-foreground outline-none hover:bg-[var(--color-interaction-hover)] focus-visible:bg-primary/15 focus-visible:text-foreground">数据表</summary>
        <div className="mt-1 max-w-full overflow-x-auto">
          <table className="w-full min-w-max text-left text-sm">
            <caption className="sr-only">{label}（{unit}）</caption>
            <thead><tr><th scope="col" className="px-2 py-1">项目</th>{series.map((row, index) => <th key={index} scope="col" className="px-2 py-1 text-right">{row.label}</th>)}</tr></thead>
            <tbody>{labels.map((text, index) => (
              <tr key={index} className="border-t border-border/60">
                <th scope="row" className="px-2 py-1 font-normal">{text}</th>
                {series.map((row, seriesIndex) => <td key={seriesIndex} className="px-2 py-1 text-right tabular-nums">{row.values[index] != null ? formatChartNumber(row.values[index]) : "不可用"}</td>)}
              </tr>
            ))}</tbody>
          </table>
        </div>
      </details>
      {annotations?.length ? <ul className="space-y-1 text-xs text-muted-foreground">
        {annotations.map(({ series: row, point, text }, index) => <li key={index}>{series[row]?.label} · {labels[point]} · {text}</li>)}
      </ul> : null}
      <FigureSource attribution={attribution} />
    </figure>
  );
}

/** Horizontal bars: categories run down the y-axis so long lists read top-to-bottom. */
function HorizontalBars({ labels, series, lower, upper }: {
  labels: string[];
  series: Series;
  lower: number;
  upper: number;
}) {
  const left = 116;
  const right = 560;
  const top = 14;
  const rowHeight = Math.max(30, series.length * 16 + 12);
  const plotBottom = top + labels.length * rowHeight;
  const height = plotBottom + 34;
  const x = (value: number) => left + (value - lower) / (upper - lower || 1) * (right - left);
  const barHeight = Math.min(16, (rowHeight - 12) / series.length);
  const zero = x(0);

  return (
    <svg aria-hidden="true" viewBox={`0 0 576 ${height}`} className="block h-auto w-full overflow-hidden text-muted-foreground">
      {[0, 1, 2, 3, 4].map((tick) => {
        const value = lower + (upper - lower) * tick / 4;
        const horizontal = x(value);
        if (lower === upper && tick > 0) return null;
        return (
          <g key={tick} stroke="currentColor">
            <line x1={horizontal} x2={horizontal} y1={top} y2={plotBottom} strokeOpacity={0.23} />
            <text x={horizontal} y={plotBottom + 20} fill="currentColor" stroke="none" textAnchor="middle" fontSize="12">{formatChartNumber(value)}</text>
          </g>
        );
      })}
      {lower < 0 && <line x1={zero} x2={zero} y1={top} y2={plotBottom} stroke="currentColor" strokeOpacity={0.5} />}
      {labels.map((text, index) => (
        <text key={index} x={left - 8} y={top + (index + 0.5) * rowHeight} textAnchor="end" dominantBaseline="middle" fill="currentColor" fontSize="13">
          {text.length > 8 ? text.slice(0, 7) + "…" : text}
        </text>
      ))}
      {series.map((row, seriesIndex) => (
        <g key={seriesIndex} fill={SERIES[seriesIndex]}>
          {row.values.map((value, index) => {
            if (value === null) return null;
            const centerY = top + (index + 0.5) * rowHeight;
            const barY = centerY + (seriesIndex - series.length / 2) * barHeight;
            return (
              <rect key={index} x={Math.min(zero, x(value))} y={barY} width={Math.max(1, Math.abs(x(value) - zero))} height={Math.max(1, barHeight - 2)} rx={2} />
            );
          })}
        </g>
      ))}
    </svg>
  );
}

/** Line plot keeps the horizontal time axis for continuous trends. */
function LinePlot({ labels, series, lower, upper, tickLabel, annotations }: {
  labels: string[];
  series: Series;
  lower: number;
  upper: number;
  tickLabel: (value: number) => string;
  annotations?: ChartProps["annotations"];
}) {
  const left = 68;
  const right = 560;
  const top = 18;
  const bottom = 188;
  const y = (value: number) => bottom - (upper === lower ? 0.5 : (value - lower) / (upper - lower)) * (bottom - top);
  const span = (right - left) / labels.length;
  const x = (index: number) => left + (index + 0.5) * span;
  const tickIndices = new Set([0, Math.floor((labels.length - 1) / 2), labels.length - 1]);

  return (
    <svg aria-hidden="true" viewBox="0 0 576 230" className="block h-auto w-full overflow-hidden text-muted-foreground">
      {[0, 1, 2, 3, 4].map((tick) => {
        const value = lower + (upper - lower) * tick / 4;
        const vertical = y(value);
        if (lower === upper && tick > 0) return null;
        return (
          <g key={tick} stroke="currentColor">
            <line x1={left} x2={right} y1={vertical} y2={vertical} strokeOpacity={0.23} />
            <text x={left - 6} y={vertical} fill="currentColor" stroke="none" textAnchor="end" dominantBaseline="middle" fontSize="12">{tickLabel(value)}</text>
          </g>
        );
      })}
      {labels.map((text, index) => tickIndices.has(index) && (
        <text key={index} x={x(index)} y={216} textAnchor="middle" fill="currentColor" fontSize="13">{text.length > 14 ? text.slice(0, 13) + "…" : text}</text>
      ))}
      {series.map((row, seriesIndex) => (
        <g key={seriesIndex} fill={SERIES[seriesIndex]} stroke={SERIES[seriesIndex]}>
          {row.values.map((value, index) => {
            if (value === null) return null;
            const previous = row.values[index - 1];
            const note = annotations?.find(({ series, point }) => series === seriesIndex && point === index)?.text;
            return (
              <g key={index}>
                {previous != null && <line x1={x(index - 1)} x2={x(index)} y1={y(previous)} y2={y(value)} strokeWidth={2} strokeDasharray={seriesIndex === 0 ? undefined : seriesIndex === 1 ? "6 3" : "2 3"} />}
                <circle cx={x(index)} cy={y(value)} r={3} stroke="none" />
                {note && <text x={x(index)} y={y(value) - 8} textAnchor={index > labels.length / 2 ? "end" : "start"} stroke="none" fontSize="11">{note.slice(0, 24)}</text>}
              </g>
            );
          })}
        </g>
      ))}
    </svg>
  );
}