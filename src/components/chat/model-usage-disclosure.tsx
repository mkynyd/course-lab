"use client";

import { Cpu } from "lucide-react";
import { chatModelLabel } from "@/lib/chat/model-catalog";
import type { AssistantModelUsage } from "@/lib/agent/assistant-process";
import { messageActionClass } from "@/components/ui/message";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";

const PROVIDER_LABELS: Record<string, string> = {
  volcengine: "火山方舟",
  bailian: "阿里云百炼",
  deepseek: "DeepSeek",
  minimax: "MiniMax",
};

const PROFILE_LABELS = { fast: "快速", balanced: "均衡", deep: "深度" } as const;

export function ModelUsageDisclosure({ model, provider, mode, profile }: AssistantModelUsage) {
  const label = chatModelLabel(model);
  const modeLabel = mode === "auto" ? `自动 · ${PROFILE_LABELS[profile ?? "balanced"]}` : "手动选择";
  return (
    <Popover>
      <PopoverTrigger asChild>
        <button type="button" aria-label={`模型使用 · ${label}`} title="模型使用" className={`${messageActionClass} max-w-full px-2 text-xs`}>
          <Cpu size={16} className="shrink-0" aria-hidden />
          <span className="truncate">{label}</span>
        </button>
      </PopoverTrigger>
      <PopoverContent
        aria-label="模型使用"
        align="start"
        side="top"
        collisionPadding={12}
        className="w-max max-w-[min(18rem,var(--radix-popover-content-available-width))] rounded-xl border-0 p-3 shadow-lg! motion-reduce:animate-none"
      >
        <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-1.5 text-xs">
          <dt className="text-fg-muted">主模型</dt>
          <dd className="break-words font-medium">{label}</dd>
          <dt className="text-fg-muted">供应商</dt>
          <dd className="break-words">{PROVIDER_LABELS[provider] ?? provider}</dd>
          {mode && (
            <>
              <dt className="text-fg-muted">执行模式</dt>
              <dd>{modeLabel}</dd>
            </>
          )}
        </dl>
      </PopoverContent>
    </Popover>
  );
}
