/**
 * P2 local Office parser. It is a fallback only: when a MinerU token exists the
 * cloud parser keeps producing the richer multimodal result, and this parser
 * never silently replaces it. Without a token the local path still yields
 * slide/section identity and explicitly marked OLE objects.
 */
import crypto from "crypto";
import type { DocumentParser, ParseInput, ParseResult } from "../types";
import { extensionOf } from "./utils";
import { PIPELINE_VERSION } from "../version";
import { parseOoxml } from "@/lib/document-intelligence/ooxml";
import { isLegacyOffice, LegacyOfficeUnavailableError, parseLegacyOffice } from "@/lib/document-intelligence/legacy";

const OOXML_EXTENSIONS = new Set(["pptx", "docx", "xlsx"]);

export class LocalOfficeParser implements DocumentParser {
  readonly parserId = "office-local";
  readonly sourceKind = "office";

  canParse(input: ParseInput): boolean {
    if (input.apiKeys.mineru) return false;
    const extension = extensionOf(input.filename);
    return OOXML_EXTENSIONS.has(extension) || isLegacyOffice(input.filename);
  }

  async parse(input: ParseInput): Promise<ParseResult> {
    const startedAt = new Date().toISOString();
    const extension = extensionOf(input.filename);
    const result = OOXML_EXTENSIONS.has(extension)
      ? await parseOoxml(input.data, input.filename)
      : await parseLegacyOffice({ buffer: input.data, filename: input.filename }).catch((error) => {
          if (error instanceof LegacyOfficeUnavailableError) {
            throw new Error(`${input.filename}：${error.message}。请配置 MinerU Token 或安装 LibreOffice 后重试`);
          }
          throw error;
        });

    const pageCount = result.pageCount;
    return {
      blocks: result.blocks.map((block) => ({ ...block, id: block.id || crypto.randomUUID() })),
      assets: [],
      metadata: {
        parser: this.parserId,
        pipelineVersion: PIPELINE_VERSION,
        sourceKind: this.sourceKind,
        assetCount: 0,
        pageCount,
        parseStartedAt: startedAt,
        parseCompletedAt: new Date().toISOString(),
        parseWarnings: result.warnings.map((warning) => warning.message),
        strategy: "local_object_parser",
        parseReport: {
          textCoverageRatio: 1,
          imageRetainedCount: result.objectCounts.image ?? 0,
          imageAnalyzedCount: 0,
          imageSkippedCount: 0,
          failedImageCount: 0,
          tableCount: result.objectCounts.table ?? 0,
          formulaCount: result.objectCounts.formula ?? 0,
          warningCount: result.warnings.length,
          checks: [
            { rule: "page_identity", passed: pageCount > 0, message: `页数 ${pageCount}` },
            { rule: "object_markers", passed: result.warnings.every((warning) => Boolean(warning.code)) },
          ],
        },
      },
    };
  }
}
