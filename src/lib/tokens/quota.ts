import { prisma } from "@/lib/db";
import { calculateCredits } from "./credits";
import { buildModelUsageLedgerRecord, type UsageSource } from "@/lib/models/usage-ledger";
import type { ServiceTier } from "@/lib/chat/model-catalog";

const CYCLE_DAYS = 30;

export function addDays(date: Date, days: number): Date {
  const result = new Date(date);
  result.setDate(result.getDate() + days);
  return result;
}

export function getCycleEndDate(cycleStartedAt: Date): Date {
  return addDays(cycleStartedAt, CYCLE_DAYS);
}

export function shouldResetCycle(cycleStartedAt: Date): boolean {
  return new Date() >= getCycleEndDate(cycleStartedAt);
}

export function isQuotaEnforced(planCredits: number): boolean {
  // planCredits <= 0 表示 A 测期间不限制额度
  return planCredits > 0;
}

export function getRemainingCredits(user: {
  planCredits: number;
  creditsUsed: number;
}): number | null {
  if (!isQuotaEnforced(user.planCredits)) return null;
  return Math.max(0, user.planCredits - user.creditsUsed);
}

export type RecordTokenUsageInput = {
  userId: string;
  conversationId?: string;
  messageId?: string;
  model: string;
  provider: string;
  inputCacheHitTokens: number;
  inputCacheMissTokens: number;
  outputTokens: number;
  totalTokens: number;
  /** 请求开始时间；DeepSeek/方舟峰谷计费档按它冻结，缺省按低谷计价 */
  requestStartedAt?: Date;
  projectId?: string;
  agentExecutionId?: string;
  taskRunId?: string;
  taskNodeId?: string;
  callRole?: "main" | "sub_agent" | "vision" | "verifier" | "auxiliary" | "embedding" | "rerank";
  providerModelId?: string;
  serviceTier?: ServiceTier;
  reasoningTokens?: number;
  latencyMs?: number;
  usageSource?: UsageSource;
  providerRequestId?: string;
  /** Frozen ModelBinding for this continuous Agent Loop. */
  modelBinding?: unknown;
};

/**
 * 创建 TokenUsage 记录并更新用户累计用量。
 * 若已跨周期，会自动重置 creditsUsed 和 cycleStartedAt。
 */
export async function recordTokenUsage(input: RecordTokenUsageInput) {
  const { requestStartedAt } = input;
  const credits = calculateCredits(
    input.model,
    {
      inputCacheHitTokens: input.inputCacheHitTokens,
      inputCacheMissTokens: input.inputCacheMissTokens,
      outputTokens: input.outputTokens,
    },
    { requestStartedAt }
  );

  const user = await prisma.user.findUnique({
    where: { id: input.userId },
  });
  if (!user) return null;

  const resetCycle = shouldResetCycle(user.cycleStartedAt);
  const cycleStartedAt = resetCycle ? new Date() : user.cycleStartedAt;
  const creditsUsed = resetCycle ? 0 : user.creditsUsed;

  const ledger = buildModelUsageLedgerRecord({
    ...input,
    uncachedInputTokens: input.inputCacheMissTokens,
    cachedInputTokens: input.inputCacheHitTokens,
    at: requestStartedAt ?? new Date(),
  });

  const [usage] = await prisma.$transaction([
    prisma.tokenUsage.create({
      data: {
        userId: input.userId,
        conversationId: input.conversationId,
        messageId: input.messageId,
        model: input.model,
        provider: input.provider,
        inputCacheHitTokens: input.inputCacheHitTokens,
        inputCacheMissTokens: input.inputCacheMissTokens,
        outputTokens: input.outputTokens,
        totalTokens: input.totalTokens,
        creditsConsumed: credits,
      },
    }),
    prisma.user.update({
      where: { id: input.userId },
      data: {
        cycleStartedAt,
        creditsUsed: creditsUsed + credits,
      },
    }),
    prisma.modelUsageRecord.create({ data: ledger }),
  ]);

  return usage;
}

/**
 * 检查用户是否有足够额度发起新请求。
 * 返回 null 表示未启用限制（如 A 测期间）。
 */
export async function checkQuotaForRequest(
  userId: string,
  estimatedCredits: number
): Promise<{ allowed: boolean; remaining: number | null }> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { planCredits: true, creditsUsed: true, cycleStartedAt: true },
  });
  if (!user) return { allowed: false, remaining: null };

  if (!isQuotaEnforced(user.planCredits)) {
    return { allowed: true, remaining: null };
  }

  if (shouldResetCycle(user.cycleStartedAt)) {
    await prisma.user.update({
      where: { id: userId },
      data: { creditsUsed: 0, cycleStartedAt: new Date() },
    });
    return { allowed: true, remaining: user.planCredits };
  }

  const remaining = user.planCredits - user.creditsUsed;
  return { allowed: remaining >= estimatedCredits, remaining };
}
