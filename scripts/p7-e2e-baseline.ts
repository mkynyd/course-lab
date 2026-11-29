/**
 * P7 端到端基线（无模型阶段）。
 *
 * 链路：真实 .ppt → LibreOffice 转换 → OOXML 对象解析 → 页/对象结构 →
 * Knowledge 六操作（toc/search/walk/coverage）→ 确定性 DOCX / LaTeX PDF 构建 →
 * 独立验证 → 报告。模型生成、VLM 回退与 191 份全量任务不在本脚本内。
 */
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { join, resolve } from "node:path";
import { parseLegacyOffice } from "@/lib/document-intelligence/legacy";
import { assembleDocumentPages } from "@/lib/files/document-pages";
import { gradeCoverage, search, toc, walkDocument, type KnowledgeIndex } from "@/lib/knowledge/document-access";
import type { DocumentBlock } from "@/lib/document-pipeline/types";
import { buildDocx } from "@/lib/artifacts/runtime/generate-office";
import { buildLatexPdf } from "@/lib/artifacts/runtime/latex";
import { verifyArtifact } from "@/lib/verification/artifact-verifier";

const WORKSPACE = resolve(import.meta.dirname, "../..");
const DEFAULT_DECK = join(
  WORKSPACE,
  "_eval/signal-systems-2026/fixtures/F01/§1.4  阶跃信号和冲激信号.ppt"
);
const OUT_DIR = join(WORKSPACE, "_eval/signal-systems-2026/reports/p7-baseline");

function textOf(block: DocumentBlock): string {
  if ("content" in block) return block.content;
  if (block.type === "table") return block.markdown;
  if (block.type === "image") return block.altText ?? "";
  return "";
}

function indexFromBlocks(blocks: readonly DocumentBlock[]): KnowledgeIndex {
  const pages = assembleDocumentPages(blocks);
  return {
    fileAssetId: "p7-fixture",
    parseRunId: "p7-offline",
    pages,
    objects: blocks.map((block, ordinal) => ({
      id: `obj-${ordinal}`,
      objectType: block.type,
      ordinal,
      blockId: block.id,
      pageNumber: block.pageNumber ?? block.slideNumber ?? 0,
      text: textOf(block),
      locator: { pageNumber: block.pageNumber ?? block.slideNumber ?? 0, blockType: block.type },
    })),
  };
}

function escapeLatex(value: string): string {
  return value
    .replace(/\\/g, "QQBSQQ")
    .replace(/[{}%$#&_^~]/g, (char) => `\\${char}`)
    .replace(/[\u0000-\u001f]/g, " ")
    .replace(/QQBSQQ/g, "\\textbackslash{}");
}

async function main() {
  const deckPath = process.argv[2] ? resolve(process.argv[2]) : DEFAULT_DECK;
  if (!existsSync(deckPath)) throw new Error(`找不到夹具：${deckPath}`);
  const started = Date.now();
  await mkdir(OUT_DIR, { recursive: true });

  const parsed = await parseLegacyOffice({ buffer: await readFile(deckPath), filename: deckPath.split("/").pop() as string });
  const pages = assembleDocumentPages(parsed.blocks);
  const index = indexFromBlocks(parsed.blocks);

  const contents = toc(index);
  const query = "阶跃信号";
  const hits = search(index, query, 5);
  const walked = walkDocument(index);
  const coverage = gradeCoverage(index, query);

  const title = "信号与系统 · 阶跃与冲激信号复习摘要（P7 基线）";
  const spec = {
    title,
    subtitle: `来源：${deckPath.split("/").pop()} · 页数 ${pages.length}`,
    sections: pages.slice(0, 4).map((page) => ({
      heading: page.pageLabel,
      paragraphs: page.rawText.split(/\n{2,}/).map((line) => line.trim()).filter(Boolean).slice(0, 4),
    })),
  };

  const docxOutcome = await buildDocx(spec, OUT_DIR, "p7-summary.docx");
  const docxVerification = await verifyArtifact({
    path: docxOutcome.path,
    kind: "docx",
    requirement: {
      minChars: 40,
      expectedSections: [pages[0]?.pageLabel ?? "第 1 页"],
      requiredTerms: [query],
    },
  });

  const latexBody = spec.sections
    .map((section) => `\\section*{${escapeLatex(section.heading)}}\n${section.paragraphs.map(escapeLatex).join("\n\n")}`)
    .join("\n\n");
  const latexSource = `\\documentclass[UTF8,fontset=none]{ctexart}
\\setCJKmainfont{${process.platform === "darwin" ? "Songti SC" : "Noto Serif CJK SC"}}
\\usepackage[margin=2.2cm]{geometry}
\\begin{document}
\\section*{${escapeLatex(title)}}
${latexBody}
\\end{document}
`;
  await writeFile(join(OUT_DIR, "main.tex"), latexSource);
  const latexBuild = await buildLatexPdf({ workspaceDir: OUT_DIR, preferLatexmk: true });
  let latexVerification = null as Awaited<ReturnType<typeof verifyArtifact>> | null;
  if (latexBuild.ok && latexBuild.pdfPath) {
    latexVerification = await verifyArtifact({
      path: latexBuild.pdfPath,
      kind: "latex-pdf",
      requirement: { minPages: 1, minChars: 20, requiredTerms: [query] },
    });
  }

  const report = [
    "# P7 端到端基线报告（无模型阶段）",
    "",
    `- 夹具：\`${deckPath}\``,
    `- 总耗时：${((Date.now() - started) / 1000).toFixed(1)}s`,
    "",
    "## 解析与结构",
    `- 页数：${parsed.pageCount}（结构页 ${pages.length}）`,
    `- 对象数：${parsed.blocks.length}；类型分布：${JSON.stringify(parsed.objectCounts)}`,
    `- OLE/未解析对象标记：${parsed.warnings.filter((warning) => warning.code === "ole_object_unparsed").length}`,
    `- 警告：${parsed.warnings.length}`,
    "",
    "## Knowledge 六操作",
    `- document.toc：页 ${contents.pageCount}、对象 ${contents.objectCount}`,
    `- document.search「${query}」：${hits.hits.length} 条命中`,
    `- document.walk：${walked.length} 个对象，覆盖 ${walked.length === index.objects.length ? "100%" : "不足"}`,
    `- coverage：${coverage.level}（字符 ${coverage.charCount}）`,
    "",
    "## 构建与验证",
    `- DOCX：${docxOutcome.bytes} bytes，验证 ${docxVerification.pass ? "通过" : "不通过"}（${docxVerification.findings.map((f) => f.code).join(", ") || "无缺陷"}）`,
    `- LaTeX PDF：${latexBuild.ok ? `${latexBuild.pdfPath}（${latexBuild.durationMs}ms）` : `失败：${latexBuild.failure?.category} ${latexBuild.failure?.message}`}`,
    `- PDF 验证：${latexVerification ? `${latexVerification.pass ? "通过" : "不通过"}；页 ${latexVerification.stats.pages}、字符 ${latexVerification.stats.chars}` : "未执行"}`,
    "",
    "## 边界",
    "- 不含模型生成、VLM 回退、191 份全量任务与生产灰度；这些依赖模型开通后执行。",
    "- 断言以真实产物字节为准；未通过的产物不视为可交付。",
  ].join("\n");

  const reportPath = join(OUT_DIR, "p7-report.md");
  await writeFile(reportPath, `${report}\n`);
  await writeFile(join(OUT_DIR, "p7-latex.tex"), latexSource);
  console.log(report);
  console.log(`\n报告：${reportPath}`);
  if (!docxVerification.pass || (latexVerification && !latexVerification.pass)) process.exitCode = 1;
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
