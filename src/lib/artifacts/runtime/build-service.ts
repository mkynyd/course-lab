/**
 * P5/P6 build service: generate → verify → record. A build that fails
 * verification is returned as failed and never recorded as a deliverable.
 */
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { verifyArtifact, type VerificationRequirement, type VerificationReport } from "@/lib/verification/artifact-verifier";
import { buildDocx, buildPptx, type DocumentSpec } from "./generate-office";
import { buildLatexPdf } from "./latex";
import { recordArtifactBuild, type ArtifactKind, type RecordedBuild } from "./manifest";
import type { BuildFailure } from "./errors";

export interface ArtifactBuildRequest {
  userId: string;
  projectId?: string | null;
  taskId?: string | null;
  kind: "latex-pdf" | "docx" | "pptx" | "pdf";
  spec: DocumentSpec;
  /** LaTeX source when kind is latex-pdf. */
  latexSource?: string;
  requirement?: VerificationRequirement;
  /** Wall clock for the whole build. */
  timeoutMs?: number;
}

export interface ArtifactBuildOutcome {
  ok: boolean;
  kind: ArtifactBuildRequest["kind"];
  path: string | null;
  verification: VerificationReport | null;
  recorded: RecordedBuild | null;
  failure: BuildFailure | string | null;
}

function workspaceRoot(): string {
  return process.env.ARTIFACT_WORKSPACE_DIR ?? join(process.cwd(), "output", "artifact-runtime");
}

export async function buildArtifact(request: ArtifactBuildRequest): Promise<ArtifactBuildOutcome> {
  const dir = join(workspaceRoot(), request.userId.replace(/[^\w-]/g, "_"), `${Date.now()}-${request.kind}`);
  await mkdir(dir, { recursive: true });

  let outputPath: string | null = null;
  let failure: BuildFailure | string | null = null;
  try {
    if (request.kind === "latex-pdf") {
      if (!request.latexSource) throw new Error("latex-pdf 构建缺少 latexSource");
      await writeFile(join(dir, "main.tex"), request.latexSource, "utf8");
      const built = await buildLatexPdf({ workspaceDir: dir, timeoutMs: request.timeoutMs });
      if (!built.ok) {
        failure = built.failure;
      } else {
        outputPath = built.pdfPath;
      }
    } else if (request.kind === "docx") {
      outputPath = (await buildDocx(request.spec, dir, "document.docx")).path;
    } else if (request.kind === "pptx") {
      outputPath = (await buildPptx(request.spec, dir, "slides.pptx")).path;
    } else {
      throw new Error("pdf 构建请使用 latex-pdf，并显式提供 LaTeX 源");
    }
  } catch (error) {
    failure = error instanceof Error ? error.message : String(error);
  }

  if (!outputPath || failure) {
    return { ok: false, kind: request.kind, path: null, verification: null, recorded: null, failure };
  }

  const artifactKind: ArtifactKind = request.kind === "latex-pdf" ? "latex-pdf" : request.kind;
  const verification = await verifyArtifact({
    path: outputPath,
    kind: artifactKind,
    requirement: request.requirement,
  });
  if (!verification.pass) {
    return {
      ok: false,
      kind: request.kind,
      path: outputPath,
      verification,
      recorded: null,
      failure: "verification_failed",
    };
  }

  const recorded = await recordArtifactBuild({
    userId: request.userId,
    projectId: request.projectId,
    taskId: request.taskId,
    kind: artifactKind,
    spec: { ...request.spec, latexSource: request.latexSource ? "[redacted]" : undefined },
    outputPath,
    manifest: {
      verification: {
        pass: verification.pass,
        pages: verification.stats.pages,
        chars: verification.stats.chars,
        checkedAt: verification.checkedAt,
      },
    },
  });

  return { ok: true, kind: request.kind, path: outputPath, verification, recorded, failure: null };
}
