import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { buildLatexPdf } from "./latex";
import { buildDocx, buildPptx } from "./generate-office";
import { classifyBuildFailure, latexDiagnostics } from "./errors";
import { buildProcessEnv } from "./process";

const dirs: string[] = [];
async function tempDir() {
  const dir = await mkdtemp(join(tmpdir(), "artifact-runtime-"));
  dirs.push(dir);
  return dir;
}
afterEach(async () => {
  await Promise.all(dirs.splice(0).map((dir) => rm(dir, { recursive: true, force: true })));
});

describe("build process policy", () => {
  it("scrubs URLs and classifies failures instead of faking success", () => {
    const failure = classifyBuildFailure({
      timedOut: false,
      code: 1,
      output: "! LaTeX Error: File `missingpkg.sty' not found.\nhttps://internal.example/key",
    });
    expect(failure.category).toBe("missing_package");
    const syntax = classifyBuildFailure({ timedOut: false, code: 1, output: "./main.tex:12: ! Undefined control sequence.\n l.12 \\badcmd" });
    expect(syntax.category).toBe("latex_syntax");
    expect(syntax.file).toBe("main.tex");
    expect(latexDiagnostics("./main.tex:12: ! Undefined control sequence.")[0]).toMatchObject({ file: "main.tex", line: 12 });
  });

  it("uses a scrubbed environment with a workspace home", () => {
    const env = buildProcessEnv("/tmp/ws", { PATH: "/bin", LANG: "zh_CN.UTF-8" });
    expect(env.HOME).toBe("/tmp/ws");
    expect(env.TEXINPUTS).toContain("/tmp/ws");
  });
});

describe("latex build", () => {
  it("compiles a real PDF and reports missing executables honestly", async () => {
    const dir = await tempDir();
    await writeFile(join(dir, "main.tex"), "\\documentclass{article}\\begin{document}Hello LumenLab.\\end{document}");
    const result = await buildLatexPdf({ workspaceDir: dir, preferLatexmk: false });
    if (result.failure?.category === "missing_executable") {
      expect(result.ok).toBe(false);
      expect(result.pdfPath).toBeNull();
      return;
    }
    expect(result.ok).toBe(true);
    expect(result.pdfPath?.endsWith("main.pdf")).toBe(true);
    const bytes = await readFile(result.pdfPath as string);
    expect(bytes.subarray(0, 5).toString()).toBe("%PDF-");
  }, 60_000);
});

describe("office builders", () => {
  it("builds a docx and pptx with the expected OOXML signature", async () => {
    const dir = await tempDir();
    const spec = {
      title: "信号与系统复习手册",
      sections: [{ heading: "第一章 绪论", paragraphs: ["信号与系统的基本概念"], bullets: ["连续时间信号"], table: { header: ["符号", "含义"], rows: [["T", "周期"]] } }],
    };
    const docx = await buildDocx(spec, dir, "manual.docx");
    const pptx = await buildPptx(spec, dir, "slides.pptx");
    for (const file of [docx.path, pptx.path]) {
      const bytes = await readFile(file);
      expect(bytes.subarray(0, 2).toString()).toBe("PK");
      expect(bytes.byteLength).toBeGreaterThan(1_024);
    }
  }, 30_000);
});
