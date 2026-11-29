/**
 * P2 legacy Office path (.ppt/.doc/.xls). LibreOffice converts to OOXML first;
 * the OOXML object parser then keeps page/slide identity. If LibreOffice is
 * missing the file is marked unavailable rather than silently treated as text.
 */
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { convertWithLibreOffice, resolveSofficePath } from "@/lib/artifacts/runtime/office";
import { parseOoxml, type OfficeParseResult } from "./ooxml";
import type { FormulaBlock } from "@/lib/document-pipeline/types";

export function extractFlatPresentationMath(xml: string): FormulaBlock[] {
  const formulas: FormulaBlock[] = [];
  let pageNumber = 0;
  for (const [page] of xml.matchAll(/<draw:page[\s>][\s\S]*?<\/draw:page>/g)) {
    pageNumber += 1;
    let index = 0;
    for (const [mathml] of page.matchAll(/<(?:math:)?math[\s>][\s\S]*?<\/(?:math:)?math>/g)) {
      index += 1;
      const starMath = /<(?:math:)?annotation(?:\s[^>]*)?>([\s\S]*?)<\/(?:math:)?annotation>/.exec(mathml)?.[1];
      const text = (starMath ?? mathml.replace(/<[^>]+>/g, " ")).replace(/&lt;/g, "<")
        .replace(/&gt;/g, ">").replace(/&amp;/g, "&").replace(/\s+/g, " ").trim();
      formulas.push({
        id: `fodp-math-${pageNumber}-${index}`, type: "formula", pageNumber,
        source: "mathml", mathml, content: text,
      });
    }
  }
  return formulas;
}

export const LEGACY_OFFICE_EXTENSIONS = [".ppt", ".doc", ".xls"] as const;

export function isLegacyOffice(filename: string): boolean {
  return LEGACY_OFFICE_EXTENSIONS.some((extension) => filename.toLowerCase().endsWith(extension));
}

export class LegacyOfficeUnavailableError extends Error {
  readonly code = "legacy_office_unavailable";
}

export async function parseLegacyOffice(input: {
  buffer: Buffer;
  filename: string;
  sofficePath?: string;
}): Promise<OfficeParseResult> {
  const extension = input.filename.toLowerCase().split(".").pop();
  if (extension !== "ppt" && extension !== "doc" && extension !== "xls") {
    throw new LegacyOfficeUnavailableError("文件格式不是受支持的旧版 Office");
  }
  const target = extension === "ppt" ? "pptx" : extension === "doc" ? "docx" : "xlsx";
  const dir = await mkdtemp(join(tmpdir(), "legacy-office-"));
  try {
    const inputPath = join(dir, `source.${extension}`);
    await writeFile(inputPath, input.buffer);
    const conversion = await convertWithLibreOffice({
      inputPath,
      target,
      outputDir: dir,
      sofficePath: input.sofficePath ?? resolveSofficePath(),
      isolate: process.platform === "linux",
    });
    if (!conversion.ok || !conversion.outputPath) {
      throw new LegacyOfficeUnavailableError(
        `旧版 Office 转换失败：${conversion.failure?.message ?? "未知原因"}`
      );
    }
    const convertedName = conversion.outputPath.split("/").pop() as string;
    const parsed = await parseOoxml(await readFile(conversion.outputPath), convertedName);
    const supplementalWarnings: OfficeParseResult["warnings"] = [];
    if (extension === "ppt") {
      const flat = await convertWithLibreOffice({
        inputPath, target: "fodp", outputDir: dir, isolate: process.platform === "linux",
        sofficePath: input.sofficePath ?? resolveSofficePath(), timeoutMs: 35_000,
      });
      if (flat.ok && flat.outputPath) {
        // Use the native MathML tree for formulas. Existing OLE markers remain
        // visible, including objects LibreOffice could not render.
        const formulas = extractFlatPresentationMath(await readFile(flat.outputPath, "utf8"));
        if (formulas.length) {
          parsed.blocks = [...parsed.blocks.filter((block) => block.type !== "formula" || block.source !== "omml"), ...formulas]
            .sort((left, right) => (left.pageNumber ?? 0) - (right.pageNumber ?? 0));
          parsed.objectCounts.formula = parsed.blocks.filter((block) => block.type === "formula").length;
        }
      } else {
        supplementalWarnings.push({ code: "fodp_unavailable", message: "未能获得旧版幻灯片 MathML，保留 OOXML 与 OLE 标记" });
      }
    }
    return {
      ...parsed,
      warnings: [
        { code: "legacy_office_converted", message: `通过 LibreOffice 转换为 ${target} 后解析` },
        ...parsed.warnings,
        ...supplementalWarnings,
      ],
    };
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}
