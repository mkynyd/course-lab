import Link from "next/link";
import { ArrowRight, ArrowUpRight, ListTree, MessageSquare, Plug, Workflow } from "lucide-react";
import { projectEntry } from "@/lib/auth/project-entry";
import { Button } from "@/components/ui/button";
import { HeroSection } from "./hero-section";
import { LandingBackdrop } from "./landing-backdrop";
import { LandingFooter } from "./landing-footer";
import { LandingNav } from "./landing-nav";
import { ScenarioStack } from "./scenario-stack";
import { Reveal } from "./reveal";
import styles from "./architecture-preview.module.css";

const pipeline = [
  { title: "聊天输入", tag: "React / Next.js", icon: MessageSquare },
  { title: "任务路由", tag: "Model Registry", icon: Workflow },
  { title: "Agent 执行", tag: "Responses API", icon: Plug },
  { title: "响应回放", tag: "SSE / PostgreSQL", icon: ListTree },
] as const;

export function LandingSurface({ signedIn }: { signedIn: boolean }) {
  const startHref = signedIn ? "/chat" : "/register";
  const startLabel = signedIn ? "进入工作台" : "免费开始";
  const projectHref = signedIn ? projectEntry.target : projectEntry.registration;

  return (
    <div data-public-surface className="relative isolate min-h-screen bg-[var(--color-bg)]">
      <LandingBackdrop grain />
      <LandingNav startHref={startHref} startLabel={startLabel} />
      <main>
        <HeroSection signedIn={signedIn} />
        <ScenarioStack signedIn={signedIn} />
        <section id="technology" className={styles.section}>
          <div className="mx-auto grid max-w-7xl gap-8 px-4 sm:px-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] lg:items-center">
            <div>
              <h2 className="text-2xl font-semibold tracking-tight text-[var(--color-text-primary)]">技术架构</h2>
              <p className="mt-3 max-w-md text-base leading-7 text-[var(--color-text-primary)]">统一模型路由、范围化资料检索与可回查证据：一条请求从输入到成果的完整路径。</p>
              <Button asChild className="mt-5 h-11 w-fit rounded-full px-5">
                <Link href="/technology">查看技术架构 <ArrowUpRight size={16} /></Link>
              </Button>
            </div>
            <Link href="/technology" aria-label="查看技术架构" className="group block min-w-0">
              <ol className="grid grid-cols-2 gap-2 sm:flex sm:items-stretch sm:gap-1.5">
                {pipeline.map(({ title, tag, icon: Icon }, index) => (
                  <li key={title} className="contents sm:flex sm:flex-1 sm:items-center sm:gap-1.5">
                    <div className="h-full min-w-0 flex-1 rounded-2xl bg-[var(--color-panel)] px-3 py-4 shadow-sm">
                      <Icon size={20} className="block text-[var(--color-accent)]" />
                      <span className="mt-2 block text-base font-semibold text-[var(--color-text-primary)]">{title}</span>
                      <span className="mt-1 block text-[13px] leading-5 text-[var(--color-text-secondary)]">{tag}</span>
                    </div>
                    {index < pipeline.length - 1 && <ArrowRight size={16} className="hidden shrink-0 text-[var(--color-text-primary)] sm:block" />}
                  </li>
                ))}
              </ol>
              <p className="mt-4 flex items-center gap-1 text-sm font-medium leading-6 text-[var(--color-text-primary)]">一次对话 · 一份资料 · 一份成果，三条路径可交互展开 <ArrowUpRight size={15} className="shrink-0 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" /></p>
            </Link>
          </div>
        </section>
        <section id="how-to" className="scroll-mt-20">
          <Reveal className="mx-auto flex max-w-7xl flex-col gap-6 px-4 py-10 sm:px-8 lg:flex-row lg:items-center lg:justify-between lg:py-12">
            <div className="max-w-xl">
              <h2 className="text-2xl font-semibold tracking-tight text-[var(--color-text-primary)]">新建项目</h2>
              <p className="mt-2 text-sm leading-6 text-[var(--color-text-secondary)]">为每门课建立独立项目，资料、对话与成果保存在一起，回答中的引用可定位到对应来源。</p>
            </div>
            <Button asChild className="h-11 w-fit shrink-0 rounded-full px-5">
              <Link href={projectHref}>用自己的资料开始 <ArrowUpRight size={16} /></Link>
            </Button>
          </Reveal>
        </section>
      </main>
      <LandingFooter />
    </div>
  );
}
