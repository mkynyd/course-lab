import { describe, expect, it } from "vitest";
import { summarizeDocumentBlocks } from "../document-structure";
import type { DocumentBlock } from "@/lib/document-pipeline/types";

describe("document structure summary", () => {
  it("counts pages and objects without collapsing empty visual pages", () => {
    const blocks: DocumentBlock[] = [
      { type: "text", id: "a", pageNumber: 1, content: "第一页" },
      { type: "formula", id: "b", pageNumber: 2, content: "x^2" },
      { type: "image", id: "c", pageNumber: 3, assetId: "asset", relativePath: "p3.png", analysisStatus: "parsed" },
      { type: "table", id: "d", slideNumber: 4, markdown: "|a|b|" },
    ];
    const summary = summarizeDocumentBlocks(blocks);
    expect(summary.pageCount).toBe(4);
    expect(summary.pageStats.get(3)).toEqual({ charCount: 0, blockCount: 1 });
    expect(summary.formulaCount).toBe(1);
    expect(summary.imageCount).toBe(1);
    expect(summary.tableCount).toBe(1);
    expect(summary.charCount).toBe("第一页".length + 3 + 5);
  });

  it("preserves blank pages from the declared layout", () => {
    const summary = summarizeDocumentBlocks([{ type: "text", id: "last", pageNumber: 2, content: "正文" }], 3);
    expect(summary.pageCount).toBe(3);
    expect(summary.pageStats.get(1)).toEqual({ charCount: 0, blockCount: 0 });
    expect(summary.pageStats.get(3)).toEqual({ charCount: 0, blockCount: 0 });
  });
});
