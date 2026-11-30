-- 逐次模型调用账本：callKey 幂等键 + 信用点快照
ALTER TABLE "ModelUsageRecord"
  ADD COLUMN "creditsConsumed" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN "callKey" TEXT;

CREATE UNIQUE INDEX "ModelUsageRecord_callKey_key"
  ON "ModelUsageRecord"("callKey");

-- 同一文件的 chunkIndex 唯一。先清理历史并发重建产生的重复行，保留最早创建的一条。
DELETE FROM "DocumentChunk" AS keep
USING "DocumentChunk" AS dup
WHERE keep."fileAssetId" IS NOT NULL
  AND keep."fileAssetId" = dup."fileAssetId"
  AND keep."chunkIndex" = dup."chunkIndex"
  AND (keep."createdAt", keep."id") < (dup."createdAt", dup."id");

CREATE UNIQUE INDEX "DocumentChunk_fileAssetId_chunkIndex_key"
  ON "DocumentChunk"("fileAssetId", "chunkIndex");

-- 消息稳定排序：同毫秒按 id 兜底。
CREATE INDEX "Message_conversationId_createdAt_id_idx"
  ON "Message"("conversationId", "createdAt", "id");
