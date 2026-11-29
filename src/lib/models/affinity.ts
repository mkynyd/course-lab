/**
 * ModelBinding freezes provider/model/endpoint/protocol/service tier for one
 * continuous execution unit. Only a declared safe boundary may create a new
 * binding; price changes inside a running loop never rebind it.
 */
import { getModelCatalogEntry, type ChatModelProvider, type ServiceTier } from "@/lib/chat/model-catalog";

export type RoutingBoundary =
  | "new_user_request"
  | "new_sub_agent"
  | "new_task_node"
  | "completed_stage"
  | "checkpoint_replan"
  | "verified_recovery";

export interface ModelBinding {
  logicalModelId: string;
  providerId: ChatModelProvider;
  providerModelId: string;
  endpointId: string;
  modelRevision: string;
  protocol: "responses";
  serviceTier: ServiceTier;
  reasoningConfiguration: {
    enabled: boolean;
    effort: string | null;
  };
  /** Provider-private response/session state is never required for rebinding. */
  providerConversationState: null;
  affinityScopeId: string;
  bindingVersion: 1;
  createdAt: string;
}

export interface CreateBindingInput {
  logicalModelId: string;
  affinityScopeId: string;
  serviceTier?: ServiceTier;
  thinkingEnabled: boolean;
  reasoningEffort: "low" | "high" | "max";
}

export function createModelBinding(input: CreateBindingInput): ModelBinding {
  const entry = getModelCatalogEntry(input.logicalModelId);
  if (!entry) throw new Error(`未知模型：${input.logicalModelId}`);
  const effort = input.thinkingEnabled
    ? entry.reasoningEffort?.[input.reasoningEffort] ?? null
    : null;
  return {
    logicalModelId: entry.id,
    providerId: entry.provider,
    providerModelId: entry.wireId,
    endpointId: `${entry.provider}:${entry.wireId}`,
    modelRevision: entry.wireId,
    protocol: entry.protocol,
    serviceTier: input.serviceTier ?? "standard",
    reasoningConfiguration: {
      enabled: input.thinkingEnabled && effort !== null,
      effort,
    },
    providerConversationState: null,
    affinityScopeId: input.affinityScopeId,
    bindingVersion: 1,
    createdAt: new Date().toISOString(),
  };
}

export function canRebindAt(boundary: RoutingBoundary): boolean {
  return [
    "new_user_request",
    "new_sub_agent",
    "new_task_node",
    "completed_stage",
    "checkpoint_replan",
    "verified_recovery",
  ].includes(boundary);
}
