"use client";

import { useRef } from "react";
import Link from "next/link";
import { ArrowDown, ArrowRight } from "lucide-react";
import { motion, useScroll, useTransform } from "motion/react";
import { Button } from "@/components/ui/button";
import { RotatingText } from "@/components/ui/rotating-text";
import { ProjectSample } from "./demos/project-sample";
import { usePrefersReducedMotion } from "./prefers-motion";

const heroWords = ["聊天。", "学习。", "项目。"];

export function HeroSection({ startHref, startLabel }: {
  startHref: string;
  startLabel: string;
}) {
  const section = useRef<HTMLElement>(null);
  const reduceMotion = usePrefersReducedMotion();
  const { scrollYProgress } = useScroll({ target: section, offset: ["start start", "end start"] });
  const rotateX = useTransform(scrollYProgress, [0, 0.35], [7, 0]);
  const stageY = useTransform(scrollYProgress, [0, 0.68], [0, -44]);
  const stageScale = useTransform(scrollYProgress, [0, 0.38, 1], [0.98, 1, 0.94]);
  const lightY = useTransform(scrollYProgress, [0, 1], [0, -160]);

  return (
    <section ref={section} className="relative isolate overflow-clip border-b border-[var(--color-border-light)]">
      <motion.div
        style={reduceMotion ? undefined : { y: lightY }}
        className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_50%_78%,var(--color-accent-soft),transparent_65%)]"
      />
      <div className="mx-auto max-w-7xl px-4 pb-10 pt-11 sm:px-8 sm:pb-16 sm:pt-16 lg:pt-20">
        <div className="text-center">
          <h1 className="whitespace-nowrap text-[clamp(2rem,8.8vw,6.6rem)] font-semibold leading-[1.05] tracking-[-0.055em] text-[var(--color-text-primary)]">
            开启你的<RotatingText texts={heroWords} interval={2400} rotatingWrapperClassName="align-bottom text-[var(--color-accent)]" />
          </h1>
          <div className="mt-5 flex flex-wrap justify-center gap-2 sm:mt-7">
            <Button asChild className="h-11 rounded-full px-5">
              <Link href={startHref}>{startLabel} <ArrowRight size={16} /></Link>
            </Button>
            <Button asChild variant="ghost" className="h-11 rounded-full px-4">
              <a href="#features">体验示例 <ArrowDown size={15} /></a>
            </Button>
          </div>
        </div>
        <div id="features" className="mx-auto mt-7 max-w-[54rem] scroll-mt-20 [perspective:1100px] sm:mt-10">
          <motion.div
            style={reduceMotion ? undefined : { rotateX, y: stageY, scale: stageScale }}
            className="origin-[50%_80%] rounded-[26px] bg-[var(--color-interaction-hover)] p-1.5 ring-1 ring-[var(--color-border-light)] sm:rounded-[34px] sm:p-2"
          >
            <ProjectSample />
          </motion.div>
        </div>
      </div>
    </section>
  );
}
