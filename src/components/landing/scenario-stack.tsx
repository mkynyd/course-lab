"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowDown, ArrowUpRight, BookOpen, FileOutput, Search } from "lucide-react";
import { AnimatePresence, motion, useMotionValueEvent, useScroll } from "motion/react";
import { usePrefersReducedMotion } from "./prefers-motion";

const scenarios = [
  {
    title: "错题复习", icon: BookOpen, href: "/learning", guide: "/docs/user-guide",
    example: "计算机网络 · 错题本", rows: [["TCP 三次握手", "待复习"], ["滑动窗口与拥塞控制", "已掌握"], ["IP 数据报分片", "待复习"]],
  },
  {
    title: "深度研究", icon: Search, href: "/research", guide: "/docs/guides/deep-research",
    example: "校园建筑如何降低用电峰值？", rows: [["分时用电与负荷转移", "研究问题"], ["建筑群用电监测数据", "证据"], ["调峰策略与适用条件", "报告提纲"]],
  },
  {
    title: "文档转换", icon: FileOutput, href: "/tools", guide: "/docs/guides/artifacts",
    example: "操作系统讲义.pdf", rows: [["提取标题与段落", "文本"], ["解析页表与地址换算", "公式"], ["嵌入进程状态转换图", "图片"]],
  },
] as const;

const STICKY_TOP = 76;
const cardVariants = {
  enter: (direction: number) => ({ x: `${direction * 24}%`, rotateY: direction * 16, opacity: 0, scale: 0.95 }),
  active: { x: 0, rotateY: 0, opacity: 1, scale: 1 },
  exit: (direction: number) => ({ x: `${direction * -18}%`, rotateY: direction * -12, opacity: 0, scale: 0.96 }),
};

export function ScenarioStack({ signedIn }: { signedIn: boolean }) {
  const track = useRef<HTMLDivElement>(null);
  const runway = useRef<HTMLDivElement>(null);
  const reduceMotion = usePrefersReducedMotion();
  const { scrollY } = useScroll();
  const [{ active, direction }, setSlide] = useState({ active: 0, direction: 1 });

  const show = useCallback((index: number) => {
    setSlide((slide) => index === slide.active ? slide : { active: index, direction: Math.sign(index - slide.active) });
  }, []);

  const syncToScroll = useCallback(() => {
    const step = (runway.current?.offsetHeight ?? 0) / scenarios.length;
    if (!track.current || !step) return;
    const distance = STICKY_TOP - track.current.getBoundingClientRect().top;
    show(Math.min(scenarios.length - 1, Math.max(0, Math.floor(distance / step))));
  }, [show]);

  useMotionValueEvent(scrollY, "change", syncToScroll);
  useEffect(() => {
    const frame = window.requestAnimationFrame(syncToScroll);
    window.addEventListener("resize", syncToScroll);
    return () => {
      window.cancelAnimationFrame(frame);
      window.removeEventListener("resize", syncToScroll);
    };
  }, [syncToScroll]);

  function navigate(index: number) {
    if (index < 0 || index >= scenarios.length || index === active) return;
    const step = (runway.current?.offsetHeight ?? 0) / scenarios.length;
    if (track.current && step) {
      const start = window.scrollY + track.current.getBoundingClientRect().top - STICKY_TOP;
      window.scrollTo({ top: start + (index + 0.5) * step, behavior: "instant" });
    }
    show(index);
  }

  return (
    <section id="learning-how-to" className="scroll-mt-20 border-b border-[var(--color-border-light)] bg-[var(--color-bg)] px-4 py-12 sm:px-8 sm:py-16">
      <div ref={track} data-scenario-track className="mx-auto max-w-6xl">
        <div
          data-scenario-stage
          className="bg-[var(--color-bg)] py-3 motion-safe:lg:[@media(min-height:580px)]:sticky motion-safe:lg:[@media(min-height:580px)]:top-[76px]"
        >
          <h2 className="text-3xl font-semibold tracking-tight text-[var(--color-text-primary)] sm:text-4xl">学习、研究与文档</h2>
          <div className="mt-5 grid grid-cols-3 gap-1 rounded-xl bg-[var(--color-interaction-hover)] p-1 sm:mt-6 sm:w-fit">
            {scenarios.map(({ title }, index) => (
              <button
                key={title}
                type="button"
                aria-pressed={active === index}
                onClick={() => navigate(index)}
                className="min-h-10 rounded-lg px-2 text-sm text-[var(--color-text-secondary)] transition-colors hover:text-[var(--color-text-primary)] aria-pressed:bg-[var(--color-surface)] aria-pressed:font-semibold aria-pressed:text-[var(--color-text-primary)] sm:px-5"
              >
                {title}
              </button>
            ))}
          </div>
          <div className="relative mt-3 overflow-hidden rounded-[24px] bg-[var(--color-panel)] ring-1 ring-[var(--color-border-light)] [perspective:1100px] sm:mt-4 lg:rounded-[32px]">
            <AnimatePresence initial={false} mode="popLayout" custom={direction}>
              <motion.article
                key={scenarios[active].href}
                data-scenario-card
                variants={cardVariants}
                custom={direction}
                initial={reduceMotion ? false : "enter"}
                animate="active"
                exit={reduceMotion ? undefined : "exit"}
                transition={{ duration: reduceMotion ? 0 : 0.42, ease: [0.22, 1, 0.36, 1] }}
                onPanEnd={(_, { offset }) => {
                  if (Math.abs(offset.x) > 45 && Math.abs(offset.x) > Math.abs(offset.y)) {
                    navigate(active - Math.sign(offset.x));
                  }
                }}
                className="grid min-h-64 w-full touch-pan-y items-center gap-4 bg-[var(--color-panel)] p-3 sm:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] sm:gap-8 sm:p-5 lg:min-h-[18rem] lg:p-6"
              >
                <ScenarioCard item={scenarios[active]} signedIn={signedIn} />
              </motion.article>
            </AnimatePresence>
          </div>
          <div className="mt-4 flex items-center justify-between gap-3 text-sm text-[var(--color-text-secondary)]">
            <span className="hidden motion-safe:lg:[@media(min-height:580px)]:inline">向下滚动切换</span>
            <span className="motion-safe:lg:[@media(min-height:580px)]:hidden">左右滑动切换</span>
            <a href="#smart-ui" className="inline-flex items-center gap-1.5 text-[var(--color-accent)]">
              体验交互图示 <ArrowDown size={15} />
            </a>
          </div>
        </div>
        <div ref={runway} data-scenario-runway className="hidden motion-safe:lg:[@media(min-height:580px)]:block motion-safe:lg:[@media(min-height:580px)]:h-[clamp(510px,72svh,810px)]" />
      </div>
    </section>
  );
}

function ScenarioCard({ item, signedIn }: { item: typeof scenarios[number]; signedIn: boolean }) {
  const Icon = item.icon;

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3 px-2 pt-2 sm:block sm:px-5 sm:pt-0">
        <h3 className="flex items-center gap-3 text-xl font-semibold text-[var(--color-text-primary)] sm:text-3xl">
          <Icon size={22} strokeWidth={1.7} className="text-[var(--color-accent)]" /> {item.title}
        </h3>
        <Link href={signedIn ? item.href : item.guide} className="inline-flex items-center gap-1.5 text-sm text-[var(--color-accent)] sm:ml-9 sm:mt-4">
          {signedIn ? "打开" : "查看用法"} <ArrowUpRight size={16} />
        </Link>
      </div>
      <div className="min-w-0 rounded-[18px] bg-[var(--color-surface)] p-4 sm:p-6 lg:rounded-[22px]">
        <p className="font-semibold text-[var(--color-text-primary)]">{item.example}</p>
        <ul className="mt-3 text-sm text-[var(--color-text-secondary)]">
          {item.rows.map(([label, kind]) => (
            <li key={label} className="flex items-center justify-between gap-3 border-t border-[var(--color-border-light)] py-2.5">
              <span>{label}</span><span className="shrink-0 text-xs">{kind}</span>
            </li>
          ))}
        </ul>
      </div>
    </>
  );
}
