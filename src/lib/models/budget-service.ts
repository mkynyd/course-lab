import { prisma } from "@/lib/db";
import { checkBudget, resolveBudgetPolicy, type BudgetDecision } from "./budget";
import { estimateCostMicros } from "./pricing";
import { getModelCatalogEntry } from "@/lib/chat/model-catalog";

/** Use Asia/Shanghai fixed +08:00 for budget calendar boundaries. */
export function startOfShanghaiDay(now = new Date()): Date {
  const shifted = new Date(now.getTime() + 8 * 60 * 60 * 1000);
  return new Date(
    Date.UTC(shifted.getUTCFullYear(), shifted.getUTCMonth(), shifted.getUTCDate()) -
      8 * 60 * 60 * 1000
  );
}

export function startOfShanghaiMonth(now = new Date()): Date {
  const shifted = new Date(now.getTime() + 8 * 60 * 60 * 1000);
  return new Date(
    Date.UTC(shifted.getUTCFullYear(), shifted.getUTCMonth(), 1) -
      8 * 60 * 60 * 1000
  );
}

export function estimateRequestMicros(input: {
  model: string;
  inputText: string;
  maxOutputTokens?: number;
  now?: Date;
}): number | null {
  const entry = getModelCatalogEntry(input.model);
  if (!entry) return null;
  const estimatedInput = Math.ceil(input.inputText.length / 3);
  return estimateCostMicros({
    providerId: entry.provider,
    logicalModelId: entry.id,
    providerModelId: entry.wireId,
    at: input.now ?? new Date(),
    usage: {
      uncachedInputTokens: estimatedInput,
      cachedInputTokens: 0,
      outputTokens: input.maxOutputTokens ?? entry.defaultOutputTokens ?? 8_192,
    },
  })?.costMicros ?? null;
}

/**
 * Pre-flight hard budget gate. Disabled unless MODEL_BUDGET_ENFORCED=1 so
 * self-hosting installations without limits keep their current behavior.
 */
export async function enforceModelBudget(input: {
  userId: string;
  estimatedMicros: number | null;
  now?: Date;
}): Promise<BudgetDecision | null> {
  if (process.env.MODEL_BUDGET_ENFORCED !== "1") return null;
  const policy = resolveBudgetPolicy();
  if (
    policy.taskMicros === null &&
    policy.userDailyMicros === null &&
    policy.userMonthlyMicros === null &&
    policy.globalMicros === null
  ) return null;

  const now = input.now ?? new Date();
  const dayStart = startOfShanghaiDay(now);
  const monthStart = startOfShanghaiMonth(now);
  const [daily, monthly, global] = await Promise.all([
    prisma.modelUsageRecord.aggregate({
      where: { userId: input.userId, createdAt: { gte: dayStart } },
      _sum: { costMicros: true },
    }),
    prisma.modelUsageRecord.aggregate({
      where: { userId: input.userId, createdAt: { gte: monthStart } },
      _sum: { costMicros: true },
    }),
    prisma.modelUsageRecord.aggregate({
      where: { createdAt: { gte: monthStart } },
      _sum: { costMicros: true },
    }),
  ]);

  return checkBudget({
    policy,
    estimatedMicros: input.estimatedMicros ?? 0,
    usage: {
      userDailyUsedMicros: daily._sum.costMicros ?? 0,
      userMonthlyUsedMicros: monthly._sum.costMicros ?? 0,
      globalUsedMicros: global._sum.costMicros ?? 0,
    },
  });
}
