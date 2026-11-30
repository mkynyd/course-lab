/**
 * 额度预留数据库契约（真实 PostgreSQL）。
 *
 * mock 无法证明 pg_advisory_xact_lock 的并发串行化，也无法证明
 * QuotaReservation 唯一键在并发下的行为，因此这里用真实库验证：
 * 1) 同一用户并发预留不会超发；
 * 2) 同一 runKey 重复预留幂等；
 * 3) 结算/释放只影响 reserved 状态。
 */

import { randomUUID } from "node:crypto";

import { PrismaPg } from "@prisma/adapter-pg";
import { Pool } from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { PrismaClient } from "@/generated/prisma/client";
import {
  releaseQuotaReservation,
  reserveQuota,
  settleQuotaReservation,
} from "@/lib/tokens/quota";

const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const prisma = new PrismaClient({ adapter: new PrismaPg(pool) });
const createdUserIds: string[] = [];

afterAll(async () => {
  if (createdUserIds.length > 0) {
    await prisma.quotaReservation.deleteMany({
      where: { userId: { in: createdUserIds } },
    });
    await prisma.user.deleteMany({ where: { id: { in: createdUserIds } } });
  }
  await prisma.$disconnect();
  await pool.end();
});

beforeAll(async () => {
  await prisma.$queryRaw`SELECT 1`;
});

async function createQuotaUser(input: {
  planCredits: number;
  creditsUsed: number;
}) {
  const user = await prisma.user.create({
    data: {
      email: `quota-${randomUUID()}@example.test`,
      passwordHash: "integration-only",
      planCredits: input.planCredits,
      creditsUsed: input.creditsUsed,
      cycleStartedAt: new Date(),
    },
  });
  createdUserIds.push(user.id);
  return user;
}

describe("quota reservation database contracts", () => {
  it("serializes concurrent reservations without overspending the plan", async () => {
    const user = await createQuotaUser({ planCredits: 100, creditsUsed: 0 });

    const attempts = await Promise.all(
      [1, 2, 3].map((index) =>
        reserveQuota({
          userId: user.id,
          runKey: `concurrent-${user.id}-${index}`,
          credits: 60,
          ttlMinutes: 5,
        })
      )
    );

    expect(attempts.filter((attempt) => attempt.allowed)).toHaveLength(1);
    const reserved = await prisma.quotaReservation.aggregate({
      where: { userId: user.id, status: "reserved" },
      _sum: { credits: true },
    });
    expect(reserved._sum.credits).toBe(60);
  });

  it("is idempotent for the same runKey and settles only reserved rows", async () => {
    const user = await createQuotaUser({ planCredits: 50, creditsUsed: 0 });
    const runKey = `idempotent-${user.id}`;

    const first = await reserveQuota({
      userId: user.id,
      runKey,
      credits: 20,
    });
    const second = await reserveQuota({
      userId: user.id,
      runKey,
      credits: 20,
    });

    expect(first.allowed).toBe(true);
    expect(second.allowed).toBe(true);
    expect(second.reservationId).toBe(first.reservationId);
    expect(await settleQuotaReservation(runKey)).toBe(true);
    expect(await settleQuotaReservation(runKey)).toBe(false);
    expect(await releaseQuotaReservation(runKey)).toBe(false);
  });

  it("counts unexpired reservations against the available balance", async () => {
    const user = await createQuotaUser({ planCredits: 100, creditsUsed: 0 });
    await prisma.quotaReservation.create({
      data: {
        userId: user.id,
        runKey: `expired-${user.id}`,
        credits: 90,
        status: "reserved",
        expiresAt: new Date(Date.now() - 60_000),
      },
    });

    const result = await reserveQuota({
      userId: user.id,
      runKey: `after-expired-${user.id}`,
      credits: 20,
    });

    expect(result.allowed).toBe(true);
    expect(result.remaining).toBe(80);
  });
});
