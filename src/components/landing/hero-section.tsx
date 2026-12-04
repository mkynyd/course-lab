"use client";

import { useRef } from "react";
import Link from "next/link";
import { motion, useScroll, useTransform } from "motion/react";
import { Button } from "@/components/ui/button";
import StippleGradient from "@/components/react-bits/stipple-gradient";
import { RotatingText } from "@/components/ui/rotating-text";
import { FeatureDetails } from "./feature-details";
import { LandingComposer } from "./landing-composer";
import { ProjectSample } from "./demos/project-sample";
import { usePrefersReducedMotion } from "./prefers-motion";

const heroWords = ["聊天。", "学习。", "项目。"];
const stippleColors: [string, string] = ["#0052ff", "#a4edff"];

export function HeroSection({ signedIn }: { signedIn: boolean }) {
  const section = useRef<HTMLElement>(null);
  const reduceMotion = usePrefersReducedMotion();
  const { scrollYProgress } = useScroll({ target: section, offset: ["start start", "end start"] });
  const rotateX = useTransform(scrollYProgress, [0, 0.35], [7, 0]);
  const stageY = useTransform(scrollYProgress, [0, 0.68], [0, -44]);
  const stageScale = useTransform(scrollYProgress, [0, 0.38, 1], [0.98, 1, 0.94]);
  const lightY = useTransform(scrollYProgress, [0, 1], [0, -110]);

  return (
    <section ref={section} className="relative isolate border-b border-[var(--color-border-light)]">
      <div className="pointer-events-none absolute inset-0 -z-10 overflow-hidden bg-[radial-gradient(ellipse_at_54%_65%,var(--color-accent-soft),transparent_66%)]">
        <motion.div
          data-stipple-stage
          style={reduceMotion ? undefined : { y: lightY }}
          className="absolute inset-x-0 top-0 h-full max-h-[62rem] opacity-75 [mask-image:linear-gradient(to_bottom,transparent,rgba(0,0,0,0.26)_20%,black_58%,rgba(0,0,0,0.64)_79%,transparent)] dark:opacity-25"
        >
          <StippleGradient
            colors={stippleColors}
            backgroundColor="#ffffff"
            levels={12}
            pixelSize={0.5}
            warp={2.5}
            scale={2}
            layers={6}
            spread={1.2000000000000002}
            drift={15}
            speed={0.5}
            seed={6}
          />
        </motion.div>
      </div>
      <div className="mx-auto max-w-7xl px-4 pb-10 pt-11 sm:px-8 sm:pb-16 sm:pt-16 lg:pt-20">
        <div className="text-center">
          <h1 className="whitespace-nowrap text-[clamp(2rem,8.8vw,6.6rem)] font-semibold leading-[1.05] tracking-[-0.055em] text-[var(--color-text-primary)]">
            开启你的<RotatingText texts={heroWords} interval={2400} rotatingWrapperClassName="align-bottom text-[var(--color-accent)]" />
          </h1>
          <div className="mt-5 sm:mt-8">
            <LandingComposer signedIn={signedIn} />
          </div>
          <div className="flex flex-wrap justify-center gap-2">
            {!signedIn && <Button asChild variant="ghost" className="h-11 rounded-full px-4"><Link href="/login">登录</Link></Button>}
            <FeatureDetails feature="chat" label="聊天详情" href={signedIn ? "/chat" : undefined} className="h-11" />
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
