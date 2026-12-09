"use client";

import { useRef, useState } from "react";
import { BookOpen, FileText, Quote, Sigma } from "lucide-react";
import { motion, useScroll, useTransform } from "motion/react";
import { CapsuleTrigger, ModalCardOverlay } from "@/components/react-bits/modal-cards";
import { featureCardData, featureDetails } from "./feature-details";
import { usePrefersReducedMotion } from "./prefers-motion";
import styles from "./scenario-stack.module.css";

const features = ["learning", "research", "conversion"] as const;
type Scenario = typeof features[number];

function Specimen({ feature }: { feature: Scenario }) {
  if (feature === "learning") {
    return <div className={styles.network}>
      <span>TCP 三次握手</span>
      <svg viewBox="0 0 260 104" role="img" aria-label="客户端与服务端依次交换 SYN、SYN ACK 和 ACK">
        <g fill="none" stroke="currentColor"><path d="M20 12v85M240 12v85" opacity=".35" strokeDasharray="3 4"/>
          <path pathLength="1" d="m20 18 219 16 -7 -5m7 5 -8 3M240 42 21 59l7 -6m-7 6 8 3M20 70l219 17 -7 -6m7 6 -8 3"/></g>
        <g fill="currentColor" fontFamily="monospace" fontSize="10"><text x="110" y="21">SYN</text><text x="96" y="45">SYN + ACK</text><text x="110" y="73">ACK</text></g>
      </svg>
    </div>;
  }
  if (feature === "research") {
    return <div className={styles.evidence}><Quote size={22}/><span>研究问题</span>
      <strong>校园建筑如何<br/>降低用电峰值？</strong><small>证据 · 建筑群用电监测数据</small>
    </div>;
  }
  return <div className={styles.paper}><span><FileText size={15}/>操作系统讲义.pdf</span>
    <strong>页表与地址换算</strong><div><Sigma size={16}/> A = p × L + d</div>
    <small>页号 × 页面大小 + 页内偏移</small></div>;
}

function ScenarioCard({ feature, index, onOpen }: { feature: Scenario; index: number; onOpen: () => void }) {
  const ref = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start end", "center center"] });
  const y = useTransform(scrollYProgress, [0, 1], [index === 1 ? 18 : 38, 0]);
  const still = usePrefersReducedMotion();
  const detail = featureDetails[feature];
  return <article ref={ref} className={styles.card}>
    <motion.div style={still ? undefined : { y }} className={styles.cardInner}>
      <div className={styles[feature]}><Specimen feature={feature}/></div>
      <div className="p-5 sm:p-6">
        <h3 className="text-2xl font-semibold tracking-tight">{detail.title}</h3>
        <p className="mb-4 mt-2 text-sm leading-6 text-[var(--color-text-secondary)]">{detail.tagline}</p>
        <CapsuleTrigger label={detail.title + "详情"} onClick={onOpen}/>
      </div>
    </motion.div>
  </article>;
}

export function ScenarioStack({ signedIn }: { signedIn: boolean }) {
  const [open, setOpen] = useState<Scenario | null>(null);
  return <section id="learning-how-to" className="mx-auto max-w-7xl scroll-mt-20 px-4 py-12 sm:px-8 sm:py-16">
    <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
      <h2 className="text-3xl font-semibold tracking-tight sm:text-4xl">学习、研究与文档</h2>
      <a href="#smart-ui" className="inline-flex items-center gap-2 text-sm text-[var(--color-accent)]"><BookOpen size={16}/>体验交互图示</a>
    </div>
    <div className="grid gap-5 md:grid-cols-3">{features.map((feature, index) =>
      <ScenarioCard key={feature} feature={feature} index={index} onOpen={() => setOpen(feature)}/>
    )}</div>
    <ModalCardOverlay card={open ? featureCardData(open, signedIn) : null} onClose={() => setOpen(null)} ariaLabel="功能详情"/>
  </section>;
}
