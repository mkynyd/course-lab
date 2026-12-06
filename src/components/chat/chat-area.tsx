"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { UISurface } from "@/lib/chat/intelligent-ui/catalog";
import { useChat } from "@/lib/hooks/use-chat";
import { useWebSearch } from "@/lib/hooks/use-web-search";
import type { FileAttachment } from "@/lib/chat/router";
import { ChatInput } from "@/components/chat/chat-input";
import { ChatBottomOverlay } from "@/components/chat/chat-bottom-overlay";
import { VirtualMessageList } from "@/components/chat/virtual-message-list";
import { clearLandingDraft, loadLandingDraft } from "@/lib/chat/landing-draft";
import { onNewChat } from "@/lib/chat/new-chat-event";
import { TokenUsageBar } from "@/components/chat/token-usage-bar";
import { ContextBudgetWarning } from "@/components/chat/context-budget-warning";
import { AlertCircle } from "lucide-react";
import type { AgentSource } from "@/lib/agent/sources";
import type { ChatAttachmentDto } from "@/lib/chat/message-attachments";
import type { ArtifactDownload } from "@/lib/artifacts/download";
import type { AssistantProcessTrace } from "@/lib/agent/assistant-process";
import type { SkillSelectorValue } from "@/components/chat/skill-selector";
import { cn } from "@/lib/utils";
import { effectiveWebSearchActive, modelSupportsWebSearch } from "@/lib/chat/model-capabilities";

interface ChatAreaProps {
  initialModel?: string;
  restoreLandingDraft?: boolean;
  initialConversationId?: string;
  initialMessages?: Array<{
    id: string;
    role: string;
    content: string;
    reasoningContent?: string | null;
    tokenCount?: number | null;
    cacheHitTokens?: number | null;
    cacheMissTokens?: number | null;
    sources?: AgentSource[] | null;
    process?: AssistantProcessTrace;
    artifactDownloads?: ArtifactDownload[];
    backgroundExecutionId?: string;
    intelligentUI?: UISurface;
    intelligentUIStreaming?: boolean;
    attachments?: ChatAttachmentDto[];
  }>;
}

export function ChatArea({
  initialModel,
  restoreLandingDraft = false,
  initialConversationId,
  initialMessages,
}: ChatAreaProps) {
  const {
    messages,
    intelligentUIStream,
    isStreaming,
    error,
    usage,
    model,
    selectionMode,
    executionProfile,
    availableModels,
    modelBlockedReason,
    reasoningEffort,
    setModel,
    setSelectionMode,
    setExecutionProfile,
    setReasoningEffort,
    sendMessage,
    abort,
    clearError,
    agentSession,
    contextBudget,
    newConversation,
  } = useChat({
    model: initialModel,
    initialConversationId,
    initialMessages: initialMessages?.map((m) => ({
      ...m,
      role: m.role as "user" | "assistant" | "system",
      ...(m.backgroundExecutionId ? { isStreaming: true, streamingSource: "background" as const } : {}),
    })),
  });
  // Manual model switches remember the last reasoning choice per model.
  const reasoningByModel = useRef<Record<string, "low" | "high" | "max">>({});
  const handleModelChange = useCallback((next: string) => {
    reasoningByModel.current[model] = reasoningEffort;
    setModel(next);
    setReasoningEffort(reasoningByModel.current[next] ?? "high");
  }, [model, reasoningEffort, setModel, setReasoningEffort]);
  const [inputValue, setInputValue] = useState("");
  const onIntelligentDraft = useCallback((text: string) => {
    setInputValue((current) => current.trim() ? `${current}\n${text}` : text);
  }, []);
  const [attachments, setAttachments] = useState<FileAttachment[]>([]);
  const restoredDraft = useRef(false);
  useEffect(() => {
    if (!restoreLandingDraft || restoredDraft.current) return;
    let cancelled = false;
    void loadLandingDraft().then((stored) => {
      if (!stored || cancelled) return;
      restoredDraft.current = true;
      const { draft, id } = stored;
      setInputValue((current) => current ? `${draft.content}\n${current}` : draft.content);
      setAttachments((current) => [...draft.attachments, ...current]);
      setModel(draft.model);
      setSelectionMode(draft.selectionMode);
      setExecutionProfile(draft.executionProfile);
      setReasoningEffort(draft.reasoningEffort);
      void clearLandingDraft(id).catch(() => {});
    }).catch(() => {});
    return () => { cancelled = true; };
  }, [restoreLandingDraft, setModel, setSelectionMode, setExecutionProfile, setReasoningEffort]);
  const [userSkillValue, setUserSkillValue] = useState<SkillSelectorValue>("auto");
  const { webSearchActive, toggle: toggleWebSearch } = useWebSearch();

  // 侧边栏「+」：URL 被 replaceState 改写时 router.push("/chat") 是 no-op，
  // 订阅新对话事件原地重置会话状态。
  useEffect(() => onNewChat(newConversation), [newConversation]);
  const canUseWebSearch = modelSupportsWebSearch(model);
  const sendWithWebSearch = effectiveWebSearchActive(model, webSearchActive);

  useEffect(() => {
    if (!canUseWebSearch && webSearchActive) {
      toggleWebSearch();
    }
  }, [canUseWebSearch, toggleWebSearch, webSearchActive]);

  // The selector reflects the user's manual choice when they picked one;
  // otherwise it tracks the skill the server reported as active.
  const skillValue: SkillSelectorValue = useMemo(() => {
    if (userSkillValue !== "auto") return userSkillValue;
    if (agentSession.activeSkill) return agentSession.activeSkill.skillId as SkillSelectorValue;
    return "auto";
  }, [userSkillValue, agentSession.activeSkill]);

  const handleSkillChange = (value: SkillSelectorValue) => {
    setUserSkillValue(value);
  };

  const handleSend = async (content: string, files: FileAttachment[], onAccepted?: () => void) => {
    const input: Parameters<typeof sendMessage>[0] = {
      content,
      onAccepted: () => {
        // The empty and populated layouts mount different composer instances.
        // Clear their shared controlled draft even if the submitting one unmounted.
        setInputValue((current) => current === content ? "" : current);
        setAttachments((current) => current === files ? [] : current);
        onAccepted?.();
      },
      attachments: files,
      webSearchActive: sendWithWebSearch,
    };
    if (skillValue === "off") {
      input.skillOff = true;
    } else if (skillValue !== "auto") {
      input.manualSkillId = skillValue;
    }
    return sendMessage(input);
  };

  const handleSkillFollowUp = (skillId: string) => {
    setUserSkillValue(skillId as SkillSelectorValue);
    void sendMessage({
      content: "继续",
      manualSkillId: skillId,
      webSearchActive: sendWithWebSearch,
    });
  };

  const composer = (
    <ChatInput
      value={inputValue}
      onValueChange={setInputValue}
      onSend={handleSend}
      blockedReason={modelBlockedReason}
      onStop={abort}
      isStreaming={isStreaming}
      attachments={attachments}
      onAttachmentsChange={setAttachments}
      model={model}
      onModelChange={handleModelChange}
      selectionMode={selectionMode}
      onSelectionModeChange={setSelectionMode}
      executionProfile={executionProfile}
      onExecutionProfileChange={setExecutionProfile}
      availableModels={availableModels}
      reasoningEffort={reasoningEffort}
      onReasoningEffortChange={setReasoningEffort}
      webSearchActive={sendWithWebSearch}
      onWebSearchToggle={toggleWebSearch}
      skillValue={skillValue}
      onSkillChange={handleSkillChange}
    />
  );

  return (
    <div className="flex h-full min-h-0 flex-col bg-[var(--color-bg)]">
      {/* 错误提示 */}
      {error && (
        <div
          className={cn(
            "flex items-center gap-2 px-4 py-2 mx-4 mt-2 rounded-[var(--radius-md)]",
            "bg-[var(--color-error-muted)]",
            "text-sm text-[var(--color-error)]"
          )}
        >
          <AlertCircle size={14} strokeWidth={2} className="shrink-0" />
          <span className="flex-1">{error}</span>
          <button
            onClick={clearError}
            className="rounded-md px-1.5 py-0.5 text-xs text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] focus-visible:bg-[var(--color-error-muted)] focus-visible:text-[var(--color-error)]"
          >
            关闭
          </button>
        </div>
      )}

      {/* 上下文预算警告 */}
      <ContextBudgetWarning contextBudget={contextBudget} />

      {messages.length === 0 ? (
        <div className="flex min-h-0 flex-1 overflow-y-auto overscroll-y-contain bg-[#fafafb] dark:bg-[var(--color-bg)]">
          <div className="mx-auto flex min-h-full w-full max-w-[52rem] flex-col justify-center px-1 pb-[10vh] pt-24 lg:pt-8 sm:px-4">
            <div className="mb-5 px-5 text-center sm:mb-6">
              <h1 className="text-[1.65rem] font-semibold tracking-[-0.035em] text-[var(--color-text-primary)] sm:text-[2rem]">
                今天想一起完成什么？
              </h1>
              <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-[var(--color-text-tertiary)]">
                提问、上传资料，或选择一种学习方式开始。
              </p>
            </div>
            <div className="relative isolate before:pointer-events-none before:absolute before:-inset-y-20 before:inset-x-0 before:-z-10 before:bg-[radial-gradient(ellipse_48%_44%_at_52%_55%,rgb(62_156_249/0.15),transparent_100%)] dark:before:opacity-45">
              {composer}
            </div>
          </div>
        </div>
      ) : (
        <div className="relative flex min-h-0 flex-1 flex-col">
          <VirtualMessageList
            messages={messages}
            intelligentUIStream={intelligentUIStream}
            onIntelligentDraft={onIntelligentDraft}
            onSkillFollowUp={handleSkillFollowUp}
            floatingNavInset
          />
          <ChatBottomOverlay>
            {usage && (
              <div className="px-4 py-1.5 md:hidden">
                <TokenUsageBar
                  used={usage.totalTokens}
                  cacheHit={usage.cacheHitTokens}
                />
              </div>
            )}
            {composer}
          </ChatBottomOverlay>
        </div>
      )}
    </div>
  );
}
