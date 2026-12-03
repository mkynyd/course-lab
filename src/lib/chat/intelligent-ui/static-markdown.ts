import type { Expression, StateValue, UINode, UISurface } from "./catalog";
import { datasetReader, evaluate, formatValue } from "./expression";

const escapeText = (value: string) => value.replace(/[\\`*_{}[\]<>#+.!|]/g, "\\$&").replace(/\r?\n/g, " ");
const math = /(?<!\\)\$(?!\$)([^$|\n]+)(?<!\\)\$(?!\$)/g;
function text(value: string) {
  let output = "";
  let offset = 0;
  for (const match of value.matchAll(math)) {
    output += escapeText(value.slice(offset, match.index)) + match[0];
    offset = match.index + match[0].length;
  }
  return output + escapeText(value.slice(offset));
}
const list = (values: string[]) => values.map((value) => `- ${text(value)}`).join("\n");
const heading = (value?: string) => value ? `**${text(value)}**` : "";
const table = (columns: string[], rows: string[][]) => [
  columns.map(text), columns.map(() => "---"), ...rows.map((row) => row.map(text)),
].map((row) => `| ${row.join(" | ")} |`).join("\n");
const join = (parts: (string | undefined)[]) => parts.filter(Boolean).join("\n\n");

function figureNotes(props: {
  alt?: string; source?: string; attribution?: { label: string; sampleSize?: number; method?: string };
}) {
  const { alt, attribution, source } = props;
  const credit = attribution
    ? [attribution.label, attribution.sampleSize && `样本量 ${attribution.sampleSize}`, attribution.method].filter(Boolean).join(" · ")
    : source === "demo" ? "演示数据" : source === "project-files" ? "当前项目" : undefined;
  return join([alt && text(alt), credit && text(credit)]);
}

function renderNode(node: UINode, read: (expr: Expression) => StateValue | undefined): string {
  if (node.when !== undefined && read(node.when) !== true) return "";
  const value = (expr: Expression) => formatValue(read(expr));
  const children = () => node.children?.map((child) => renderNode(child, read)) ?? [];
  switch (node.type) {
    case "stack": case "compare": case "group": case "grid":
      return join([heading(node.props.title), ...children()]);
    case "disclosure":
      return join([heading(node.props.label), ...children()]);
    case "scenarios":
      return join([heading(node.props.label), ...children().flatMap((child, index) => [heading(node.props.labels[index]), child])]);
    case "text": return text(value(node.props.text));
    case "value": return text(`${node.props.label}：${formatValue(read(node.props.value), node.props.digits)} ${node.props.unit ?? ""}`.trim());
    case "list": return node.props.ordered
      ? node.props.items.map((item, index) => `${index + 1}. ${text(value(item))}`).join("\n")
      : list(node.props.items.map(value));
    case "steps": return node.props.items.map((item, index) => `${index + 1}. ${text(item)}`).join("\n");
    case "sequence": return join([heading(node.props.label), ...node.props.frames.map(({ note, segments }, index) =>
      join([heading(`步骤 ${index + 1}`), note && text(note),
        list(segments.map(({ label, span, detail }) => [label, String(span), detail].filter(Boolean).join(" · ")))])
    )]);
    case "flow": {
      const { title, nodes, edges, returnFlow } = node.props;
      const names = new Map(nodes.map(({ id, label }) => [id, label]));
      return join([heading(title), edges ? list(edges.map(([from, to]) => `${names.get(from)} → ${names.get(to)}`))
        : list(nodes.map(({ label }) => label)), returnFlow && text(`${returnFlow.label}：${returnFlow.text}`)]);
    }
    case "diagram": {
      const { title, stages, edges } = node.props;
      const names = new Map(stages.flat().map(({ id, label }) => [id, label]));
      return join([heading(title), ...stages.map((stage, index) =>
        join([heading(`第 ${index + 1} 层`), list(stage.map(({ label, detail }) => detail ? `${label}：${detail}` : label))])),
        list(edges.map(({ from, to, style, label }) => `${names.get(from)} ${style === "line" ? "—" : "→"} ${names.get(to)}${label ? `（${label}）` : ""}`))]);
    }
    case "exchange": {
      const { title, participants, initial, events, note } = node.props;
      return join([heading(title), initial && list(participants.flatMap((name, index) => initial[index] ? [`${name}：${initial[index]}`] : [])),
        list(events.map(({ from, label, detail, outcome, states }) => [
          `${participants[from]} ${outcome === "blocked" ? "×" : "→"} ${participants[1 - from]}：${label}`,
          detail, ...participants.flatMap((name, index) => states?.[index] ? [`${name} → ${states[index]}`] : []),
        ].filter(Boolean).join(" · "))), note && text(note)]);
    }
    case "matrix": return join([heading(node.props.title),
      list(node.props.inputs.map(({ label, rows, cols }) => `${label}（${rows} × ${cols}）`)),
      list(node.props.steps.map(({ label, shape }) => shape ? `${label}（${shape.join(" × ")}）` : label))]);
    case "matrixCells": {
      const cells = node.props.cells;
      return join([heading(node.props.label), table(["行", ...cells[0].map((_, index) => String(index + 1))],
        cells.map((row, index) => [String(index + 1), ...row.map(value)])), figureNotes(node.props)]);
    }
    case "measures": return join([heading(node.props.title),
      list(node.props.items.map((item) => [item.label, `${formatValue(read(item.value), node.props.digits)} ${node.props.unit}`, item.detail].filter(Boolean).join(" · "))),
      figureNotes(node.props)]);
    case "table": return join([heading(node.props.label), table(node.props.columns, node.props.rows.map((row) => row.map(value))), figureNotes(node.props)]);
    case "line": case "bar": {
      const { label, unit, labels, series, annotations, yScale } = node.props;
      return join([heading(`${label}（${unit}）`), yScale === "log" && node.type === "line" ? "纵轴为对数。" : undefined,
        table(["项目", ...series.map((row) => row.label)], labels.map((name, index) => [name, ...series.map((row) => value(row.values[index]))])),
        annotations && list(annotations.map(({ series: row, point, text }) => `${series[row].label} · ${labels[point]} · ${text}`)), figureNotes(node.props)]);
    }
    case "scatter": {
      const { label, xLabel, yLabel, series } = node.props;
      return join([heading(label), table(["系列", "数据点", xLabel, yLabel],
        series.flatMap((row, seriesIndex) => row.points.map(({ x, y, label }, point) => [row.label,
          node.props.annotations?.find((item) => item.series === seriesIndex && item.point === point)?.text ?? label ?? String(point + 1), value(x), value(y)]))),
        figureNotes(node.props)]);
    }
    case "code": return join([heading(node.props.label), ...node.props.snippets.map((snippet) => {
      const fence = "`".repeat(Math.max(3, ...Array.from(snippet.matchAll(/`+/g), ([match]) => match.length + 1)));
      return `${fence}\n${snippet}\n${fence}`;
    })]);
    case "app": case "input": case "slider": case "select": case "checkbox": case "button": return "";
  }
}

const anchor = /^\x60{3}lumenui\r?\n([a-zA-Z][a-zA-Z0-9_-]{0,39})\r?\n\x60{3}[ \t]*$/gm;

export function materializeIntelligentUI(markdown: string, surface: UISurface): string {
  const state = new Map<string, StateValue>();
  const datasets = new Map<string, Expression>();
  const sections = new Map(surface.groups.map((group) => {
    group.state?.forEach(({ name, initial }) => state.set(name, initial));
    group.datasets?.forEach(({ name, value }) => datasets.set(name, value));
    const read = datasetReader(datasets, (name) => state.get(name));
    const body = join([group.fallback && text(group.fallback), ...group.nodes.map((node) =>
      renderNode(node, (expression) => evaluate(expression, read)))]);
    return [group.id, body];
  }));
  const body = markdown.replace(anchor, (_, groupId: string) => {
    const section = sections.get(groupId);
    sections.delete(groupId);
    return section ?? "";
  });
  return join([body.trim(), ...sections.values()]);
}
