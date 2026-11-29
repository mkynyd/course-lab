import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import PDFDocument from "pdfkit";
import { afterEach, describe, expect, it } from "vitest";
import { assertDeliverable, placeholderHits, repairFor, verifyArtifact } from "./artifact-verifier";
import { buildDocx, buildPptx } from "@/lib/artifacts/runtime/generate-office";

const dirs: string[] = [];
async function pdfWith(pages: string[][], options: { pageBreakBetween?: boolean } = {}) {
  const dir = await mkdtemp(join(tmpdir(), "verify-"));
  dirs.push(dir);
  const doc = new PDFDocument({ autoFirstPage: true });
  const chunks: Buffer[] = [];
  doc.on("data", (chunk: Buffer) => chunks.push(chunk));
  const done = new Promise<Buffer>((resolve) => doc.on("end", () => resolve(Buffer.concat(chunks))));
  pages.forEach((lines, index) => {
    if (index > 0 && options.pageBreakBetween !== false) doc.addPage();
    for (const line of lines) doc.text(line);
  });
  doc.end();
  const buffer = await done;
  const path = join(dir, "artifact.pdf");
  await writeFile(path, buffer);
  return path;
}

afterEach(async () => {
  await Promise.all(dirs.splice(0).map((dir) => rm(dir, { recursive: true, force: true })));
});

describe("artifact verifier", () => {
  it("passes a complete PDF and reports real page and text stats", async () => {
    const path = await pdfWith([["Chapter 1 Introduction", "Signals and systems"], ["Chapter 2 Fourier Transform", "Frequency domain"]]);
    const report = await verifyArtifact({
      path,
      kind: "pdf",
      requirement: { minPages: 2, minChars: 20, expectedSections: ["Chapter 1", "Chapter 2"], requiredTerms: ["Fourier"] },
    });
    expect(report.pass).toBe(true);
    expect(report.stats.pages).toBe(2);
    expect(report.stats.chars).toBeGreaterThan(20);
  });

  it("blocks delivery for missing sections, placeholders and page shortfall", async () => {
    const path = await pdfWith([["Chapter 1 Introduction", "TODO placeholder"], ["Blank page"]]);
    const report = await verifyArtifact({
      path,
      kind: "pdf",
      requirement: { minPages: 5, expectedSections: ["Chapter 3 Sampling"], requiredTerms: ["Sampling"] },
    });
    expect(report.pass).toBe(false);
    expect(report.findings.map((finding) => finding.code)).toEqual(
      expect.arrayContaining(["page_count_below_min", "placeholder_text", "missing_section", "missing_term"])
    );
    expect(() => assertDeliverable(report)).toThrow("产物未通过验证");
  });

  it("classifies placeholders and routes repairs", () => {
    expect(placeholderHits("这里 TODO 待补充")).toContain("待补充");
    expect(repairFor("missing_section")).toBe("regenerate_section");
    expect(repairFor("empty_file")).toBe("rebuild_artifact");
    expect(repairFor("inconsistent_page_size")).toBe("manual_review");
  });

  it("reads Office content back instead of only checking the zip signature", async () => {
    const dir = await mkdtemp(join(tmpdir(), "verify-"));
    dirs.push(dir);
    const built = await buildDocx(
      { title: "Signals and Systems", sections: [{ heading: "Chapter 1 Introduction", paragraphs: ["Continuous-time signals"] }] },
      dir,
      "manual.docx"
    );
    const passed = await verifyArtifact({
      path: built.path,
      kind: "docx",
      requirement: { minChars: 10, expectedSections: ["Chapter 1 Introduction"], requiredTerms: ["Continuous-time"] },
    });
    expect(passed.pass).toBe(true);
    expect(passed.stats.chars).toBeGreaterThan(10);
    const failed = await verifyArtifact({ path: built.path, kind: "docx", requirement: { expectedSections: ["Chapter 9 Missing"] } });
    expect(failed.pass).toBe(false);
    expect(failed.findings[0].code).toBe("missing_section");
  });

  it("counts pptx slides as pages", async () => {
    const dir = await mkdtemp(join(tmpdir(), "verify-"));
    dirs.push(dir);
    const built = await buildPptx(
      { title: "Deck", sections: [{ heading: "Chapter 1", bullets: ["Point one"] }] },
      dir,
      "deck.pptx"
    );
    const report = await verifyArtifact({ path: built.path, kind: "pptx", requirement: { minPages: 2, requiredTerms: ["Point one"] } });
    expect(report.pass).toBe(true);
    expect(report.stats.pages).toBe(2);
  });

  it("rejects a renamed non-PDF instead of trusting the extension", async () => {
    const dir = await mkdtemp(join(tmpdir(), "verify-"));
    dirs.push(dir);
    const path = join(dir, "fake.pdf");
    await writeFile(path, "not a pdf");
    const report = await verifyArtifact({ path, kind: "pdf" });
    expect(report.pass).toBe(false);
    expect(report.findings[0].code).toBe("not_pdf");
  });
});
