/**
 * P5 LaTeX build executor. The runtime mirrors the Paper compiler's bounded
 * process policy but stays a headless build unit: input .tex in, PDF + log out.
 */
import { access, mkdir, readFile, stat } from "node:fs/promises";
import { basename, join } from "node:path";
import { classifyBuildFailure, latexDiagnostics, type BuildFailure } from "./errors";
import { runProcess, type ProcessRunResult } from "./process";

export type LatexEngine = "xelatex" | "pdflatex" | "lualatex";

export interface LatexBuildInput {
  workspaceDir: string;
  entryFile?: string;
  engine?: LatexEngine;
  timeoutMs?: number;
  /** Skip latexmk and run the engine directly (used when latexmk is absent). */
  preferLatexmk?: boolean;
  signal?: AbortSignal;
  isolate?: boolean;
}

export interface LatexBuildResult {
  ok: boolean;
  pdfPath: string | null;
  logPath: string | null;
  engine: LatexEngine;
  durationMs: number;
  failure: BuildFailure | null;
  diagnostics: ReturnType<typeof latexDiagnostics>;
}

const LATEX_ARGS = [
  "-interaction=nonstopmode",
  "-halt-on-error",
  "-file-line-error",
  "-no-shell-escape",
  "-synctex=1",
];

function engineFlag(engine: LatexEngine): string {
  return engine === "pdflatex" ? "-pdf" : `-${engine}`;
}


export async function buildLatexPdf(input: LatexBuildInput): Promise<LatexBuildResult> {
  const engine = input.engine ?? (process.env.ARTIFACT_TEX_ENGINE as LatexEngine | undefined) ?? "xelatex";
  const entryFile = input.entryFile ?? "main.tex";
  const timeoutMs = input.timeoutMs ?? Number(process.env.ARTIFACT_BUILD_TIMEOUT_MS ?? 600_000);
  const base = basename(entryFile, ".tex");
  const pdfPath = join(input.workspaceDir, `${base}.pdf`);
  await mkdir(join(input.workspaceDir, ".tmp"), { recursive: true });
  await mkdir(join(input.workspaceDir, ".texmf-output"), { recursive: true });

  let combined = "";
  let durationMs = 0;
  let last: ProcessRunResult | null = null;

  if (input.preferLatexmk !== false) {
    last = await runProcess({
      command: "latexmk",
      args: ["-norc", engineFlag(engine), ...LATEX_ARGS, entryFile],
      cwd: input.workspaceDir,
      timeoutMs,
      signal: input.signal,
      isolate: input.isolate,
    });
    durationMs += last.durationMs;
    combined += last.combined;
  }

  if ((!last || last.code !== 0 || !(await exists(pdfPath))) && !last?.timedOut) {
    for (let run = 0; run < 2; run += 1) {
      last = await runProcess({
        command: engine,
        args: [...LATEX_ARGS, entryFile],
        cwd: input.workspaceDir,
        timeoutMs: Math.max(1_000, timeoutMs - durationMs),
        signal: input.signal,
        isolate: input.isolate,
      });
      durationMs += last.durationMs;
      combined += `\n${last.combined}`;
      if (last.code !== 0) break;
    }
  }

  input.signal?.throwIfAborted();
  const ok = last?.code === 0 && await exists(pdfPath);
  if (!ok) {
    const failure = classifyBuildFailure({
      timedOut: Boolean(last?.timedOut),
      code: last?.code ?? 1,
      output: combined,
    });
    return {
      ok: false,
      pdfPath: null,
      logPath: null,
      engine,
      durationMs,
      failure,
      diagnostics: latexDiagnostics(combined),
    };
  }

  // A zero-byte PDF is a failed build even if the process exited 0.
  const pdfStat = await stat(pdfPath);
  if (pdfStat.size === 0) {
    return {
      ok: false,
      pdfPath: null,
      logPath: null,
      engine,
      durationMs,
      failure: { category: "latex_syntax", message: "PDF 输出为空", hint: "检查编译日志" },
      diagnostics: latexDiagnostics(combined),
    };
  }

  return {
    ok: true,
    pdfPath,
    logPath: last ? null : null,
    engine,
    durationMs,
    failure: null,
    diagnostics: latexDiagnostics(combined),
  };
}

async function exists(path: string): Promise<boolean> {
  try {
    await access(path);
    return true;
  } catch {
    return false;
  }
}

export async function readBuildLog(path: string): Promise<string> {
  return readFile(path, "utf8").catch(() => "");
}
