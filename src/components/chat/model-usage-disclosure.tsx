"use client";

import { ChevronDown } from "lucide-react";
import { chatModelLabel } from "@/lib/chat/model-catalog";
import { cn } from "@/lib/utils";

export interface ModelUsageDisclosureProps {
  mode: "auto" | "manual";
  profile?: "fast" | "balanced" | "deep";
  actualProvider?: string;
  actualModel?: string;
  className?: string;
}

const PROVIDER_LABELS: Record<string, string> = {
  volcengine: "火山方舟",
  bailian: "阿里云百炼",
  deepseek: "DeepSeek",
  minimax: "MiniMax",
};

const PROFILE_LABELS = { fast: "快速", balanced: "均衡", deep: "深度" } as const;

export function ModelUsageDisclosure({
  mode,
  profile = "balanced",
  actualProvider,
  actualModel,
  className,
}: ModelUsageDisclosureProps) {
  if (!actualModel) return null;
  const modeLabel = mode === "auto" ? `自动 · ${PROFILE_LABELS[profile]}` : "手动选择";
  return (
    <details className={cn("group text-xs text-[var(--color-text-tertiary)]", className)}>
      <summary className="flex w-fit cursor-pointer list-none items-center gap-1 rounded-[var(--radius-sm)] px-1 py-0.5 hover:text-[var(--color-text-secondary)] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[var(--color-border-light)]">
        模型使用
        <ChevronDown className="size-3 transition-transform group-open:rotate-180" aria-hidden />
      </summary>
      <dl className="mt-1 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 pl-1">
        <dt>执行模式</dt>
        <dd className="text-[var(--color-text-secondary)]">{modeLabel}</dd>
        <dt>主模型</dt>
        <dd className="text-[var(--color-text-secondary)]">
          {chatModelLabel(actualModel)}
          {actualProvider && ` · ${PROVIDER_LABELS[actualProvider] ?? actualProvider}`}
        </dd>
      </dl>
    </details>
  );
}
