import "server-only";
import { z } from "zod";
import { matrixResult } from "./matrix-shapes";
import {
  acceptsValue, expressionRefs, makeSurface, nodeRefs, withinBudget,
  MAX_GROUP_BYTES, MAX_GROUPS, MAX_SNAPSHOT_BYTES, UI_CATALOG_VERSION, UI_SCHEMA_VERSION,
  type UIGroup, type UISurface,
} from "./surface-data";
export { makeSurface } from "./surface-data";
export type { UIGroup, UISurface } from "./surface-data";

const MAX_NODES = 64;
const MAX_NODE_DEPTH = 6;
const MAX_TABLE_COLUMNS = 6;
const encoder = new TextEncoder();

const identifier = z.string().regex(/^[a-zA-Z][a-zA-Z0-9_-]{0,39}$/).refine(
  (value) => value !== "constructor" && value !== "prototype",
);
const label = z.string().trim().min(1).max(100);
const number = z.number().min(-1e12).max(1e12);
const scalar = z.union([z.number().min(-1e100).max(1e100), z.boolean(), z.string().max(300)]);
export type Scalar = z.infer<typeof scalar>;
export type StateValue = Scalar | Scalar[];

const ref = z.strictObject({ ref: identifier });
const unary = ["not", "round", "floor", "ceil", "log2", "log10", "pow2"] as const;
const associative = ["+", "*", "min", "max"] as const;
const binary = ["-", "/", "=", "!=", "<", "<=", ">", ">=", "and", "or", "at", "fixed"] as const;
export type Expression =
  | Scalar
  | Scalar[]
  | z.infer<typeof ref>
  | { op: (typeof unary)[number]; args: [Expression] }
  | { op: (typeof binary)[number]; args: [Expression, Expression] }
  | { op: (typeof associative)[number]; args: Expression[] }
  | { op: "array" | "concat"; args: Expression[] }
  | { op: "if"; args: [Expression, Expression, Expression] };
const expression: z.ZodType<Expression> = z.lazy(() => z.union([
  scalar,
  z.array(scalar).max(30),
  ref,
  z.discriminatedUnion("op", [
    z.strictObject({ op: z.enum(unary), args: z.tuple([expression]) }),
    z.strictObject({ op: z.enum(binary), args: z.tuple([expression, expression]) }),
    z.strictObject({ op: z.enum(associative), args: z.array(expression).min(2).max(6) }),
    z.strictObject({ op: z.enum(["array", "concat"]), args: z.array(expression).min(1).max(30) }),
    z.strictObject({ op: z.literal("if"), args: z.tuple([expression, expression, expression]) }),
  ]),
]));

const variable = z.discriminatedUnion("kind", [
  z.strictObject({ name: identifier, kind: z.literal("number"), initial: number, min: number, max: number, step: number.positive() }),
  z.strictObject({ name: identifier, kind: z.literal("boolean"), initial: z.boolean() }),
  z.strictObject({ name: identifier, kind: z.literal("choice"), initial: identifier, options: z.array(z.strictObject({ value: identifier, label })).min(1).max(12) }),
  z.strictObject({ name: identifier, kind: z.literal("list"), initial: z.array(scalar).max(30) }),
]).superRefine((value, context) => {
  if (value.kind === "number" && (
    value.min >= value.max || !acceptsValue(value, value.initial) ||
    value.step > value.max - value.min || Math.ceil((value.max - value.min) / value.step) > 1_000_000
  )) {
    context.addIssue({ code: "custom", message: "Invalid numeric bounds" });
  }
  if (value.kind === "choice" && (!acceptsValue(value, value.initial) ||
      new Set(value.options.map(({ value }) => value)).size !== value.options.length)) {
    context.addIssue({ code: "custom", message: "Invalid choices" });
  }
});
export type Variable = z.infer<typeof variable>;

const action = () => z.discriminatedUnion("kind", [
  z.strictObject({ kind: z.literal("set"), name: identifier, value: expression }),
  z.strictObject({ kind: z.literal("increment"), name: identifier, delta: number.optional() }),
  z.strictObject({ kind: z.literal("reset") }),
  z.strictObject({ kind: z.literal("draft"), text: label, values: z.array(expression).max(4).optional() }),
]);

const sequence = () => z.strictObject({
  label,
  bind: identifier.optional(),
  frames: z.array(z.strictObject({
    segments: z.array(z.strictObject({
      label, span: number.positive(), detail: label.optional(),
    })).min(1).max(12),
    note: label.optional(),
  })).min(2).max(12),
});

const dataSource = z.enum(["demo", "project-files", "cited"]);
const figureMetadata = {
  attribution: z.strictObject({ label, sampleSize: z.number().int().positive().max(1e12).optional(), method: label.optional() }).optional(),
  alt: z.string().trim().min(1).max(300).optional(),
};
const scale = z.enum(["linear", "log"]);
const annotation = z.strictObject({ series: z.number().int().min(0).max(2), point: z.number().int().min(0).max(23), text: label });
const annotations = z.array(annotation).max(6).optional();
const scaleInstructions = 'log 轴只绘制正值。标注用 annotations:[{series,point,text}]，索引从 0 开始';
const attributionInstructions = '真实数据用 source:"cited", attribution:{label,sampleSize?,method?}；示例用 source:"demo"。alt 可补充读图结论';
const digits = z.number().int().min(0).max(10);
const table = () => z.strictObject({
  label, source: dataSource, ...figureMetadata, columns: z.array(label).min(1).max(MAX_TABLE_COLUMNS),
  rows: z.array(z.array(expression).min(1).max(MAX_TABLE_COLUMNS)).max(30),
}).refine(({ columns, rows }) => rows.every((row) => row.length === columns.length), { path: ["rows"], message: "Each row must match the column count" })
  .refine((value) => value.source !== "cited" || Boolean(value.attribution), { path: ["attribution"], message: "Required for cited data" });
const chart = () => z.strictObject({
  label, unit: label, source: dataSource, ...figureMetadata, yScale: scale.optional(), annotations, labels: z.array(label).min(1).max(24),
  series: z.array(z.strictObject({ label, values: z.array(expression).max(24) })).min(1).max(3),
}).superRefine((value, ctx) => {
  value.series.forEach(({ values }, index) => {
    if (values.length !== value.labels.length) ctx.addIssue({ code: "custom", path: ["series", index, "values"], message: "Must match labels length" });
  });
  if (value.source === "cited" && !value.attribution) ctx.addIssue({ code: "custom", path: ["attribution"], message: "Required for cited data" });
  value.annotations?.forEach(({ series, point }, index) => {
    if (series >= value.series.length || point >= value.labels.length) ctx.addIssue({ code: "custom", path: ["annotations", index], message: "Point must exist in the named series" });
  });
});
const scatter = () => z.strictObject({
  label, source: dataSource, ...figureMetadata, xLabel: label, yLabel: label, xScale: scale.optional(), yScale: scale.optional(), annotations,
  series: z.array(z.strictObject({
    label, points: z.array(z.strictObject({ x: expression, y: expression, label: label.optional() })).min(1).max(24),
  })).min(1).max(3),
}).superRefine((value, ctx) => {
  if (value.source === "cited" && !value.attribution) ctx.addIssue({ code: "custom", path: ["attribution"], message: "Required for cited data" });
  value.annotations?.forEach(({ series, point }, index) => {
    if (point >= (value.series[series]?.points.length ?? 0)) ctx.addIssue({ code: "custom", path: ["annotations", index], message: "Point must exist in the named series" });
  });
});
const matrixCells = () => z.strictObject({
  label, alt: figureMetadata.alt,
  cells: z.array(z.array(expression).min(1).max(8)).min(1).max(8),
  highlight: expression.optional(),
}).refine(({ cells }) => cells.every((row) => row.length === cells[0].length), { path: ["cells"], message: "Use a rectangular matrix" });
const code = () => z.strictObject({
  label, language: label.optional(), snippets: z.array(z.string().min(1).max(3500)).min(1).max(6),
  current: expression.optional(), line: expression.optional(),
});
const steps = () => z.strictObject({
  items: z.array(label).min(1).max(20), current: expression.optional(), bind: identifier.optional(),
  interactive: z.boolean().optional(),
}).refine(({ bind, current, interactive }) => current === undefined || (bind === undefined && !interactive), { path: ["current"], message: "Use current for display-only steps or bind/interactive for navigation" });

// Vertical flow chain (merged LumenFlow). edges optional: renderer derives the
// sequential chain when omitted, so the model only has to list nodes in order.
const flow = () => z.strictObject({
  title: label.optional(),
  nodes: z.array(z.strictObject({
    id: identifier, label, tone: z.enum(["default", "primary"]).optional(),
  })).min(1).max(12),
  edges: z.array(z.tuple([identifier, identifier])).max(16).optional(),
  returnFlow: z.strictObject({
    label: z.string().trim().min(1).max(32), text: z.string().trim().min(1).max(160),
  }).optional(),
}).superRefine(({ nodes, edges }, ctx) => {
  const ids = new Set(nodes.map(({ id }) => id));
  if (ids.size !== nodes.length) ctx.addIssue({ code: "custom", path: ["nodes"], message: "Flow node IDs must be unique" });
  edges?.forEach(([from, to], index) => {
    [from, to].forEach((id, endpoint) => {
      if (!ids.has(id)) ctx.addIssue({ code: "custom", path: ["edges", index, endpoint], message: "Reference a declared flow node ID" });
    });
  });
});

const exchange = () => z.strictObject({
  title: label.optional(), participants: z.tuple([label, label]),
  initial: z.tuple([label.nullable(), label.nullable()]).optional(),
  events: z.array(z.strictObject({
    from: z.union([z.literal(0), z.literal(1)]), label, detail: label.optional(),
    outcome: z.enum(["delivered", "blocked"]).optional(),
    states: z.tuple([label.nullable(), label.nullable()]).optional(),
  })).min(1).max(10),
  note: label.optional(),
});

const measures = () => z.strictObject({
  title: label.optional(), unit: label, digits: digits.optional(), ...figureMetadata,
  items: z.array(z.strictObject({ label, value: expression, detail: label.optional() })).min(2).max(12),
});

const diagram = () => z.strictObject({
  title: label.optional(),
  lanes: z.array(label).min(2).max(8).optional(),
  stages: z.array(z.array(z.strictObject({
    id: identifier, label, detail: label.optional(),
    tone: z.enum(["neutral", "primary", "success", "warning"]).optional(),
    lane: z.number().int().min(0).max(7).optional(),
  })).min(1).max(8)).min(2).max(8),
  edges: z.array(z.strictObject({
    from: identifier, to: identifier, label: label.optional(),
    style: z.enum(["arrow", "line", "dashed"]).optional(),
  })).min(1).max(36),
}).superRefine(({ lanes, stages, edges }, ctx) => {
  const positions = new Map<string, { stage: number; order: number }>();
  const issue = (message: string, path: PropertyKey[] = []) => ctx.addIssue({ code: "custom", message, path });
  stages.forEach((nodes, stage) => {
    const occupied = new Set<number>();
    for (const [order, { id, lane }] of nodes.entries()) {
      if (positions.has(id)) issue("Duplicate diagram node ID", ["stages", stage, order, "id"]);
      positions.set(id, { stage, order: lane ?? order });
      if (lanes && lane !== undefined) {
        if (lane >= lanes.length || occupied.has(lane)) issue("Lane must exist and be unique on this stage", ["stages", stage, order, "lane"]);
        occupied.add(lane);
      }
    }
    if (lanes && nodes.length > 1 && nodes.some(({ lane }) => lane === undefined)) {
      issue("Parallel nodes need lanes", ["stages", stage]);
    }
  });
  const pairs = new Set<string>();
  for (const [index, { from, to }] of edges.entries()) {
    const pair = `${from}:${to}`;
    const source = positions.get(from);
    const target = positions.get(to);
    if (!source || !target || source.stage > target.stage || pairs.has(pair) ||
        (source.stage === target.stage && source.order >= target.order)) {
      const field = !source ? "from" : !target ? "to" : undefined;
      issue(field ? "Reference a declared stage node ID" : "Edge must be unique and point down or right", field ? ["edges", index, field] : ["edges", index]);
    }
    pairs.add(pair);
  }
});

const matrixOperand = z.strictObject({
  id: identifier, label,
  rows: z.number().int().positive().max(1e6),
  cols: z.number().int().positive().max(1e6),
});
const matrix = () => z.strictObject({
  title: label.optional(),
  inputs: z.array(matrixOperand).min(1).max(8),
  steps: z.array(z.strictObject({
    id: identifier, label, op: z.enum(["multiply", "softmax", "transpose", "scale", "concat"]),
    args: z.array(identifier).min(1).max(8),
    divisor: z.number().positive().max(1e12).optional(),
    shape: z.tuple([z.number().int().positive(), z.number().int().positive()]).optional(),
  })).min(1).max(8),
}).superRefine(({ inputs, steps }, ctx) => {
  const matrices = new Map(inputs.map(({ id, rows, cols }) => [id, [rows, cols] as const]));
  if (matrices.size !== inputs.length) ctx.addIssue({ code: "custom", message: "Duplicate matrix input" });
  steps.forEach((step, index) => {
    const shape = matrixResult(step, matrices);
    if (!shape || matrices.has(step.id) ||
        (step.shape && (step.shape[0] !== shape[0] || step.shape[1] !== shape[1]))) {
      ctx.addIssue({ code: "custom", path: ["steps", index], message: "Invalid matrix operation or shape" });
      return;
    }
    matrices.set(step.id, shape);
  });
});

// Sandboxed self-contained HTML app for custom simulations / geometry / physics
// that the declarative catalog cannot express. Rendered in an isolated iframe.
const app = () => z.strictObject({
  label: label.optional(),
  html: z.string().min(1).max(20000),
  height: z.number().int().min(120).max(1200).optional(),
});

function component<T extends z.ZodType>(createProps: () => T, authoring: string, children = false) {
  let props: T | undefined;
  return {
    get props() { return props ??= createProps(); },
    authoring,
    children,
  };
}

const titled = () => z.strictObject({ title: label.optional() });
const bound = () => z.strictObject({ label, bind: identifier });

export const UI_CATALOG = {
  grid: component(() => z.strictObject({ title: label.optional(), columns: z.number().int().min(2).max(3), spans: z.array(z.number().int().min(1).max(3)).max(24).optional() }),
    '{title?,columns:2或3,spans?:数字[]} + children。spans 对应每个子节点，窄屏单列', true),
  stack: component(titled, '{title?} + children', true),
  group: component(titled, '{title?} + children，可换行', true),
  compare: component(titled, '{title?} + 两个 children，窄屏用纵向', true),
  scenarios: component(() => z.strictObject({
    label, labels: z.array(label).min(2).max(4),
  }).refine(({ labels }) => new Set(labels).size === labels.length), '{label,labels:短文字[]} + children；2–4 个同顺序的场景，默认展示第一个，点击标签切换整组内容，无需 state。每个 child 用任一内容节点，多个内容用 stack 合并', true),
  exchange: component(exchange, '{title?,participants:[角色A,角色B],initial?:[A状态或null,B状态或null],events:[{from:0或1,label,detail?,outcome?:"delivered"|"blocked",states?:[A的新状态或null,B的新状态或null]}],note?}。事件依时间排列，from 指发送方，另一方自动为接收方。blocked 表示未到达或通道关闭'),
  measures: component(measures, '{title?,unit,digits?,alt?,attribution?,items:[{label,value:E,detail?}]}。有相同单位的精简数值清单，保留顺序并按最大值画条，如各阶段耗时或各用途预算'),
  disclosure: component(() => z.strictObject({ label }), '{label} + children，可展开', true),
  text: component(() => z.strictObject({ text: z.union([z.string().trim().min(1).max(1200), expression]) }), '{text:文字或 E} 简单 Markdown，链接留在正文'),
  value: component(() => z.strictObject({ label, value: expression, unit: label.optional(), digits: digits.optional() }), '{label,value:E,unit?,digits?}'),
  list: component(() => z.strictObject({ items: z.array(expression).max(24), ordered: z.boolean().optional() }), '{items:E[],ordered?}'),
  sequence: component(sequence, '{label,bind?,frames:[{segments:[{label,span,detail?}],note?}]}。仅用于按比例展示区间拆分或分配，帧纵向向下堆叠。bind 可省略；联动时绑定 number，最小值为 0，最大值为帧数减 1，步长为 1。自带前后切换和分段明细'),
  steps: component(steps, '{items:文字[],interactive?:true,bind?:变量名,current?:E}。普通算法和操作步骤；interactive 启用本地前后按钮，bind 启用数字状态联动。只显示进度时可用 current'),
  table: component(table, `{label,source,alt?,attribution?,columns:文字[],rows:E[][]}。最多 ${MAX_TABLE_COLUMNS} 列，每行格数相同。${attributionInstructions}`),
  bar: component(chart, `{label,unit,source,alt?,attribution?,labels:文字[],series:[{label,values:E[]}]}。分类用横向条形图。${attributionInstructions}`),
  line: component(chart, `{label,unit,source,alt?,attribution?,labels:文字[],series:[{label,values:E[]}],yScale?:"linear"|"log",annotations?}。有序趋势。${scaleInstructions}。${attributionInstructions}`),
  scatter: component(scatter, `{label,source,alt?,attribution?,xLabel,yLabel,xScale?,yScale?,series:[{label,points:[{x:E,y:E,label?}]}],annotations?}。两数值维度的分布或权衡。${scaleInstructions}。${attributionInstructions}`),
  matrixCells: component(matrixCells, '{label,alt?,cells:E[][],highlight?:E}。显示实际矩阵内容，highlight 求值得 [行,列]（从 0 开始）；仅讲维度时用 matrix'),
  code: component(code, '{label,language?,snippets:代码文字[],current?:E,line?:E}。current 从 0 选片段，line 从 1 高亮。只展示代码用正文围栏'),
  flow: component(flow, '{title?,nodes:[{id,label,tone?:"default"|"primary"}],edges?:[[from,to]],returnFlow?:{label,text}}。纵向流程图：节点按顺序自上而下，edges 可省略（自动按顺序连接）。顺序流程、状态迁移、审批闭环用 flow'),
  diagram: component(diagram, '{title?,lanes?:文字[],stages:[[{id,label,detail?,lane?,tone?}]],edges:[{from,to,label?,style?}]}。用 stages 从上向下排布，用于分支、并行、汇合与架构；边指向后续层或同层右侧。lanes 可选，2–8 列，lane 从 0 开始，每层同一列最多一个节点；没有固定列的多头分支可只写同层节点。单层只有一个汇合节点时可省略 lane 使其居中。tone 为 neutral/primary/success/warning，用来突出主节点或标注语义；style 为 arrow（默认）、line（无方向关系）、dashed（附加关系，配标签）'),
  matrix: component(matrix, '{title?,inputs:[{id,label,rows,cols}],steps:[{id,label,op,args,divisor?,shape?:[rows,cols]}]}。args 引用输入或此前步骤的 id；multiply 两个、transpose/softmax/scale 各一个、concat 至少两个并按列拼接。scale 要填正数 divisor。每步输出维度由系统推导，shape 可选并会校验。用此组件表达 Attention、矩阵乘法与拼接'),
  app: component(app, '{label?,html, height?}。自包含单文件 HTML（内联 CSS/JS，无外部依赖）沙箱小应用，用于组件库表达不了的自定义仿真、几何、物理、交互演示。html 内用 CSS 变量 var(--viz-*) 取主题色'),
  input: component(bound, '{label,bind}，绑定 number'),
  slider: component(bound, '{label,bind}，绑定 number'),
  select: component(bound, '{label,bind}，绑定 choice'),
  checkbox: component(bound, '{label,bind}，绑定 boolean'),
  button: component(() => z.strictObject({ label, action: action(), disabled: expression.optional() }), '{label,disabled?:E,action:{kind:"set",name,value:E}|{kind:"increment",name,delta?}|{kind:"reset"}|{kind:"draft",text,values?:E[]}}'),
} as const;

type Catalog = typeof UI_CATALOG;
type ComponentType = keyof Catalog;
export type UINode = {
  [Type in ComponentType]: {
    id: string;
    type: Type;
    props: z.infer<Catalog[Type]["props"]>;
    when?: Expression;
    children?: UINode[];
  };
}[ComponentType];

const rawNode = z.strictObject({
  id: identifier, type: z.enum(Object.keys(UI_CATALOG) as ComponentType[]),
  props: z.unknown(), when: expression.optional(), children: z.array(z.unknown()).max(24).optional(),
});
const groupSchema = z.strictObject({
  id: identifier, state: z.array(variable).max(12).optional(), datasets: z.array(z.strictObject({ name: identifier, value: expression })).max(12).optional(), fallback: z.string().trim().min(1).max(500).optional(), when: expression.optional(), nodes: z.array(z.unknown()).min(1).max(24),
});

export type UIIssue = { group?: string; node?: string; path: string; expected: string };

function safeIdentifier(raw: unknown): string | undefined {
  const parsed = identifier.safeParse(raw);
  return parsed.success ? parsed.data : undefined;
}

function issueFields(error: z.ZodError, prefix: string, report: (path: string, expected: string) => void) {
  for (const issue of error.issues.slice(0, 6)) {
    const path = issue.path.map((part) => String(part).replace(/[^a-zA-Z0-9_-]/g, "")).join(".");
    const expected = issue.code === "invalid_value" ? issue.values.map(String).join(" | ")
      : issue.code === "unrecognized_keys" ? "Only the documented fields are supported"
        : issue.message;
    report([prefix, path].filter(Boolean).join("."), expected.slice(0, 160));
  }
}

function readNode(
  raw: unknown, depth: number, ids: Set<string>, state: Map<string, Variable>, names: Set<string>,
  path: string, report?: (issue: Omit<UIIssue, "group">) => void,
): UINode | null {
  let nodeId = raw && typeof raw === "object" && "id" in raw ? safeIdentifier(raw.id) : undefined;
  const invalid = (field: string, expected: string) => {
    report?.({ node: nodeId, path: [path, field].filter(Boolean).join("."), expected });
    return null;
  };
  if (depth > MAX_NODE_DEPTH || ids.size >= MAX_NODES) return invalid("", "Max 64 nodes and 6 levels per surface");
  const parsed = rawNode.safeParse(raw);
  if (!parsed.success) {
    if (report) issueFields(parsed.error, "", invalid);
    return null;
  }
  const { id, type, props, when, children } = parsed.data;
  nodeId = id;
  if (ids.has(id)) return invalid("id", "Unique node ID across this surface");
  if ((children?.length && !UI_CATALOG[type].children) || (UI_CATALOG[type].children && !children?.length)) {
    return invalid("children", UI_CATALOG[type].children ? "At least one child" : "This component cannot have children");
  }
  if (type === "compare" && children?.length !== 2) return invalid("children", "Exactly two children");
  const parsedProps = UI_CATALOG[type].props.safeParse(props === undefined && UI_CATALOG[type].children ? {} : props);
  if (!parsedProps.success) {
    if (report) issueFields(parsedProps.error, "props", invalid);
    return null;
  }
  const node = { id, type, props: parsedProps.data, ...(when !== undefined && { when }) } as UINode;
  if (node.type === "scenarios" && (children?.length !== node.props.labels.length ||
      children.some((child) => child && typeof child === "object" && "when" in child))) {
    return invalid("children", "One unconditional child per scenario label");
  }
  if (node.type === "grid" && node.props.spans && (node.props.spans.length !== children?.length || node.props.spans.some((span) => span > node.props.columns))) {
    return invalid("props.spans", "One span per child, no greater than the column count");
  }
  const missing = [...nodeRefs(node)].find((name) => !names.has(name));
  if (missing) return invalid("props", `Declare reference ${missing} in this or an earlier group`);
  if ((node.type === "slider" || node.type === "input") && state.get(node.props.bind)?.kind !== "number") return invalid("props.bind", "Number state");
  if ((node.type === "sequence" || node.type === "steps") && node.props.bind !== undefined) {
    const variable = node.props.bind && state.get(node.props.bind);
    const count = node.type === "sequence" ? node.props.frames.length : node.props.items.length;
    if (!variable || variable.kind !== "number" || variable.min !== 0 || variable.max !== count - 1 ||
        variable.step !== 1 || !Number.isInteger(variable.initial)) return invalid("props.bind", `Integer state with min 0, max ${count - 1}, step 1`);
  }
  if (node.type === "select" && state.get(node.props.bind)?.kind !== "choice") return invalid("props.bind", "Choice state");
  if (node.type === "checkbox" && state.get(node.props.bind)?.kind !== "boolean") return invalid("props.bind", "Boolean state");
  if (node.type === "button") {
    const action = node.props.action;
    if (action.kind === "set" && (!state.has(action.name) || state.get(action.name)?.kind === "list")) return invalid("props.action.name", "Writable scalar state");
    if (action.kind === "increment" && state.get(action.name)?.kind !== "number") return invalid("props.action.name", "Number state");
  }
  ids.add(id);
  if (children?.length) {
    node.children = [];
    for (const [index, child] of children.entries()) {
      const normalized = readNode(child, depth + 1, ids, state, names, `${path}.children.${index}`, report);
      if (!normalized) return null;
      node.children.push(normalized);
    }
  }
  return node;
}

/** Authoring groups may bind their own or earlier variables. Each append stays usable by itself. */
export function readUIGroup(raw: unknown, previous: readonly UIGroup[], issue?: (issue: UIIssue) => void): UIGroup | null {
  const groupId = raw && typeof raw === "object" && "id" in raw ? safeIdentifier(raw.id) : undefined;
  const report = issue && ((value: Omit<UIIssue, "group">) => issue({ group: groupId, ...value }));
  const invalid = (path: string, expected: string) => {
    report?.({ path, expected });
    return null;
  };
  if (previous.length >= MAX_GROUPS || !withinBudget(raw, MAX_GROUP_BYTES)) return invalid("", "Group or surface exceeds the size limit");
  const parsed = groupSchema.safeParse(raw);
  if (!parsed.success) {
    if (report) issueFields(parsed.error, "", invalid);
    return null;
  }
  if (previous.some(({ id }) => id === parsed.data.id)) return invalid("id", "Unique group ID");
  const state = new Map(previous.flatMap((group) => (group.state ?? []).map((value) => [value.name, value] as const)));
  const names = new Set([...state.keys(), ...previous.flatMap((group) => (group.datasets ?? []).map(({ name }) => name))]);
  for (const value of parsed.data.state ?? []) {
    if (names.has(value.name)) return invalid("state", `Duplicate name ${value.name}`);
    names.add(value.name);
    state.set(value.name, value);
  }
  for (const [index, dataset] of (parsed.data.datasets ?? []).entries()) {
    if (names.has(dataset.name)) return invalid(`datasets.${index}.name`, "Unique state or dataset name");
    const missing = [...expressionRefs(dataset.value)].find((name) => !names.has(name));
    if (missing) return invalid(`datasets.${index}.value`, `Declare reference ${missing} before this dataset`);
    names.add(dataset.name);
  }
  const predicate = parsed.data.when;
  if ([...expressionRefs(predicate)].some((name) => !names.has(name))) return invalid("when", "References must be defined");
  const ids = new Set<string>();
  const collect = (node: UINode) => {
    ids.add(node.id);
    node.children?.forEach(collect);
  };
  previous.forEach(({ nodes }) => nodes.forEach(collect));
  const nodes: UINode[] = [];
  for (const [index, rawNode] of parsed.data.nodes.entries()) {
    const candidateIds = new Set(ids);
    const node = readNode(rawNode, 1, candidateIds, state, names, `nodes.${index}`, report);
    if (!node) continue;
    candidateIds.forEach((id) => ids.add(id));
    if (predicate !== undefined) {
      node.when = node.when === undefined ? predicate : { op: "and", args: [predicate, node.when] };
    }
    nodes.push(node);
  }
  if (nodes.length === 0) return null;
  const { id, state: variables, datasets, fallback } = parsed.data;
  const group = { id, ...(variables?.length && { state: variables }), ...(datasets?.length && { datasets }), ...(fallback && { fallback }), nodes };
  return encoder.encode(JSON.stringify(group)).length <= MAX_GROUP_BYTES &&
    encoder.encode(JSON.stringify([...previous, group])).length <= MAX_SNAPSHOT_BYTES - 200 ? group : invalid("", "Group or surface exceeds the serialized size limit");
}

const surfaceSchema = z.strictObject({
  schemaVersion: z.literal(UI_SCHEMA_VERSION),
  catalogVersion: z.literal(UI_CATALOG_VERSION),
  surfaceId: z.string().min(1).max(120),
  groups: z.array(z.unknown()).min(1).max(MAX_GROUPS),
});

export function readUISurface(raw: unknown): UISurface | null {
  if (!withinBudget(raw, MAX_SNAPSHOT_BYTES)) return null;
  const parsed = surfaceSchema.safeParse(raw);
  if (!parsed.success) return null;
  const groups: UIGroup[] = [];
  for (const entry of parsed.data.groups) {
    const group = readUIGroup(entry, groups);
    if (!group) return null;
    groups.push(group);
  }
  return makeSurface(parsed.data.surfaceId, groups);
}

export function readStoredUI(serialized: string | undefined): UISurface | null {
  if (!serialized || serialized.length > MAX_SNAPSHOT_BYTES) return null;
  try {
    return readUISurface(JSON.parse(serialized));
  } catch {
    return null;
  }
}
