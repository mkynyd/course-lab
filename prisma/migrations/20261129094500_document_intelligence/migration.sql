-- P1 Document Intelligence. Additive tables; existing FileAsset data untouched.
CREATE TABLE "DocumentParseRun" (
  "id" TEXT NOT NULL,
  "fileAssetId" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'running',
  "parser" TEXT,
  "pipelineVersion" TEXT,
  "pageCount" INTEGER NOT NULL DEFAULT 0,
  "objectCount" INTEGER NOT NULL DEFAULT 0,
  "formulaCount" INTEGER NOT NULL DEFAULT 0,
  "imageCount" INTEGER NOT NULL DEFAULT 0,
  "tableCount" INTEGER NOT NULL DEFAULT 0,
  "charCount" INTEGER NOT NULL DEFAULT 0,
  "parseReport" JSONB,
  "warnings" JSONB,
  "errorMessage" TEXT,
  "metadata" JSONB,
  "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "completedAt" TIMESTAMP(3),
  CONSTRAINT "DocumentParseRun_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "DocumentPage" (
  "id" TEXT NOT NULL,
  "parseRunId" TEXT NOT NULL,
  "fileAssetId" TEXT NOT NULL,
  "pageNumber" INTEGER NOT NULL,
  "pageLabel" TEXT,
  "charCount" INTEGER NOT NULL DEFAULT 0,
  "blockCount" INTEGER NOT NULL DEFAULT 0,
  "metadata" JSONB,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "DocumentPage_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "DocumentObject" (
  "id" TEXT NOT NULL,
  "parseRunId" TEXT NOT NULL,
  "pageId" TEXT,
  "fileAssetId" TEXT NOT NULL,
  "objectType" TEXT NOT NULL,
  "ordinal" INTEGER NOT NULL,
  "blockId" TEXT,
  "locator" JSONB,
  "contentHash" TEXT,
  "text" TEXT,
  "metadata" JSONB,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "DocumentObject_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "DocumentParseRun_fileAssetId_startedAt_idx" ON "DocumentParseRun"("fileAssetId", "startedAt");
CREATE INDEX "DocumentParseRun_userId_startedAt_idx" ON "DocumentParseRun"("userId", "startedAt");
CREATE INDEX "DocumentParseRun_status_idx" ON "DocumentParseRun"("status");
CREATE UNIQUE INDEX "DocumentPage_parseRunId_pageNumber_key" ON "DocumentPage"("parseRunId", "pageNumber");
CREATE INDEX "DocumentPage_fileAssetId_pageNumber_idx" ON "DocumentPage"("fileAssetId", "pageNumber");
CREATE UNIQUE INDEX "DocumentObject_parseRunId_ordinal_key" ON "DocumentObject"("parseRunId", "ordinal");
CREATE INDEX "DocumentObject_fileAssetId_objectType_idx" ON "DocumentObject"("fileAssetId", "objectType");
CREATE INDEX "DocumentObject_pageId_idx" ON "DocumentObject"("pageId");

ALTER TABLE "DocumentParseRun" ADD CONSTRAINT "DocumentParseRun_fileAssetId_fkey" FOREIGN KEY ("fileAssetId") REFERENCES "FileAsset"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "DocumentPage" ADD CONSTRAINT "DocumentPage_parseRunId_fkey" FOREIGN KEY ("parseRunId") REFERENCES "DocumentParseRun"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "DocumentObject" ADD CONSTRAINT "DocumentObject_parseRunId_fkey" FOREIGN KEY ("parseRunId") REFERENCES "DocumentParseRun"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "DocumentObject" ADD CONSTRAINT "DocumentObject_pageId_fkey" FOREIGN KEY ("pageId") REFERENCES "DocumentPage"("id") ON DELETE CASCADE ON UPDATE CASCADE;
