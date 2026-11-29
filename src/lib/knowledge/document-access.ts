import { readPageWindow } from "@/lib/files/document-pages";

/** P3 knowledge access only reads persisted structure; it never re-parses. */
export interface KnowledgeObject {
  id: string;
  objectType: string;
  ordinal: number;
  blockId: string | null;
  pageNumber: number | null;
  text: string;
  locator: Record<string, unknown>;
}

export interface KnowledgePage {
  pageNumber: number;
  pageLabel: string;
  charCount: number;
  blockCount: number;
  rawText: string;
  emptyReason: string | null;
}

export interface KnowledgeIndex {
  fileAssetId: string;
  parseRunId: string;
  pages: KnowledgePage[];
  objects: KnowledgeObject[];
}

export type KnowledgeOperation =
  | "document.toc"
  | "document.read"
  | "document.search"
  | "document.locate"
  | "document.objects"
  | "document.condition";

const TERM_RE = /[\p{Script=Han}a-z0-9_+-]{2,}/gu;
const STOP_TERMS = new Set(["以及", "进行", "可以", "这个", "那个", "如何", "什么", "the", "and", "for", "with"]);

export function queryTerms(query: string): string[] {
  return [...new Set((query.toLowerCase().match(TERM_RE) ?? []).filter((term) => !STOP_TERMS.has(term)))];
}

function occurrences(haystack: string, needle: string): number {
  if (!needle) return 0;
  let count = 0;
  let index = 0;
  while ((index = haystack.indexOf(needle, index)) !== -1) {
    count += 1;
    index += needle.length;
  }
  return count;
}

function snippet(text: string, term: string, length = 120): string {
  const index = term ? text.toLowerCase().indexOf(term) : 0;
  const start = Math.max(0, index - Math.floor(length / 3));
  return text.slice(start, start + length).replace(/\s+/g, " ").trim();
}

export function toc(index: KnowledgeIndex) {
  const types = new Map<string, number>();
  for (const object of index.objects) types.set(object.objectType, (types.get(object.objectType) ?? 0) + 1);
  return {
    operation: "document.toc" as const,
    fileAssetId: index.fileAssetId,
    parseRunId: index.parseRunId,
    pageCount: index.pages.length,
    objectCount: index.objects.length,
    objectTypes: Object.fromEntries(types),
    pages: index.pages.map((page) => ({
      pageNumber: page.pageNumber,
      pageLabel: page.pageLabel,
      charCount: page.charCount,
      blockCount: page.blockCount,
      emptyReason: page.emptyReason,
    })),
  };
}

export interface ReadByPagesResult {
  operation: "document.read";
  pages: Array<{ pageNumber: number; pageLabel: string; charCount: number; rawText: string }>;
  truncated: boolean;
}

export interface ReadByOrdinalsResult {
  operation: "document.read";
  objects: Array<KnowledgeObject & { text: string }>;
  truncated: boolean;
}

export function read(
  index: KnowledgeIndex,
  input: { fromOrdinal: number; toOrdinal?: number; maxChars?: number }
): ReadByOrdinalsResult;
export function read(
  index: KnowledgeIndex,
  input?: { fromPage?: number; toPage?: number; maxChars?: number }
): ReadByPagesResult;
export function read(
  index: KnowledgeIndex,
  input: { fromPage?: number; toPage?: number; fromOrdinal?: number; toOrdinal?: number; maxChars?: number } = {}
): ReadByPagesResult | ReadByOrdinalsResult {
  if (input.fromOrdinal !== undefined || input.toOrdinal !== undefined) {
    const from = input.fromOrdinal ?? 0;
    const to = input.toOrdinal ?? Number.MAX_SAFE_INTEGER;
    const maxChars = Math.max(1, input.maxChars ?? 20_000);
    let used = 0;
    const objects = [];
    let truncated = false;
    for (const object of index.objects) {
      if (object.ordinal < from || object.ordinal > to) continue;
      if (used >= maxChars) {
        truncated = true;
        break;
      }
      const text = object.text.slice(0, maxChars - used);
      if (text.length < object.text.length) truncated = true;
      objects.push({ ...object, text });
      used += text.length;
    }
    return { operation: "document.read" as const, objects, truncated };
  }
  const window = readPageWindow(
    index.pages.map((page) => ({
      pageNumber: page.pageNumber,
      pageLabel: page.pageLabel,
      charCount: page.charCount,
      rawText: page.rawText,
      blockCount: page.blockCount,
      objectOrdinals: [],
      emptyReason: (page.emptyReason as "no_text" | "no_objects" | null) ?? null,
      formulaCount: 0,
      imageCount: 0,
      tableCount: 0,
    })),
    input
  );
  return { operation: "document.read" as const, pages: window.pages, truncated: window.truncated };
}

export function search(index: KnowledgeIndex, query: string, limit = 8) {
  const terms = queryTerms(query);
  if (terms.length === 0) return { operation: "document.search" as const, query, hits: [] };
  const ranked = index.objects
    .map((object) => {
      const lower = object.text.toLowerCase();
      const score = terms.reduce((sum, term) => sum + occurrences(lower, term), 0);
      return { object, score, firstTerm: terms.find((term) => lower.includes(term)) ?? terms[0] };
    })
    .filter((hit) => hit.score > 0)
    .sort((a, b) => b.score - a.score || a.object.ordinal - b.object.ordinal)
    .slice(0, Math.max(1, limit));
  return {
    operation: "document.search" as const,
    query,
    hits: ranked.map(({ object, score, firstTerm }) => ({
      objectId: object.id,
      pageNumber: object.pageNumber,
      ordinal: object.ordinal,
      blockId: object.blockId,
      score,
      excerpt: snippet(object.text, firstTerm),
      locator: object.locator,
    })),
  };
}

export function locate(index: KnowledgeIndex, input: { objectId?: string; blockId?: string; ordinal?: number }) {
  const object = index.objects.find(
    (item) =>
      (input.objectId !== undefined && item.id === input.objectId) ||
      (input.blockId !== undefined && item.blockId === input.blockId) ||
      (input.ordinal !== undefined && item.ordinal === input.ordinal)
  );
  if (!object) return { operation: "document.locate" as const, found: false, query: input };
  const page = index.pages.find((item) => item.pageNumber === object.pageNumber);
  return { operation: "document.locate" as const, found: true, object, page: page ?? null };
}

export function listObjects(index: KnowledgeIndex, input: { objectType?: string; limit?: number } = {}) {
  const filtered = input.objectType
    ? index.objects.filter((object) => object.objectType === input.objectType)
    : index.objects;
  const counts = new Map<string, number>();
  for (const object of index.objects) counts.set(object.objectType, (counts.get(object.objectType) ?? 0) + 1);
  return {
    operation: "document.objects" as const,
    counts: Object.fromEntries(counts),
    total: filtered.length,
    samples: filtered.slice(0, Math.max(1, input.limit ?? 10)).map((object) => ({
      objectId: object.id,
      objectType: object.objectType,
      pageNumber: object.pageNumber,
      ordinal: object.ordinal,
      excerpt: snippet(object.text, "", 80),
      locator: object.locator,
    })),
  };
}

export function condition(
  index: KnowledgeIndex,
  input: { objectType?: string; textIncludes?: string; minChars?: number; pageNumber?: number; emptyPage?: boolean } = {}
) {
  const objects = index.objects.filter((object) => {
    if (input.objectType && object.objectType !== input.objectType) return false;
    if (input.textIncludes && !object.text.toLowerCase().includes(input.textIncludes.toLowerCase())) return false;
    if (input.minChars !== undefined && object.text.length < input.minChars) return false;
    if (input.pageNumber !== undefined && object.pageNumber !== input.pageNumber) return false;
    return true;
  });
  const pages = input.emptyPage === undefined
    ? []
    : index.pages.filter((page) => (input.emptyPage ? page.emptyReason !== null : page.emptyReason === null));
  return {
    operation: "document.condition" as const,
    matchedObjects: objects.map((object) => ({ objectId: object.id, pageNumber: object.pageNumber, ordinal: object.ordinal, chars: object.text.length })),
    matchedPages: pages.map((page) => ({ pageNumber: page.pageNumber, emptyReason: page.emptyReason })),
  };
}

export function walkDocument(index: KnowledgeIndex): Array<{ pageNumber: number | null; objectId: string; ordinal: number }> {
  return index.objects
    .slice()
    .sort((a, b) => a.ordinal - b.ordinal)
    .map((object) => ({ pageNumber: object.pageNumber, objectId: object.id, ordinal: object.ordinal }));
}

/** Five-level coverage; `none` means the query is genuinely absent. */
export type CoverageLevel = "none" | "mentioned" | "described" | "detailed" | "complete";

export function gradeCoverage(index: KnowledgeIndex, query: string): {
  level: CoverageLevel;
  matchedObjectIds: string[];
  matchedTerms: string[];
  charCount: number;
} {
  const terms = queryTerms(query);
  const matches = index.objects.filter((object) => terms.some((term) => object.text.toLowerCase().includes(term)));
  const charCount = matches.reduce((sum, object) => sum + object.text.length, 0);
  const matchedTerms = terms.filter((term) => matches.some((object) => object.text.toLowerCase().includes(term)));
  if (matches.length === 0) return { level: "none", matchedObjectIds: [], matchedTerms: [], charCount: 0 };
  if (matchedTerms.length < terms.length || charCount < 200) {
    return { level: "mentioned", matchedObjectIds: matches.map((o) => o.id), matchedTerms, charCount };
  }
  if (charCount < 500 || matches.length < 2) {
    return { level: "described", matchedObjectIds: matches.map((o) => o.id), matchedTerms, charCount };
  }
  if (charCount < 1_200 || matches.length < 3) {
    return { level: "detailed", matchedObjectIds: matches.map((o) => o.id), matchedTerms, charCount };
  }
  return { level: "complete", matchedObjectIds: matches.map((o) => o.id), matchedTerms, charCount };
}
