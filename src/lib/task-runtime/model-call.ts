import { buildQwenResponsesBody } from "@/lib/agent/providers/responses/serialize";
import { postResponses } from "@/lib/agent/providers/responses/transport";
import { getProviderApiKey } from "@/lib/data/provider-access";
import { resolveResponsesBaseUrl } from "@/lib/models/endpoints";
import { estimateCostMicros } from "@/lib/models/pricing";
import { calculateCredits } from "@/lib/tokens/credits";
import { checkQuotaForRequest, recordTokenUsage } from "@/lib/tokens/quota";
import type { ToolExecutionContext } from "@/lib/agent/tool-executor";
import type { ServerFileAttachment } from "@/lib/chat/router";
import type { NodeExecutionContext } from "./engine";

export async function callTaskModel(input: {
  ctx: ToolExecutionContext;
  step: Pick<NodeExecutionContext, "binding" | "signal" | "budgetMicros"> & { runId?: string; node: { nodeKey: string } };
  system: string;
  prompt: string;
  maxOutputTokens: number;
  role: "sub_agent" | "verifier" | "vision";
  images?: ServerFileAttachment[];
}) {
  const { ctx, step, system, prompt, maxOutputTokens, role } = input;
  const binding = step.binding;
  if (binding.providerId !== "bailian") throw new Error("任务模型必须使用百炼");
  const at = new Date();
  const pricing = {
    providerId: binding.providerId,
    logicalModelId: binding.logicalModelId,
    providerModelId: binding.providerModelId,
    serviceTier: binding.serviceTier,
    at,
  };
  const inputTokenBound = Buffer.byteLength(system + prompt, "utf8") + 128 + (input.images?.length ?? 0) * 4096;
  const estimate = estimateCostMicros({
    ...pricing,
    usage: { uncachedInputTokens: inputTokenBound, cachedInputTokens: 0, outputTokens: maxOutputTokens },
  });
  if (!estimate || estimate.costMicros > step.budgetMicros) throw new Error("任务额度不足以发起模型请求");

  const quota = await checkQuotaForRequest(ctx.userId, calculateCredits(binding.logicalModelId, {
    inputCacheHitTokens: 0, inputCacheMissTokens: inputTokenBound, outputTokens: maxOutputTokens,
  }, { requestStartedAt: at }));
  if (!quota.allowed) throw new Error("账户可用积分不足");
  const response = await postResponses({
    apiKey: await getProviderApiKey(ctx.userId, binding.providerId),
    baseUrl: resolveResponsesBaseUrl(binding.providerId),
    signal: step.signal,
    timeoutMs: 80_000,
    body: buildQwenResponsesBody({
      model: binding.providerModelId,
      messages: [{ role: "system", content: system }, { role: "user", content: prompt, attachments: input.images }],
      maxOutputTokens,
      thinkingEnabled: false,
      reasoningEffort: "low",
    }),
  });

  const usage = response.usage;
  const totalInput = usage?.input_tokens ?? inputTokenBound;
  const cached = Math.min(totalInput, usage?.input_tokens_details?.cached_tokens ?? 0);
  const output = usage?.output_tokens ?? maxOutputTokens;
  await recordTokenUsage({
    userId: ctx.userId, conversationId: ctx.conversationId, projectId: ctx.projectId,
    agentExecutionId: ctx.agentExecutionId, taskRunId: step.runId, taskNodeId: step.node.nodeKey,
    provider: binding.providerId, model: binding.logicalModelId, providerModelId: binding.providerModelId,
    requestStartedAt: at, modelBinding: binding, callRole: role,
    inputCacheHitTokens: cached, inputCacheMissTokens: totalInput - cached, outputTokens: output,
    totalTokens: usage?.total_tokens ?? totalInput + output,
    reasoningTokens: usage?.output_tokens_details?.reasoning_tokens,
    usageSource: usage ? "actual" : "estimated",
    latencyMs: Date.now() - at.getTime(), providerRequestId: response.id,
  });
  const costMicros = estimateCostMicros({
    ...pricing,
    usage: { uncachedInputTokens: totalInput - cached, cachedInputTokens: cached, outputTokens: output },
  })?.costMicros ?? estimate.costMicros;
  const parts = (response.output ?? []).flatMap((item) => item.type === "message" ? item.content ?? [] : []);
  const text = (response.output_text ?? parts.filter((part) => part.type === "output_text").map((part) => part.text ?? "").join("")).trim();
  return { costMicros, text: response.status === "completed" && !parts.some((part) => part.type === "refusal") ? text : "" };
}
