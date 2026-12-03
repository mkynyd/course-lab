"use client";

import { formatValue } from "@/lib/chat/intelligent-ui/expression";
import type { UINode } from "@/lib/chat/intelligent-ui/catalog";
import { FigureSource } from "./teaching-content";

type Scatter = Extract<UINode, { type: "scatter" }>["props"];
type Point = { x: number | null; y: number | null; label?: string };
type Series = { label: string; points: Point[] }[];
const colors = ["var(--color-accent)", "var(--color-text-primary)", "var(--chart-2)"];

export function plotScale(useLog: boolean) {
  return {
    project: (value: number) => useLog ? Math.log10(value) : value,
    unproject: (value: number) => useLog ? 10 ** value : value,
    accepts: (value: number | null): value is number => value !== null && (!useLog || value > 0),
  };
}

export function ScatterPlot({
  label, alt, attribution, source, xLabel, yLabel, xScale, yScale, series, annotations,
}: Omit<Scatter, "series"> & { series: Series }) {
  const xs = plotScale(xScale === "log");
  const ys = plotScale(yScale === "log");
  const coordinates = series.flatMap(({ points }) => points.flatMap(({ x, y }) =>
    xs.accepts(x) && ys.accepts(y) ? [[xs.project(x), ys.project(y)]] : []));
  const xMin = Math.min(...coordinates.map(([x]) => x));
  const xMax = Math.max(...coordinates.map(([x]) => x));
  const yMin = Math.min(...coordinates.map(([, y]) => y));
  const yMax = Math.max(...coordinates.map(([, y]) => y));
  const position = (value: number, low: number, high: number) => high === low ? 0.5 : (value - low) / (high - low);
  const px = (value: number) => 88 + 450 * position(value, xMin, xMax);
  const py = (value: number) => 176 - 146 * position(value, yMin, yMax);
  const ticks = [0, 0.25, 0.5, 0.75, 1];
  return <figure className="min-w-0 space-y-2" aria-label={label}>
    <figcaption className="text-sm font-medium">{label}{source === "demo" && "（演示数据）"}</figcaption>
    {alt && <p className="text-sm text-muted-foreground">{alt}</p>}
    {coordinates.length ? <svg aria-hidden="true" viewBox="0 0 576 226" className="block h-auto w-full text-muted-foreground">
      {ticks.map((tick) => {
        const rawX = xMin + (xMax - xMin) * tick;
        const rawY = yMin + (yMax - yMin) * tick;
        return <g key={tick} fill="currentColor" fontSize="11">
          {(xMin !== xMax || tick === 0) && <>
            <line x1={px(rawX)} x2={px(rawX)} y1="30" y2="176" stroke="currentColor" opacity="0.18" />
            <text x={px(rawX)} y="194" textAnchor="middle">{formatValue(xs.unproject(rawX), 3)}</text>
          </>}
          {(yMin !== yMax || tick === 0) && <>
            <line x1="88" x2="538" y1={py(rawY)} y2={py(rawY)} stroke="currentColor" opacity="0.18" />
            <text x="81" y={py(rawY)} textAnchor="end" dominantBaseline="middle">{formatValue(ys.unproject(rawY), 3)}</text>
          </>}
        </g>;
      })}
      <text x="88" y="16" fill="currentColor" fontSize="12">{yLabel}{yScale === "log" ? "（对数）" : ""}</text>
      <text x="538" y="216" fill="currentColor" fontSize="12" textAnchor="end">{xLabel}{xScale === "log" ? "（对数）" : ""}</text>
      {series.map(({ points }, seriesIndex) => points.map(({ x, y, label }, point) => {
        if (!xs.accepts(x) || !ys.accepts(y)) return null;
        const note = annotations?.find((annotation) => annotation.series === seriesIndex && annotation.point === point)?.text ?? label;
        return <g key={`${seriesIndex}-${point}`} fill={colors[seriesIndex]}>
          <circle cx={px(xs.project(x))} cy={py(ys.project(y))} r={4 + seriesIndex} />
          {note && <text x={px(xs.project(x))} y={py(ys.project(y)) - 7} textAnchor={px(xs.project(x)) > 360 ? "end" : "start"} fontSize="11">{note.slice(0, 24)}</text>}
        </g>;
      }))}
    </svg> : <p className="text-sm text-muted-foreground">没有可绘制的数据</p>}
    <ul aria-label="数据系列" className="flex flex-wrap gap-3 text-xs">
      {series.map(({ label }, index) => <li key={index} className="flex items-center gap-1"><span aria-hidden="true"
        className="size-2 rounded-full" style={{ background: colors[index] }} />{label}</li>)}
    </ul>
    <details className="text-sm">
      <summary className="cursor-pointer">数据点</summary>
      {series.map(({ label, points }, index) => <div key={index} className="mt-2">
        <p className="font-medium">{label}</p>
        <ul className="space-y-1">
          {points.map((point, i) => <li key={i}>
            {point.label && `${point.label} · `}{xLabel} {formatValue(point.x ?? undefined)}，{yLabel} {formatValue(point.y ?? undefined)}
            {annotations?.filter(({ series, point }) => series === index && point === i).map(({ text }) => ` · ${text}`)}
          </li>)}
        </ul>
      </div>)}
    </details>
    <FigureSource attribution={attribution} />
  </figure>;
}
