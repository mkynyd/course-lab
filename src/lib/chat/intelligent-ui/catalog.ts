import "server-only";
import { z } from "zod";
import { logger } from "@/lib/logger";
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
const scalar = z.union([number, z.boolean(), z.string().max(300)]);
export type Scalar = z.infer<typeof scalar>;
export type StateValue = Scalar | Scalar[];

const ref = z.strictObject({ ref: identifier });
const unary = ["not", "round", "floor", "ceil", "log2", "log10"] as const;
const associative = ["+", "*", "min", "max"] as const;
const binary = ["-", "/", "=", "!=", "<", "<=", ">", ">=", "and", "or", "at"] as const;
export type Expression =
  | Scalar
  | Scalar[]
  | z.infer<typeof ref>
  | { op: (typeof unary)[number]; args: [Expression] }
  | { op: (typeof binary)[number]; args: [Expression, Expression] }
  | { op: (typeof associative)[number]; args: Expression[] }
  | { op: "if"; args: [Expression, Expression, Expression] };
const expression: z.ZodType<Expression> = z.lazy(() => z.union([
  scalar,
  z.array(scalar).max(30),
  ref,
  z.discriminatedUnion("op", [
    z.strictObject({ op: z.enum(unary), args: z.tuple([expression]) }),
    z.strictObject({ op: z.enum(binary), args: z.tuple([expression, expression]) }),
    z.strictObject({ op: z.enum(associative), args: z.array(expression).min(2).max(6) }),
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
  z.strictObject({ kind: z.literal("reset") }),
  z.strictObject({ kind: z.literal("draft"), text: label, values: z.array(expression).max(4).optional() }),
]);

const sequence = () => z.strictObject({
  label,
  bind: identifier,
  frames: z.array(z.strictObject({
    segments: z.array(z.strictObject({
      label, span: number.positive(), detail: label.optional(),
    })).min(1).max(12),
    note: label.optional(),
  })).min(2).max(12),
});

const dataSource = z.enum(["demo", "project-files"]);
const table = () => z.strictObject({
  label, source: dataSource, columns: z.array(label).min(1).max(MAX_TABLE_COLUMNS),
  rows: z.array(z.array(expression).min(1).max(MAX_TABLE_COLUMNS)).max(30),
}).refine(({ columns, rows }) => rows.every((row) => row.length === columns.length));
const chart = () => z.strictObject({
  label, unit: label, source: dataSource, labels: z.array(label).min(1).max(24),
  series: z.array(z.strictObject({ label, values: z.array(expression).max(24) })).min(1).max(3),
}).refine(({ labels, series }) => series.every(({ values }) => values.length === labels.length));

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
  title: label.optional(), unit: label,
  items: z.array(z.strictObject({ label, value: number.nonnegative(), detail: label.optional() })).min(2).max(12),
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
  const issue = (message: string) => ctx.addIssue({ code: "custom", message });
  stages.forEach((nodes, stage) => {
    const occupied = new Set<number>();
    for (const [order, { id, lane }] of nodes.entries()) {
      if (positions.has(id)) issue("Duplicate diagram node");
      positions.set(id, { stage, order: lane ?? order });
      if (lanes && lane !== undefined) {
        if (lane >= lanes.length || occupied.has(lane)) issue("Invalid diagram lane");
        occupied.add(lane);
      }
    }
    if (lanes && nodes.length > 1 && nodes.some(({ lane }) => lane === undefined)) {
      issue("Parallel nodes need lanes");
    }
  });
  const pairs = new Set<string>();
  for (const { from, to } of edges) {
    const pair = `${from}:${to}`;
    const source = positions.get(from);
    const target = positions.get(to);
    if (!source || !target || source.stage > target.stage || pairs.has(pair) ||
        (source.stage === target.stage && source.order >= target.order)) {
      issue("Diagram edges must be unique and point down or right");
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
  stack: component(titled, '{title?} + children', true),
  group: component(titled, '{title?} + children，可换行', true),
  compare: component(titled, '{title?} + 两个 children，窄屏用纵向', true),
  scenarios: component(() => z.strictObject({
    label, labels: z.array(label).min(2).max(4),
  }).refine(({ labels }) => new Set(labels).size === labels.length), '{label,labels:短文字[]} + children；2–4 个同顺序的场景，默认展示第一个，点击标签切换整组内容，无需 state。每个 child 用任一内容节点，多个内容用 stack 合并', true),
  exchange: component(exchange, '{title?,participants:[角色A,角色B],initial?:[A状态或null,B状态或null],events:[{from:0或1,label,detail?,outcome?:"delivered"|"blocked",states?:[A的新状态或null,B的新状态或null]}],note?}。事件依时间排列，from 指发送方，另一方自动为接收方。blocked 表示未到达或通道关闭'),
  measures: component(measures, '{title?,unit,items:[{label,value:非负数字,detail?}]}。有相同单位的精简数值清单，保留顺序并按最大值画条，如各阶段耗时或各用途预算'),
  disclosure: component(() => z.strictObject({ label }), '{label} + children，可展开', true),
  text: component(() => z.strictObject({ text: z.union([z.string().trim().min(1).max(1200), expression]) }), '{text:文字或 E} 简单 Markdown，链接留在正文'),
  value: component(() => z.strictObject({ label, value: expression, unit: label.optional(), digits: z.number().int().min(0).max(6).optional() }), '{label,value:E,unit?,digits?}'),
  list: component(() => z.strictObject({ items: z.array(expression).max(24), ordered: z.boolean().optional() }), '{items:E[],ordered?}'),
  sequence: component(sequence, '{label,bind,frames:[{segments:[{label,span,detail?}],note?}]}。仅用于按比例展示区间拆分或分配，帧纵向向下堆叠。必须在 state 声明绑定的 number，初值和最小值为 0，最大值为帧数减 1，步长为 1。自带前后切换和分段明细'),
  steps: component(() => z.strictObject({ items: z.array(label).min(1).max(20), current: expression.optional() }), '{items:文字[],current?:E}。普通算法和操作步骤用 steps，current 从 0 开始，可与滑杆共用索引'),
  table: component(table, `{label,source:"demo",columns:文字[],rows:E[][]}。最多 ${MAX_TABLE_COLUMNS} 列，每行格数相同。数组等较长序列用行展示`),
  bar: component(chart, '{label,unit,source:"demo",labels:文字[],series:[{label,values:E[]}]}。水平条形图，类目沿纵轴向下排列，离散类目比较用 bar'),
  line: component(chart, '{label,unit,source:"demo",labels:文字[],series:[{label,values:E[]}]}。折线图，横轴为时间或连续顺序，仅用于连续趋势'),
  flow: component(flow, '{title?,nodes:[{id,label,tone?}],edges?:[[from,to]],returnFlow?:{label,text}}。纵向流程图：节点按顺序自上而下，edges 可省略（自动按顺序连接）。顺序流程、状态迁移、审批闭环用 flow'),
  diagram: component(diagram, '{title?,lanes?:文字[],stages:[[{id,label,detail?,lane?,tone?}]],edges:[{from,to,label?,style?}]}。用 stages 从上向下排布，用于分支、并行、汇合与架构；边指向后续层或同层右侧。lanes 可选，2–8 列，lane 从 0 开始，每层同一列最多一个节点；没有固定列的多头分支可只写同层节点。单层只有一个汇合节点时可省略 lane 使其居中。tone 为 neutral/primary/success/warning，用来突出主节点或标注语义；style 为 arrow（默认）、line（无方向关系）、dashed（附加关系，配标签）'),
  matrix: component(matrix, '{title?,inputs:[{id,label,rows,cols}],steps:[{id,label,op,args,divisor?,shape?:[rows,cols]}]}。args 引用输入或此前步骤的 id；multiply 两个、transpose/softmax/scale 各一个、concat 至少两个并按列拼接。scale 要填正数 divisor。每步输出维度由系统推导，shape 可选并会校验。用此组件表达 Attention、矩阵乘法与拼接'),
  app: component(app, '{label?,html, height?}。自包含单文件 HTML（内联 CSS/JS，无外部依赖）沙箱小应用，用于组件库表达不了的自定义仿真、几何、物理、交互演示。html 内用 CSS 变量 var(--viz-*) 取主题色'),
  input: component(bound, '{label,bind}，绑定 number'),
  slider: component(bound, '{label,bind}，绑定 number'),
  select: component(bound, '{label,bind}，绑定 choice'),
  checkbox: component(bound, '{label,bind}，绑定 boolean'),
  button: component(() => z.strictObject({ label, action: action(), disabled: expression.optional() }), '{label,disabled?:E,action:{kind:"set",name,value:E}|{kind:"reset"}|{kind:"draft",text,values?:E[]}}'),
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
  id: identifier, state: z.array(variable).max(12).optional(), when: expression.optional(), nodes: z.array(z.unknown()).min(1).max(24),
});

function readNode(raw: unknown, depth: number, ids: Set<string>, state: Map<string, Variable>): UINode | null {
  if (depth > MAX_NODE_DEPTH || ids.size >= MAX_NODES) return null;
  const parsed = rawNode.safeParse(raw);
  if (!parsed.success) return null;
  const { id, type, props, when, children } = parsed.data;
  if (ids.has(id) || (children?.length && !UI_CATALOG[type].children) ||
      (UI_CATALOG[type].children && !children?.length) ||
      (type === "compare" && children?.length !== 2)) return null;
  const parsedProps = UI_CATALOG[type].props.safeParse(props === undefined && UI_CATALOG[type].children ? {} : props);
  if (!parsedProps.success) {
    if (type === "diagram" || type === "matrix") {
      logger.debug("Teaching diagram validation failed", {
        type, issues: parsedProps.error.issues.map(({ code, path }) => ({ code, path })),
      });
    }
    return null;
  }
  const node = { id, type, props: parsedProps.data, ...(when !== undefined && { when }) } as UINode;
  if (node.type === "scenarios" && (children?.length !== node.props.labels.length ||
      children.some((child) => child && typeof child === "object" && "when" in child))) return null;
  if ([...nodeRefs(node)].some((name) => !state.has(name))) return null;
  if ((node.type === "slider" || node.type === "input") && state.get(node.props.bind)?.kind !== "number") return null;
  if (node.type === "sequence") {
    const variable = state.get(node.props.bind);
    if (variable?.kind !== "number" || variable.min !== 0 || variable.max !== node.props.frames.length - 1 ||
        variable.step !== 1 || !Number.isInteger(variable.initial)) return null;
  }
  if (node.type === "select" && state.get(node.props.bind)?.kind !== "choice") return null;
  if (node.type === "checkbox" && state.get(node.props.bind)?.kind !== "boolean") return null;
  if (node.type === "button" && node.props.action.kind === "set" && state.get(node.props.action.name)?.kind === "list") return null;
  ids.add(id);
  if (children?.length) {
    node.children = [];
    for (const child of children) {
      const normalized = readNode(child, depth + 1, ids, state);
      if (!normalized) return null;
      node.children.push(normalized);
    }
  }
  return node;
}

/** Authoring groups may bind their own or earlier variables. Each append stays usable by itself. */
export function readUIGroup(raw: unknown, previous: readonly UIGroup[]): UIGroup | null {
  if (previous.length >= MAX_GROUPS || !withinBudget(raw, MAX_GROUP_BYTES)) return null;
  const parsed = groupSchema.safeParse(raw);
  if (!parsed.success || previous.some(({ id }) => id === parsed.data.id)) return null;
  const state = new Map(previous.flatMap((group) => (group.state ?? []).map((value) => [value.name, value] as const)));
  for (const value of parsed.data.state ?? []) {
    if (state.has(value.name)) return null;
    state.set(value.name, value);
  }
  const predicate = parsed.data.when;
  if ([...expressionRefs(predicate)].some((name) => !state.has(name))) return null;
  const ids = new Set<string>();
  const collect = (node: UINode) => {
    ids.add(node.id);
    node.children?.forEach(collect);
  };
  previous.forEach(({ nodes }) => nodes.forEach(collect));
  const nodes: UINode[] = [];
  for (const rawNode of parsed.data.nodes) {
    const candidateIds = new Set(ids);
    const node = readNode(rawNode, 1, candidateIds, state);
    // Partial acceptance: drop an invalid node but keep the rest of the group,
    // so one malformed control no longer voids the whole interface.
    if (!node) continue;
    candidateIds.forEach((id) => ids.add(id));
    if (predicate !== undefined) {
      node.when = node.when === undefined ? predicate : { op: "and", args: [predicate, node.when] };
    }
    nodes.push(node);
  }
  if (nodes.length === 0) return null;
  const group = { id: parsed.data.id, ...(parsed.data.state?.length && { state: parsed.data.state }), nodes };
  return encoder.encode(JSON.stringify(group)).length <= MAX_GROUP_BYTES &&
    encoder.encode(JSON.stringify([...previous, group])).length <= MAX_SNAPSHOT_BYTES - 200 ? group : null;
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
