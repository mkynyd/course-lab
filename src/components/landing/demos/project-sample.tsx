"use client";

import { useState, useSyncExternalStore } from "react";
import { ArrowDownToLine, FileSpreadsheet, FolderOpen, MessageSquareText, NotebookPen } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { FeatureModalTrigger } from "../feature-details";

import { measurements, sampleFile, SAMPLE_CHANGE } from "./sample-data";

const steps = [
  { id: "source", title: "资料", icon: FileSpreadsheet },
  { id: "answer", title: "问答", icon: MessageSquareText },
  { id: "result", title: "成果", icon: NotebookPen },
] as const;
type Step = (typeof steps)[number]["id"];

const slide = {
  enter: (side: number) => ({ x: `${side * 70}%`, opacity: 0, scale: 0.96 }),
  center: { x: 0, opacity: 1, scale: 1 },
  exit: (side: number) => ({ x: `${-side * 65}%`, opacity: 0, scale: 0.96 }),
};

function subscribe(callback: () => void) {
  window.addEventListener("popstate", callback);
  window.addEventListener(SAMPLE_CHANGE, callback);
  return () => {
    window.removeEventListener("popstate", callback);
    window.removeEventListener(SAMPLE_CHANGE, callback);
  };
}

function readStep(): Step {
  const value = new URLSearchParams(window.location.search).get("example");
  return value === "source" || value === "result" ? value : "answer";
}

function selectStep(step: Step) {
  if (readStep() === step) return;
  const url = new URL(window.location.href);
  if (step === "answer") url.searchParams.delete("example");
  else url.searchParams.set("example", step);
  window.history.pushState(null, "", url);
  window.dispatchEvent(new Event(SAMPLE_CHANGE));
}

export function ProjectSample({ signedIn = false }: { signedIn?: boolean }) {
  const step = useSyncExternalStore(subscribe, readStep, () => "answer");
  const reducedMotion = useReducedMotion();
  const index = steps.findIndex(({ id }) => id === step);
  const [previousIndex, setPreviousIndex] = useState(index);
  const [direction, setDirection] = useState(1);
  if (previousIndex !== index) {
    setPreviousIndex(index);
    setDirection(Math.sign(index - previousIndex));
  }

  return (
    <div className="overflow-hidden rounded-[22px] bg-[var(--color-panel)] shadow-[var(--shadow-pill)] sm:rounded-[28px]">
      <div className="flex items-center justify-between gap-2 px-4 pb-4 pt-4 sm:px-6 sm:pt-6">
        <div className="flex min-w-0 items-center gap-2.5">
          <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-[var(--color-accent-soft)] text-[var(--color-accent)]">
            <FolderOpen size={17} strokeWidth={1.8} />
          </span>
          <p className="text-sm font-semibold text-[var(--color-text-primary)] sm:text-base">三人表决器实验</p>
        </div>
        <FeatureModalTrigger feature="project" signedIn={signedIn} label="项目详情" className="shrink-0" />
      </div>
      <div className="mx-4 grid grid-cols-3 gap-1 rounded-xl bg-[var(--color-interaction-hover)] p-1 sm:mx-6">
        {steps.map(({ id, title, icon: Icon }) => (
          <button
            key={id}
            type="button"
            aria-pressed={step === id}
            onClick={() => selectStep(id)}
            className={cn(
              "relative isolate flex min-h-10 items-center justify-center gap-1.5 rounded-lg px-2 text-sm transition-colors motion-reduce:transition-none",
              step === id
                ? "font-semibold text-[var(--color-text-primary)]"
                : "text-[var(--color-text-secondary)] hover:bg-[var(--color-interaction-active)]"
            )}
          >
            {step === id && (
              <motion.div
                layoutId="landing-sample-track"
                transition={{ type: "spring", stiffness: 380, damping: 34 }}
                className="absolute inset-0 -z-10 rounded-lg bg-[var(--color-surface)] shadow-sm"
              />
            )}
            <Icon size={15} strokeWidth={1.75} /> {title}
          </button>
        ))}
      </div>

      <div className="overflow-hidden p-4 sm:p-6">
        <button
          type="button"
          onClick={() => selectStep("source")}
          className="mb-3 inline-flex min-h-9 max-w-full items-center gap-2 rounded-lg bg-[var(--color-accent-soft)] px-2.5 text-left text-xs font-medium text-[var(--color-text-primary)] transition-colors hover:bg-[var(--color-interaction-hover)]"
        >
          <FileSpreadsheet size={15} className="shrink-0 text-[var(--color-accent)]" /> {sampleFile}
          {step === "answer" && <span className="text-[var(--color-text-secondary)]">· 第 4、6、7、8 行</span>}
        </button>
        <div className="relative -mx-4 -mb-4 overflow-hidden sm:-mx-6 sm:-mb-6">
          <AnimatePresence initial={false} mode="popLayout" custom={direction}>
            <motion.div
              key={step}
              custom={direction}
              variants={slide}
              initial={reducedMotion ? false : "enter"}
              animate="center"
              exit={reducedMotion ? undefined : "exit"}
              transition={{ duration: reducedMotion ? 0 : 0.38, ease: [0.22, 1, 0.36, 1] }}
              onPanEnd={(_, { offset }) => {
                if (Math.abs(offset.x) < 44 || Math.abs(offset.x) <= Math.abs(offset.y)) return;
                const target = steps[index - Math.sign(offset.x)];
                if (target) selectStep(target.id);
              }}
              className="min-h-[12.5rem] w-full touch-pan-y px-4 pb-4 text-[var(--color-text-primary)] sm:min-h-[13rem] sm:px-6 sm:pb-6"
            >
              {step === "source" && (
                <>
                  <h2 className="text-lg font-semibold tracking-tight">输入与输出</h2>
                  <table className="mt-2 w-full text-left text-xs tabular-nums sm:text-sm">
                    <thead className="text-[var(--color-text-secondary)]">
                      <tr><th className="py-2 pr-2 font-medium">行</th><th className="py-2 pr-2 font-medium">A</th><th className="py-2 pr-2 font-medium">B</th><th className="py-2 pr-2 font-medium">C</th><th className="py-2 font-medium">F</th></tr>
                    </thead>
                    <tbody>
                      {measurements.map(({ row, a, b, c, f }) => (
                        <tr key={row} className="border-t border-[var(--color-border-light)]">
                          <td className="py-2 pr-2">{row}</td><td className="py-2 pr-2">{a}</td><td className="py-2 pr-2">{b}</td><td className="py-2 pr-2">{c}</td><td className="py-2">{f}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </>
              )}
              {step === "answer" && (
                <>
                  <p className="text-sm text-[var(--color-text-secondary)]">这个电路能化简成什么表达式？</p>
                  <h2 className="mt-1.5 text-xl font-semibold tracking-tight sm:text-2xl">F = AB + AC + BC</h2>
                  <p className="mt-2 text-sm leading-relaxed text-[var(--color-text-secondary)]">用第 4、6、7、8 行圈出三组相邻的 1，化简后是三项。</p>
                  <Button variant="ghost" size="sm" onClick={() => selectStep("result")} className="-ml-2 mt-2 text-[var(--color-accent)]">查看实验报告 →</Button>
                </>
              )}
              {step === "result" && (
                <>
                  <h2 className="text-lg font-semibold tracking-tight">三人表决器实验报告</h2>
                  <ol className="mt-2 list-decimal space-y-1 pl-5 text-sm leading-relaxed text-[var(--color-text-secondary)]">
                    <li>列出 8 行真值表，标出输出为 1 的四行</li>
                    <li>卡诺图圈出三组相邻项，得到 AB、AC、BC</li>
                    <li>用 3 个与门和 1 个或门实现</li>
                    <li>Verilog：assign f = (a&amp;b)|(a&amp;c)|(b&amp;c);</li>
                  </ol>
                  <Button asChild variant="ghost" size="sm" className="-ml-2 mt-2 text-[var(--color-accent)]">
                    <a href="/examples/majority-voter-report.md" download><ArrowDownToLine size={15} /> 下载 Markdown 示例</a>
                  </Button>
                </>
              )}
            </motion.div>
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
}
