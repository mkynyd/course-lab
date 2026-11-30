"use client";

import { ArrowUpRight, BookOpen, CalendarDays, Check, ChevronLeft, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { cn } from "@/lib/utils";

/**
 * 缩放版学习工作台演示。纯静态数据，不接 study API。
 * 视觉复刻 /learning 真实 StudyWorkspace：
 *  - 顶部「题集与错题本 / 学习日程」分段导航（rounded-xl bg-surface-hover）
 *  - capture：错题本头部 + 收录选择卡片
 *  - analysis：错题处理进度（stage + Progress）+ 错题卡片（状态 / 题面预览）
 *  - calendar：周历预览 + 日程条目 + 确认写入
 */
export function StudyDemo({ mode, className = "" }: { mode: "capture" | "analysis" | "calendar"; className?: string }) {
  return (
    <div className={cn("flex min-h-0 flex-col gap-4 overflow-hidden bg-[var(--color-surface)] p-5 sm:p-6", className)}>
      <nav className="flex shrink-0 gap-1 rounded-xl bg-[var(--color-surface-hover)] p-1" aria-label="学习功能">
        <span
          className={cn(
            "inline-flex h-9 items-center gap-2 rounded-[10px] px-4 text-[13px] font-medium",
            mode !== "calendar"
              ? "bg-[var(--color-accent-muted)] text-[var(--color-accent)]"
              : "text-[var(--color-text-secondary)]"
          )}
        >
          <BookOpen size={15} />
          题集与错题本
        </span>
        <span
          className={cn(
            "inline-flex h-9 items-center gap-2 rounded-[10px] px-4 text-[13px] font-medium",
            mode === "calendar"
              ? "bg-[var(--color-accent-muted)] text-[var(--color-accent)]"
              : "text-[var(--color-text-secondary)]"
          )}
        >
          <CalendarDays size={15} />
          学习日程
        </span>
      </nav>

      {mode === "capture" && <CapturePanel />}
      {mode === "analysis" && <AnalysisPanel />}
      {mode === "calendar" && <CalendarPanel />}
    </div>
  );
}

function CapturePanel() {
  const picks = [
    { id: "q7", label: "第 7 题 · 已选题干与插图", note: "跨页内容已绑定" },
    { id: "q3", label: "第 3 题 · 已选题干", note: "来源：2024 真题卷" },
  ];
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3">
      <div className="flex shrink-0 flex-wrap items-center gap-2">
        <span className="inline-flex h-8 items-center gap-1 rounded-[var(--radius-md)] bg-[var(--color-panel-muted)] px-3 text-xs font-medium text-[var(--color-text-secondary)]">
          <ChevronLeft size={13} />
          全部题集
        </span>
        <span className="text-sm font-semibold text-[var(--color-text-primary)]">数学错题本</span>
        <Button variant="secondary" size="sm" disabled className="ml-auto h-8 px-3 text-xs">
          从题库选题
        </Button>
        <Button size="sm" disabled className="h-8 gap-1.5 px-3 text-xs">
          <Upload size={13} />
          上传试卷并选错题
        </Button>
      </div>
      <p className="shrink-0 text-xs text-[var(--color-text-tertiary)]">
        考研数学二 · 极限专题 · 框选需要保存的题目
      </p>
      <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-hidden">
        {picks.map((pick) => (
          <article key={pick.id} className="flex flex-col gap-2 rounded-xl bg-[var(--color-surface-hover)] p-4">
            <div className="flex items-center justify-between gap-3 rounded-lg bg-[var(--color-surface)] p-3">
              <span className="flex min-w-0 items-center gap-2 text-sm font-medium text-[var(--color-text-primary)]">
                <span className="flex size-4 shrink-0 items-center justify-center rounded-full bg-[var(--color-accent)] text-[var(--color-accent-contrast)]">
                  <Check size={10} strokeWidth={3} />
                </span>
                <span className="truncate">{pick.label}</span>
              </span>
              <span className="shrink-0 text-xs text-[var(--color-accent)]">已收录</span>
            </div>
            <p className="px-1 text-xs text-[var(--color-text-tertiary)]">{pick.note}</p>
          </article>
        ))}
      </div>
    </div>
  );
}

function AnalysisPanel() {
  const items = [
    { title: "错题 3 · 原题号 7", status: "解析完成", prompt: "求极限 lim(x→0) (sin x − x) / x³，并说明等价无穷小替换的适用条件。" },
    { title: "错题 2 · 原题号 5", status: "处理中", prompt: "正在识别题目…" },
    { title: "错题 1 · 原题号 2", status: "需要校对", prompt: "设 f(x) 在 x=0 处连续，讨论分段函数在分界点的可导性。" },
  ];
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3">
      <section className="shrink-0 space-y-2 rounded-xl bg-[var(--color-surface-hover)] p-4" aria-label="错题处理进度">
        <div className="flex justify-between gap-3 text-sm">
          <span className="text-[var(--color-text-primary)]">正在核验解析</span>
          <span className="tabular-nums text-[var(--color-text-secondary)]">68%</span>
        </div>
        <Progress value={68} label="错题处理进度" />
      </section>
      <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-hidden">
        {items.map((item) => (
          <article key={item.title} className="flex flex-col gap-2 rounded-xl bg-[var(--color-surface-hover)] p-4">
            <div className="flex items-center justify-between gap-3 rounded-lg bg-[var(--color-surface)] p-3 text-sm">
              <span className="min-w-0 truncate font-medium text-[var(--color-text-primary)]">{item.title}</span>
              <span className="shrink-0 text-xs text-[var(--color-accent)]">
                {item.status}
                <ArrowUpRight className="ml-1 inline size-3.5" />
              </span>
            </div>
            <p className="line-clamp-2 px-1 text-sm text-[var(--color-text-secondary)]">{item.prompt}</p>
          </article>
        ))}
      </div>
    </div>
  );
}

function CalendarPanel() {
  const days = ["周一", "周二", "周三", "周四", "周五", "周六", "周日"];
  const events: Record<number, { label: string; kind: "class" | "deadline" | "review" }> = {
    0: { label: "08:30 数据结构", kind: "class" },
    1: { label: "18:00 作业截止", kind: "deadline" },
    2: { label: "08:30 数据结构", kind: "class" },
    3: { label: "空闲 · 错题复习", kind: "review" },
    5: { label: "空闲 · 错题复习", kind: "review" },
  };
  const rows = [
    { time: "周一 08:30", label: "数据结构课", kind: "class" as const },
    { time: "周二 18:00", label: "作业截止", kind: "deadline" as const },
    { time: "周四 空闲", label: "错题复习", kind: "review" as const },
  ];
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3">
      <section className="shrink-0 rounded-2xl bg-[var(--color-surface-hover)] p-4">
        <div className="grid grid-cols-7 gap-1.5">
          {days.map((day, index) => {
            const event = events[index];
            return (
              <div key={day} className="flex flex-col gap-1.5">
                <span className="text-center text-[11px] text-[var(--color-text-tertiary)]">{day}</span>
                <div
                  className={cn(
                    "flex h-14 items-center justify-center rounded-lg p-1 text-center text-[10px] leading-tight",
                    !event && "bg-[var(--color-surface)]",
                    event?.kind === "class" && "bg-[var(--color-surface)] text-[var(--color-text-secondary)]",
                    event?.kind === "deadline" && "bg-[var(--color-accent-muted)] font-semibold text-[var(--color-accent)]",
                    event?.kind === "review" && "bg-[var(--color-surface)] text-[var(--color-accent)]"
                  )}
                >
                  {event?.label ?? ""}
                </div>
              </div>
            );
          })}
        </div>
      </section>
      <div className="flex min-h-0 flex-1 flex-col gap-2 overflow-hidden">
        {rows.map((row) => (
          <article key={row.label + row.time} className="flex items-center gap-3 rounded-xl bg-[var(--color-surface)] p-3">
            <span
              className={cn(
                "size-2 shrink-0 rounded-full",
                row.kind === "deadline" ? "bg-[var(--color-accent)]" : "bg-[var(--color-border-light)]"
              )}
            />
            <span className="shrink-0 text-xs tabular-nums text-[var(--color-text-tertiary)]">{row.time}</span>
            <span className="truncate text-sm text-[var(--color-text-primary)]">{row.label}</span>
          </article>
        ))}
      </div>
      <Button disabled className="h-9 shrink-0 bg-[var(--color-accent-muted)] text-[var(--color-accent)]">
        确认安排后写入日历
      </Button>
    </div>
  );
}