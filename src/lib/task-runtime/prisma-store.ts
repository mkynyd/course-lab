/**
 * P4 Prisma-backed checkpoint store. Node rows are the resume boundary: a
 * restarted worker reloads them instead of replaying the whole task.
 */
import type { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/db";
import type { TaskGraphStore } from "./engine";
import type { TaskNodeRow, TaskNodeSpec, TaskNodeStatus } from "./graph";

function json<T>(value: unknown, fallback: T): T {
  return value === null || value === undefined ? fallback : (value as T);
}

export const prismaTaskGraphStore: TaskGraphStore = {
  async createRun(input) {
    const run = await prisma.taskGraphRun.create({
      data: {
        userId: input.userId,
        projectId: input.projectId ?? null,
        title: input.title,
        goal: input.goal,
        status: "pending",
      },
      select: { id: true },
    });
    return { runId: run.id };
  },

  async ensureNodes(runId, specs: readonly TaskNodeSpec[]) {
    for (const spec of specs) {
      await prisma.taskGraphNode.upsert({
        where: { taskRunId_nodeKey: { taskRunId: runId, nodeKey: spec.key } },
        create: {
          taskRunId: runId,
          nodeKey: spec.key,
          kind: spec.kind,
          title: spec.title,
          status: "pending",
          dependsOn: [...(spec.dependsOn ?? [])] as unknown as Prisma.InputJsonValue,
          ...(spec.model ? { modelBinding: spec.model as unknown as Prisma.InputJsonValue } : {}),
          budgetMicros: spec.budgetMicros ?? null,
        },
        update: {},
      });
    }
    const existing = await prisma.taskGraphRun.findUnique({ where: { id: runId }, select: { plan: true } });
    const priorPlan = existing?.plan && typeof existing.plan === "object" && !Array.isArray(existing.plan) ? existing.plan : {};
    await prisma.taskGraphRun.update({
      where: { id: runId },
      data: {
        plan: {
          ...priorPlan,
          nodes: specs.map((spec) => ({
            key: spec.key,
            kind: spec.kind,
            title: spec.title,
            dependsOn: spec.dependsOn ?? [],
            model: spec.model ?? null,
            budgetMicros: spec.budgetMicros ?? null,
            maxAttempts: spec.maxAttempts ?? null,
            timeoutMs: spec.timeoutMs ?? null,
          })),
        } as unknown as Prisma.InputJsonValue,
      },
    });
  },

  async loadNodes(runId) {
    const rows = await prisma.taskGraphNode.findMany({
      where: { taskRunId: runId },
      orderBy: { createdAt: "asc" },
    });
    return rows.map((row) => ({
      nodeKey: row.nodeKey,
      kind: row.kind,
      title: row.title,
      status: row.status as TaskNodeStatus,
      dependsOn: json<string[]>(row.dependsOn, []),
        modelBinding: json<TaskNodeRow["modelBinding"]>(row.modelBinding, null),
      budgetMicros: row.budgetMicros,
      attempt: row.attempt,
      result: row.result,
      error: row.error,
    }));
  },

  async updateNode(runId, nodeKey, patch) {
    await prisma.taskGraphNode.update({
      where: { taskRunId_nodeKey: { taskRunId: runId, nodeKey } },
      data: {
        ...(patch.status ? { status: patch.status } : {}),
        ...(patch.attempt !== undefined ? { attempt: patch.attempt } : {}),
        ...(patch.error !== undefined ? { error: patch.error } : {}),
        ...(patch.modelBinding ? { modelBinding: patch.modelBinding as unknown as Prisma.InputJsonValue } : {}),
        ...(patch.result !== undefined
          ? { result: patch.result as unknown as Prisma.InputJsonValue }
          : {}),
      },
    });
  },

  async updateRun(runId, patch) {
    await prisma.taskGraphRun.update({
      where: { id: runId },
      data: {
        ...(patch.status ? { status: patch.status } : {}),
        ...(patch.error !== undefined ? { error: patch.error } : {}),
        ...(patch.result !== undefined
          ? { result: patch.result as unknown as Prisma.InputJsonValue }
          : {}),
      },
    });
  },
};
