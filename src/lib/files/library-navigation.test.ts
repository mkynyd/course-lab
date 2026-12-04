import { describe, expect, it } from "vitest";
import { libraryHref } from "./library-navigation";

describe("libraryHref", () => {
  it("restores the list filters and scroll position from a file preview", () => {
    const filters = new URLSearchParams({ q: "实验记录", status: "ready", sort: "name" });
    const target = new URL(libraryHref(filters, 260), "https://lumenlab.test");
    expect(target.pathname).toBe("/files");
    expect(target.searchParams.get("q")).toBe("实验记录");
    expect(target.searchParams.get("status")).toBe("ready");
    expect(target.searchParams.get("sort")).toBe("name");
    expect(target.searchParams.get("offset")).toBe("260");
  });

  it("falls back to the library for details without list context", () => {
    expect(libraryHref(new URLSearchParams("from=https://example.com"), -1)).toBe("/files");
  });
});
