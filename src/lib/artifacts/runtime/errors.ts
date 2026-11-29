/**
 * P5 build error classification. A failed build must return a typed reason and
 * the offending file/line; it never fabricates an empty PDF or a success flag.
 */

export const BUILD_ERROR_CATEGORIES = [
  "missing_executable",
  "missing_package",
  "latex_syntax",
  "font_missing",
  "timeout",
  "office_conversion",
  "resource_limit",
  "unknown",
] as const;

export type BuildErrorCategory = (typeof BUILD_ERROR_CATEGORIES)[number];

export interface BuildFailure {
  category: BuildErrorCategory;
  message: string;
  hint: string;
  file?: string;
  line?: number;
}

export function classifyBuildFailure(input: {
  timedOut: boolean;
  code: number | null;
  output: string;
}): BuildFailure {
  const output = input.output;
  if (input.timedOut) {
    return { category: "timeout", message: "构建超时并被终止", hint: "缩小文档规模或提高 ARTIFACT_BUILD_TIMEOUT_MS" };
  }
  if (/File `[^']+\.(?:sty|cls|def|clo|cfg)' not found|! LaTeX Error: File `[^']+' not found/i.test(output)) {
    const file = /File `([^']+)' not found/.exec(output)?.[1];
    return { category: "missing_package", message: `缺少宏包：${file ?? "未知"}`, hint: "安装对应 TeX 宏包或替换为内置类" };
  }
  if (/command not found|ENOENT|spawn .* ENOENT|No such file or directory: '?[^'\n]+'?$/im.test(output)) {
    return { category: "missing_executable", message: "构建所需可执行文件缺失", hint: "检查 TeX/LibreOffice 安装与 PATH" };
  }
  if (/Font .* not found|fontspec Error|Font \\?["']?[^"']+["']? not found/i.test(output)) {
    return { category: "font_missing", message: "字体缺失或字体族不可用", hint: "改用 ctex 默认字体，或在镜像内安装字体" };
  }
  if (/! (?:LaTeX|Package [^ ]+) Error|^!+ .*$/m.test(output) || input.code !== 0) {
    const diagnostic = latexDiagnostics(output)[0];
    return {
      category: "latex_syntax",
      message: diagnostic?.message ?? "LaTeX 编译失败",
      hint: "按首个 ! 错误修复语法",
      file: diagnostic?.file,
      line: diagnostic?.line,
    };
  }
  return { category: "unknown", message: "构建失败但无法归类", hint: "查看完整构建日志" };
}

export interface LatexDiagnostic {
  file?: string;
  line?: number;
  message: string;
}

/** Extract the first meaningful `! ...` diagnostics with file:line context. */
export function latexDiagnostics(output: string): LatexDiagnostic[] {
  const lines = output.split(/\r?\n/);
  const diagnostics: LatexDiagnostic[] = [];
  let lastFileLine: { file?: string; line?: number } = {};
  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index];
    const fileLine = /^(?:\.\/)?([^\s:]+\.(?:tex|sty|cls|def)):(\d+):/.exec(line);
    if (fileLine) {
      lastFileLine = { file: fileLine[1], line: Number(fileLine[2]) };
      if (/^! /.test(line.slice(fileLine[0].length).trim())) {
        diagnostics.push({ ...lastFileLine, message: line.trim() });
      }
    }
    if (/^! /.test(line)) {
      const next = lines[index + 1]?.trim();
      diagnostics.push({ ...lastFileLine, message: `${line.trim()}${next ? ` ${next}` : ""}` });
    }
  }
  return diagnostics.slice(0, 8);
}
