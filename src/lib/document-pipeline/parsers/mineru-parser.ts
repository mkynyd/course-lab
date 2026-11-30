import crypto from "crypto";
import { parseFileWithMinerU } from "@/lib/parse/mineru";
import type { DocumentBlock, DocumentParser, ParseInput, ParseResult, ParsedAsset } from "../types";
import { PIPELINE_VERSION } from "../version";
import { extensionOf, MAX_MINERU_FILE_BYTES } from "./utils";
import { assignAssetIdsToImageBlocks, markdownToBlocks } from "./markdown-to-blocks";
import { parseLegacyOffice } from "@/lib/document-intelligence/legacy";

export class MinerUParser implements DocumentParser {
  readonly parserId = "mineru-office";
  readonly sourceKind = "office";

  private readonly officeExtensions = new Set([
    "ppt",
    "pptx",
    "doc",
    "docx",
    "xls",
    "xlsx",
    "wps",
    "et",
    "dps",
    "pages",
    "numbers",
    "key",
  ]);

  canParse(input: ParseInput): boolean {
    const ext = extensionOf(input.filename);
    if (this.officeExtensions.has(ext)) return true;
    return this.isPdf(input) && input.data.length <= MAX_MINERU_FILE_BYTES;
  }

  private isPdf(input: ParseInput) {
    return extensionOf(input.filename) === "pdf" || input.mimeType === "application/pdf";
  }

  async parse(
    input: ParseInput,
    onProgress?: (stage: string, progress?: { current: number; total: number }) => void
  ): Promise<ParseResult> {
    const startedAt = new Date().toISOString();

    if (!input.apiKeys.mineru) {
      throw new Error("尚未配置 MinerU Token，Office/PDF 文件无法解析");
    }

    const parsed = await parseFileWithMinerU({
      token: input.apiKeys.mineru,
      fileBuffer: input.data,
      filename: input.filename,
      // 项目文件管线保持 pipeline 模式（/tools 转换链路已默认切到 vlm）
      modelVersion: "pipeline",
      onProgress,
    });

    const assets: ParsedAsset[] = parsed.assets.map((asset) => ({
      id: crypto.randomUUID(),
      relativePath: asset.relativePath,
      mimeType: asset.mimeType,
      buffer: asset.buffer,
      sha256: crypto.createHash("sha256").update(asset.buffer).digest("hex"),
    }));

    const assetMap = new Map(assets.map((asset) => [asset.relativePath, asset]));
    const blocks = markdownToBlocks(parsed.content);
    assignAssetIdsToImageBlocks(blocks, assetMap);
    const structureBlocks = parsed.layout?.entries.map((entry): DocumentBlock => {
      const coordinates = { id: crypto.randomUUID(), pageNumber: entry.pageNumber };
      if (entry.type === "equation" || entry.type === "formula") {
        const latex = entry.text.trim().replace(/^\$\$|\$\$$/g, "").trim();
        return { ...coordinates, type: "formula", content: latex, latex, ...(!latex ? { unparsedReason: "no_formula_text" } : {}) };
      }
      if (entry.type === "table") return { ...coordinates, type: "table", markdown: entry.text };
      if (entry.type === "image" || entry.assetPath) {
        const asset = entry.assetPath ? assetMap.get(entry.assetPath) : undefined;
        return {
          ...coordinates, type: "image", assetId: asset?.id ?? "", relativePath: entry.assetPath ?? "",
          altText: entry.text, analysisStatus: asset ? "pending" : "skipped",
          ...(!asset ? { skipReason: "asset-missing" } : {}),
        };
      }
      if (entry.level) return { ...coordinates, type: "heading", level: entry.level, content: entry.text };
      return { ...coordinates, type: "text", content: entry.text || `[未解析对象：${entry.type}]` };
    });

    const warnings: string[] = [];
    // Cloud conversion can insert slide pages or flatten embedded equations.
    // Keep its Markdown and resources for the existing reading surface.
    const originalDeck = extensionOf(input.filename) === "ppt"
      ? await parseLegacyOffice({ buffer: input.data, filename: input.filename }).catch(() => {
          warnings.push("旧版课件原生结构提取失败，已保留云解析结构");
          return null;
        })
      : null;
    const persistedStructure = originalDeck?.blocks.length ? originalDeck.blocks : structureBlocks;
    const pageCount = originalDeck?.blocks.length ? originalDeck.pageCount : parsed.layout?.pageCount;
    if (originalDeck?.blocks.length) warnings.push(...originalDeck.warnings.map(({ message }) => message));
    if (!persistedStructure) warnings.push("MinerU 结果不含可用页结构，正文保留为未分页资料");
    for (const block of blocks) {
      if (block.type === "image" && !block.assetId) {
        block.analysisStatus = "skipped";
        block.skipReason = "asset-missing";
        warnings.push(`图片引用未找到资源: ${block.relativePath}`);
      }
    }

    const endedAt = new Date().toISOString();
    const isPdf = this.isPdf(input);

    return {
      blocks,
      ...(persistedStructure ? { structureBlocks: persistedStructure } : {}),
      assets,
      metadata: {
        ...parsed.metadata,
        parser: isPdf ? "mineru-pdf" : this.parserId,
        pipelineVersion: PIPELINE_VERSION,
        sourceKind: isPdf ? "pdf" : this.sourceKind,
        assetCount: assets.length,
        ...(pageCount ? { pageCount } : {}),
        parseStartedAt: startedAt,
        parseCompletedAt: endedAt,
        parseWarnings: warnings,
      },
    };
  }

}
