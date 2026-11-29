/**
 * P5 artifact manifest: every build is content-addressed by sha256 and stored
 * as an immutable version. Rebuilding the same content yields the same hash,
 * so downstream verification and delivery can reference bytes, not paths.
 */
import { createHash, randomUUID } from "node:crypto";
import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import type { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/db";
import { deleteStoredObject, readStoredObject, uploadObjectBuffer, type StoredObjectRef } from "@/lib/storage/object-storage";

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
  buildId?: string;
  userId: string;
  projectId?: string | null;
  taskId?: string | null;
  kind: ArtifactKind;
  spec: Record<string, unknown>;
  bytes: Buffer;
  manifest?: Record<string, unknown>;
}

export interface RecordedBuild {
  buildId: string;
  version: number;
  sha256: string;
  bytes: number;
  mimeType: string;
}

export async function recordArtifactBuild(input: RecordBuildInput): Promise<RecordedBuild> {
  const buildId = input.buildId ?? randomUUID();
  const fingerprint = { sha256: createHash("sha256").update(input.bytes).digest("hex"), bytes: input.bytes.length };
  const mimeType = mimeTypeFor(input.kind);
  const object = await uploadObjectBuffer({
    key: `users/${input.userId}/artifact-builds/${buildId}/${randomUUID()}`,
    mimeType,
    buffer: input.bytes,
  });
  try {
    await prisma.$transaction([
      prisma.artifactBuild.create({
        data: {
          id: buildId, userId: input.userId, projectId: input.projectId ?? null, taskId: input.taskId ?? null,
          kind: input.kind, status: "completed",
          spec: input.spec as Prisma.InputJsonValue,
          manifest: { ...input.manifest, storageProvider: object.provider } as Prisma.InputJsonValue,
        },
      }),
      prisma.artifactVersion.create({
        data: { buildId, version: 1, path: object.key, ...fingerprint, mimeType },
      }),
    ]);
  } catch (error) {
    await deleteStoredObject(object).catch(() => {});
    throw error;
  }
  return { buildId, version: 1, ...fingerprint, mimeType };
}

export async function findVerifiedBuild(userId: string, buildId: string) {
  const build = await prisma.artifactBuild.findFirst({ where: { id: buildId, userId, status: "completed" } });
  if (!build) return null;
  const provider = (build.manifest as { storageProvider?: unknown } | null)?.storageProvider;
  if (provider !== "qiniu" && provider !== "local") return null;
  const version = await prisma.artifactVersion.findFirst({ where: { buildId }, orderBy: { version: "desc" } });
  if (!version) return null;
  const location: StoredObjectRef = { provider, key: version.path };
  return { build, version, location };
}

export async function readVerifiedBuild(file: NonNullable<Awaited<ReturnType<typeof findVerifiedBuild>>>) {
  const bytes = await readStoredObject(file.location);
  if (bytes.length !== file.version.bytes || createHash("sha256").update(bytes).digest("hex") !== file.version.sha256) {
    throw new Error("成果物内容校验失败");
  }
  return bytes;
}

export async function markBuildFailed(buildId: string, error: string) {
  await prisma.artifactBuild.update({ where: { id: buildId }, data: { status: "failed", error } });
}

export async function listBuildVersions(userId: string, buildId: string) {
  const build = await prisma.artifactBuild.findFirst({ where: { id: buildId, userId } });
  if (!build) return null;
  return prisma.artifactVersion.findMany({ where: { buildId }, orderBy: { version: "asc" } });
}
