import Link from "next/link";
import { ArrowRight, ArrowUpRight, ListTree, MessageSquare, Plug, Workflow } from "lucide-react";
import { projectEntry } from "@/lib/auth/project-entry";
import { Button } from "@/components/ui/button";
import { HeroSection } from "./hero-section";
import { LandingBackdrop } from "./landing-backdrop";
import { LandingFooter } from "./landing-footer";
import { LandingNav } from "./landing-nav";
import { ScenarioStack } from "./scenario-stack";
import { SmartUiSection } from "./smart-ui-section";
import { Reveal } from "./reveal";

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
    <div className="relative isolate min-h-screen bg-[var(--color-bg)]">
      <LandingBackdrop sequence />
      <LandingNav startHref={startHref} startLabel={startLabel} />
      <main>
        <HeroSection signedIn={signedIn} />
        <ScenarioStack signedIn={signedIn} />
        <Reveal>
          <SmartUiSection />
        </Reveal>
        <Reveal>
          <section id="technology" className="mx-auto max-w-7xl px-4 py-12 sm:px-8 sm:py-16">
            <div className="grid gap-8 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:items-center">
              <div>
                <h2 className="text-2xl font-semibold tracking-tight text-[var(--color-text-primary)]">技术架构</h2>
                <p className="mt-2 max-w-md text-sm leading-6 text-[var(--color-text-secondary)]">统一模型路由、范围化资料检索与可回查证据：一条请求从输入到成果的完整路径。</p>
                <Button asChild className="mt-5 h-11 w-fit rounded-full px-5">
                  <Link href="/technology">查看技术架构 <ArrowUpRight size={16} /></Link>
                </Button>
              </div>
              <Link href="/technology" aria-label="查看技术架构" className="group rounded-[26px] bg-[var(--color-panel)] p-4 shadow-[0_0_0_0.5px_rgb(15_23_42/0.03),0_1px_2px_rgb(15_23_42/0.04),0_3px_8px_rgb(15_23_42/0.05),0_10px_24px_rgb(15_23_42/0.06),0_24px_48px_rgb(15_23_42/0.05)] sm:p-6 dark:shadow-[0_0_0_0.5px_rgb(255_255_255/0.04),0_1px_2px_rgb(0_0_0/0.24),0_3px_8px_rgb(0_0_0/0.22),0_10px_24px_rgb(0_0_0/0.2),0_24px_48px_rgb(0_0_0/0.18),inset_0_1px_0_rgb(255_255_255/0.06)]">
                <ol className="grid grid-cols-2 gap-2 sm:flex sm:items-stretch sm:gap-1.5">
                  {pipeline.map(({ title, tag, icon: Icon }, index) => (
                    <li key={title} className="contents sm:flex sm:flex-1 sm:items-center sm:gap-1.5">
                      <div className="min-w-0 flex-1 rounded-2xl bg-[var(--color-interaction-hover)] px-3 py-2.5">
                        <Icon size={16} className="block text-[var(--color-accent)]" />
                        <span className="mt-1.5 block truncate text-sm font-semibold text-[var(--color-text-primary)]">{title}</span>
                        <span className="block truncate font-mono text-[10px] text-[var(--color-text-tertiary)]">{tag}</span>
                      </div>
                      {index < pipeline.length - 1 && <ArrowRight size={14} className="hidden shrink-0 text-[var(--color-text-tertiary)] sm:block" />}
                    </li>
                  ))}
                </ol>
                <p className="mt-3 flex items-center gap-1 text-xs text-[var(--color-text-tertiary)]">一次对话 · 一份资料 · 一份成果，三条路径可交互展开 <ArrowUpRight size={12} className="transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" /></p>
              </Link>
            </div>
          </section>
        </Reveal>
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
