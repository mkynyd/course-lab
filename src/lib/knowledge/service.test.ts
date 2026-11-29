import { describe, expect, it } from "vitest";
import { executeOnIndex } from "./service";
import { verdictFor } from "./ledger";
import type { KnowledgeIndex } from "./document-access";

const index: KnowledgeIndex = {
  fileAssetId: "f1",
  parseRunId: "r1",
  pages: [
    { pageNumber: 1, pageLabel: "第 1 页", charCount: 20, blockCount: 2, rawText: "第一章 绪论\n\n傅里叶变换", emptyReason: null },
    { pageNumber: 2, pageLabel: "第 2 页", charCount: 0, blockCount: 1, rawText: "", emptyReason: "no_text" },
  ],
  objects: [
    { id: "o1", objectType: "heading", ordinal: 0, blockId: "b1", pageNumber: 1, text: "第一章 绪论", locator: { pageNumber: 1 } },
    { id: "o2", objectType: "text", ordinal: 1, blockId: "b2", pageNumber: 1, text: "傅里叶变换把时域信号映射到频域", locator: { pageNumber: 1 } },
    { id: "o3", objectType: "image", ordinal: 2, blockId: "b3", pageNumber: 2, text: "", locator: { pageNumber: 2 } },
  ],
};

describe("knowledge service operations", () => {
  it("routes all six structural operations", () => {
    expect(executeOnIndex(index, { operation: "document.toc" })).toMatchObject({ pageCount: 2 });
    expect(executeOnIndex(index, { operation: "document.read", fromPage: 1, maxChars: 4 })).toMatchObject({ truncated: true });
    expect(executeOnIndex(index, { operation: "document.search", query: "傅里叶变换" })).toMatchObject({ hits: [{ objectId: "o2" }] });
    expect(executeOnIndex(index, { operation: "document.locate", blockId: "b2" })).toMatchObject({ found: true });
    expect(executeOnIndex(index, { operation: "document.objects", objectType: "image" })).toMatchObject({ total: 1 });
    expect(executeOnIndex(index, { operation: "document.condition", emptyPage: true })).toMatchObject({
      matchedPages: [{ pageNumber: 2, emptyReason: "no_text" }],
    });
  });

  it("walks the whole document for full coverage instead of sampling", () => {
    const result = executeOnIndex(index, { operation: "document.walk" });
    expect((result as { objects: unknown[] }).objects).toHaveLength(3);
  });

  it("distinguishes absent material from a retrieval miss", () => {
    expect(verdictFor({ level: "none", retrievalMatched: false, materialAbsent: true })).toBe("material_absent");
    expect(verdictFor({ level: "none", retrievalMatched: false, materialAbsent: false })).toBe("retrieval_miss");
    expect(verdictFor({ level: "detailed", retrievalMatched: true, materialAbsent: false })).toBe("covered");
  });
});
