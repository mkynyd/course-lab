-- P1 Usage Ledger. New table only; existing TokenUsage rows remain readable.
CREATE TABLE "ModelUsageRecord" (
  "id" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "projectId" TEXT,
  "conversationId" TEXT,
  "agentExecutionId" TEXT,
  "taskRunId" TEXT,
  "taskNodeId" TEXT,
  "callRole" TEXT NOT NULL DEFAULT 'main',
  "provider" TEXT NOT NULL,
  "logicalModelId" TEXT NOT NULL,
  "providerModelId" TEXT NOT NULL,
  "endpointId" TEXT,
  "serviceTier" TEXT NOT NULL DEFAULT 'standard',
  "pricingVersion" TEXT NOT NULL,
  "currency" TEXT NOT NULL DEFAULT 'CNY',
  "uncachedInputTokens" INTEGER NOT NULL DEFAULT 0,
  "cachedInputTokens" INTEGER NOT NULL DEFAULT 0,
  "outputTokens" INTEGER NOT NULL DEFAULT 0,
  "reasoningTokens" INTEGER NOT NULL DEFAULT 0,
  "totalTokens" INTEGER NOT NULL DEFAULT 0,
  "costMicros" INTEGER,
  "latencyMs" INTEGER,
  "status" TEXT NOT NULL DEFAULT 'completed',
  "usageSource" TEXT NOT NULL DEFAULT 'unknown',
  "providerRequestId" TEXT,
  "modelBinding" JSONB,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "ModelUsageRecord_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "ModelUsageRecord_userId_createdAt_idx" ON "ModelUsageRecord"("userId", "createdAt");
CREATE INDEX "ModelUsageRecord_logicalModelId_createdAt_idx" ON "ModelUsageRecord"("logicalModelId", "createdAt");
CREATE INDEX "ModelUsageRecord_agentExecutionId_idx" ON "ModelUsageRecord"("agentExecutionId");
CREATE INDEX "ModelUsageRecord_projectId_createdAt_idx" ON "ModelUsageRecord"("projectId", "createdAt");
CREATE INDEX "ModelUsageRecord_pricingVersion_idx" ON "ModelUsageRecord"("pricingVersion");
