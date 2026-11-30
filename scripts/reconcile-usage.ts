/**
 * 用量对账（只读）。
 *
 * 校验三件事：
 * 1. 每个助手消息：逐次调用账本之和 == 消息级 TokenUsage.creditsConsumed；
 * 2. 当前计费周期内：用户 creditsUsed == 该周期 ModelUsageRecord.creditsConsumed 之和；
 * 3. 取消/失败执行是否留下了消息级用量（有 checkpoint.usage 但无 TokenUsage）。
 *
 * 用法：
 *   npm run diag:usage-reconcile
 *   npm run diag:usage-reconcile -- --since 2026-11-01 --strict
 */
import { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/db";

function arg(name: string): string | undefined {
  const index = process.argv.indexOf(`--${name}`);
  return index >= 0 ? process.argv[index + 1] : undefined;
}

async function main() {
  const since = arg("since") ? new Date(arg("since") as string) : null;
  const strict = process.argv.includes("--strict");
  let problems = 0;

  const messageRows = await prisma.$queryRaw<
    Array<{
      messageId: string;
      ledgerCredits: number | null;
      messageCredits: number;
    }>
  >`
    SELECT tu."messageId" AS "messageId",
           SUM(mur."creditsConsumed")::int AS "ledgerCredits",
           tu."creditsConsumed" AS "messageCredits"
    FROM "TokenUsage" tu
    LEFT JOIN "ModelUsageRecord" mur ON mur."messageId" = tu."messageId"
    WHERE tu."messageId" IS NOT NULL
      ${since ? Prisma.sql`AND tu."createdAt" >= ${since}` : Prisma.empty}
    GROUP BY tu."messageId", tu."creditsConsumed"
    HAVING COALESCE(SUM(mur."creditsConsumed"), 0) <> tu."creditsConsumed"
    ORDER BY tu."messageId"
    LIMIT 200
  `;
  if (messageRows.length > 0) {
    problems += messageRows.length;
    console.log(`[message] 账本与消息汇总不一致：${messageRows.length} 条`);
    for (const row of messageRows.slice(0, 20)) {
      console.log(
        `  ${row.messageId}: ledger=${row.ledgerCredits ?? 0} message=${row.messageCredits}`
      );
    }
  }

  const userRows = await prisma.$queryRaw<
    Array<{
      userId: string;
      used: number;
      ledger: number | null;
    }>
  >`
    SELECT u."id" AS "userId",
           u."creditsUsed" AS "used",
           SUM(mur."creditsConsumed")::int AS "ledger"
    FROM "User" u
    LEFT JOIN "ModelUsageRecord" mur
      ON mur."userId" = u."id" AND mur."createdAt" >= u."cycleStartedAt"
    WHERE u."planCredits" > 0
    GROUP BY u."id", u."creditsUsed"
    HAVING u."creditsUsed" <> COALESCE(SUM(mur."creditsConsumed"), 0)
    ORDER BY u."id"
    LIMIT 200
  `;
  if (userRows.length > 0) {
    problems += userRows.length;
    console.log(`[user] 周期额度与账本不一致：${userRows.length} 人`);
    for (const row of userRows.slice(0, 20)) {
      console.log(
        `  ${row.userId}: creditsUsed=${row.used} ledger=${row.ledger ?? 0}`
      );
    }
  }

  const cancelledMissing = await prisma.$queryRaw<
    Array<{ id: string; status: string }>
  >`
    SELECT e."id", e."status"
    FROM "AgentExecution" e
    LEFT JOIN "TokenUsage" tu ON tu."messageId" = e."assistantMessageId"
    WHERE e."status" IN ('cancelled', 'failed')
      AND e."checkpoint" ? 'usage'
      AND tu."id" IS NULL
    ORDER BY e."createdAt" DESC
    LIMIT 50
  `;
  if (cancelledMissing.length > 0) {
    console.log(
      `[execution] 已产生用量但无消息汇总的取消/失败执行：${cancelledMissing.length} 条（历史记录可能早于逐次入账）`
    );
    for (const row of cancelledMissing.slice(0, 10)) {
      console.log(`  ${row.id} (${row.status})`);
    }
  }

  console.log(
    problems === 0
      ? "对账通过：消息汇总与周期额度均与逐次账本一致。"
      : `对账发现 ${problems} 处不一致。`
  );
  await prisma.$disconnect();
  if (strict && problems > 0) process.exitCode = 1;
}

main().catch(async (error) => {
  console.error(error);
  await prisma.$disconnect();
  process.exitCode = 1;
});
