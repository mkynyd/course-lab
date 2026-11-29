import type { ProviderName } from "@/lib/agent/contracts";
import {
  activeModelForStoredModel,
  DEFAULT_CHAT_MODEL,
  isActiveChatModel,
  isKnownChatModel,
  isChatModelEnabled,
  isUserSelectableChatModel,
  providerForChatModel,
  type CatalogModelId,
  type ChatModel,
} from "@/lib/chat/model-catalog";
import { modelForTask } from "@/lib/models/task-routing";
import type { ResearchRole } from "./contracts";

export interface ResearchModelSelection {
  role: ResearchRole;
  provider: ProviderName;
  model: ChatModel;
  reasoningEffort: "high" | "max";
  source: "default" | "environment" | "run_override";
}

const DEFAULT_FALLBACKS = [modelForTask("deep_research")] as const;

/** 默认模型不可用时按供应商开关回退，保证研究链路不会静默选中已关闭的模型。 */
function defaultResearchModel(): ChatModel {
  return DEFAULT_FALLBACKS.find((model) => isChatModelEnabled(model)) ?? DEFAULT_CHAT_MODEL;
}

const DEFAULTS: Record<ResearchRole, { reasoningEffort: "high" | "max" }> = {
  "research.planner": { reasoningEffort: "high" },
  "research.worker": { reasoningEffort: "high" },
  "research.source_triage": { reasoningEffort: "high" },
  "research.evaluator": { reasoningEffort: "high" },
  "research.claim_extractor": { reasoningEffort: "high" },
  // 视觉证据只做「受约束的图表读数」，不做自由推理：复用同一活跃多模态模型，
  // thinking 关闭（runResearchModelStage 统一设置），调用次数由 visual budget 控制。
  "research.visual_evaluator": { reasoningEffort: "high" },
  "research.report_architect": { reasoningEffort: "high" },
  "research.synthesizer": { reasoningEffort: "max" },
  "research.verifier": { reasoningEffort: "high" },
  "research.report_auditor": { reasoningEffort: "high" },
};

const ROLES: ResearchRole[] = ["research.planner", "research.worker", "research.source_triage", "research.evaluator", "research.claim_extractor", "research.visual_evaluator", "research.report_architect", "research.synthesizer", "research.verifier", "research.report_auditor"];

export function isResearchRole(value: string): value is ResearchRole {
  return ROLES.includes(value as ResearchRole);
}

export function selectResearchModel(role: ResearchRole, override?: ChatModel | null): ResearchModelSelection {
  if (override) {
    const model = resolveConfiguredModel(override, "commanderModel");
    return {
      role,
      provider: providerForChatModel(model)!,
      model,
      reasoningEffort: role === "research.synthesizer" ? "max" : "high",
      source: "run_override",
    };
  }
  const defaultModel = defaultResearchModel();
  const fallback = {
    provider: providerForChatModel(defaultModel)!,
    model: defaultModel,
    reasoningEffort: DEFAULTS[role].reasoningEffort,
  };
  const environmentKey = `RESEARCH_MODEL_${role.replace(/[^A-Z0-9]+/gi, "_").toUpperCase()}`;
  const configured = process.env[environmentKey]?.trim();
  if (!configured) return { role, ...fallback, source: "default" };

  const model = resolveConfiguredModel(configured, environmentKey);
  return {
    role,
    provider: providerForChatModel(model)!,
    model,
    reasoningEffort: role === "research.synthesizer" ? "max" : "high",
    source: "environment",
  };
}

export function researchModelConfiguration(override?: ChatModel | null): Record<ResearchRole, ResearchModelSelection> {
  return Object.fromEntries(ROLES.map((role) => [role, selectResearchModel(role, override)])) as Record<ResearchRole, ResearchModelSelection>;
}

/**
 * Per-run 指挥模型只接受活跃目录模型：非法输入（非字符串、历史别名、未知
 * ID）一律返回 null，由调用方决定拒绝或忽略，不走 resolveConfiguredModel
 * 的 legacy 升级与抛错路径。
 */
export function resolveCommanderModel(value: unknown): ChatModel | null {
  return typeof value === "string" && isUserSelectableChatModel(value) ? value as ChatModel : null;
}

function resolveConfiguredModel(value: string, environmentKey: string): ChatModel {
  if (isActiveChatModel(value)) return isChatModelEnabled(value) ? value as ChatModel : defaultResearchModel();
  if (isKnownChatModel(value)) {
    const model = activeModelForStoredModel(value as CatalogModelId);
    // 历史聊天模型降级映射到聊天默认（DeepSeek），研究链路不能把它当研究默认，
    // 仍回到 Deep Research 专属模型。
    return model !== DEFAULT_CHAT_MODEL && isChatModelEnabled(model)
      ? model
      : defaultResearchModel();
  }
  throw new Error(
    `${environmentKey} must name an active or known legacy chat model`
  );
}
