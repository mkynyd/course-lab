"use client";

import { useState } from "react";
import { ArrowUp, ChevronDown, ChevronRight, Plus } from "lucide-react";
import { MarkdownContent } from "@/components/markdown/markdown-content";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { ModelSelector } from "@/components/chat/model-selector";
import type { ReasoningEffortLevel } from "@/lib/chat/model-catalog";
import { cn } from "@/lib/utils";
import { MOCK_CHAT_MESSAGES, type MockChatMessage } from "@/lib/mock/landing-fixtures";

/**
 * 缩放版聊天演示。纯 mock 数据驱动，不接 API / SSE。
 * 输入区结构与 /chat 工作台真实 ChatInput 一致：
 * 单行 [+ 弹层入口][textarea][ModelSelector（真实组件）][↑ 发送]，
 * dock 复用 workbench-input-dock / chat-composer 的圆角与阴影，无边框。
 */
export function ChatDemo({ className }: { className?: string }) {
  return (
    <div
      className={cn(
        "flex h-full min-h-0 flex-col overflow-hidden rounded-[inherit] bg-[var(--color-surface)]",
        className
      )}
    >
      <div className="flex h-12 shrink-0 items-center justify-between border-b border-[var(--color-border-light)] bg-[var(--color-panel)] px-4">
        <span className="text-[13px] font-medium text-[var(--color-text-primary)]">光电效应实验复盘</span>
      </div>

      <div className="min-h-0 flex-1 space-y-5 overflow-hidden bg-[var(--color-bg)] px-4 py-5 sm:px-7 sm:py-7">
        {MOCK_CHAT_MESSAGES.map((message) => (
          <MockBubble key={message.id} message={message} />
        ))}
      </div>

      <ChatDemoInputDock />
    </div>
  );
}

function MockBubble({ message }: { message: MockChatMessage }) {
  const isUser = message.role === "user";
  const [reasoningOpen, setReasoningOpen] = useState(false);

  return (
    <div className={cn("flex", isUser && "justify-end")}>
      <div className={cn("min-w-0", isUser ? "flex max-w-[85%] flex-col items-end sm:max-w-[70%]" : "w-full")}>
        {message.reasoningContent && (
          <Collapsible
            open={reasoningOpen}
            onOpenChange={setReasoningOpen}
            className="mb-2 w-full max-w-[74ch]"
          >
            <CollapsibleTrigger asChild>
              <button
                type="button"
                className="flex items-center gap-1.5 rounded-lg px-1 py-1 text-[11px] text-[var(--color-text-tertiary)] transition-colors duration-200 hover:bg-[var(--color-surface-hover)] hover:text-[var(--color-text-secondary)]"
                aria-expanded={reasoningOpen}
              >
                {reasoningOpen ? <ChevronDown size={11} /> : <ChevronRight size={11} />}
                思考过程
              </button>
            </CollapsibleTrigger>
            <CollapsibleContent>
              <p className="mt-1 max-w-[74ch] border-l border-[var(--color-border-light)] pl-3 text-[12px] leading-relaxed text-[var(--color-text-secondary)]">
                {message.reasoningContent}
              </p>
            </CollapsibleContent>
          </Collapsible>
        )}

        <div
          className={cn(
            "text-[13px] leading-relaxed",
            isUser
              ? "w-fit rounded-[22px] bg-[var(--color-interaction-active)] px-4 py-2.5 text-[var(--color-text-primary)]"
              : "max-w-[74ch] text-[var(--color-text-primary)]"
          )}
        >
          {isUser ? (
            message.content
          ) : (
            <div className="text-[var(--color-text-primary)]">
              <MarkdownContent content={message.content} imageLoading="lazy" />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

/**
 * 与 /chat 工作台 ChatInput 同构的静态输入区：
 *  - dock：workbench-input-dock + chat-composer（30px 圆角、shadow-input、无边框）
 *  - 单行：[+][textarea 占位「问点什么」][ModelSelector][↑]
 *  - dock 上方 contextHint 与项目工作台一致
 * 除 ModelSelector 外全部 disabled，纯展示。
 */
function ChatDemoInputDock() {
  const [effort, setEffort] = useState<ReasoningEffortLevel>("max");
  return (
    <div className="shrink-0 bg-[var(--color-bg)] px-3 pb-3 sm:px-5 sm:pb-5">
      <p className="truncate px-3 pb-2 text-xs text-[var(--color-text-tertiary)]">
        项目资料按问题自动匹配
      </p>
      <div className="workbench-input-dock chat-composer relative bg-[var(--color-control)]">
        <div className="flex min-h-14 items-center gap-2 px-1.5 py-1.5 md:min-h-[3.75rem] md:gap-2.5 md:px-3 md:py-3">
          <button
            type="button"
            disabled
            className="flex size-10 shrink-0 items-center justify-center rounded-full bg-[var(--color-panel-muted)] text-[var(--color-text-secondary)] disabled:opacity-60 md:size-9"
            aria-label="更多输入选项"
          >
            <Plus size={18} />
          </button>
          <div className="flex min-h-9 flex-1 items-center">
            <span className="block min-h-7 w-full p-0.5 text-base leading-6 text-[var(--color-text-tertiary)]">
              问点什么
            </span>
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            <ModelSelector
              model="deepseek-flash"
              onChange={() => {}}
              reasoningEffort={effort}
              onReasoningEffortChange={setEffort}
              compact
            />
            <button
              type="button"
              disabled
              className="flex size-10 shrink-0 items-center justify-center rounded-full bg-[var(--color-accent)] text-[var(--color-accent-contrast)] disabled:opacity-60 md:size-9"
              aria-label="发送消息"
            >
              <ArrowUp size={18} />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}