/**
 * P1 execution-profile router. It chooses a logical main model at a new
 * execution boundary; it never switches models inside a running Agent Loop.
 * Dynamic TaskGraph routing, price-aware Economic Router and health feedback
 * belong to P4 and are not pretended here.
 */
import {
  getModelCatalogEntry,
  isChatModelEnabled,
  isKnownChatModel,
  isModelAllowedForScope,
  type ChatModel,
  type ModelCapability,
  type ModelUsageScope,
  type ReasoningEffortLevel,
} from "@/lib/chat/model-catalog";
import { activeModelEntry } from "@/lib/models/registry";
import { modelForTask, type ModelTask } from "@/lib/models/task-routing";

export type SelectionMode = "auto" | "manual";
export type ExecutionProfile = "fast" | "balanced" | "deep";

export const EXECUTION_PROFILES = ["fast", "balanced", "deep"] as const;

export interface ExecutionPolicy {
  profile: ExecutionProfile;
  planning: "on_demand" | "adaptive" | "thorough";
  subAgents: "when_needed" | "auto" | "thorough";
  knowledge: "evidence" | "adaptive" | "thorough";
  verification: "basic" | "adaptive" | "thorough";
  budgetPosture: "economic" | "balanced" | "quality";
}

export const EXECUTION_POLICIES: Record<ExecutionProfile, ExecutionPolicy> = {
  fast: {
    profile: "fast",
    planning: "on_demand",
    subAgents: "when_needed",
    knowledge: "evidence",
    verification: "basic",
    budgetPosture: "economic",
  },
  balanced: {
    profile: "balanced",
    planning: "adaptive",
    subAgents: "auto",
    knowledge: "adaptive",
    verification: "adaptive",
    budgetPosture: "balanced",
  },
  deep: {
    profile: "deep",
    planning: "thorough",
    subAgents: "thorough",
    knowledge: "thorough",
    verification: "thorough",
    budgetPosture: "quality",
  },
};

/** Initial candidate order, not a permanent role matrix. */
const PROFILE_TASKS: Record<ExecutionProfile, ModelTask> = {
  fast: "quick_chat",
  balanced: "general_chat",
  deep: "complex_agent",
};

const PROFILE_CANDIDATES: Record<ExecutionProfile, readonly string[]> = {
  fast: [modelForTask(PROFILE_TASKS.fast)],
  balanced: [modelForTask(PROFILE_TASKS.balanced)],
  deep: [modelForTask(PROFILE_TASKS.deep)],
};

export class ModelSelectionError extends Error {
  constructor(message: string, readonly code: "manual_unavailable" | "no_candidate") {
    super(message);
    this.name = "ModelSelectionError";
  }
}

export interface RouteModelInput {
  selectionMode: SelectionMode;
  requestedModel: string;
  executionProfile: ExecutionProfile;
  requiredCapabilities?: readonly ModelCapability[];
  availableModels?: readonly string[];
  /** 调用场景；Deep Research 专属模型只在该场景通过校验。 */
  usageScope?: ModelUsageScope;
}

export interface RoutedModel {
  selectionMode: SelectionMode;
  requestedModel: string;
  logicalModelId: ChatModel;
  profile: ExecutionProfile;
  policy: ExecutionPolicy;
  /** Manual selection remains the main Agent's binding; sub-agents route separately. */
  manualBinding: boolean;
}

export function executionPolicyFor(profile: ExecutionProfile): ExecutionPolicy {
  return EXECUTION_POLICIES[profile];
}

export function routeModel(input: RouteModelInput): RoutedModel {
  if (input.selectionMode === "manual") {
    const requested = input.requestedModel;
    const entry = isKnownChatModel(requested) ? activeModelEntry(requested) : undefined;
    const enabled = isChatModelEnabled(requested);
    const scope = input.usageScope ?? "chat";
    if (!entry || !enabled || !isModelAllowedForScope(requested, scope) || !allowedByAvailability(requested, input.availableModels)) {
      throw new ModelSelectionError(
        `${requested} 当前不可用，请选择其他模型或切换为自动模式`,
        "manual_unavailable"
      );
    }
    assertCapabilities(requested, input.requiredCapabilities);
    return {
      selectionMode: "manual",
      requestedModel: requested,
      logicalModelId: requested as ChatModel,
      profile: input.executionProfile,
      policy: executionPolicyFor(input.executionProfile),
      manualBinding: true,
    };
  }

  const candidates = PROFILE_CANDIDATES[input.executionProfile];
  for (const candidate of candidates) {
    if (!activeModelEntry(candidate)) continue;
    if (!isChatModelEnabled(candidate)) continue;
    if (!isModelAllowedForScope(candidate, input.usageScope ?? "chat")) continue;
    if (!allowedByAvailability(candidate, input.availableModels)) continue;
    if (!hasCapabilities(candidate, input.requiredCapabilities)) continue;
    return {
      selectionMode: "auto",
      requestedModel: input.requestedModel,
      logicalModelId: candidate as ChatModel,
      profile: input.executionProfile,
      policy: executionPolicyFor(input.executionProfile),
      manualBinding: false,
    };
  }
  throw new ModelSelectionError(
    "当前没有满足任务能力与可用性要求的模型",
    "no_candidate"
  );
}

/** Auto mode may use a provider-neutral default when the preferred candidate lacks capabilities. */
export function profileCandidates(profile: ExecutionProfile): readonly string[] {
  return PROFILE_CANDIDATES[profile];
}

export function reasoningEffortForProfile(profile: ExecutionProfile): ReasoningEffortLevel {
  if (profile === "fast") return "low";
  if (profile === "deep") return "max";
  return "high";
}

function allowedByAvailability(model: string, available?: readonly string[]): boolean {
  return !available || available.includes(model);
}

function hasCapabilities(model: string, required?: readonly ModelCapability[]): boolean {
  if (!required?.length) return true;
  const entry = getModelCatalogEntry(model);
  return Boolean(entry && required.every((capability) => entry.capabilities.includes(capability)));
}

function assertCapabilities(model: string, required?: readonly ModelCapability[]): void {
  if (!hasCapabilities(model, required)) {
    throw new ModelSelectionError(
      `${model} 不支持当前任务所需的输入或能力`,
      "manual_unavailable"
    );
  }
}
