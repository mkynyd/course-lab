"use client";

import { useState } from "react";
import { BookOpen, FileText, Quote, Sigma } from "lucide-react";
import { CapsuleTrigger, ModalCardOverlay } from "@/components/react-bits/modal-cards";
import { featureCardData, featureDetails } from "./feature-details";
import { SmartUiSection } from "./smart-ui-section";
import layout from "./landing-frame.module.css";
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
        <g fill="currentColor" fontSize="10"><text x="110" y="21">SYN</text><text x="96" y="45">SYN + ACK</text><text x="110" y="73">ACK</text></g>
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

export function ScenarioStack({ signedIn }: { signedIn: boolean }) {
  const [open, setOpen] = useState<Scenario | null>(null);
  return (
    <section data-home-section="scroll" id="learning-how-to" className={`${layout.frame} ${styles.section}`}>
      <header className={styles.header}>
        <h2>学习、研究与文档</h2>
        <a href="#smart-ui" className="inline-flex items-center gap-2 text-sm text-[var(--color-accent)]"><BookOpen size={15}/>体验交互图示</a>
      </header>
      <div className={styles.grid}>
        <SmartUiSection />
        {features.map(feature => {
          const detail = featureDetails[feature];
          return (
            <article key={feature} className={`${styles.card} ${styles[feature]}`}>
              <div className={styles.specimen}><Specimen feature={feature}/></div>
              <div className={styles.copy}>
                <h3>{detail.title}</h3>
                <p>{detail.tagline}</p>
                <CapsuleTrigger label={detail.title + "详情"} onClick={() => setOpen(feature)}/>
              </div>
            </article>
          );
        })}
      </div>
      <ModalCardOverlay card={open ? featureCardData(open, signedIn) : null} onClose={() => setOpen(null)} ariaLabel="功能详情"/>
    </section>
  );
}
