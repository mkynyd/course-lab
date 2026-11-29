import { constants } from "node:fs";
import { mkdir, mkdtemp, open, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { renderArtifactFile } from "@/lib/export/artifact-file";
import { verifyArtifact, type VerificationRequirement, type VerificationReport } from "@/lib/verification/artifact-verifier";
import { buildDocx, buildPptx, type DocumentSpec } from "./generate-office";
import { buildLatexPdf } from "./latex";
import { findVerifiedBuild, recordArtifactBuild, type RecordedBuild } from "./manifest";
import type { BuildFailure } from "./errors";
import { buildPlots } from "./compute";

export interface ArtifactBuildRequest {
  buildId?: string;
  userId: string;
  projectId?: string | null;
  taskId?: string | null;
  kind: "latex-pdf" | "docx" | "pptx" | "pdf";
  spec: DocumentSpec;
  markdown?: string;
  latexSource?: string;
  figures?: unknown;
  requirement?: VerificationRequirement;
  timeoutMs?: number;
  signal?: AbortSignal;
}

export interface ArtifactBuildOutcome {
  ok: boolean;
  kind: ArtifactBuildRequest["kind"];
  verification: VerificationReport | null;
  recorded: RecordedBuild | null;
  failure: BuildFailure | string | null;
}

const MAX_ARTIFACT_BYTES = 16 * 1024 * 1024;

async function readBuildOutput(path: string) {
  const file = await open(path, constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK);
  try {
    const info = await file.stat();
    if (!info.isFile() || info.size > MAX_ARTIFACT_BYTES) throw new Error("产物格式或大小超出限制");
    return await file.readFile();
  } finally {
    await file.close();
  }
}

export async function buildArtifact(request: ArtifactBuildRequest): Promise<ArtifactBuildOutcome> {
  const failure = (reason: BuildFailure | string, verification: VerificationReport | null = null): ArtifactBuildOutcome =>
    ({ ok: false, kind: request.kind, verification, recorded: null, failure: reason });
  request.signal?.throwIfAborted();

  if (request.buildId) {
    const existing = await findVerifiedBuild(request.userId, request.buildId);
    if (existing) {
      if (existing.build.kind !== request.kind || existing.build.projectId !== (request.projectId ?? null)) {
        throw new Error("成果物构建范围不匹配");
      }
      const { version, sha256, bytes, mimeType } = existing.version;
      return {
        ok: true, kind: request.kind, failure: null,
        verification: (existing.build.manifest as unknown as { verification: VerificationReport }).verification,
        recorded: { buildId: existing.build.id, version, sha256, bytes, mimeType },
      };
    }
  }

  const root = process.env.ARTIFACT_WORKSPACE_DIR ?? tmpdir();
  await mkdir(root, { recursive: true });
  const dir = await mkdtemp(join(root, "artifact-"));
  try {
    let bytes: Buffer;
    if (request.kind === "latex-pdf") {
      if (!request.latexSource?.trim() || request.latexSource.length > 300_000) {
        return failure("LaTeX 源为空或超出大小限制");
      }
      if (request.figures !== undefined) await buildPlots({ figures: request.figures, cwd: dir, signal: request.signal });
      await writeFile(join(dir, "main.tex"), request.latexSource, "utf8");
      const built = await buildLatexPdf({
        workspaceDir: dir,
        timeoutMs: request.timeoutMs,
        isolate: true,
        signal: request.signal,
      });
      if (!built.ok || !built.pdfPath) return failure(built.failure ?? "LaTeX 构建失败");
      bytes = await readBuildOutput(built.pdfPath);
    } else if (request.markdown) {
      if (request.markdown.length > 300_000) return failure("正文超出大小限制");
      bytes = await renderArtifactFile(request.markdown, request.spec.title, request.kind, request.signal);
    } else if (request.kind === "docx") {
      bytes = await readBuildOutput((await buildDocx(request.spec, dir, "document.docx")).path);
    } else if (request.kind === "pptx") {
      bytes = await readBuildOutput((await buildPptx(request.spec, dir, "slides.pptx")).path);
    } else {
      return failure("PDF 构建需要提供 Markdown 正文或使用 LaTeX 构建");
    }
    if (bytes.length > MAX_ARTIFACT_BYTES) return failure("产物超过大小限制");

    const verification = await verifyArtifact({ buffer: bytes, kind: request.kind, requirement: request.requirement });
    if (!verification.pass) return failure("verification_failed", verification);
    request.signal?.throwIfAborted();
    const recorded = await recordArtifactBuild({
      buildId: request.buildId, userId: request.userId, projectId: request.projectId, taskId: request.taskId,
      kind: request.kind, spec: { title: request.spec.title }, bytes, manifest: { verification },
    });
    return { ok: true, kind: request.kind, verification, recorded, failure: null };
  } catch (error) {
    request.signal?.throwIfAborted();
    return failure(error instanceof Error ? error.message : "成果物构建失败");
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}
