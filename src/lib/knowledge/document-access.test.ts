import { describe, expect, it } from "vitest";
import { condition, gradeCoverage, listObjects, locate, read, search, toc, walkDocument, type KnowledgeIndex } from "./document-access";

const index: KnowledgeIndex = {
  fileAssetId: "f1",
  parseRunId: "r1",
  pages: [
    { pageNumber: 1, pageLabel: "第 1 页", charCount: 16, blockCount: 2, rawText: "第一章 绪论\n\n信号与系统", emptyReason: null },
    { pageNumber: 2, pageLabel: "第 2 页", charCount: 0, blockCount: 1, rawText: "", emptyReason: "no_text" },
  ],
  objects: [
    { id: "o1", objectType: "heading", ordinal: 0, blockId: "b1", pageNumber: 1, text: "第一章 绪论", locator: {} },
    { id: "o2", objectType: "text", ordinal: 1, blockId: "b2", pageNumber: 1, text: "信号与系统 连续时间系统", locator: {} },
    { id: "o3", objectType: "image", ordinal: 2, blockId: "b3", pageNumber: 2, text: "", locator: {} },
  ],
};

describe("knowledge access", () => {
  it("returns a table of contents without prompt content", () => {
    expect(toc(index)).toMatchObject({ pageCount: 2, objectCount: 3, objectTypes: { heading: 1, text: 1, image: 1 } });
  });
  it("reads pages and ordinals with a hard character budget", () => {
    expect(read(index, { fromPage: 1, toPage: 1, maxChars: 5 }).truncated).toBe(true);
    const objects = read(index, { fromOrdinal: 1, toOrdinal: 1, maxChars: 4 });
    expect(objects.objects[0].text).toBe("信号与系");
  });
  it("searches and locates evidence", () => {
    const hit = search(index, "连续时间系统");
    expect(hit.hits[0].objectId).toBe("o2");
    expect(locate(index, { blockId: "b2" })).toMatchObject({ found: true, object: { id: "o2" }, page: { pageNumber: 1 } });
  });
  it("lists object types and evaluates structural conditions", () => {
    expect(listObjects(index, { objectType: "image" }).total).toBe(1);
    expect(condition(index, { emptyPage: true }).matchedPages).toEqual([{ pageNumber: 2, emptyReason: "no_text" }]);
    expect(condition(index, { objectType: "text", textIncludes: "连续" }).matchedObjects[0].objectId).toBe("o2");
  });
  it("walks the whole document in ordinal order", () => {
    expect(walkDocument(index).map((item) => item.objectId)).toEqual(["o1", "o2", "o3"]);
  });
  it("separates absent from merely mentioned", () => {
    expect(gradeCoverage(index, "离散傅里叶变换").level).toBe("none");
    expect(gradeCoverage(index, "绪论").level).toBe("mentioned");
  });
});
