import type { DocumentBlock } from "@/lib/document-pipeline/types";

export interface DocumentPageSnapshot {
  pageNumber: number;
  pageLabel: string;
  blockCount: number;
  charCount: number;
  rawText: string;
  objectOrdinals: number[];
  /** A page with shapes but no extractable text — likely scanned/vector-only. */
  emptyReason: "no_text" | "no_objects" | null;
  formulaCount: number;
  imageCount: number;
  tableCount: number;
}

function pageNumberOf(block: DocumentBlock): number {
  if (block.pageNumber && block.pageNumber > 0) return block.pageNumber;
  if (block.slideNumber && block.slideNumber > 0) return block.slideNumber;
  return 0;
}

function textOf(block: DocumentBlock): string {
  switch (block.type) {
    case "text":
    case "heading":
    case "formula":
    case "code":
      return block.content;
    case "table":
      return block.markdown;
    case "image":
      return block.altText ?? block.extractedText ?? block.visionSummary ?? "";
    default:
      return "";
  }
}

export function assembleDocumentPages(
  blocks: readonly DocumentBlock[]
): DocumentPageSnapshot[] {
  const pages = new Map<number, DocumentPageSnapshot>();
  blocks.forEach((block, ordinal) => {
    const pageNumber = pageNumberOf(block);
    const page = pages.get(pageNumber) ?? {
      pageNumber,
      pageLabel: pageNumber > 0 ? `第 ${pageNumber} 页` : "未分页",
      blockCount: 0,
      charCount: 0,
      rawText: "",
      objectOrdinals: [],
      emptyReason: null,
      formulaCount: 0,
      imageCount: 0,
      tableCount: 0,
    };
    const text = textOf(block);
    page.blockCount += 1;
    page.objectOrdinals.push(ordinal);
    if (text) {
      page.rawText = page.rawText ? `${page.rawText}\n\n${text}` : text;
      page.charCount += text.length;
    }
    if (block.type === "formula") page.formulaCount += 1;
    if (block.type === "image") page.imageCount += 1;
    if (block.type === "table") page.tableCount += 1;
    pages.set(pageNumber, page);
  });

  for (const page of pages.values()) {
    if (page.blockCount === 0) page.emptyReason = "no_objects";
    else if (page.charCount === 0) {
      page.emptyReason = page.imageCount > 0 || page.formulaCount > 0 ? "no_text" : "no_objects";
    }
  }

  return [...pages.values()].sort((a, b) => a.pageNumber - b.pageNumber);
}

/** Page-scoped read used by knowledge access; bounded so one page cannot exhaust context. */
export function readPageWindow(
  pages: readonly DocumentPageSnapshot[],
  input: { fromPage?: number; toPage?: number; maxChars?: number }
): { pages: Array<Pick<DocumentPageSnapshot, "pageNumber" | "pageLabel" | "charCount" | "rawText">>; truncated: boolean } {
  const from = input.fromPage ?? -Infinity;
  const to = input.toPage ?? Infinity;
  const maxChars = Math.max(1, input.maxChars ?? 20_000);
  let budget = maxChars;
  const result: Array<Pick<DocumentPageSnapshot, "pageNumber" | "pageLabel" | "charCount" | "rawText">> = [];
  let truncated = false;
  for (const page of pages) {
    if (page.pageNumber < from || page.pageNumber > to) continue;
    if (budget <= 0) {
      truncated = true;
      break;
    }
    const text = page.rawText.slice(0, budget);
    if (text.length < page.rawText.length) truncated = true;
    result.push({
      pageNumber: page.pageNumber,
      pageLabel: page.pageLabel,
      charCount: page.charCount,
      rawText: text,
    });
    budget -= text.length;
  }
  return { pages: result, truncated };
}

/** Plan deterministic PDF page bitmaps for visual fallback without executing a binary. */
export function planPdfPageRendering(input: {
  pdfPath: string;
  outputPrefix: string;
  dpi?: number;
  firstPage?: number;
  lastPage?: number;
}): { command: string; args: string[]; outputPattern: string } {
  const args = ["-r", String(input.dpi ?? 144)];
  if (input.firstPage) args.push("-f", String(input.firstPage));
  if (input.lastPage) args.push("-l", String(input.lastPage));
  args.push("-png", input.pdfPath, input.outputPrefix);
  return { command: "pdftoppm", args, outputPattern: `${input.outputPrefix}-*.png` };
}
