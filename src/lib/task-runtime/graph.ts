import type { ModelBinding } from "@/lib/models/affinity";

/**
 * P4 task graph: a DAG of nodes with per-node model binding, budget, retries
 * and a checkpoint that survives a killed worker. The graph is data, not code,
 * so a long task can be re-planned between nodes without rebuilding the runtime.
 */

export interface TaskNodeModelSpec {
  logicalModelId: string;
  thinkingEnabled: boolean;
  reasoningEffort: "low" | "high" | "max";
}

export interface TaskNodeSpec {
  key: string;
  kind: string;
  title: string;
  dependsOn?: readonly string[];
  model?: TaskNodeModelSpec;
  budgetMicros?: number;
  maxAttempts?: number;
  timeoutMs?: number;
}

export const TASK_NODE_STATUSES = [
  "pending",
  "running",
  "completed",
  "failed",
  "skipped",
  "cancelled",
] as const;

export type TaskNodeStatus = (typeof TASK_NODE_STATUSES)[number];

export interface TaskNodeRow {
  nodeKey: string;
  kind: string;
  title: string;
  status: TaskNodeStatus;
  dependsOn: string[];
  modelBinding: TaskNodeModelSpec | ModelBinding | null;
  budgetMicros: number | null;
  attempt: number;
  result: unknown;
  error: string | null;
}

export function validateGraph(nodes: readonly TaskNodeSpec[]): void {
  if (nodes.length === 0) throw new Error("任务图至少需要一个节点");
  const keys = new Set<string>();
  for (const node of nodes) {
    if (!node.key.trim()) throw new Error("节点 key 不能为空");
    if (keys.has(node.key)) throw new Error(`节点 key 重复：${node.key}`);
    keys.add(node.key);
  }
  for (const node of nodes) {
    for (const dependency of node.dependsOn ?? []) {
      if (!keys.has(dependency)) throw new Error(`节点 ${node.key} 依赖不存在的节点：${dependency}`);
      if (dependency === node.key) throw new Error(`节点 ${node.key} 不能依赖自身`);
    }
  }
  topologicalOrder(nodes);
}

/** Kahn's algorithm; throws on a cycle rather than silently dropping nodes. */
export function topologicalOrder(nodes: readonly TaskNodeSpec[]): string[] {
  const indegree = new Map<string, number>();
  const outgoing = new Map<string, string[]>();
  for (const node of nodes) {
    indegree.set(node.key, (node.dependsOn ?? []).length);
    for (const dependency of node.dependsOn ?? []) {
      outgoing.set(dependency, [...(outgoing.get(dependency) ?? []), node.key]);
    }
  }
  const queue = nodes.filter((node) => (indegree.get(node.key) ?? 0) === 0).map((node) => node.key);
  const order: string[] = [];
  while (queue.length) {
    const key = queue.shift() as string;
    order.push(key);
    for (const next of outgoing.get(key) ?? []) {
      const remaining = (indegree.get(next) ?? 0) - 1;
      indegree.set(next, remaining);
      if (remaining === 0) queue.push(next);
    }
  }
  if (order.length !== nodes.length) throw new Error("任务图存在环");
  return order;
}

export function readyNodes(rows: readonly TaskNodeRow[]): TaskNodeRow[] {
  const byKey = new Map(rows.map((row) => [row.nodeKey, row]));
  return rows.filter((row) => {
    if (row.status !== "pending") return false;
    return row.dependsOn.every((key) => byKey.get(key)?.status === "completed");
  });
}

export function normalizeNodeSpecs(
  specs: readonly TaskNodeSpec[],
  defaults: { maxAttempts?: number; timeoutMs?: number }
): TaskNodeSpec[] {
  return specs.map((spec) => ({
    ...spec,
    dependsOn: [...(spec.dependsOn ?? [])],
    maxAttempts: Math.max(1, spec.maxAttempts ?? defaults.maxAttempts ?? 2),
    timeoutMs: Math.max(1_000, spec.timeoutMs ?? defaults.timeoutMs ?? 600_000),
  }));
}
