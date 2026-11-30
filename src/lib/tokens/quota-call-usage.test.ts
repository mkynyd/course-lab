import { describe, it, expect, vi, beforeEach } from "vitest";

type LedgerRow = {
  callKey: string;
  creditsConsumed: number;
  userId: string;
  costMicros: number | null;
};

const { state, prismaMock } = vi.hoisted(() => {
  const state = {
    user: {
      id: "user-1",
      cycleStartedAt: new Date(),
      creditsUsed: 0,
    },
    ledgers: new Map<string, LedgerRow>(),
    tokenUsage: new Map<string, Record<string, unknown>>(),
    increments: 0,
    resets: 0,
    planCredits: 100,
    reserved: 0,
    reservations: new Map<string, { id: string; status: string; credits: number }>(),
  };
  const prismaMock = {
    user: {
      findUnique: vi.fn(async () => ({
        id: state.user.id,
        cycleStartedAt: state.user.cycleStartedAt,
        planCredits: state.planCredits,
        creditsUsed: state.user.creditsUsed,
      })),
      updateMany: vi.fn(
        async (args: {
          where: { cycleStartedAt: Date };
          data: { creditsUsed: number; cycleStartedAt: Date };
        }) => {
          if (
            args.where.cycleStartedAt.getTime() !==
            state.user.cycleStartedAt.getTime()
          ) {
            return { count: 0 };
          }
          state.user.creditsUsed = args.data.creditsUsed;
          state.user.cycleStartedAt = args.data.cycleStartedAt;
          state.resets += 1;
          return { count: 1 };
        }
      ),
      update: vi.fn(
        async (args: { data: { creditsUsed: { increment: number } } }) => {
          state.user.creditsUsed += args.data.creditsUsed.increment;
          state.increments += 1;
          return { id: state.user.id };
        }
      ),
    },
    modelUsageRecord: {
      create: vi.fn(async (args: { data: LedgerRow }) => {
        if (state.ledgers.has(args.data.callKey)) {
          throw Object.assign(new Error("unique"), { code: "P2002" });
        }
        state.ledgers.set(args.data.callKey, args.data);
        return { id: args.data.callKey };
      }),
      findUnique: vi.fn(async (args: { where: { callKey: string } }) => {
        const row = state.ledgers.get(args.where.callKey);
        return row ? { creditsConsumed: row.creditsConsumed } : null;
      }),
    },
    tokenUsage: {
      upsert: vi.fn(
        async (args: {
          where: { messageId: string };
          create: Record<string, unknown>;
          update: Record<string, unknown>;
        }) => {
          const existing = state.tokenUsage.get(args.where.messageId);
          const row = existing ? args.update : args.create;
          state.tokenUsage.set(args.where.messageId, row);
          return row;
        }
      ),
    },
    quotaReservation: {
      findUnique: vi.fn(async (args: { where: { runKey: string } }) => {
        const row = state.reservations.get(args.where.runKey);
        return row ? { id: row.id, status: row.status } : null;
      }),
      create: vi.fn(
        async (args: { data: { runKey: string; credits: number } }) => {
          const row = {
            id: `res-${args.data.runKey}`,
            status: "reserved",
            credits: args.data.credits,
          };
          state.reservations.set(args.data.runKey, row);
          return { id: row.id };
        }
      ),
    },
    $executeRaw: vi.fn(async () => 1),
    $queryRaw: vi.fn(async () => [{ reserved: state.reserved }]),
    $transaction: vi.fn(
      async (fn: (tx: typeof prismaMock) => unknown) => fn(prismaMock)
    ),
  };
  return { state, prismaMock };
});

vi.mock("@/lib/db", () => ({ prisma: prismaMock }));

import {
  recordModelCallUsage,
  recordMessageTokenUsage,
  reserveQuota,
} from "./quota";

function callInput(callKey: string) {
  return {
    userId: "user-1",
    messageId: "msg-1",
    model: "deepseek-v4-flash",
    provider: "deepseek",
    inputCacheHitTokens: 0,
    inputCacheMissTokens: 1_000,
    outputTokens: 1_000,
    totalTokens: 2_000,
    callKey,
  };
}

beforeEach(() => {
  vi.clearAllMocks();
  state.user = {
    id: "user-1",
    cycleStartedAt: new Date(),
    creditsUsed: 0,
  };
  state.ledgers.clear();
  state.tokenUsage.clear();
  state.increments = 0;
  state.resets = 0;
  state.planCredits = 100;
  state.reserved = 0;
  state.reservations.clear();
});

describe("recordModelCallUsage", () => {
  it("writes one ledger row and increments credits", async () => {
    const result = await recordModelCallUsage(callInput("run:1:0:main"));

    expect(result).toEqual({ credits: 3, duplicate: false });
    expect(state.ledgers.size).toBe(1);
    expect(state.user.creditsUsed).toBe(3);
    expect(state.increments).toBe(1);
  });

  it("is idempotent for the same callKey", async () => {
    await recordModelCallUsage(callInput("run:1:0:main"));
    const second = await recordModelCallUsage(callInput("run:1:0:main"));

    expect(second).toEqual({ credits: 3, duplicate: true });
    expect(state.ledgers.size).toBe(1);
    expect(state.user.creditsUsed).toBe(3);
    expect(state.increments).toBe(1);
  });

  it("bills a retry attempt separately", async () => {
    await recordModelCallUsage(callInput("run:1:0:main"));
    await recordModelCallUsage(callInput("run:2:0:main"));

    expect(state.ledgers.size).toBe(2);
    expect(state.user.creditsUsed).toBe(6);
  });

  it("resets an expired cycle instead of adding to stale usage", async () => {
    state.user.cycleStartedAt = new Date(Date.now() - 31 * 24 * 60 * 60 * 1000);
    state.user.creditsUsed = 900;

    await recordModelCallUsage(callInput("run:1:0:main"));

    expect(state.resets).toBe(1);
    expect(state.user.creditsUsed).toBe(3);
    expect(state.increments).toBe(0);
  });
});

describe("recordMessageTokenUsage", () => {
  it("upserts by messageId without touching quota", async () => {
    const input = {
      ...callInput("unused"),
      creditsConsumed: 3,
    };
    await recordMessageTokenUsage(input);
    await recordMessageTokenUsage({ ...input, creditsConsumed: 3 });

    expect(state.tokenUsage.size).toBe(1);
    expect(state.user.creditsUsed).toBe(0);
    expect(prismaMock.user.update).not.toHaveBeenCalled();
  });
});

describe("reserveQuota", () => {
  it("reserves the current available balance up to the per-turn cap when credits=0", async () => {
    state.user.creditsUsed = 10;
    const result = await reserveQuota({
      userId: "user-1",
      runKey: "chat:user-1:run-1",
      credits: 0,
      maxCredits: 40,
    });

    expect(result.allowed).toBe(true);
    expect(state.reservations.get("chat:user-1:run-1")?.credits).toBe(40);
    expect(result.remaining).toBe(50);
  });

  it("denies a new request once the available balance is exhausted", async () => {
    state.user.creditsUsed = 100;
    const result = await reserveQuota({
      userId: "user-1",
      runKey: "chat:user-1:run-2",
      credits: 0,
      maxCredits: 40,
    });

    expect(result.allowed).toBe(false);
    expect(state.reservations.size).toBe(0);
  });

  it("reuses an existing reservation for the same runKey", async () => {
    state.reservations.set("chat:user-1:run-3", {
      id: "res-existing",
      status: "reserved",
      credits: 30,
    });
    const result = await reserveQuota({
      userId: "user-1",
      runKey: "chat:user-1:run-3",
      credits: 0,
      maxCredits: 40,
    });

    expect(result.allowed).toBe(true);
    expect(result.reservationId).toBe("res-existing");
  });
});
