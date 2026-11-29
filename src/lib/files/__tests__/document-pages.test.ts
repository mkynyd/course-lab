import { describe, expect, it } from "vitest";
import { assembleDocumentPages, planPdfPageRendering, readPageWindow } from "../document-pages";
import type { DocumentBlock } from "@/lib/document-pipeline/types";

const blocks: DocumentBlock[] = [
  { type: "heading", id: "h", level: 1, content: "绪论", pageNumber: 1 },
  { type: "text", id: "t", content: "信号与系统", pageNumber: 1 },
  { type: "image", id: "i", assetId: "a", relativePath: "p.png", analysisStatus: "skipped", pageNumber: 2 },
  { type: "formula", id: "f", content: "x(t)=1", pageNumber: 2 },
  { type: "text", id: "t3", content: "结束", slideNumber: 3 },
];

describe("document page assembly", () => {
  it("keeps page text and distinguishes image-only pages", () => {
    const pages = assembleDocumentPages(blocks);
    expect(pages.map((p) => p.pageNumber)).toEqual([1, 2, 3]);
    expect(pages[0].rawText).toContain("信号与系统");
    expect(pages[1].emptyReason).toBeNull();
    expect(pages[1].rawText).toContain("x(t)=1");
  });
  it("marks shape-only pages without pretending they are empty documents", () => {
    const pages = assembleDocumentPages([{ type: "image", id: "i", assetId: "a", relativePath: "p.png", analysisStatus: "skipped" }]);
    expect(pages[0].emptyReason).toBe("no_text");
  });
  it("bounds page reads", () => {
    const pages = assembleDocumentPages(blocks);
    const read = readPageWindow(pages, { maxChars: 10 });
    expect(read.truncated).toBe(true);
    expect(read.pages.every((p) => p.rawText.length <= 10)).toBe(true);
  });
  it("builds a pdftoppm command without shell interpolation", () => {
    const plan = planPdfPageRendering({ pdfPath: "/tmp/a.pdf", outputPrefix: "/tmp/page", dpi: 120, firstPage: 2, lastPage: 4 });
    expect(plan.command).toBe("pdftoppm");
    expect(plan.args).toEqual(["-r", "120", "-f", "2", "-l", "4", "-png", "/tmp/a.pdf", "/tmp/page"]);
  });
});
