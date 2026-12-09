"use client";

import { useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
} from "lucide-react";
import { SampleFolder } from "@/components/landing/sample-folder";
import { cn } from "@/lib/utils";

interface ShowcaseSlide {
  title: string;
  description: string;
  stages: [string, string, string];
}

const SHOWCASE_SLIDES: ShowcaseSlide[] = [
  {
    title: "从资料出发，得到真正有上下文的回答",
    description:
      "上传课程讲义、论文与文档，按文件选择上下文，让每次提问都围绕你的材料展开。",
    stages: ["上传资料", "选择范围", "继续追问"],
  },
  {
    title: "把学习目标变成一条可执行的路径",
    description:
      "确认目标和范围，生成知识地图，接着完成诊断、练习与到期复习。",
    stages: ["设定目标", "建立地图", "练习复习"],
  },
  {
    title: "让有价值的结果随时沉淀与导出",
    description:
      "保存回答为成果，并将 Markdown、DOCX 与 PDF 带出工作台继续使用。",
    stages: ["保存成果", "继续整理", "多格式导出"],
  },
];

export function AuthShowcase() {
  const [activeIndex, setActiveIndex] = useState(0);
  const slide = SHOWCASE_SLIDES[activeIndex];

  function showPrevious() {
    setActiveIndex((index) =>
      index === 0 ? SHOWCASE_SLIDES.length - 1 : index - 1
    );
  }

  function showNext() {
    setActiveIndex((index) => (index + 1) % SHOWCASE_SLIDES.length);
  }

  return (
    <aside
      aria-label="LumenLab 产品介绍"
      aria-roledescription="轮播"
      className="relative isolate hidden min-h-[36rem] rounded-[1.5rem] bg-[color-mix(in_srgb,var(--color-panel)_84%,steelblue)] lg:sticky lg:top-4 lg:flex lg:h-[calc(100dvh-2rem)] lg:self-start lg:flex-col"
    >
      <div className="mx-auto flex w-full max-w-[37rem] flex-1 items-center px-10 pt-8 xl:px-12">
        <div className="mx-auto w-full max-w-[22rem] -rotate-3">
          <SampleFolder kind={activeIndex === 2 ? "result" : "source"} />
        </div>
      </div>

      <div className="mx-auto w-full max-w-[37rem] px-10 py-5 xl:px-12">
        <div
          key={activeIndex}
          aria-live="polite"
          aria-atomic="true"
          className="motion-safe:animate-slide-up-fade max-w-2xl"
        >
          <h2 className="max-w-[18ch] text-balance text-2xl font-semibold leading-[1.18] tracking-[-0.025em] text-[var(--color-text-primary)] xl:text-[2rem]">
            {slide.title}
          </h2>
          <p className="mt-2 max-w-[36rem] text-sm leading-6 text-[var(--color-text-secondary)]">
            {slide.description}
          </p>

          <ol className="mt-3 grid grid-cols-3 gap-1 rounded-[var(--radius-lg)] bg-[var(--color-interaction-hover)] p-1.5">
            {slide.stages.map((stage, index) => (
              <li
                key={stage}
                className="flex min-w-0 items-center gap-2 rounded-[var(--radius-md)] px-3 py-1.5 text-sm font-medium text-[var(--color-text-secondary)]"
              >
                <span
                  aria-hidden
                  className={cn(
                    "size-1.5 shrink-0 rounded-full",
                    index === 1
                      ? "bg-[var(--color-accent)]"
                      : "bg-[var(--color-text-tertiary)]"
                  )}
                />
                <span className="truncate">{stage}</span>
              </li>
            ))}
          </ol>
        </div>
      </div>

      <div className="flex items-center justify-between mx-auto w-full max-w-[37rem] px-10 pb-5 xl:px-12">
        <div className="flex items-center" aria-label="选择产品介绍">
          {SHOWCASE_SLIDES.map((item, index) => (
            <button
              key={item.title}
              type="button"
              aria-label={`显示第 ${index + 1} 项产品介绍`}
              aria-current={index === activeIndex ? "true" : undefined}
              onClick={() => setActiveIndex(index)}
              className="flex size-11 items-center justify-center rounded-full"
            >
              <span
                aria-hidden
                className={cn(
                  "h-1.5 rounded-full transition-[width,background-color] duration-200",
                  index === activeIndex
                    ? "w-7 bg-[var(--color-text-primary)]"
                    : "w-1.5 bg-[var(--color-text-tertiary)]"
                )}
              />
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={showPrevious}
            aria-label="上一项产品介绍"
            className="flex size-11 items-center justify-center rounded-[var(--radius-md)] bg-[var(--color-interaction-hover)] text-[var(--color-text-primary)] transition-colors hover:bg-[var(--color-interaction-active)]"
          >
            <ArrowLeft aria-hidden className="size-5" />
          </button>
          <button
            type="button"
            onClick={showNext}
            aria-label="下一项产品介绍"
            className="flex size-11 items-center justify-center rounded-[var(--radius-md)] bg-[var(--color-text-primary)] text-[var(--color-bg)] transition-opacity hover:opacity-80"
          >
            <ArrowRight aria-hidden className="size-5" />
          </button>
        </div>
      </div>
    </aside>
  );
}
