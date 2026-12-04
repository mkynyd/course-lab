"use client";

import { useRef } from "react";
import Link from "next/link";
import { ArrowUpRight, BookOpen, FileOutput, Search } from "lucide-react";
import { motion, useScroll, useTransform, type MotionStyle, type MotionValue } from "motion/react";
import { usePrefersReducedMotion } from "./prefers-motion";

const scenarios = [
  {
    title: "错题复习", icon: BookOpen, href: "/learning", guide: "/docs/user-guide",
    example: "计算机网络 · 错题本", rows: [["TCP 三次握手", "待复习"], ["滑动窗口与拥塞控制", "已掌握"], ["IP 数据报分片", "待复习"]],
  },
  {
    title: "深度研究", icon: Search, href: "/research", guide: "/docs/guides/deep-research",
    example: "校园建筑如何降低用电峰值？", rows: [["分时用电与负荷转移", "研究问题"], ["建筑群用电监测数据", "证据"], ["调峰策略与适用条件", "报告提纲"]],
  },
  {
    title: "文档转换", icon: FileOutput, href: "/tools", guide: "/docs/guides/artifacts",
    example: "操作系统讲义.pdf", rows: [["提取标题与段落", "文本"], ["解析页表与地址换算", "公式"], ["嵌入进程状态转换图", "图片"]],
  },
] as const;

export function ScenarioStack({ signedIn }: { signedIn: boolean }) {
  const list = useRef<HTMLOListElement>(null);
  const reduceMotion = usePrefersReducedMotion();
  const { scrollYProgress } = useScroll({ target: list, offset: ["start 75%", "end 35%"] });

  return (
    <section id="learning-how-to" className="mx-auto max-w-7xl scroll-mt-20 px-4 py-14 sm:px-8 sm:py-20">
      <h2 className="text-3xl font-semibold tracking-tight text-[var(--color-text-primary)] sm:text-4xl">学习、研究与文档</h2>
      <ol ref={list} className="mt-7 grid gap-4 lg:gap-7">
        {scenarios.map((item, index) => (
          <li key={item.href} className={reduceMotion ? "" : "lg:[@media(min-height:700px)]:sticky lg:[@media(min-height:700px)]:top-[var(--landing-card-top)]"} style={{ "--landing-card-top": `${90 + index * 20}px` } as React.CSSProperties}>
            <ScenarioCard item={item} index={index} progress={scrollYProgress} signedIn={signedIn} />
          </li>
        ))}
      </ol>
    </section>
  );
}

function ScenarioCard({ item, index, progress, signedIn }: {
  item: typeof scenarios[number];
  index: number;
  progress: MotionValue<number>;
  signedIn: boolean;
}) {
  const scale = useTransform(progress, [0.35 + index * 0.2, 0.75 + index * 0.1], [1, 1 - (scenarios.length - 1 - index) * 0.035]);
  const Icon = item.icon;

  return (
    <motion.article
      style={{ "--landing-card-scale": scale } as MotionStyle}
      className="grid origin-top items-center gap-4 rounded-[24px] bg-[var(--color-panel)] p-3 ring-1 ring-[var(--color-border-light)] sm:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] sm:gap-8 sm:p-5 lg:min-h-[18rem] lg:rounded-[32px] lg:p-6 lg:motion-safe:[@media(min-height:700px)]:scale-[var(--landing-card-scale)]"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 px-2 pt-2 sm:block sm:px-5 sm:pt-0">
        <h3 className="flex items-center gap-3 text-xl font-semibold text-[var(--color-text-primary)] sm:text-3xl">
          <Icon size={22} strokeWidth={1.7} className="text-[var(--color-accent)]" /> {item.title}
        </h3>
        <Link href={signedIn ? item.href : item.guide} className="inline-flex items-center gap-1.5 text-sm text-[var(--color-accent)] sm:ml-9 sm:mt-4">
          {signedIn ? "打开" : "查看用法"} <ArrowUpRight size={16} />
        </Link>
      </div>
      <div className="min-w-0 rounded-[18px] bg-[var(--color-surface)] p-4 sm:p-6 lg:rounded-[22px]">
        <p className="font-semibold text-[var(--color-text-primary)]">{item.example}</p>
        <ul className="mt-3 text-sm text-[var(--color-text-secondary)]">
          {item.rows.map(([label, kind]) => (
            <li key={label} className="flex items-center justify-between gap-3 border-t border-[var(--color-border-light)] py-2.5">
              <span>{label}</span><span className="shrink-0 text-xs">{kind}</span>
            </li>
          ))}
        </ul>
      </div>
    </motion.article>
  );
}
