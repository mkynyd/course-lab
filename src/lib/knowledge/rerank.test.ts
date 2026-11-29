import { afterEach, describe, expect, it, vi } from "vitest";
import { rerankDocumentHits } from "./rerank";
import { recordTokenUsage } from "@/lib/tokens/quota";

vi.mock("@/lib/data/provider-access", () => ({ getProviderApiKey: vi.fn(async () => "mock") }));
vi.mock("@/lib/models/endpoints", () => ({ resolveBailianBaseUrl: () => "https://rerank.invalid/compatible-mode/v1" }));
vi.mock("@/lib/tokens/quota", () => ({ checkQuotaForRequest: vi.fn(async () => ({ allowed: true })), recordTokenUsage: vi.fn() }));

describe("document reranking", () => {
  afterEach(() => vi.unstubAllGlobals());
  const args = { userId: "u", query: "带宽", hits: [{ excerpt: "先到", page: 2 }, { excerpt: "带宽边界", page: 4 }], limit: 2 };

  it("sorts by provider indexes, keeping source coordinates and recording usage", async () => {
    const call = vi.fn(async () => new Response(JSON.stringify({
      output: { results: [{ index: 1 }, { index: 0 }] }, usage: { total_tokens: 20 },
    })));
    vi.stubGlobal("fetch", call);
    expect(await rerankDocumentHits(args)).toEqual({ hits: [...args.hits].reverse(), ranking: "bailian" });
    expect(recordTokenUsage).toHaveBeenCalledWith(expect.objectContaining({ callRole: "rerank", totalTokens: 20 }));
  });

  it("preserves lexical results when the reranker fails", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response("", { status: 503 })));
    expect(await rerankDocumentHits(args)).toEqual({ hits: args.hits, ranking: "lexical" });
  });
});
