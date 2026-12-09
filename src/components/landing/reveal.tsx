"use client";

import { useRef } from "react";
import { motion, useScroll, useTransform } from "motion/react";
import type { ReactNode } from "react";
import { usePrefersReducedMotion } from "./prefers-motion";

/** Ease content into place at the viewport edge and keep visible controls legible. */
export function Reveal({ children, className, y = 12 }: {
  children: ReactNode;
  className?: string;
  y?: number;
}) {
  const reduceMotion = usePrefersReducedMotion();
  const ref = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start end", "end start"] });
  const opacity = useTransform(scrollYProgress, [0, 0.14], [0.65, 1]);
  const ty = useTransform(scrollYProgress, [0, 0.14], [y, 0]);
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