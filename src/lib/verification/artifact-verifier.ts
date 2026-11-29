/**
 * P6 independent verifier. It reads the artifact bytes, not the generator's
 * claims, so a build can never be marked deliverable just because it exited 0.
 */
import { readFile } from "node:fs/promises";
import path from "node:path";
import JSZip from "jszip";
import type { ArtifactKind } from "@/lib/artifacts/runtime/manifest";

export type FindingSeverity = "error" | "warning";

export type RepairAction =
  | "rebuild_artifact"
  | "regenerate_section"
  | "fix_text"
  | "attach_page_render"
  | "manual_review";

export interface Finding {
  code: string;
  severity: FindingSeverity;
  message: string;
  page?: number;
  repair: RepairAction;
}

export interface VerificationRequirement {
  minPages?: number;
  minChars?: number;
  expectedSections?: string[];
  requiredTerms?: string[];
  /** Max share of pages with no extractable text before it becomes an error. */
  maxEmptyPageRatio?: number;
  forbidPlaceholders?: boolean;
}

export interface VerificationReport {
  pass: boolean;
  findings: Finding[];
  stats: {
    bytes: number;
    pages: number | null;
    chars: number;
    emptyPages: number[];
    pageCharCounts: number[];
  };
  checkedAt: string;
}

const PLACEHOLDER_PATTERNS = [
  /TODO/i,
  /待补充/,
  /待填写/,
  /此处省略/,
  /lorem ipsum/i,
  /\bXXX+\b/,
  /\[占位\]/,
];

export function placeholderHits(text: string): string[] {
  return PLACEHOLDER_PATTERNS.filter((pattern) => pattern.test(text)).map((pattern) => pattern.source);
}

export function repairFor(code: string): RepairAction {
  if (code.startsWith("page_count") || code === "not_pdf" || code === "empty_file" || code === "missing_file") {
    return "rebuild_artifact";
  }
  if (code === "missing_section" || code === "missing_term") return "regenerate_section";
  if (code === "placeholder_text") return "fix_text";
  if (code === "empty_page") return "attach_page_render";
  return "manual_review";
}

interface PdfInspection {
  pages: number;
  pageTexts: string[];
  pageSizes: Array<{ width: number; height: number }>;
}

async function inspectPdf(buffer: Buffer): Promise<PdfInspection> {
  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
  const document = await pdfjs.getDocument({
    data: new Uint8Array(buffer),
    useSystemFonts: false,
    disableFontFace: true,
    standardFontDataUrl: path.join(process.cwd(), "node_modules/pdfjs-dist/standard_fonts") + path.sep,
  }).promise;
  try {
    const pageTexts: string[] = [];
    const pageSizes: Array<{ width: number; height: number }> = [];
    for (let pageNumber = 1; pageNumber <= document.numPages; pageNumber += 1) {
      const page = await document.getPage(pageNumber);
      const viewport = page.getViewport({ scale: 1 });
      pageSizes.push({ width: Math.round(viewport.width), height: Math.round(viewport.height) });
      const content = await page.getTextContent();
      pageTexts.push(
        content.items
          .map((item) => ("str" in item ? item.str : ""))
          .join(" ")
          .replace(/\s+/g, " ")
          .trim()
      );
    }
    return { pages: document.numPages, pageTexts, pageSizes };
  } finally {
    await document.destroy();
  }
}

export async function verifyArtifact(input: {
  kind: ArtifactKind;
  requirement?: VerificationRequirement;
} & ({ path: string } | { buffer: Buffer })): Promise<VerificationReport> {
  const findings: Finding[] = [];
  const requirement = input.requirement ?? {};
  const stats: VerificationReport["stats"] = {
    bytes: 0,
    pages: null,
    chars: 0,
    emptyPages: [],
    pageCharCounts: [],
  };

  let buffer: Buffer;
  try {
    buffer = "buffer" in input ? input.buffer : await readFile(input.path);
    if (buffer.length === 0) {
      findings.push({ code: "empty_file", severity: "error", message: "产物为空文件", repair: repairFor("empty_file") });
      return report(findings, stats);
    }
    stats.bytes = buffer.length;
  } catch {
    findings.push({ code: "missing_file", severity: "error", message: "产物文件不存在", repair: repairFor("missing_file") });
    return report(findings, stats);
  }

  const isPdf = buffer.subarray(0, 5).toString() === "%PDF-";
  if (input.kind === "pdf" || input.kind === "latex-pdf") {
    if (!isPdf) {
      findings.push({ code: "not_pdf", severity: "error", message: "扩展名为 PDF 但文件头不是 PDF", repair: repairFor("not_pdf") });
      return report(findings, stats);
    }
    let inspection: PdfInspection;
    try {
      inspection = await inspectPdf(buffer);
    } catch (error) {
      findings.push({
        code: "not_pdf",
        severity: "error",
        message: `PDF 无法解析：${error instanceof Error ? error.message : String(error)}`,
        repair: repairFor("not_pdf"),
      });
      return report(findings, stats);
    }
    stats.pages = inspection.pages;
    stats.pageCharCounts = inspection.pageTexts.map((text) => text.length);
    stats.chars = stats.pageCharCounts.reduce((sum, count) => sum + count, 0);
    inspection.pageTexts.forEach((text, index) => {
      if (text.length === 0) stats.emptyPages.push(index + 1);
    });

    if (requirement.minPages !== undefined && inspection.pages < requirement.minPages) {
      findings.push({
        code: "page_count_below_min",
        severity: "error",
        message: `页数 ${inspection.pages} 少于要求的 ${requirement.minPages}`,
        repair: repairFor("page_count_below_min"),
      });
    }

    const emptyRatio = inspection.pages > 0 ? stats.emptyPages.length / inspection.pages : 0;
    if (emptyRatio > (requirement.maxEmptyPageRatio ?? 0.2)) {
      findings.push({
        code: "empty_page",
        severity: "error",
        message: `${stats.emptyPages.length}/${inspection.pages} 页没有可提取文本`,
        page: stats.emptyPages[0],
        repair: repairFor("empty_page"),
      });
    }

    if (requirement.minChars !== undefined && stats.chars < requirement.minChars) {
      findings.push({
        code: "low_text_density",
        severity: "error",
        message: `全文可提取字符 ${stats.chars} 少于要求的 ${requirement.minChars}`,
        repair: "regenerate_section",
      });
    }

    const text = inspection.pageTexts.join("\n");
    if (requirement.forbidPlaceholders !== false) {
      const hits = placeholderHits(text);
      if (hits.length > 0) {
        findings.push({
          code: "placeholder_text",
          severity: "error",
          message: `产物含未完成占位内容：${hits.join("、")}`,
          repair: repairFor("placeholder_text"),
        });
      }
    }
    for (const section of requirement.expectedSections ?? []) {
      if (!includesLoose(text, section)) {
        findings.push({
          code: "missing_section",
          severity: "error",
          message: `缺少预期章节：${section}`,
          repair: repairFor("missing_section"),
        });
      }
    }
    for (const term of requirement.requiredTerms ?? []) {
      if (!includesLoose(text, term)) {
        findings.push({
          code: "missing_term",
          severity: "error",
          message: `缺少预期内容：${term}`,
          repair: repairFor("missing_term"),
        });
      }
    }

    const uniqueSizes = new Set(inspection.pageSizes.map((size) => `${size.width}x${size.height}`));
    if (inspection.pages > 1 && uniqueSizes.size > 3) {
      findings.push({
        code: "inconsistent_page_size",
        severity: "warning",
        message: `页面尺寸不一致（${uniqueSizes.size} 种）`,
        repair: "manual_review",
      });
    }
  } else if (input.kind === "docx" || input.kind === "pptx" || input.kind === "xlsx") {
    if (buffer.subarray(0, 2).toString() !== "PK") {
      findings.push({
        code: "not_office_ooxml",
        severity: "error",
        message: "Office 产物不是有效的 OOXML 包",
        repair: "rebuild_artifact",
      });
    } else {
      const office = await readOoxmlText(buffer, input.kind);
      stats.pages = office.pages;
      stats.chars = office.text.length;
      stats.pageCharCounts = office.pageCharCounts;
      stats.emptyPages = office.emptyPages;
      if (stats.bytes < 1_024) {
        findings.push({
          code: "low_bytes",
          severity: "warning",
          message: `Office 产物仅 ${stats.bytes} 字节，可能内容为空`,
          repair: "manual_review",
        });
      }
      if (requirement.minPages !== undefined && office.pages !== null && office.pages < requirement.minPages) {
        findings.push({
          code: "page_count_below_min",
          severity: "error",
          message: `页数 ${office.pages} 少于要求的 ${requirement.minPages}`,
          repair: repairFor("page_count_below_min"),
        });
      }
      if (requirement.minChars !== undefined && office.text.length < requirement.minChars) {
        findings.push({
          code: "low_text_density",
          severity: "error",
          message: `可提取字符 ${office.text.length} 少于要求的 ${requirement.minChars}`,
          repair: "regenerate_section",
        });
      }
      if (requirement.forbidPlaceholders !== false && placeholderHits(office.text).length > 0) {
        findings.push({ code: "placeholder_text", severity: "error", message: "Office 产物含占位内容", repair: "fix_text" });
      }
      for (const section of requirement.expectedSections ?? []) {
        if (!includesLoose(office.text, section)) {
          findings.push({ code: "missing_section", severity: "error", message: `缺少预期章节：${section}`, repair: "regenerate_section" });
        }
      }
      for (const term of requirement.requiredTerms ?? []) {
        if (!includesLoose(office.text, term)) {
          findings.push({ code: "missing_term", severity: "error", message: `缺少预期内容：${term}`, repair: "regenerate_section" });
        }
      }
    }
  } else if (input.kind === "markdown") {
    const text = buffer.toString("utf8");
    stats.chars = text.length;
    if (requirement.minChars !== undefined && text.length < requirement.minChars) {
      findings.push({ code: "low_text_density", severity: "error", message: "Markdown 内容过短", repair: "regenerate_section" });
    }
    if (requirement.forbidPlaceholders !== false && placeholderHits(text).length > 0) {
      findings.push({ code: "placeholder_text", severity: "error", message: "Markdown 含占位内容", repair: "fix_text" });
    }
  }

  return report(findings, stats);
}

async function readOoxmlText(
  buffer: Buffer,
  kind: "docx" | "pptx" | "xlsx"
): Promise<{ text: string; pages: number | null; pageCharCounts: number[]; emptyPages: number[] }> {
  const zip = await JSZip.loadAsync(buffer);
  const textsOf = (xml: string, tag: string): string[] =>
    [...xml.matchAll(new RegExp(`<${tag}[^>]*>([\\s\\S]*?)<\\/${tag}>`, "g"))].map((match) => match[1]);
  if (kind === "docx") {
    const xml = await zip.file("word/document.xml")?.async("string");
    const text = xml ? textsOf(xml, "w:t").join(" ") : "";
    return { text, pages: null, pageCharCounts: [], emptyPages: [] };
  }
  if (kind === "pptx") {
    const slides = Object.keys(zip.files)
      .filter((name) => /^ppt\/slides\/slide\d+\.xml$/.test(name))
      .sort((a, b) => Number(/(\d+)\.xml$/.exec(a)?.[1] ?? 0) - Number(/(\d+)\.xml$/.exec(b)?.[1] ?? 0));
    const pageTexts: string[] = [];
    for (const slide of slides) {
      const xml = await zip.file(slide)!.async("string");
      pageTexts.push(textsOf(xml, "a:t").join(" "));
    }
    return {
      text: pageTexts.join("\n"),
      pages: pageTexts.length,
      pageCharCounts: pageTexts.map((text) => text.length),
      emptyPages: pageTexts.map((text, index) => (text.length === 0 ? index + 1 : 0)).filter(Boolean),
    };
  }
  const sheets = Object.keys(zip.files).filter((name) => /^xl\/worksheets\/sheet\d+\.xml$/.test(name));
  const pageTexts: string[] = [];
  for (const sheet of sheets) {
    const xml = await zip.file(sheet)!.async("string");
    pageTexts.push(textsOf(xml, "t").join(" "));
  }
  return {
    text: pageTexts.join("\n"),
    pages: pageTexts.length,
    pageCharCounts: pageTexts.map((text) => text.length),
    emptyPages: pageTexts.map((text, index) => (text.length === 0 ? index + 1 : 0)).filter(Boolean),
  };
}

function includesLoose(haystack: string, needle: string): boolean {
  const normalize = (value: string) => value.replace(/\s+/g, "").toLowerCase();
  return normalize(haystack).includes(normalize(needle));
}

function report(findings: Finding[], stats: VerificationReport["stats"]): VerificationReport {
  return {
    pass: findings.every((finding) => finding.severity !== "error"),
    findings,
    stats,
    checkedAt: new Date().toISOString(),
  };
}

/** Delivery gate: callers must not hand the artifact over when this throws. */
export function assertDeliverable(report: VerificationReport): void {
  if (!report.pass) {
    const errors = report.findings.filter((finding) => finding.severity === "error");
    throw new Error(`产物未通过验证：${errors.map((finding) => finding.message).join("；")}`);
  }
}
