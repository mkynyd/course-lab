import { artifactDownloadFormats, artifactDownloadUrl, type ArtifactDownloadFormat } from "@/lib/artifacts/download";
import type { ToolExecutionContext } from "@/lib/agent/tool-executor";
import { prisma } from "@/lib/db";
import { safeExportFilename } from "@/lib/export/filename";
import { findVerifiedBuild, readVerifiedBuild } from "./manifest";

export function buildDownloadFormat(kind: string): ArtifactDownloadFormat | null {
  if (kind === "latex-pdf" || kind === "pdf") return "pdf";
  return kind === "docx" || kind === "pptx" ? kind : null;
}

export async function publishVerifiedBuild(ctx: ToolExecutionContext, input: {
  buildId: string;
  title: string;
  content: string;
}) {
  ctx.signal?.throwIfAborted();
  const file = await findVerifiedBuild(ctx.userId, input.buildId);
  if (!file || file.build.projectId !== (ctx.projectId ?? null)) throw new Error("成果物不存在");
  const format = buildDownloadFormat(file.build.kind);
  if (!format) throw new Error("不支持的成果物格式");

  const run = ctx.agentExecutionId ? await prisma.agentExecution.findFirst({
    where: { id: ctx.agentExecutionId, userId: ctx.userId, conversationId: ctx.conversationId },
    select: { assistantMessageId: true },
  }) : null;
  ctx.signal?.throwIfAborted();
  const title = input.title.trim().slice(0, 150);
  const artifact = await prisma.artifact.upsert({
    where: { id: input.buildId },
    create: {
      id: input.buildId, userId: ctx.userId, projectId: ctx.projectId ?? null,
      conversationId: ctx.conversationId, messageId: run?.assistantMessageId ?? null,
      title, type: "general", format: "markdown", content: input.content,
      metadata: { delivery: format, verifiedBuildId: input.buildId },
    },
    update: {},
    select: { id: true, userId: true },
  });
  if (artifact.userId !== ctx.userId) throw new Error("成果物不存在");
  return {
    artifactId: artifact.id, format, bytes: file.version.bytes,
    filename: safeExportFilename(title, artifactDownloadFormats[format].extension),
    downloadUrl: artifactDownloadUrl(artifact.id, format),
  };
}

export async function loadVerifiedArtifactDownload(userId: string, buildId: string, format: ArtifactDownloadFormat) {
  const file = await findVerifiedBuild(userId, buildId);
  if (!file || buildDownloadFormat(file.build.kind) !== format) return null;
  return readVerifiedBuild(file);
}
