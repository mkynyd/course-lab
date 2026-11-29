CREATE TABLE "KnowledgeCoverage" (
  "id" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "projectId" TEXT,
  "taskId" TEXT,
  "fileAssetId" TEXT NOT NULL,
  "parseRunId" TEXT,
  "query" TEXT NOT NULL,
  "level" TEXT NOT NULL,
  "verdict" TEXT NOT NULL,
  "evidenceIds" JSONB,
  "metadata" JSONB,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "KnowledgeCoverage_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "EvidenceRecord" (
  "id" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "projectId" TEXT,
  "taskId" TEXT,
  "fileAssetId" TEXT NOT NULL,
  "parseRunId" TEXT,
  "pageNumber" INTEGER,
  "objectId" TEXT,
  "query" TEXT NOT NULL,
  "excerpt" TEXT NOT NULL,
  "locator" JSONB,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "EvidenceRecord_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "TaskGraphRun" (
  "id" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "projectId" TEXT,
  "title" TEXT NOT NULL,
  "goal" TEXT NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'pending',
  "plan" JSONB,
  "result" JSONB,
  "error" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "TaskGraphRun_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "TaskGraphNode" (
  "id" TEXT NOT NULL,
  "taskRunId" TEXT NOT NULL,
  "nodeKey" TEXT NOT NULL,
  "kind" TEXT NOT NULL,
  "title" TEXT NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'pending',
  "dependsOn" JSONB,
  "modelBinding" JSONB,
  "budgetMicros" INTEGER,
  "attempt" INTEGER NOT NULL DEFAULT 0,
  "result" JSONB,
  "error" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "TaskGraphNode_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "ArtifactBuild" (
  "id" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "projectId" TEXT,
  "taskId" TEXT,
  "kind" TEXT NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'pending',
  "spec" JSONB,
  "outputPath" TEXT,
  "manifest" JSONB,
  "error" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "ArtifactBuild_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "ArtifactVersion" (
  "id" TEXT NOT NULL,
  "buildId" TEXT NOT NULL,
  "version" INTEGER NOT NULL,
  "path" TEXT NOT NULL,
  "sha256" TEXT NOT NULL,
  "bytes" INTEGER NOT NULL,
  "mimeType" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "ArtifactVersion_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "KnowledgeCoverage_fileAssetId_createdAt_idx" ON "KnowledgeCoverage"("fileAssetId", "createdAt");
CREATE INDEX "KnowledgeCoverage_taskId_idx" ON "KnowledgeCoverage"("taskId");
CREATE INDEX "KnowledgeCoverage_userId_createdAt_idx" ON "KnowledgeCoverage"("userId", "createdAt");
CREATE INDEX "EvidenceRecord_fileAssetId_createdAt_idx" ON "EvidenceRecord"("fileAssetId", "createdAt");
CREATE INDEX "EvidenceRecord_taskId_idx" ON "EvidenceRecord"("taskId");
CREATE INDEX "TaskGraphRun_userId_status_createdAt_idx" ON "TaskGraphRun"("userId", "status", "createdAt");
CREATE UNIQUE INDEX "TaskGraphNode_taskRunId_nodeKey_key" ON "TaskGraphNode"("taskRunId", "nodeKey");
CREATE INDEX "TaskGraphNode_taskRunId_status_idx" ON "TaskGraphNode"("taskRunId", "status");
CREATE INDEX "ArtifactBuild_userId_status_createdAt_idx" ON "ArtifactBuild"("userId", "status", "createdAt");
CREATE UNIQUE INDEX "ArtifactVersion_buildId_version_key" ON "ArtifactVersion"("buildId", "version");
CREATE INDEX "ArtifactVersion_buildId_idx" ON "ArtifactVersion"("buildId");
