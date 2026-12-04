"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowDown } from "lucide-react";
import { motion, useScroll, useTransform, type MotionValue } from "motion/react";
import { ModalCardOverlay, CapsuleTrigger } from "@/components/react-bits/modal-cards";
import { featureCardData, featureDetails, type FeatureKey } from "./feature-details";
import { Reveal } from "./reveal";
import { useMediaQuery, usePrefersReducedMotion } from "./prefers-motion";
import { cn } from "@/lib/utils";

const KEYS: readonly FeatureKey[] = ["learning", "research", "conversion"];
const STICKY_TOP = 88;
const STICKY_STEP = 16;

function StackCard({ feature, index, count, pinned, isLast, scrollY, approach, exit, stickyTop, cardRef, onOpen }: {
  feature: FeatureKey;
  index: number;
  count: number;
  pinned: boolean;
  isLast: boolean;
  scrollY: MotionValue<number>;
  /** [滚动起点, 下一卡吸附点]；未测量时为 null */
  approach: [number, number] | null;
  /** 段退场进度 0→1（装饰层淡出） */
  exit: MotionValue<number>;
  stickyTop: number;
  cardRef: (el: HTMLElement | null) => void;
  onOpen: () => void;
}) {
  const covered = pinned && !isLast && approach !== null;
  // 层级递进：越靠后越小越暗（0.90 / 0.95 / 1.0），peek 宽度逐层收窄
  const depth = count - 1 - index;
  const scaleTarget = 1 - 0.05 * depth;
  const shadeTarget = 0.28 + 0.14 * depth;
  // smoothstep：接近时减速落定，吸附瞬间速度归零
  const progress = useTransform(scrollY, covered && approach ? approach : [0, 1], [0, 1]);
  const eased = useTransform(progress, (t) => t * t * (3 - 2 * t));
  const scale = useTransform(eased, [0, 1], [1, covered ? scaleTarget : 1]);
  const shade = useTransform(eased, [0, 1], [0, covered ? shadeTarget : 0]);
  const exitOpacity = useTransform(exit, [0, 1], [1, 0]);
  const exitY = useTransform(exit, [0, 1], [0, -8]);
  const detail = featureDetails[feature];
  const sample = "example" in detail ? detail : null;

  return (
    <motion.article
      ref={cardRef}
      style={pinned ? { scale: covered ? scale : undefined, top: stickyTop, opacity: exitOpacity, y: exitY } : undefined}
      className={cn(
        "relative origin-top overflow-hidden rounded-[24px] bg-[var(--color-panel)] p-5 sm:p-7",
        "shadow-[0_0_0_0.5px_rgb(15_23_42/0.03),0_1px_2px_rgb(15_23_42/0.04),0_3px_8px_rgb(15_23_42/0.05),0_10px_24px_rgb(15_23_42/0.06),0_24px_48px_rgb(15_23_42/0.05)]",
        "dark:shadow-[0_0_0_0.5px_rgb(255_255_255/0.04),0_1px_2px_rgb(0_0_0/0.24),0_3px_8px_rgb(0_0_0/0.22),0_10px_24px_rgb(0_0_0/0.2),0_24px_48px_rgb(0_0_0/0.18),inset_0_1px_0_rgb(255_255_255/0.06)]",
        pinned ? "sticky mb-[38vh]" : "mb-4 sm:mb-5"
      )}
    >
      <p className="text-xs font-medium tracking-wide text-[var(--color-text-tertiary)]">0{index + 1}</p>
      <h3 className="mt-1.5 text-xl font-semibold tracking-tight text-[var(--color-text-primary)] sm:text-2xl">
        {detail.title}
      </h3>
      <p className="mt-2 max-w-2xl text-sm leading-6 text-[var(--color-text-secondary)]">{detail.tagline}</p>
      {sample && (
        <div className="mt-4 rounded-[14px] bg-[var(--color-surface)] p-4 sm:mt-5">
          <p className="text-sm font-semibold text-[var(--color-text-primary)]">{sample.example}</p>
          <ul className="mt-2 text-sm text-[var(--color-text-secondary)]">
            {sample.rows.map(([label, kind]) => (
              <li key={label} className="flex items-center justify-between gap-3 border-t border-[var(--color-border-light)] py-2">
                <span className="min-w-0 truncate">{label}</span>
                <span className="shrink-0 text-xs">{kind}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
      <CapsuleTrigger label="展开详情" onClick={onOpen} className="mt-5" />
      {covered && (
        <motion.div
          aria-hidden="true"
          style={{ opacity: shade }}
          className="pointer-events-none absolute inset-0 bg-[var(--color-bg)]"
        />
      )}
    </motion.article>
  );
}

/** 滚动堆叠场景段：sticky 卡片随滚动依次覆盖，被盖卡片缩放压暗。 */
export function ScenarioStack({ signedIn }: { signedIn: boolean }) {
  const reduceMotion = usePrefersReducedMotion();
  const roomy = useMediaQuery("(min-width: 1024px) and (min-height: 620px)");
  const pinned = roomy && !reduceMotion;
  const [open, setOpen] = useState<FeatureKey | null>(null);
  const { scrollY } = useScroll();
  const els = useRef<(HTMLElement | null)[]>([]);
  const sectionRef = useRef<HTMLElement>(null);
  const [tops, setTops] = useState<number[]>([]);
  const [heights, setHeights] = useState<number[]>([]);
  const [viewport, setViewport] = useState(0);
  const [bottom, setBottom] = useState(0);

  useEffect(() => {
    const measure = () => {
      const rects = els.current.map((el) => el?.getBoundingClientRect());
      setTops(rects.map((r) => (r ? r.top + window.scrollY : 0)));
      setHeights(rects.map((r) => r?.height ?? 0));
      setViewport(window.innerHeight);
      const section = sectionRef.current?.getBoundingClientRect();
      setBottom(section ? section.bottom + window.scrollY : 0);
    };
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, [pinned]);

  // 段滚出视口顶时装饰层克制淡出（正文段落不做退场）
  const exit = useTransform(scrollY, bottom && viewport ? [bottom - viewport * 0.6, bottom - viewport * 0.18] : [0, 1], [0, 1]);

  // 堆叠停在视口垂直中部，避免贴顶把标题推出视野
  const stickyTops = KEYS.map((_, i) => {
    const h = heights[i] || 460;
    return Math.max(STICKY_TOP, Math.round((viewport - h) / 2)) + i * STICKY_STEP;
  });

  return (
    <section ref={sectionRef} id="learning-how-to" className="scroll-mt-20 px-4 py-12 sm:px-8 sm:py-16">
      <div className="mx-auto max-w-6xl">
        <Reveal className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
          <h2 className="text-3xl font-semibold tracking-tight text-[var(--color-text-primary)] sm:text-4xl">学习、研究与文档</h2>
          <a href="#smart-ui" className="inline-flex items-center gap-1.5 text-sm text-[var(--color-accent)] transition-colors hover:text-[var(--color-accent-hover)]">
            体验交互图示 <ArrowDown size={15} />
          </a>
        </Reveal>
        <div className="relative mt-6 sm:mt-8">
          {KEYS.map((feature, index) => {
            const nextTop = tops[index + 1];
            const pinAt = nextTop - stickyTops[index + 1];
            const approach: [number, number] | null =
              pinned && nextTop ? [pinAt - viewport * 0.55, pinAt] : null;
            return (
              <StackCard
                key={feature}
                feature={feature}
                index={index}
                count={KEYS.length}
                pinned={pinned}
                isLast={index === KEYS.length - 1}
                scrollY={scrollY}
                approach={approach}
                exit={exit}
                stickyTop={stickyTops[index]}
                cardRef={(el) => {
                  els.current[index] = el;
                }}
                onOpen={() => setOpen(feature)}
              />
            );
          })}
          <div aria-hidden="true" className={pinned ? "h-[32vh]" : "h-0"} />
        </div>
      </div>
      <ModalCardOverlay
        card={open ? featureCardData(open, signedIn) : null}
        onClose={() => setOpen(null)}
        ariaLabel="功能详情"
      />
    </section>
  );
}