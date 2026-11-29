import { getProviderApiKey } from "@/lib/data/provider-access";
import { resolveBailianBaseUrl } from "@/lib/models/endpoints";
import { BAILIAN_RERANK_MODEL } from "@/lib/models/registry";
import { checkQuotaForRequest, recordTokenUsage } from "@/lib/tokens/quota";

export async function rerankDocumentHits<T extends { excerpt: string }>(input: {
  userId: string;
  projectId?: string;
  agentExecutionId?: string;
  query: string;
  hits: T[];
  limit: number;
  signal?: AbortSignal;
}): Promise<{ hits: T[]; ranking: "lexical" | "bailian" }> {
  const lexical = { hits: input.hits.slice(0, input.limit), ranking: "lexical" as const };
  if (!input.query.trim() || input.hits.length < 2) return lexical;
  try {
    if (!(await checkQuotaForRequest(input.userId, 1)).allowed) return lexical;
    const candidates = input.hits.slice(0, 24);
    const query = input.query.slice(0, 300);
    const documents = candidates.map((hit) => hit.excerpt.slice(0, 240));
    const endpoint = new URL("/api/v1/services/rerank/text-rerank/text-rerank", resolveBailianBaseUrl());
    const key = await getProviderApiKey(input.userId, "bailian");
    const started = new Date();
    const timeout = AbortSignal.timeout(5000);
    const signal = input.signal ? AbortSignal.any([input.signal, timeout]) : timeout;
    const response = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` },
      signal,
      body: JSON.stringify({
        model: BAILIAN_RERANK_MODEL, input: { query, documents },
        parameters: { top_n: Math.min(candidates.length, input.limit), return_documents: false },
      }),
    });
    if (!response.ok) return lexical;
    const payload = await response.json() as {
      request_id?: string;
      output?: { results?: Array<{ index?: unknown }> };
      usage?: { total_tokens?: number };
    };
    const totalTokens = Number.isInteger(payload.usage?.total_tokens)
      ? Math.max(0, payload.usage!.total_tokens!)
      : Buffer.byteLength(query, "utf8") * documents.length + Buffer.byteLength(documents.join(""), "utf8");
    await recordTokenUsage({
      userId: input.userId, projectId: input.projectId, agentExecutionId: input.agentExecutionId,
      model: BAILIAN_RERANK_MODEL, providerModelId: BAILIAN_RERANK_MODEL, provider: "bailian", callRole: "rerank",
      outputTokens: 0, inputCacheHitTokens: 0, inputCacheMissTokens: totalTokens, totalTokens,
      usageSource: payload.usage ? "actual" : "estimated", requestStartedAt: started,
      latencyMs: Date.now() - started.getTime(), providerRequestId: payload.request_id,
    });
    if (!Array.isArray(payload.output?.results)) return lexical;
    const positions = new Set(payload.output.results.map((item) => item?.index)
      .filter((index): index is number => Number.isInteger(index) && (index as number) >= 0 && (index as number) < candidates.length));
    if (!positions.size) return lexical;
    const ordered = [...positions].map((index) => candidates[index]);
    ordered.push(...candidates.filter((_, index) => !positions.has(index)));
    return { hits: ordered.slice(0, input.limit), ranking: "bailian" };
  } catch {
    input.signal?.throwIfAborted();
    return lexical;
  }
}
