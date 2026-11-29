import { getModelCatalogEntry } from "@/lib/chat/model-catalog";
import {
  buildQwenResponsesBody,
  buildDeepSeekResponsesBody,
  buildVolcengineResponsesBody,
} from "@/lib/agent/providers/responses/serialize";
import { postResponses } from "@/lib/agent/providers/responses/transport";
import { resolveResponsesBaseUrl } from "@/lib/models/endpoints";
import { getTextCompletionAccess } from "@/lib/models/text-access";

export interface TextCompletionOptions {
  model?: string;
  system: string;
  prompt: string;
  maxTokens?: number;
  temperature?: number;
  thinking?: { type?: string; [key: string]: unknown };
}

/**
 * Non-streaming text completion over the active provider's Responses API.
 * Mirrors the request bodies used by the streaming adapters so provider
 * semantics (Ark `store:false`, reasoning mapping) stay in one place.
 */
export async function createProviderText(
  userId: string,
  options: TextCompletionOptions
): Promise<string> {
  const access = await getTextCompletionAccess(userId, options.model);
  const thinkingType = options.thinking?.type;
  const thinkingEnabled = thinkingType === "enabled" || thinkingType === "adaptive";
  const entry = getModelCatalogEntry(access.model);
  if (!entry?.enabled || entry.provider !== access.provider) {
    throw new Error(`模型 ${access.model} 不属于 ${access.provider}`);
  }
  const wireModel = entry.wireId;

  const bodyInput = {
    model: wireModel,
    messages: [
      { role: "system" as const, content: options.system },
      { role: "user" as const, content: options.prompt },
    ],
    thinkingEnabled,
    reasoningEffort: "high" as const,
    maxOutputTokens: options.maxTokens ?? 4096,
    temperature: options.temperature ?? 0.3,
  };

  const body =
    access.provider === "volcengine"
      ? buildVolcengineResponsesBody(bodyInput)
      : access.provider === "bailian"
        ? buildQwenResponsesBody(bodyInput)
        : buildDeepSeekResponsesBody(bodyInput);

  const response = await postResponses({
    baseUrl: resolveResponsesBaseUrl(access.provider),
    apiKey: access.apiKey,
    body,
    timeoutMs: 120_000,
  });

  const refusal = (response.output ?? []).flatMap((item) =>
    item.type === "message" ? (item.content ?? []) : []
  ).find((part) => part.type === "refusal");
  if (refusal) throw new Error("模型拒绝了该请求");

  if (response.status !== "completed") {
    const reason =
      response.error?.message || response.incomplete_details?.reason || response.status;
    throw new Error(`模型未正常完成（${reason}）`);
  }

  const text = (response.output ?? [])
    .flatMap((item) => (item.type === "message" ? item.content ?? [] : []))
    .map((part) => (part.type === "output_text" ? part.text : ""))
    .join("")
    .trim();
  if (!text) throw new Error("模型返回了空正文");
  return text;
}
