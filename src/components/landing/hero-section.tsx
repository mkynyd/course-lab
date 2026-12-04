"use client";

import { useRef } from "react";
import { motion, useScroll, useTransform } from "motion/react";
import { RotatingText } from "@/components/ui/rotating-text";
import { LandingComposer } from "./landing-composer";
import { ProjectSample } from "./demos/project-sample";
import { usePrefersReducedMotion } from "./prefers-motion";

const heroWords = ["聊天。", "学习。", "项目。"];

export function HeroSection({ signedIn }: { signedIn: boolean }) {
  const section = useRef<HTMLElement>(null);
  const reduceMotion = usePrefersReducedMotion();
  const { scrollYProgress } = useScroll({ target: section, offset: ["start start", "end start"] });
  const rotateX = useTransform(scrollYProgress, [0, 0.35], [7, 0]);
  const stageY = useTransform(scrollYProgress, [0, 0.68], [0, -44]);
  const stageScale = useTransform(scrollYProgress, [0, 0.38, 1], [0.98, 1, 0.94]);
  // 滚出视口顶时装饰层克制淡出（仅示例窗口，正文不做退场）
  const stageOpacity = useTransform(scrollYProgress, [0.72, 0.98], [1, 0]);
  const stageExitY = useTransform(scrollYProgress, [0.72, 0.98], [0, -8]);
  const stageYCombined = useTransform([stageY, stageExitY], ([base, extra]) => (base as number) + (extra as number));

  return (
    <section ref={section} className="relative isolate">
      <div className="mx-auto max-w-7xl px-4 pb-10 pt-11 sm:px-8 sm:pb-16 sm:pt-16 lg:pt-20">
        <div className="text-center">
          <h1 className="whitespace-nowrap text-[clamp(2rem,8.8vw,6.6rem)] font-semibold leading-[1.05] tracking-[-0.055em] text-[var(--color-text-primary)]">
            开启你的<RotatingText texts={heroWords} interval={2400} rotatingWrapperClassName="align-bottom text-[var(--color-accent)]" />
          </h1>
          <p className="mx-auto mt-4 max-w-2xl text-balance text-sm leading-6 text-[var(--color-text-secondary)] sm:mt-5 sm:text-base sm:leading-7">
            上传课件、习题与讲义，LumenLab 结合你的资料回答问题、整理错题、生成研究报告与可编辑文档。
          </p>
          <div className="mt-5 sm:mt-8">
            <LandingComposer signedIn={signedIn} />
          </div>
        </div>
        <div id="features" className="mx-auto mt-7 max-w-[54rem] scroll-mt-20 [perspective:1100px] sm:mt-10">
          <motion.div
            style={reduceMotion ? undefined : { rotateX, y: stageYCombined, scale: stageScale, opacity: stageOpacity }}
            className="origin-[50%_80%] rounded-[26px] bg-[var(--color-interaction-hover)] p-1.5 ring-1 ring-[var(--color-border-light)] sm:rounded-[34px] sm:p-2"
          >
            <ProjectSample />
          </motion.div>
        </div>
      </div>
    </section>
  );
}
