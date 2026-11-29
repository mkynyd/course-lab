import crypto from "crypto";
import path from "path";
import AdmZip from "adm-zip";

export interface ParsedImageAsset {
  relativePath: string;
  mimeType: string;
  buffer: Buffer;
}

export interface ParsedMinerUResult {
  content: string;
  assets: ParsedImageAsset[];
  layout?: { pageCount: number; entries: MinerUPageEntry[] };
}

export interface MinerUPageEntry {
  pageNumber: number;
  type: string;
  text: string;
  level?: number;
  assetPath?: string;
}

const IMAGE_MIME_TYPES: Record<string, string> = {
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  webp: "image/webp",
  gif: "image/gif",
  bmp: "image/bmp",
  svg: "image/svg+xml",
};

function isExternalReference(value: string) {
  return /^(?:[a-z][a-z0-9+.-]*:|\/\/|#)/i.test(value);
}

function decodeReference(value: string) {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

function safeInternalPath(markdownDir: string, reference: string) {
  const withoutQuery = reference.split(/[?#]/, 1)[0];
  const decoded = decodeReference(withoutQuery).replace(/\\/g, "/");
  if (!decoded || decoded.startsWith("/") || /^[a-z]:\//i.test(decoded)) {
    throw new Error(`MinerU 图片路径无效：${reference}`);
  }
  const resolved = path.posix.normalize(path.posix.join(markdownDir, decoded));
  if (resolved === ".." || resolved.startsWith("../")) {
    throw new Error(`MinerU 图片路径无效：${reference}`);
  }
  return resolved;
}

function sanitizedBasename(entryName: string) {
  const basename = path.posix.basename(entryName).normalize("NFC");
  const extension = path.posix.extname(basename).toLowerCase();
  const stem = basename.slice(0, basename.length - extension.length);
  const safeStem =
    stem
      .replace(/[^\p{L}\p{N}._-]+/gu, "-")
      .replace(/^-+|-+$/g, "") || "image";
  return `${safeStem}${extension}`;
}

function mimeTypeOf(entryName: string) {
  const extension = path.posix.extname(entryName).slice(1).toLowerCase();
  const mimeType = IMAGE_MIME_TYPES[extension];
  if (!mimeType) {
    throw new Error(`MinerU 图片格式不受支持：${entryName}`);
  }
  return mimeType;
}

export function extractMinerUResult(zipBuffer: Buffer): ParsedMinerUResult {
  const zip = new AdmZip(zipBuffer);
  const entries = zip.getEntries();
  const markdownEntry =
    entries.find((entry) => entry.entryName.endsWith("/full.md")) ||
    entries.find((entry) => entry.entryName === "full.md") ||
    entries.find((entry) => entry.entryName.toLowerCase().endsWith(".md"));

  if (!markdownEntry) {
    throw new Error(
      `MinerU 结果中未找到 Markdown 内容：${entries.map((entry) => entry.entryName).join(", ")}`
    );
  }

  const markdownDir = path.posix.dirname(markdownEntry.entryName);
  const entryMap = new Map(
    entries
      .filter((entry) => !entry.isDirectory)
      .map((entry) => [path.posix.normalize(entry.entryName), entry] as const)
  );
  const assetsByEntry = new Map<string, ParsedImageAsset>();
  const usedNames = new Set<string>();

  function archiveReference(rawReference: string) {
    const reference = rawReference.trim().replace(/^<|>$/g, "");
    if (!reference || isExternalReference(reference)) return rawReference;

    const entryName = safeInternalPath(markdownDir, reference);
    const existing = assetsByEntry.get(entryName);
    if (existing) return existing.relativePath;

    const entry = entryMap.get(entryName);
    if (!entry) {
      throw new Error(`MinerU 结果缺少图片：${reference}`);
    }

    const basename = sanitizedBasename(entryName);
    const extension = path.posix.extname(basename);
    const stem = basename.slice(0, basename.length - extension.length);
    let outputName = basename;
    if (usedNames.has(outputName)) {
      const suffix = crypto.createHash("sha256").update(entryName).digest("hex").slice(0, 8);
      outputName = `${stem}-${suffix}${extension}`;
    }
    usedNames.add(outputName);

    const asset = {
      relativePath: `pics/${outputName}`,
      mimeType: mimeTypeOf(entryName),
      buffer: entry.getData(),
    };
    assetsByEntry.set(entryName, asset);
    return asset.relativePath;
  }

  let content = markdownEntry.getData().toString("utf-8").trim();
  content = content.replace(
    /(!\[[^\]]*]\(\s*)(<?)([^)\s>]+)(>?)([^)]*\))/g,
    (_match, prefix: string, _open: string, reference: string, _close: string, suffix: string) =>
      `${prefix}${archiveReference(reference)}${suffix}`
  );
  content = content.replace(
    /(<img\b[^>]*\bsrc\s*=\s*["'])([^"']+)(["'][^>]*>)/gi,
    (_match, prefix: string, reference: string, suffix: string) =>
      `${prefix}${archiveReference(reference)}${suffix}`
  );

  const structured = entries.find((entry) => /(?:^|[/_])content_list\.json$/.test(entry.entryName));
  const layoutEntry = entries.find((entry) => /(?:^|[/_])(?:layout|middle)\.json$/.test(entry.entryName));
  let layout: ParsedMinerUResult["layout"];
  if (structured && structured.header.size <= 24 * 1024 * 1024) {
    try {
      const raw: unknown = JSON.parse(structured.getData().toString("utf8"));
      if (Array.isArray(raw)) {
        const pageEntries: MinerUPageEntry[] = [];
        let pageCount = 0;
        for (const entry of raw) {
          if (!entry || typeof entry.type !== "string" || !Number.isInteger(entry.page_idx) || entry.page_idx < 0 || entry.page_idx >= 10_000) continue;
          const pageNumber = entry.page_idx + 1;
          pageCount = Math.max(pageCount, pageNumber);
          const caption = entry.image_caption ?? entry.table_caption;
          const text = typeof entry.text === "string" ? entry.text
            : typeof entry.table_body === "string" ? entry.table_body
            : Array.isArray(caption) ? caption.filter((value) => typeof value === "string").join("\n") : "";
          const sourcePath = typeof entry.img_path === "string" ? entry.img_path : null;
          let assetPath: string | undefined;
          if (sourcePath && !isExternalReference(sourcePath)) {
            try { assetPath = archiveReference(sourcePath); } catch { /* Record the missing image as a structural marker. */ }
          }
          pageEntries.push({ pageNumber, type: entry.type, text, assetPath, level: Number(entry.text_level) || undefined });
        }
        if (pageCount > 0) {
          if (layoutEntry && layoutEntry.header.size <= 24 * 1024 * 1024) {
            try {
              const pages = JSON.parse(layoutEntry.getData().toString("utf8")).pdf_info;
              if (Array.isArray(pages) && pages.length <= 10_000) pageCount = Math.max(pageCount, pages.length);
            } catch { /* Keep the maximum page number from the content list. */ }
          }
          layout = { pageCount, entries: pageEntries };
        }
      }
    } catch { /* Legacy Markdown remains available for archives without usable layout. */ }
  }
  return { content, assets: [...assetsByEntry.values()], ...(layout ? { layout } : {}) };
}
