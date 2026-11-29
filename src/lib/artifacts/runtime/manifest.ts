/**
 * P5 artifact manifest: every build is content-addressed by sha256 and stored
 * as an immutable version. Rebuilding the same content yields the same hash,
 * so downstream verification and delivery can reference bytes, not paths.
 */
import { createHash } from "node:crypto";
import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import type { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/db";

export type ArtifactKind = "pdf" | "docx" | "pptx" | "xlsx" | "latex-pdf" | "markdown";

export interface FileFingerprint {
  sha256: string;
  bytes: number;
}

export async function fingerprintFile(path: string): Promise<FileFingerprint> {
  const fileStat = await stat(path);
  const hash = createHash("sha256");
  await new Promise<void>((resolve, reject) => {
    const stream = createReadStream(path);
    stream.on("data", (chunk) => hash.update(chunk as Buffer));
    stream.on("error", reject);
    stream.on("end", () => resolve());
  });
  return { sha256: hash.digest("hex"), bytes: fileStat.size };
}

export function mimeTypeFor(kind: ArtifactKind): string {
  switch (kind) {
    case "pdf":
    case "latex-pdf":
      return "application/pdf";
    case "docx":
      return "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
    case "pptx":
      return "application/vnd.openxmlformats-officedocument.presentationml.presentation";
    case "xlsx":
      return "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
    case "markdown":
      return "text/markdown; charset=utf-8";
  }
}

export interface RecordBuildInput {
  userId: string;
  projectId?: string | null;
  taskId?: string | null;
  kind: ArtifactKind;
  spec: Record<string, unknown>;
  outputPath: string;
  manifest?: Record<string, unknown>;
}

export interface RecordedBuild {
  buildId: string;
  version: number;
  path: string;
  sha256: string;
  bytes: number;
  mimeType: string;
}

export async function recordArtifactBuild(input: RecordBuildInput): Promise<RecordedBuild> {
  const fingerprint = await fingerprintFile(input.outputPath);
  const mimeType = mimeTypeFor(input.kind);
  return prisma.$transaction(async (tx: Prisma.TransactionClient) => {
    const build = await tx.artifactBuild.create({
      data: {
        userId: input.userId,
        projectId: input.projectId ?? null,
        taskId: input.taskId ?? null,
        kind: input.kind,
        status: "completed",
        spec: input.spec as unknown as Prisma.InputJsonValue,
        outputPath: input.outputPath,
        manifest: (input.manifest ?? {}) as unknown as Prisma.InputJsonValue,
      },
    });
    const version = (await tx.artifactVersion.count({ where: { buildId: build.id } })) + 1;
    await tx.artifactVersion.create({
      data: {
        buildId: build.id,
        version,
        path: input.outputPath,
        sha256: fingerprint.sha256,
        bytes: fingerprint.bytes,
        mimeType,
      },
    });
    return {
      buildId: build.id,
      version,
      path: input.outputPath,
      sha256: fingerprint.sha256,
      bytes: fingerprint.bytes,
      mimeType,
    };
  });
}

export async function markBuildFailed(buildId: string, error: string) {
  await prisma.artifactBuild.update({ where: { id: buildId }, data: { status: "failed", error } });
}

export async function listBuildVersions(userId: string, buildId: string) {
  const build = await prisma.artifactBuild.findFirst({ where: { id: buildId, userId } });
  if (!build) return null;
  return prisma.artifactVersion.findMany({ where: { buildId }, orderBy: { version: "asc" } });
}
