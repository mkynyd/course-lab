import { describe, expect, it, vi } from "vitest";
import { runTaskGraph, type TaskGraphStore } from "./engine";
import { topologicalOrder, validateGraph, type TaskNodeRow, type TaskNodeSpec } from "./graph";

function memoryStore(initial?: { runId: string; nodes: TaskNodeRow[] }): TaskGraphStore & {
  rows: () => TaskNodeRow[];
  run: () => { status: string; error: string | null };
} {
  const runId = initial?.runId ?? "run-1";
  let runState = { status: "pending", error: null as string | null };
  let rows: TaskNodeRow[] = initial?.nodes ?? [];

  const store: TaskGraphStore = {
    async createRun() {
      return { runId };
    },
    async ensureNodes(_runId, specs) {
      for (const spec of specs) {
        if (!rows.some((row) => row.nodeKey === spec.key)) {
          rows.push({
            nodeKey: spec.key,
            kind: spec.kind,
            title: spec.title,
            status: "pending",
            dependsOn: [...(spec.dependsOn ?? [])],
            modelBinding: spec.model ?? null,
            budgetMicros: spec.budgetMicros ?? null,
            attempt: 0,
            result: null,
            error: null,
          });
        }
      }
    },
    async loadNodes() {
      return rows.map((row) => ({ ...row }));
    },
    async updateNode(_runId, nodeKey, patch) {
      rows = rows.map((row) => (row.nodeKey === nodeKey ? { ...row, ...patch } : row));
    },
    async updateRun(_runId, patch) {
      runState = {
        status: patch.status ?? runState.status,
        error: patch.error !== undefined ? patch.error : runState.error,
      };
    },
  };
  return { ...store, rows: () => rows, run: () => runState };
}

const nodes: TaskNodeSpec[] = [
  { key: "extract", kind: "knowledge", title: "提取范围", model: { logicalModelId: "deepseek-flash", thinkingEnabled: false, reasoningEffort: "low" } },
  { key: "outline", kind: "plan", title: "生成大纲", dependsOn: ["extract"] },
  { key: "build", kind: "artifact", title: "编译 PDF", dependsOn: ["outline"] },
];

describe("task graph", () => {
  it("orders a DAG and rejects cycles", () => {
    expect(topologicalOrder(nodes)).toEqual(["extract", "outline", "build"]);
    expect(() => validateGraph([...nodes, { key: "a", kind: "x", title: "a", dependsOn: ["b"] }, { key: "b", kind: "x", title: "b", dependsOn: ["a"] }])).toThrow("环");
    expect(() => validateGraph([{ key: "a", kind: "x", title: "a", dependsOn: ["missing"] }])).toThrow("不存在");
  });

  it("runs dependencies in order and freezes each node's model binding", () => {
    const order: string[] = [];
    const bindings: string[] = [];
    return runTaskGraph({
      store: memoryStore(),
      userId: "u1",
      title: "t",
      goal: "g",
      nodes,
      executor: async ({ node, binding }) => {
        order.push(node.nodeKey);
        bindings.push(binding.logicalModelId);
        return { result: node.nodeKey };
      },
    }).then((result) => {
      expect(order).toEqual(["extract", "outline", "build"]);
      expect(bindings[0]).toBe("deepseek-flash");
      expect(result.status).toBe("completed");
    });
  });

  it("retries a failed node up to maxAttempts, then completes", async () => {
    let attempts = 0;
    const store = memoryStore();
    const result = await runTaskGraph({
      store,
      userId: "u1",
      title: "t",
      goal: "g",
      nodes: [{ key: "only", kind: "x", title: "only", maxAttempts: 3 }],
      executor: async () => {
        attempts += 1;
        if (attempts < 3) throw new Error("transient");
        return { result: "ok" };
      },
    });
    expect(attempts).toBe(3);
    expect(result.status).toBe("completed");
    expect(store.rows()[0].attempt).toBe(3);
  });

  it("marks the run failed when attempts are exhausted", async () => {
    const result = await runTaskGraph({
      store: memoryStore(),
      userId: "u1",
      title: "t",
      goal: "g",
      nodes: [{ key: "only", kind: "x", title: "only", maxAttempts: 2 }],
      executor: async () => {
        throw new Error("boom");
      },
    });
    expect(result.status).toBe("failed");
    expect(result.nodes[0].status).toBe("failed");
  });

  it("propagates cancellation and does not start new nodes", async () => {
    const controller = new AbortController();
    controller.abort();
    const result = await runTaskGraph({
      store: memoryStore(),
      userId: "u1",
      title: "t",
      goal: "g",
      nodes,
      signal: controller.signal,
      executor: vi.fn(async () => ({ result: "ok" })),
    });
    expect(result.status).toBe("cancelled");
  });

  it("resumes from checkpoint: completed nodes stay, killed nodes rerun", async () => {
    const store = memoryStore({
      runId: "run-restored",
      nodes: [
        { nodeKey: "extract", kind: "knowledge", title: "提取范围", status: "completed", dependsOn: [], modelBinding: null, budgetMicros: null, attempt: 1, result: "done", error: null },
        { nodeKey: "outline", kind: "plan", title: "生成大纲", status: "running", dependsOn: ["extract"], modelBinding: null, budgetMicros: null, attempt: 1, result: null, error: null },
        { nodeKey: "build", kind: "artifact", title: "编译 PDF", status: "pending", dependsOn: ["outline"], modelBinding: null, budgetMicros: null, attempt: 0, result: null, error: null },
      ],
    });
    const calls: string[] = [];
    const result = await runTaskGraph({
      store,
      userId: "u1",
      title: "t",
      goal: "g",
      nodes,
      resumeRunId: "run-restored",
      executor: async ({ node }) => {
        calls.push(node.nodeKey);
        return { result: "ok" };
      },
    });
    expect(calls).toEqual(["outline", "build"]);
    expect(result.status).toBe("completed");
    expect(result.runId).toBe("run-restored");
  });

  it("resumes with persisted spend and allocates the remaining budget only once across parallel nodes", async () => {
    const store = memoryStore({
      runId: "spent",
      nodes: [{
        nodeKey: "done", kind: "build", title: "已执行", status: "completed", dependsOn: [],
        modelBinding: null, budgetMicros: 40, attempt: 1, result: { costMicros: 40 }, error: null,
      }],
    });
    const limits: number[] = [];
    const result = await runTaskGraph({
      store, userId: "u1", title: "t", goal: "g", resumeRunId: "spent", budgetMicros: 100, concurrency: 2,
      nodes: [
        { key: "done", kind: "build", title: "已执行" },
        { key: "first", kind: "plan", title: "首个阶段", dependsOn: ["done"], budgetMicros: 60 },
        { key: "second", kind: "plan", title: "第二阶段", dependsOn: ["done"], budgetMicros: 60 },
      ],
      executor: async ({ budgetMicros, dependencies }) => {
        limits.push(budgetMicros);
        expect(dependencies.get("done")).toEqual({ costMicros: 40 });
        return { result: "ok", costMicros: 20 };
      },
    });
    expect(limits).toEqual([60, 40]);
    expect(result.spentMicros).toBe(80);
    expect(result.status).toBe("completed");
  });

  it("cancels running work and saves the run and untouched nodes consistently", async () => {
    const signal = new AbortController();
    const store = memoryStore();
    const result = await runTaskGraph({
      store, userId: "u1", title: "t", goal: "g", nodes, signal: signal.signal,
      executor: async ({ signal: nodeSignal }) => {
        signal.abort();
        nodeSignal.throwIfAborted();
        return { result: null };
      },
    });
    expect(result.status).toBe("cancelled");
    expect(result.nodes.map((node) => node.status)).toEqual(["cancelled", "cancelled", "cancelled"]);
    expect(store.run().status).toBe("cancelled");
  });
});
