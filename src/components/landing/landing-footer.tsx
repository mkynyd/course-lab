"use client";

import layout from "./landing-frame.module.css";
import { useId, useRef } from "react";
import Link from "next/link";
import { ArrowUp, ArrowUpRight } from "lucide-react";
import { motion, useScroll, useTransform } from "motion/react";
import { BrandWordmark } from "@/components/brand/brand-wordmark";
import { usePrefersReducedMotion } from "./prefers-motion";

const groups = [
  { title: "工作台", links: [["实验示例", "/home#features"], ["学习与研究", "/home#learning-how-to"], ["交互图示", "/home#smart-ui"]] },
  { title: "使用指南", links: [["项目资料", "/docs/guides/files-and-rag"], ["深度研究", "/docs/guides/deep-research"], ["技术架构", "/technology"]] },
];

export function LandingFooter({ homeSection = false }: { homeSection?: boolean }) {
  const ref = useRef<HTMLElement>(null);
  const id = useId();
  const reduced = usePrefersReducedMotion();
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start end", "end end"] });
  const y = useTransform(scrollYProgress, [0, 1], [32, 0]);
  return (
    <footer ref={ref} data-home-section={homeSection ? "scroll" : undefined} className={`${layout.frame} pb-4 pt-8`}>
      <div className="overflow-hidden rounded-[1.75rem] bg-[color-mix(in_srgb,var(--color-panel)_87%,steelblue)] p-2">
        <div className="grid gap-7 rounded-[1.35rem] bg-[var(--color-panel)] p-6 sm:grid-cols-[1.4fr_1fr_1fr] sm:p-10">
          <div><Link href="/home" className="text-3xl"><BrandWordmark/></Link><p className="mt-2 text-sm text-[var(--color-text-secondary)]">课程资料、项目对话与研究成果</p></div>
          {groups.map(group => <div key={group.title}><h2 className="mb-2 text-xs text-[var(--color-text-secondary)]">{group.title}</h2>
            <ul>{group.links.map(([label,href]) => <li key={href}><Link href={href} className="inline-flex min-h-10 items-center gap-1 text-sm hover:text-[var(--color-accent)]">{label}<ArrowUpRight size={12}/></Link></li>)}</ul></div>)}
        </div>
        <div className="flex flex-wrap items-center justify-between gap-x-3 px-4 py-3 text-xs text-[var(--color-text-secondary)] sm:px-8">
          <span>© 2026 LumenLab</span>
          <div className="flex flex-wrap items-center gap-x-3">
            <Link href="/legal/privacy" className="inline-flex min-h-11 items-center hover:text-[var(--color-accent)]">隐私政策</Link>
            <Link href="/legal/terms" className="inline-flex min-h-11 items-center hover:text-[var(--color-accent)]">用户协议</Link>
            <button type="button" className="inline-flex min-h-11 items-center gap-1.5 px-2" onClick={() => window.scrollTo({top: 0, behavior: reduced ? "instant" : "smooth"})}>回到顶部 <ArrowUp size={14}/></button>
          </div>
        </div>
        <svg width="0" height="0" aria-hidden="true" className="absolute"><defs><filter id={id} x="-5%" y="-20%" width="110%" height="150%">
          <feDropShadow dx="0" dy="3" stdDeviation="2" floodColor="#294668" floodOpacity=".22"/>
          <feDropShadow dx="0" dy="-1.5" stdDeviation=".8" floodColor="#fff" floodOpacity=".75"/>
        </filter></defs></svg>
        <motion.div aria-hidden="true" style={reduced ? undefined : { y }} className="flex select-none justify-center overflow-hidden">
          <div style={{filter: `url(#${id})`}} className="text-[clamp(3.5rem,18.3vw,16rem)] leading-[1.05] text-[color-mix(in_srgb,var(--color-panel)_85%,steelblue)] [&_span]:text-inherit!"><BrandWordmark/></div>
        </motion.div>
      </div>
    </footer>
  );
}
