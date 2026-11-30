import fc from "fast-check";
import { describe, expect, it } from "vitest";

import { safeTextPrefix } from "./text-boundary";

describe("safeTextPrefix", () => {
  it("never cuts a surrogate pair and always returns a true prefix", () => {
    fc.assert(
      fc.property(
        fc.string({ maxLength: 200 }),
        fc.nat({ max: 250 }),
        (text, maxChars) => {
          const prefix = safeTextPrefix(text, maxChars);
          expect(text.startsWith(prefix)).toBe(true);
          expect(prefix.length).toBeLessThanOrEqual(Math.max(0, maxChars));
          expect(prefix.isWellFormed()).toBe(true);
        }
      )
    );
  });

  it("keeps complete strings and returns empty for non-positive budgets", () => {
    expect(safeTextPrefix("课堂笔记 📚", 100)).toBe("课堂笔记 📚");
    expect(safeTextPrefix("课堂笔记 📚", 0)).toBe("");
    expect(safeTextPrefix("课堂笔记 📚", -3)).toBe("");
  });
});
