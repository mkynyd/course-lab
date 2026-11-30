import { afterEach, describe, expect, it, vi } from "vitest";
import { callTaskModel } from "./model-call";
import { createModelBinding } from "@/lib/models/affinity";
import { recordTokenUsage } from "@/lib/tokens/quota";

vi.mock("@/lib/data/provider-access", () => ({ getProviderApiKey: vi.fn(async () => "mock-key") }));
vi.mock("@/lib/models/endpoints", () => ({ resolveResponsesBaseUrl: () => "https://mock.invalid/v1" }));
vi.mock("@/lib/models/pricing", () => ({ estimateCostMicros: () => ({ costMicros: 1000 }) }));
vi.mock("@/lib/tokens/quota", () => ({
  checkQuotaForRequest: vi.fn(async () => ({ allowed: true, remaining: null })),
  reserveQuota: vi.fn(async () => ({ allowed: true, reservationId: null, remaining: null })),
  settleQuotaReservation: vi.fn(async () => true),
  releaseQuotaReservation: vi.fn(async () => true),
  recordTokenUsage: vi.fn(),
}));

const input = {
  ctx: { userId: "u", conversationId: "c", projectId: "p" },
  step: {
    runId: "task", node: { nodeKey: "draft" }, budgetMicros: 2000, signal: new AbortController().signal,
    binding: createModelBinding({ logicalModelId: "qwen4-max", affinityScopeId: "task:draft", thinkingEnabled: false, reasoningEffort: "low" }),
  },
  system: "生成文档", prompt: "写一段正文", maxOutputTokens: 800, role: "sub_agent" as const,
};

describe("task model calls", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("uses SSE and stores provider usage from its terminal event", async () => {
    const delta = { type: "response.output_text.delta", item_id: "i", output_index: 0, content_index: 0, delta: "一段正文" };
    const terminal = {
      type: "response.completed",
      response: { id: "response-a", usage: { input_tokens: 23, output_tokens: 14, total_tokens: 37, output_tokens_details: { reasoning_tokens: 2 } } },
    };
    const fetchMock = vi.fn<typeof fetch>(async () => new Response(
      [delta, terminal].map((event) => `data: ${JSON.stringify(event)}\n\n`).join(""),
      { headers: { "Content-Type": "text/event-stream" } },
    ));
    vi.stubGlobal("fetch", fetchMock);
    expect(await callTaskModel(input)).toEqual({ text: "一段正文", costMicros: 1000 });
    expect(JSON.parse(String(fetchMock.mock.calls[0][1]?.body))).toMatchObject({ stream: true, max_output_tokens: 800 });
    expect(recordTokenUsage).toHaveBeenCalledWith(expect.objectContaining({
      providerRequestId: "response-a", totalTokens: 37, reasoningTokens: 2, taskRunId: "task", usageSource: "actual",
    }));
  });

  it("requests a strict native JSON schema for verifier calls", async () => {
    const text = JSON.stringify({ pass: true, issues: [] });
    const terminal = {
      type: "response.completed",
      response: {
        id: "review-a",
        output: [{ id: "message", type: "message", content: [{ type: "output_text", text }] }],
        usage: { input_tokens: 23, output_tokens: 14, total_tokens: 37 },
      },
    };
    const fetchMock = vi.fn<typeof fetch>(async () => new Response(
      `data: ${JSON.stringify(terminal)}\n\n`,
      { headers: { "Content-Type": "text/event-stream" } },
    ));
    vi.stubGlobal("fetch", fetchMock);

    expect(await callTaskModel({ ...input, role: "verifier" })).toEqual({ text, costMicros: 1000 });
    expect(JSON.parse(String(fetchMock.mock.calls[0][1]?.body))).toMatchObject({
      text: { format: { type: "json_schema", json_schema: { strict: true, schema: { required: ["pass", "issues"] } } } },
    });
  });

  it("does not resubmit a paid task request when the connection fails before headers", async () => {
    const fetchMock = vi.fn<typeof fetch>(async () => { throw new TypeError("fetch failed"); });
    vi.stubGlobal("fetch", fetchMock);
    await expect(callTaskModel(input)).rejects.toThrow();
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
