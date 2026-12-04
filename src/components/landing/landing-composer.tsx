"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ChatInput } from "@/components/chat/chat-input";
import { DEFAULT_CHAT_MODEL, DEFAULT_CHAT_MODELS } from "@/lib/chat/model-catalog";
import { storeLandingDraft, type LandingDraft } from "@/lib/chat/landing-draft";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { FeatureDetails } from "./feature-details";

const defaults: Omit<LandingDraft, "content" | "attachments"> = {
  model: DEFAULT_CHAT_MODEL,
  selectionMode: "auto",
  executionProfile: "balanced",
  reasoningEffort: "high",
};

export function LandingComposer({ signedIn }: { signedIn: boolean }) {
  const router = useRouter();
  const [preferences, setPreferences] = useState(defaults);
  const [error, setError] = useState("");
  const [toolsOpen, setToolsOpen] = useState(false);

  return (
    <div className="relative z-10 mx-auto w-full max-w-[48rem] text-left" data-landing-composer>
      <div className="min-h-[94px] md:min-h-0">
        <ChatInput
          toolsSide="bottom"
          onToolsOpenChange={setToolsOpen}
          submitLabel={signedIn ? "在工作台继续" : "登录后继续"}
          onSend={async (content, attachments) => {
            setError("");
            try {
              await storeLandingDraft({ content, attachments, ...preferences });
              router.push(signedIn ? "/chat" : "/login");
            } catch {
              setError("浏览器无法保存这条草稿，请重试。");
            }
            // Keep the source draft until navigation, including when local storage is unavailable.
            return false;
          }}
          {...preferences}
          availableModels={DEFAULT_CHAT_MODELS}
          onModelChange={(model) => setPreferences((current) => ({ ...current, model }))}
          onSelectionModeChange={(selectionMode) => setPreferences((current) => ({ ...current, selectionMode }))}
          onExecutionProfileChange={(executionProfile) => setPreferences((current) => ({ ...current, executionProfile }))}
          onReasoningEffortChange={(reasoningEffort) => setPreferences((current) => ({ ...current, reasoningEffort }))}
        />
      </div>
      <div className={cn("flex min-h-11 items-center justify-center gap-2 px-3 md:justify-end md:px-4", toolsOpen && "max-md:invisible")}>
        {!signedIn && <Button asChild variant="ghost" className="h-9 rounded-full px-3"><Link href="/login">登录</Link></Button>}
        <FeatureDetails feature="chat" label="聊天详情" href={signedIn ? "/chat" : undefined} className="h-9" />
      </div>
      {error && <p role="status" className="px-4 text-sm text-[var(--color-error)]">{error}</p>}
    </div>
  );
}
