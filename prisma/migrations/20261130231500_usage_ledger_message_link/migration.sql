-- 账本行关联消息，用于逐次调用与消息级汇总对账。
ALTER TABLE "ModelUsageRecord" ADD COLUMN "messageId" TEXT;

CREATE INDEX "ModelUsageRecord_messageId_idx"
  ON "ModelUsageRecord"("messageId");
