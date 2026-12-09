"use client";

import { useRef } from "react";
import Link from "next/link";
import { ArrowDown, ArrowUpRight } from "lucide-react";
import { motion, useScroll, useTransform } from "motion/react";
import { Button } from "@/components/ui/button";
import { LandingComposer } from "./landing-composer";
import { ProjectSample } from "./demos/project-sample";
import { OpticsPlate } from "./optics-plate";
import { usePrefersReducedMotion } from "./prefers-motion";
import styles from "./folio.module.css";

export function HeroSection({ signedIn }: { signedIn: boolean }) {
  const cover = useRef<HTMLDivElement>(null);
  const reduced = usePrefersReducedMotion();
  const { scrollYProgress } = useScroll({ target: cover, offset: ["start start", "end start"] });
  const y = useTransform(scrollYProgress, [0, 1], [0, 38]);
  const rotate = useTransform(scrollYProgress, [0, 1], [-2, 1]);

  return (
    <section className={styles.hero}>
      <div ref={cover} className={styles.cover}>
        <div>
          <h1 className={styles.title}>带着资料提问，<br/><em>带走研究成果。</em></h1>
          <p className="mt-5 max-w-[29rem] text-base leading-7 text-[var(--color-text-secondary)]">在 LumenLab 读课件、核对回答里的引用，把实验记录整理成可编辑的文档。</p>
          <div className="mt-7 flex flex-wrap items-center gap-3">
            <Button asChild className="h-11 rounded-full px-5"><Link href={signedIn ? "/chat" : "/register"}>{signedIn ? "进入工作台" : "免费开始"} <ArrowUpRight size={16}/></Link></Button>
            <Button asChild variant="ghost" className="h-11 rounded-full px-3"><a href="#features">查看实验示例 <ArrowDown size={15}/></a></Button>
          </div>
        </div>
        <motion.div style={reduced ? undefined : { y, rotate }}><OpticsPlate /></motion.div>
      </div>
      <div id="features" className="mx-auto grid max-w-6xl scroll-mt-24 items-center gap-6 px-2 py-14 sm:px-4 lg:grid-cols-[.85fr_1.15fr] lg:gap-14 lg:py-24">
        <div className="min-w-0">
          <h2 className="text-3xl font-semibold tracking-tight text-[var(--color-text-primary)]">用自己的资料提问</h2>
          <p className="mb-5 mt-3 text-sm leading-6 text-[var(--color-text-secondary)]">写下问题，或先从光电效应示例中查看测量数据与回答出处。</p>
          <LandingComposer signedIn={signedIn} />
        </div>
        <ProjectSample signedIn={signedIn} />
      </div>
    </section>
  );
}
