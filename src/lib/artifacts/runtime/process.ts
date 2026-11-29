/**
 * P5 bounded process runner shared by LaTeX, LibreOffice and verifier tools.
 * Every build gets a wall clock, a log cap and a scrubbed environment; a
 * timeout kills the whole process group instead of leaving orphan workers.
 */
import { spawn } from "node:child_process";

export interface ProcessRunInput {
  command: string;
  args: readonly string[];
  cwd: string;
  timeoutMs?: number;
  env?: NodeJS.ProcessEnv;
  maxLogBytes?: number;
}

export interface ProcessRunResult {
  code: number | null;
  signal: NodeJS.Signals | null;
  timedOut: boolean;
  stdout: string;
  stderr: string;
  combined: string;
  durationMs: number;
}

const DEFAULT_TIMEOUT_MS = 10 * 60 * 1_000;
const DEFAULT_MAX_LOG_BYTES = 256 * 1_024;

function scrub(text: string, maxBytes: number): string {
  return text
    .replace(/\x1b\[[0-?]*[ -/]*[@-~]/g, "")
    .replace(/(?:https?|s?ftp):\/\/[^\s]+/gi, "[url]")
    .slice(-maxBytes);
}

export function buildProcessEnv(cwd: string, environment: Partial<NodeJS.ProcessEnv> = process.env): NodeJS.ProcessEnv {
  return {
    NODE_ENV: "production",
    PATH: environment.PATH ?? "/usr/local/bin:/usr/bin:/bin",
    LANG: environment.LANG ?? "C.UTF-8",
    LC_ALL: "C.UTF-8",
    HOME: cwd,
    TMPDIR: `${cwd}/.tmp`,
    TEXMFOUTPUT: `${cwd}/.texmf-output`,
    TEXINPUTS: `${cwd}//:`,
    BIBINPUTS: `${cwd}//:`,
    BSTINPUTS: `${cwd}//:`,
    SOURCE_DATE_EPOCH: "0",
  };
}

export async function runProcess(input: ProcessRunInput): Promise<ProcessRunResult> {
  const started = Date.now();
  const timeoutMs = input.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const maxLogBytes = input.maxLogBytes ?? DEFAULT_MAX_LOG_BYTES;
  return new Promise((resolve) => {
    let stdout = "";
    let stderr = "";
    let timedOut = false;
    let settled = false;
    const timerRef: { current: NodeJS.Timeout | undefined } = { current: undefined };
    let child: ReturnType<typeof spawn>;

    const settle = (code: number | null, signal: NodeJS.Signals | null) => {
      if (settled) return;
      settled = true;
      if (timerRef.current) clearTimeout(timerRef.current);
      const out = scrub(stdout, maxLogBytes);
      const err = scrub(stderr, maxLogBytes);
      resolve({
        code,
        signal,
        timedOut,
        stdout: out,
        stderr: err,
        combined: `${out}\n${err}`.trim(),
        durationMs: Date.now() - started,
      });
    };

    try {
      child = spawn(input.command, [...input.args], {
        cwd: input.cwd,
        env: input.env ?? buildProcessEnv(input.cwd),
        stdio: ["ignore", "pipe", "pipe"],
        detached: process.platform !== "win32",
      });
    } catch (error) {
      stderr = error instanceof Error ? error.message : String(error);
      settle(null, null);
      return;
    }

    timerRef.current = setTimeout(() => {
      timedOut = true;
      try {
        if (child.pid && process.platform !== "win32") process.kill(-child.pid, "SIGKILL");
        else child.kill("SIGKILL");
      } catch {
        child.kill("SIGKILL");
      }
    }, timeoutMs);

    child.stdout?.on("data", (chunk: Buffer) => {
      stdout += chunk.toString("utf8");
      if (stdout.length > maxLogBytes * 2) stdout = stdout.slice(-maxLogBytes);
    });
    child.stderr?.on("data", (chunk: Buffer) => {
      stderr += chunk.toString("utf8");
      if (stderr.length > maxLogBytes * 2) stderr = stderr.slice(-maxLogBytes);
    });
    child.on("error", (error) => {
      stderr += `\n${error.message}`;
      settle(null, null);
    });
    child.on("close", (code, signal) => settle(code, signal));
  });
}
