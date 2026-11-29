import { describe, expect, it } from "vitest";
import { planCorpusWindows } from "./corpus-plan";

describe("planCorpusWindows", () => {
  it("leaves a small collection in one generation context", () => {
    expect(planCorpusWindows([{ id: "a", textCap: 1200 }, { id: "b", textCap: 1500 }])).toEqual([]);
  });

  it("splits a large file and continues with all later files without gaps", () => {
    expect(planCorpusWindows([{ id: "a", textCap: 17000 }, { id: "b", textCap: 18000 }])).toEqual([
      [{ fileId: "a", from: 0, to: 16000 }],
      [{ fileId: "a", from: 16000, to: 17000 }, { fileId: "b", from: 0, to: 15000 }],
      [{ fileId: "b", from: 15000, to: 18000 }],
    ]);
  });
});
