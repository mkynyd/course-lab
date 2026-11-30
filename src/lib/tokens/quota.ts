import { prisma } from "@/lib/db";
import type { Prisma } from "@/generated/prisma/client";
import { calculateCredits } from "./credits";
import { buildModelUsageLedgerRecord, type UsageSource } from "@/lib/models/usage-ledger";
import type { ServiceTier } from "@/lib/chat/model-catalog";

const CYCLE_DAYS = 30;

function isUniqueViolation(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    (error as { code?: unknown }).code === "P2002"
  );
}

export function addDays(date: Date, days: number): Date {
  const result = new Date(date);
  result.setDate(result.getDate() + days);
  return result;
}

export function getCycleEndDate(cycleStartedAt: Date): Date {
  return addDays(cycleStartedAt, CYCLE_DAYS);
}

export function shouldResetCycle(cycleStartedAt: Date): boolean {
  return shouldResetCycleAt(cycleStartedAt, new Date());
}

export function shouldResetCycleAt(
  cycleStartedAt: Date,
  now: Date
): boolean {
  return now >= getCycleEndDate(cycleStartedAt);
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
        creditsUsed: resetCycle ? credits : { increment: credits },
      },
    }),
    prisma.modelUsageRecord.create({ data: ledger }),
  ]);

  return usage;
}

/**
 * 单次实际模型调用入账：一次 provider 调用一条 ModelUsageRecord，并立即计入
 * 用户额度。callKey 由调用方按 `execution:attempt:round:role` 生成；重复回调
 * 命中唯一键时不重复扣费。
 *
 * 与 recordTokenUsage 的分工：Agent Loop 内部逐轮调用本函数；消息级汇总只写
 * TokenUsage（recordMessageTokenUsage），不再二次累加额度。
 */
export async function recordModelCallUsage(
  input: RecordTokenUsageInput & { callKey: string }
): Promise<{ credits: number; duplicate: boolean }> {
  const credits = calculateCredits(
    input.model,
    {
      inputCacheHitTokens: input.inputCacheHitTokens,
      inputCacheMissTokens: input.inputCacheMissTokens,
      outputTokens: input.outputTokens,
    },
    { requestStartedAt: input.requestStartedAt }
  );

  const ledger = buildModelUsageLedgerRecord({
    ...input,
    uncachedInputTokens: input.inputCacheMissTokens,
    cachedInputTokens: input.inputCacheHitTokens,
    at: input.requestStartedAt ?? new Date(),
  });

  try {
    await prisma.$transaction(async (tx) => {
      await tx.modelUsageRecord.create({
        data: {
          ...ledger,
          creditsConsumed: credits,
          callKey: input.callKey,
        },
      });
      await incrementCreditsUsed(tx, input.userId, credits);
    });
    return { credits, duplicate: false };
  } catch (error) {
    if (!isUniqueViolation(error)) throw error;
    const existing = await prisma.modelUsageRecord.findUnique({
      where: { callKey: input.callKey },
      select: { creditsConsumed: true },
    });
    return { credits: existing?.creditsConsumed ?? credits, duplicate: true };
  }
}

async function incrementCreditsUsed(
  tx: Prisma.TransactionClient,
  userId: string,
  credits: number
) {
  if (credits <= 0) return;
  const user = await tx.user.findUnique({
    where: { id: userId },
    select: { cycleStartedAt: true },
  });
  if (!user) return;
  const now = new Date();
  if (shouldResetCycleAt(user.cycleStartedAt, now)) {
    const reset = await tx.user.updateMany({
      where: { id: userId, cycleStartedAt: user.cycleStartedAt },
      data: { creditsUsed: credits, cycleStartedAt: now },
    });
    if (reset.count === 1) return;
  }
  await tx.user.update({
    where: { id: userId },
    data: { creditsUsed: { increment: credits } },
  });
}

/**
 * 消息级用量汇总。TokenUsage.messageId 唯一，重复完成/恢复写入按 messageId
 * upsert 保持幂等；额度已由逐次调用入账，这里不再累加，避免双重扣费。
 */
export async function recordMessageTokenUsage(
  input: RecordTokenUsageInput & { creditsConsumed: number }
) {
  if (!input.messageId) {
    throw new Error("recordMessageTokenUsage requires messageId");
  }
  const data = {
    userId: input.userId,
    conversationId: input.conversationId,
    messageId: input.messageId,
    model: input.model,
    provider: input.provider,
    inputCacheHitTokens: input.inputCacheHitTokens,
    inputCacheMissTokens: input.inputCacheMissTokens,
    outputTokens: input.outputTokens,
    totalTokens: input.totalTokens,
    creditsConsumed: input.creditsConsumed,
  };
  return prisma.tokenUsage.upsert({
    where: { messageId: input.messageId },
    create: data,
    update: data,
  });
}

/**
 * 原子额度预留：同一用户的并发请求按 userId 串行检查，避免 TOCTOU 超发。
 * 返回的 reservationId 在调用结束后 settle 或 release；崩溃遗留由 TTL 失效。
 */
export async function reserveQuota(input: {
  userId: string;
  runKey: string;
  /**
   * 固定预留额度；传 0 表示按当前可用额度预留（用于聊天这类请求前
   * 无法精确估算最终用量的场景），由 maxCredits 限制单次占用上限。
   */
  credits: number;
  maxCredits?: number;
  ttlMinutes?: number;
}): Promise<{
  allowed: boolean;
  reservationId: string | null;
  remaining: number | null;
}> {
  const credits = Math.max(0, Math.ceil(input.credits));
  const ttlMinutes = input.ttlMinutes ?? 15;
  try {
    return await prisma.$transaction(async (tx) => {
      // 同一用户的额度检查串行化，避免并发请求同时读到旧余额。
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${input.userId}))`;

      const existing = await tx.quotaReservation.findUnique({
        where: { runKey: input.runKey },
        select: { id: true, status: true },
      });
      if (existing?.status === "reserved") {
        return {
          allowed: true,
          reservationId: existing.id,
          remaining: null,
        };
      }

      const user = await tx.user.findUnique({
        where: { id: input.userId },
        select: {
          planCredits: true,
          creditsUsed: true,
          cycleStartedAt: true,
        },
      });
      if (!user) {
        return { allowed: false, reservationId: null, remaining: null };
      }
      if (!isQuotaEnforced(user.planCredits)) {
        return { allowed: true, reservationId: null, remaining: null };
      }

      const now = new Date();
      let used = user.creditsUsed;
      if (shouldResetCycleAt(user.cycleStartedAt, now)) {
        const reset = await tx.user.updateMany({
          where: { id: input.userId, cycleStartedAt: user.cycleStartedAt },
          data: { creditsUsed: 0, cycleStartedAt: now },
        });
        if (reset.count === 1) used = 0;
      }

      const reservedRows = await tx.$queryRaw<Array<{ reserved: number }>>`
        SELECT COALESCE(SUM("credits"), 0)::int AS "reserved"
        FROM "QuotaReservation"
        WHERE "userId" = ${input.userId}
          AND "status" = 'reserved'
          AND "expiresAt" > ${now}
      `;
      const reserved = reservedRows[0]?.reserved ?? 0;
      const available = user.planCredits - used - reserved;
      const targetCredits =
        credits > 0
          ? credits
          : Math.min(available, Math.max(1, input.maxCredits ?? 100));
      if (credits > 0 && available < credits) {
        return {
          allowed: false,
          reservationId: null,
          remaining: Math.max(0, available),
        };
      }
      if (credits === 0 && available < 1) {
        return {
          allowed: false,
          reservationId: null,
          remaining: 0,
        };
      }

      const row = await tx.quotaReservation.create({
        data: {
          userId: input.userId,
          runKey: input.runKey,
          credits: targetCredits,
          expiresAt: new Date(now.getTime() + ttlMinutes * 60_000),
        },
      });
      return {
        allowed: true,
        reservationId: row.id,
        remaining: available - targetCredits,
      };
    });
  } catch (error) {
    if (!isUniqueViolation(error)) throw error;
    const existing = await prisma.quotaReservation.findUnique({
      where: { runKey: input.runKey },
      select: { id: true },
    });
    return {
      allowed: Boolean(existing),
      reservationId: existing?.id ?? null,
      remaining: null,
    };
  }
}

export async function settleQuotaReservation(runKey: string): Promise<boolean> {
  const result = await prisma.quotaReservation.updateMany({
    where: { runKey, status: "reserved" },
    data: { status: "settled", settledAt: new Date() },
  });
  return result.count === 1;
}

export async function releaseQuotaReservation(runKey: string): Promise<boolean> {
  const result = await prisma.quotaReservation.updateMany({
    where: { runKey, status: "reserved" },
    data: { status: "released", settledAt: new Date() },
  });
  return result.count === 1;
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
