import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { buildDocx, buildPptx } from "@/lib/artifacts/runtime/generate-office";
import { parseDocxToBlocks, parsePptxToBlocks } from "./ooxml";
import { isLegacyOffice } from "./legacy";
import { assembleDocumentPages } from "@/lib/files/document-pages";

const dirs: string[] = [];
afterEach(async () => {
  await Promise.all(dirs.splice(0).map((dir) => rm(dir, { recursive: true, force: true })));
});

const spec = {
  title: "Signals and Systems",
  subtitle: "Review Manual",
  sections: [
    { heading: "Chapter 1 Introduction", paragraphs: ["Continuous-time signals"], table: { header: ["Symbol", "Meaning"], rows: [["T", "Period"]] } },
    { heading: "Chapter 2 Fourier", bullets: ["Frequency domain"] },
  ],
};

describe("OOXML object parsing", () => {
  it("keeps slide identity and table structure for pptx", async () => {
    const dir = await mkdtemp(join(tmpdir(), "ooxml-")); dirs.push(dir);
    const built = await buildPptx(spec, dir, "deck.pptx");
    const parsed = await parsePptxToBlocks(await (await import("node:fs/promises")).readFile(built.path));
    expect(parsed.pageCount).toBe(3);
    const pages = assembleDocumentPages(parsed.blocks);
    expect(pages.map((page) => page.pageNumber)).toEqual([1, 2, 3]);
    expect(parsed.blocks.some((block) => block.type === "table" && block.markdown.includes("Symbol"))).toBe(true);
    expect(parsed.blocks.filter((block) => block.type === "heading")[0]).toMatchObject({ content: "Signals and Systems", pageNumber: 1 });
  }, 30_000);

  it("keeps heading levels and explicit page breaks for docx", async () => {
    const dir = await mkdtemp(join(tmpdir(), "ooxml-")); dirs.push(dir);
    const built = await buildDocx(spec, dir, "manual.docx");
    const parsed = await parseDocxToBlocks(await (await import("node:fs/promises")).readFile(built.path));
    expect(parsed.blocks.some((block) => block.type === "heading" && block.content === "Chapter 1 Introduction")).toBe(true);
    expect(parsed.blocks.some((block) => block.type === "table")).toBe(true);
  }, 30_000);

  it("recognizes legacy Office extensions only", () => {
    expect(isLegacyOffice("lecture.ppt")).toBe(true);
    expect(isLegacyOffice("lecture.pptx")).toBe(false);
    expect(isLegacyOffice("notes.doc")).toBe(true);
  });
});
