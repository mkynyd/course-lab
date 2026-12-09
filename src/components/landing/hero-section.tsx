"use client";

import { useLayoutEffect, useRef } from "react";
import { BrandMark } from "@/components/brand/brand-mark";
import { BrandWordmark } from "@/components/brand/brand-wordmark";
import Link from "next/link";
import { ArrowDown, ArrowUpRight, FileSpreadsheet, Quote } from "lucide-react";
import { motion, useScroll, useTransform } from "motion/react";
import { CitationRow } from "@/components/ui/citation-row";
import { RotatingText } from "@/components/ui/rotating-text";
import { LandingComposer } from "./landing-composer";
import { ProjectSample } from "./demos/project-sample";
import { sampleFile } from "./demos/sample-data";
import { SampleFolder } from "./sample-folder";
import { usePrefersReducedMotion } from "./prefers-motion";
import layout from "./landing-frame.module.css";
import styles from "./folio.module.css";

const heroWords = ["读课件", "刷真题", "写论文", "做研究"];

const sources = [{
  id: "majority-voter",
  title: sampleFile,
  domain: "三人表决器真值表 · 第 4、6、7、8 行",
  href: "/home?example=source#features",
  sameTab: true,
  icon: <FileSpreadsheet size={13}/>,
}];

export function HeroSection({ signedIn }: { signedIn: boolean }) {
  const cover = useRef<HTMLDivElement>(null);
  const mark = useRef<HTMLSpanElement>(null);
  const dock = useRef<HTMLDivElement>(null);
  const reduced = usePrefersReducedMotion();
  const { scrollYProgress } = useScroll({ target: cover, offset: ["start start", "end start"] });
  const sourceY = useTransform(scrollYProgress, [0, 1], [0, -34]);
  const resultY = useTransform(scrollYProgress, [0, 1], [0, 24]);

  useLayoutEffect(() => {
    const hero = cover.current;
    const logo = mark.current;
    const composer = dock.current;
    const input = composer?.querySelector<HTMLElement>(".chat-composer");
    const intro = logo?.parentElement;
    if (!hero || !logo || !composer || !input || !intro) return;

    const alignGroup = () => {
      const logoBox = logo.getBoundingClientRect();
      const inputBox = input.getBoundingClientRect();
      const logoCenter = logoBox.top + logoBox.height / 2;
      const inputCenter = inputBox.top + inputBox.height / 2;
      const midpoint = (logoCenter + inputCenter) / 2;
      // This distance is independent of the group's current position.
      const offset = composer.getBoundingClientRect().top - midpoint;
      hero.style.setProperty("--midpoint-to-dock", `${offset}px`);
    };

    alignGroup();
    const observer = new ResizeObserver(alignGroup);
    for (const element of [intro, logo, composer, input]) observer.observe(element);
    return () => observer.disconnect();
  }, []);

  return (
    <section className={styles.hero}>
      <div data-home-section="hero" ref={cover} className={styles.cover}>
        <div className={styles.intro}>
          <span ref={mark} className={styles.mark}><BrandMark size={64} /></span>
          <h1 className={styles.title} aria-label="用 LumenLab 读课件、刷真题、写论文、做研究">
            用 <BrandWordmark />{" "}
            <span className={styles.rotate}><RotatingText texts={heroWords} interval={2400} mainClassName="align-bottom" rotatingWrapperClassName="text-[var(--color-accent)]" /></span>
          </h1>
          <p>无论读课件、刷真题，还是写论文，都可以从这里开始。</p>
        </div>
        <div ref={dock} className={styles.dock}><LandingComposer signedIn={signedIn}/></div>
        <div className={`${layout.frame} ${styles.decorations}`}>
          <div className={styles.pockets}>
            <motion.div className={styles.source} style={reduced ? undefined : { y: sourceY }}>
              <SampleFolder kind="source"/>
            </motion.div>
            <motion.div className={styles.result} style={reduced ? undefined : { y: resultY }}>
              <SampleFolder kind="result"/>
            </motion.div>
          </div>
          <div className={styles.note}>
            <span>数字逻辑实验</span>
            <p>这个电路能化简<br/>成什么表达式？</p>
            <a className={styles.jumpLink} href="/home?example=answer#features">查看问答 <ArrowUpRight size={13}/></a>
          </div>
          <div className={styles.citation}>
            <Quote size={18} aria-hidden="true"/>
            <p>最简与或式<br/><strong>F = AB + AC + BC</strong></p>
            <CitationRow sources={sources}/>
          </div>
        </div>
        <div className={styles.shortcuts}>
          <a className={styles.jumpLink} href="#features">查看项目示例 <ArrowDown size={14}/></a>
          {!signedIn && <Link className={styles.jumpLink} href="/login">登录 <ArrowUpRight size={14}/></Link>}
        </div>
      </div>
      <div data-home-section="scroll" id="features" tabIndex={-1} aria-label="三人表决器项目示例" className={`${layout.frame} scroll-mt-24 py-12 focus:outline-none sm:py-20`}>
        <ProjectSample signedIn={signedIn} />
      </div>
    </section>
  );
}
