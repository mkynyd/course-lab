export interface CorpusFileSize {
  id: string;
  textCap: number;
}

export interface CorpusWindow {
  fileId: string;
  from: number;
  to: number;
}

export const COMPACT_EVIDENCE_CHARS = 28_000;
const DIGEST_WINDOW_CHARS = 16_000;

/** Assign every character in the bounded source snapshot to a digest node. */
export function planCorpusWindows(files: readonly CorpusFileSize[]): CorpusWindow[][] {
  if (files.reduce((size, file) => size + file.textCap, 0) <= COMPACT_EVIDENCE_CHARS) return [];
  const groups: CorpusWindow[][] = [];
  let current: CorpusWindow[] = [];
  let capacity = DIGEST_WINDOW_CHARS;
  for (const file of files) {
    let from = 0;
    while (from < file.textCap) {
      const to = Math.min(file.textCap, from + capacity);
      current.push({ fileId: file.id, from, to });
      capacity -= to - from;
      from = to;
      if (capacity === 0) {
        groups.push(current);
        current = [];
        capacity = DIGEST_WINDOW_CHARS;
      }
    }
  }
  if (current.length) groups.push(current);
  return groups;
}
