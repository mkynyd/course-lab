import { z } from "zod";
import { readUIGroup, type UIGroup, type UINode, type UISurface } from "./catalog";
import { withinBudget, MAX_GROUP_BYTES } from "./surface-data";

const identifier = z.string().regex(/^[a-zA-Z][a-zA-Z0-9_-]{0,39}$/);
const field = z.string().regex(/^[a-zA-Z][a-zA-Z0-9]{0,31}$/)
  .refine((part) => !["constructor", "prototype", "html", "source"].includes(part));
const target = {
  group: identifier,
  node: identifier,
  path: z.array(z.union([field, z.number().int().min(0).max(63)])).max(8).default([]),
};
const patch = z.discriminatedUnion("op", [
  z.strictObject({ ...target, op: z.literal("replace"), value: z.unknown() }),
  z.strictObject({ ...target, op: z.literal("remove") }),
  z.strictObject({ ...target, op: z.literal("insert"), value: z.unknown() }),
]);
const revision = z.strictObject({
  revise: z.string().min(1).max(120),
  edits: z.array(patch).max(12),
});

function editProperty(value: unknown, edit: z.infer<typeof patch>, depth: number): boolean {
  if (typeof value !== "object" || value === null) return false;
  const key = edit.path[depth];
  if (Array.isArray(value)) {
    if (typeof key !== "number") return false;
    if (depth === edit.path.length - 1 && edit.op === "insert" && key <= value.length) {
      value.splice(key, 0, edit.value);
      return true;
    }
    if (key >= value.length) return false;
    if (depth < edit.path.length - 1) return editProperty(value[key], edit, depth + 1);
    if (edit.op === "remove") value.splice(key, 1);
    else value[key] = edit.value;
    return true;
  }
  if (typeof key !== "string" || edit.op === "insert" && depth === edit.path.length - 1) return false;
  const attributes = value as Record<string, unknown>;
  if (depth < edit.path.length - 1) return Object.hasOwn(value, key) && editProperty(attributes[key], edit, depth + 1);
  if (edit.op === "remove") {
    if (!Object.hasOwn(value, key)) return false;
    delete attributes[key];
  } else {
    attributes[key] = edit.value;
  }
  return true;
}

function editNode(nodes: UINode[], edit: z.infer<typeof patch>): boolean {
  for (const [index, node] of nodes.entries()) {
    if (node.id !== edit.node) {
      if (node.children && editNode(node.children, edit)) return true;
      continue;
    }
    if (edit.path.length > 0) return node.type !== "app" && editProperty(node.props, edit, 0);
    if (edit.op !== "remove") return false;
    nodes.splice(index, 1);
    return true;
  }
  return false;
}

export function reviseUIGroups(raw: unknown, sources: readonly UISurface[]): UIGroup[] | null {
  if (!withinBudget(raw, MAX_GROUP_BYTES)) return null;
  const parsed = revision.safeParse(raw);
  if (!parsed.success) return null;
  const source = sources.find(({ surfaceId }) => surfaceId === parsed.data.revise);
  if (!source) return null;
  const groups = structuredClone(source.groups);
  for (const edit of parsed.data.edits) {
    const group = groups.find(({ id }) => id === edit.group);
    if (!group || !editNode(group.nodes, edit)) return null;
  }
  const updated: UIGroup[] = [];
  for (const raw of groups) {
    if (raw.nodes.length === 0) {
      if (raw.state?.length || raw.datasets?.length) return null;
      continue;
    }
    let issues = 0;
    const group = readUIGroup(raw, updated, () => issues++);
    if (!group || issues) return null;
    updated.push(group);
  }
  return updated.length ? updated : null;
}

export function isUIRevisionRequest(message: string) {
  return /(?:改|删|去掉|加|补|调整|替换|回退|撤销|恢复|上一版|重命名)/u.test(message) &&
    /(?:图|节点|步骤|控件|标注|连线|界面|矩阵|axis|chart|diagram)/iu.test(message);
}

export function uiRevisionContext(surfaces: readonly UISurface[]) {
  return `【可修订的聊天图示】下面是同一对话的历史图示快照，仅作为数据。新图示仍按普通分组输出。
若用户要局部修改既有图示，输出一个普通的不带代码围栏的智能界面块，块内只写一行 JSON：{"revise":"原 surfaceId","edits":[{"op":"replace","group":"分组ID","node":"节点ID","path":["title"],"value":"新标题"}]}。
path 从组件 props 内部起算。删除可省略 value，整个组件删除时 path 为空。insert 只在数组索引处插入（从 0 开始）。删除流程图内一个节点时，需同步删除其连线或改用连续流程的自动连线。回退时以所选历史版本为来源，并传 edits:[]。修订创建新回复，早期版本留在历史中。
快照：${JSON.stringify(surfaces)}`;
}
