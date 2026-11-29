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
  const target = extension === "ppt" ? "pptx" : extension === "doc" ? "docx" : "xlsx";
  const dir = await mkdtemp(join(tmpdir(), "legacy-office-"));
  try {
    const inputPath = join(dir, input.filename);
    await writeFile(inputPath, input.buffer);
    const conversion = await convertWithLibreOffice({
      inputPath,
      target,
      outputDir: dir,
      sofficePath: input.sofficePath ?? resolveSofficePath(),
    });
    if (!conversion.ok || !conversion.outputPath) {
      throw new LegacyOfficeUnavailableError(
        `旧版 Office 转换失败：${conversion.failure?.message ?? "未知原因"}`
      );
    }
    const convertedName = conversion.outputPath.split("/").pop() as string;
    const parsed = await parseOoxml(await readFile(conversion.outputPath), convertedName);
    return {
      ...parsed,
      warnings: [
        { code: "legacy_office_converted", message: `通过 LibreOffice 转换为 ${target} 后解析` },
        ...parsed.warnings,
      ],
    };
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}
