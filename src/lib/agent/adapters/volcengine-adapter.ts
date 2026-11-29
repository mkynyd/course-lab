import { buildVolcengineResponsesBody } from "@/lib/agent/providers/responses/serialize";
import { fromNativeToolName, toNativeToolName } from "./responses-tool-names";
import {
  prepareResponsesMessages,
  responsesModel,
  responsesOutputBudget,
  streamResponsesAdapter,
} from "@/lib/agent/providers/responses/adapter-stream";
import type {
  ProviderAdapter,
  AdapterStreamParams,
  AdapterStreamResult,
  ProviderContinuationInput,
  ProviderRound,
  ProviderRoundInput,
  ProviderToolProtocol,
} from "@/lib/agent/provider-adapter";
import { createProviderRound } from "@/lib/agent/provider-adapter";
import type { DeepSeekContentBlock, DeepSeekMessage } from "@/lib/deepseek";
import { sanitizeModelText } from "@/lib/agent/tool-call-parser";
import type { ToolMetadata } from "@/lib/agent/types";
import { resolveArkBaseUrl } from "@/lib/models/endpoints";

export { DEFAULT_ARK_BASE_URL, resolveArkBaseUrl } from "@/lib/models/endpoints";

/**
 * Volcengine Ark adapter. It deliberately shares the project Responses client,
 * SSE accumulator, tool executor and transcript format; only base URL and
 * request-body differences live here.
 */
export class VolcengineAdapter implements ProviderAdapter {
  readonly provider = "volcengine" as const;

  constructor(
    private readonly apiKey: string,
    private readonly baseUrl = resolveArkBaseUrl()
  ) {}

  async stream(params: AdapterStreamParams): Promise<AdapterStreamResult> {
    return streamResponsesAdapter({
      apiKey: this.apiKey,
      baseUrl: this.baseUrl,
      signal: params.signal,
      body: buildVolcengineResponsesBody({
        ...params,
        model: responsesModel(params.model, "volcengine"),
        messages: prepareResponsesMessages(params),
        attachments: [],
        maxOutputTokens: responsesOutputBudget(params),
        toolChoice: params.tools?.length ? "auto" : "none",
      }),
    });
  }

  toolProtocol(activeTools: ToolMetadata[]): ProviderToolProtocol {
    return activeTools.length === 0 ? "none" : "native";
  }

  async startRound(params: ProviderRoundInput): Promise<ProviderRound> {
    const messages = prepareResponsesMessages(params);
    const result = await this.stream({
      ...params,
      messages,
      tools: params.activeTools.map((tool) => ({
        name: toNativeToolName(tool.toolId),
        description: tool.description,
        input_schema: tool.inputSchema,
      })),
    });
    return createProviderRound(result, fromNativeToolName, messages);
  }

  async continueRound(params: ProviderContinuationInput): Promise<ProviderRound> {
    const messages = this.buildContinuationMessages(params);
    return this.startRound({
      ...params,
      messages: params.stopInstruction
        ? [...messages, { role: "user", content: params.stopInstruction } as DeepSeekMessage]
        : messages,
      activeTools: params.stopInstruction ? [] : params.activeTools,
      attachments: [],
    });
  }

  private buildContinuationMessages(
    params: ProviderContinuationInput
  ): DeepSeekMessage[] {
    const assistantContent: DeepSeekContentBlock[] = [];
    const sanitizedText = sanitizeModelText(params.rawContent);
    if (sanitizedText) assistantContent.push({ type: "text", text: sanitizedText });
    for (const call of params.toolCalls) {
      assistantContent.push({
        type: "tool_use",
        id: call.id,
        name: toNativeToolName(call.name),
        input: call.input,
      });
    }
    const nativeCallIds = new Set(
      params.toolCalls.filter((call) => call.source === "native").map((call) => call.id)
    );
    const userContent: DeepSeekContentBlock[] = params.toolResults
      .filter((result) => nativeCallIds.has(result.toolUseId))
      .map((result) => ({
        type: "tool_result",
        tool_use_id: result.toolUseId,
        content: result.content,
      }));
    return [
      ...params.messages,
      { role: "assistant", content: assistantContent },
      ...(userContent.length ? [{ role: "user", content: userContent } as DeepSeekMessage] : []),
    ];
  }
}
