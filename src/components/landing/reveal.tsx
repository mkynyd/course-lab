"use client";

import { useRef } from "react";
import { motion, useScroll, useTransform } from "motion/react";
import type { ReactNode } from "react";
import { usePrefersReducedMotion } from "./prefers-motion";

/**
 * 滚动链接的双向淡入淡出：进入视口自下方淡入，滚出视口顶向上淡出，
 * 滚回时反向重播（不再是一次性揭示）。仅 transform/opacity，克制位移。
 */
export function Reveal({ children, className, y = 12 }: {
  children: ReactNode;
  className?: string;
  y?: number;
}) {
  const reduceMotion = usePrefersReducedMotion();
  const ref = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start end", "end start"] });
  // 退场完成点提前到 0.86：靠近页底的段落最大滚动量推不到 end start，
  // 用 0.86 保证任何段落都能在滚出过程中完整淡出
  const opacity = useTransform(scrollYProgress, [0, 0.14, 0.62, 0.8], [0, 1, 1, 0]);
  const ty = useTransform(scrollYProgress, [0, 0.14, 0.62, 0.8], [y, 0, 0, -8]);
  return (
    <motion.div
      ref={ref}
      className={className}
      style={reduceMotion ? undefined : { opacity, y: ty }}
    >
      {children}
    </motion.div>
  );
}