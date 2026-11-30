-- 额度预留：并发请求先占位，结算/释放改状态，崩溃由 expiresAt 失效。
CREATE TABLE "QuotaReservation" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "runKey" TEXT NOT NULL,
    "credits" INTEGER NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'reserved',
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "settledAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "QuotaReservation_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "QuotaReservation_runKey_key"
  ON "QuotaReservation"("runKey");

CREATE INDEX "QuotaReservation_userId_status_expiresAt_idx"
  ON "QuotaReservation"("userId", "status", "expiresAt");
