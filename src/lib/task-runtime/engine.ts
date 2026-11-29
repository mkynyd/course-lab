/**
 * P4 scheduler. Nodes run only when every dependency completed; each node
 * carries its own budget, timeout, retry ceiling and frozen model binding.
 * Node state is written after every transition so a killed worker can resume.
 */
import { createModelBinding, type ModelBinding } from "@/lib/models/affinity";
import { modelForTask } from "@/lib/models/task-routing";
import {
  normalizeNodeSpecs,
  readyNodes,
  validateGraph,
  type TaskNodeModelSpec,
  type TaskNodeRow,
  type TaskNodeSpec,
} from "./graph";

export interface TaskGraphStore {
  createRun(input: {
    userId: string;
    projectId?: string | null;
    title: string;
    goal: string;
  }): Promise<{ runId: string }>;
  ensureNodes(runId: string, specs: readonly TaskNodeSpec[]): Promise<void>;
  loadNodes(runId: string): Promise<TaskNodeRow[]>;
  updateNode(
    runId: string,
    nodeKey: string,
    patch: Partial<Pick<TaskNodeRow, "status" | "attempt" | "result" | "error" | "modelBinding">>
  ): Promise<void>;
  updateRun(
    runId: string,
    patch: {
      status?: "pending" | "running" | "completed" | "failed" | "cancelled";
      result?: unknown;
      error?: string | null;
    }
  ): Promise<void>;
}

export interface NodeExecutionContext {
  userId: string;
  runId: string;
  node: TaskNodeRow;
  dependencies: ReadonlyMap<string, unknown>;
  binding: ModelBinding;
  signal: AbortSignal;
  /** Remaining budget for this node, in micro-units of the product price table. */
  budgetMicros: number;
}

export interface NodeExecutionOutput {
  result: unknown;
  costMicros?: number;
  /** Optional artifact/evidence pointers referenced by later nodes. */
  pointers?: Record<string, unknown>;
}

export type NodeExecutor = (context: NodeExecutionContext) => Promise<NodeExecutionOutput>;

export interface RunTaskGraphInput {
  store: TaskGraphStore;
  userId: string;
  projectId?: string | null;
  title: string;
  goal: string;
  nodes: readonly TaskNodeSpec[];
  executor: NodeExecutor;
  /** Total task budget; a node may not exceed its own share. */
  budgetMicros?: number;
  concurrency?: number;
  signal?: AbortSignal;
  /** Existing run to resume after a worker restart. */
  resumeRunId?: string;
  recordedSpendMicros?: number;
}

export interface RunTaskGraphResult {
  runId: string;
  status: "completed" | "failed" | "cancelled";
  spentMicros: number;
  nodes: TaskNodeRow[];
}

function bindingFor(model: TaskNodeModelSpec | null, runId: string, nodeKey: string): ModelBinding {
  if (!model) {
    return createModelBinding({
      logicalModelId: modelForTask("general_chat"),
      affinityScopeId: `${runId}:${nodeKey}`,
      thinkingEnabled: false,
      reasoningEffort: "low",
    });
  }
  return createModelBinding({
    logicalModelId: model.logicalModelId,
    affinityScopeId: `${runId}:${nodeKey}`,
    thinkingEnabled: model.thinkingEnabled,
    reasoningEffort: model.reasoningEffort,
  });
}

async function withTimeout<T>(
  fn: (signal: AbortSignal) => Promise<T>,
  timeoutMs: number,
  parent: AbortSignal
): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(new Error("node timeout")), timeoutMs);
  const onAbort = () => controller.abort(parent.reason);
  parent.addEventListener("abort", onAbort, { once: true });
  try {
    if (parent.aborted) onAbort();
    controller.signal.throwIfAborted();
    const result = await fn(controller.signal);
    controller.signal.throwIfAborted();
    return result;
  } finally {
    clearTimeout(timer);
    parent.removeEventListener("abort", onAbort);
  }
}

export async function runTaskGraph(input: RunTaskGraphInput): Promise<RunTaskGraphResult> {
  validateGraph(input.nodes);
  const specs = normalizeNodeSpecs(input.nodes, { maxAttempts: 2, timeoutMs: 600_000 });

  let runId: string;
  if (input.resumeRunId) {
    runId = input.resumeRunId;
    await input.store.ensureNodes(runId, specs);
    await input.store.updateRun(runId, { status: "running" });
  } else {
    const created = await input.store.createRun({
      userId: input.userId,
      projectId: input.projectId,
      title: input.title,
      goal: input.goal,
    });
    runId = created.runId;
    await input.store.ensureNodes(runId, specs);
    await input.store.updateRun(runId, { status: "running" });
  }

  const rows = await input.store.loadNodes(runId);
  // Recovery: a node left "running" by a killed worker is retried, never trusted.
  for (const row of rows) {
    if (row.status === "running") {
      await input.store.updateNode(runId, row.nodeKey, { status: "pending", error: "worker_restarted" });
      row.status = "pending";
    }
  }

  const totalBudget = input.budgetMicros ?? Number.POSITIVE_INFINITY;
  let totalSpent = Math.max(input.recordedSpendMicros ?? 0, rows.reduce((spent, row) => {
    const cost = (row.result as { costMicros?: unknown } | null)?.costMicros;
    return spent + (typeof cost === "number" && Number.isFinite(cost) ? Math.max(0, cost) : 0);
  }, 0));
  const concurrency = Math.max(1, input.concurrency ?? 1);
  const specByKey = new Map(specs.map((spec) => [spec.key, spec]));

  const failTask = async (error: string): Promise<RunTaskGraphResult> => {
    await input.store.updateRun(runId, { status: "failed", error });
    return { runId, status: "failed", spentMicros: totalSpent, nodes: await input.store.loadNodes(runId) };
  };

  while (true) {
    if (input.signal?.aborted) {
      await input.store.updateRun(runId, { status: "cancelled", error: "cancelled" });
      const pending = await input.store.loadNodes(runId);
      await Promise.all(pending.filter((node) => node.status === "pending" || node.status === "running")
        .map((node) => input.store.updateNode(runId, node.nodeKey, { status: "cancelled", error: "cancelled" })));
      return { runId, status: "cancelled", spentMicros: totalSpent, nodes: await input.store.loadNodes(runId) };
    }

    const current = await input.store.loadNodes(runId);
    if (current.every((row) => row.status === "completed" || row.status === "skipped" || row.status === "failed")) {
      const failed = current.some((row) => row.status === "failed");
      await input.store.updateRun(runId, {
        status: failed ? "failed" : "completed",
        result: { nodes: current.map((row) => ({ key: row.nodeKey, status: row.status, result: row.result })) },
        error: failed ? "node_failed" : null,
      });
      return {
        runId,
        status: failed ? "failed" : "completed",
        spentMicros: totalSpent,
        nodes: current,
      };
    }

    const ready = readyNodes(current).slice(0, concurrency);
    if (ready.length === 0) return failTask("dependency_failed: no runnable node");

    const results = new Map(current.map((node) => [node.nodeKey, node.result]));
    let remaining = Math.max(0, totalBudget - totalSpent);
    await Promise.all(
      ready.map(async (node) => {
        const spec = specByKey.get(node.nodeKey);
        const maxAttempts = spec?.maxAttempts ?? 2;
        const timeoutMs = spec?.timeoutMs ?? 600_000;
        const nodeBudget = spec?.budgetMicros ?? Math.floor(totalBudget / Math.max(1, specs.length));

        if (node.attempt >= maxAttempts) {
          await input.store.updateNode(runId, node.nodeKey, { status: "failed", error: node.error ?? "attempts_exhausted" });
          return;
        }
        const allowance = Math.min(nodeBudget, remaining);
        if (allowance === 0 && nodeBudget > 0 && totalSpent < totalBudget) return;
        if (allowance === 0 && nodeBudget > 0) {
          await input.store.updateNode(runId, node.nodeKey, { status: "failed", error: "budget_exceeded" });
          return;
        }
        remaining -= Number.isFinite(allowance) ? allowance : 0;

        const attempt = node.attempt + 1;
        const binding = node.modelBinding && "bindingVersion" in node.modelBinding
          ? node.modelBinding
          : bindingFor(spec?.model ?? null, runId, node.nodeKey);
        await input.store.updateNode(runId, node.nodeKey, { status: "running", attempt, error: null, modelBinding: binding });
        node.status = "running";
        node.attempt = attempt;

        try {
          const signal = input.signal ?? new AbortController().signal;
          const output = await withTimeout(
            (nodeSignal) =>
              input.executor({
                userId: input.userId,
                runId,
                node,
                dependencies: new Map(node.dependsOn.map((key) => [key, results.get(key)])),
                binding,
                signal: nodeSignal,
                budgetMicros: allowance,
              }),
            timeoutMs,
            signal
          );
          const cost = Math.max(0, output.costMicros ?? 0);
          totalSpent += cost;
          if (cost > allowance) {
            await input.store.updateNode(runId, node.nodeKey, {
              status: "failed",
              result: { output: output.result, costMicros: cost },
              error: "node_budget_exceeded",
            });
            return;
          }
          await input.store.updateNode(runId, node.nodeKey, {
            status: "completed",
            result: { output: output.result, pointers: output.pointers ?? {}, costMicros: cost },
            error: null,
          });
        } catch (error) {
          const message = error instanceof Error ? error.message : String(error);
          const cancelled = input.signal?.aborted ?? false;
          const retryable = !cancelled && attempt < maxAttempts;
          await input.store.updateNode(runId, node.nodeKey, {
            status: cancelled ? "cancelled" : retryable ? "pending" : "failed",
            error: message,
          });
        }
      })
    );
  }
}

/** Resume a checkpointed run: completed nodes are kept, running nodes retried. */
export async function resumeTaskGraph(
  input: Omit<RunTaskGraphInput, "nodes" | "title" | "goal"> & { nodes: readonly TaskNodeSpec[]; title: string; goal: string }
): Promise<RunTaskGraphResult> {
  return runTaskGraph(input);
}
