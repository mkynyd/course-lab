import layout from "./landing-frame.module.css";
import Link from "next/link";
import { ArrowRight, ArrowUpRight, ListTree, MessageSquare, Plug, Workflow } from "lucide-react";
import { projectEntry } from "@/lib/auth/project-entry";
import { Button } from "@/components/ui/button";
import { HeroSection } from "./hero-section";
import { LandingBackdrop } from "./landing-backdrop";
import { LandingFooter } from "./landing-footer";
import { LandingNav } from "./landing-nav";
import { ScenarioStack } from "./scenario-stack";
import { LandingSections } from "./reveal";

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
    <LandingSections>
      <LandingBackdrop grain />
      <LandingNav frameClassName={layout.frame} startHref={startHref} startLabel={startLabel} />
      <main>
        <HeroSection signedIn={signedIn} />
        <ScenarioStack signedIn={signedIn} />
        <section data-home-section="scroll" id="technology" className="scroll-mt-20 py-12 sm:py-16">
          <div className={`${layout.frame} grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] lg:items-center`}>
            <div>
              <h2 className="text-2xl font-semibold tracking-tight text-[var(--color-text-primary)]">技术架构</h2>
              <p className="mt-3 max-w-md text-base leading-7 text-[var(--color-text-primary)]">统一模型路由、范围化资料检索与可回查证据：一条请求从输入到成果的完整路径。</p>
              <Button asChild className="mt-5 h-11 w-fit rounded-full px-5">
                <Link href="/technology">查看技术架构 <ArrowUpRight size={16} /></Link>
              </Button>
            </div>
            <Link href="/technology" aria-label="查看技术架构" className="group block min-w-0 rounded-3xl bg-[var(--color-panel)] p-5 shadow-(--shadow-lift) sm:p-7">
              <ol className="grid grid-cols-2 gap-x-3 gap-y-5 sm:flex sm:items-stretch sm:gap-2">
                {pipeline.map(({ title, tag, icon: Icon }, index) => (
                  <li key={title} className="min-w-0 sm:flex sm:flex-1 sm:items-center sm:gap-2">
                    <div className="h-full min-w-0 flex-1">
                      <Icon size={20} className="block text-[var(--color-accent)]" />
                      <span className="mt-2 block text-base font-semibold text-[var(--color-text-primary)]">{title}</span>
                      <span className="mt-1 block text-[13px] leading-5 text-[var(--color-text-secondary)]">{tag}</span>
                    </div>
                    {index < pipeline.length - 1 && <ArrowRight size={16} className="hidden shrink-0 text-[var(--color-text-primary)] sm:block" />}
                  </li>
                ))}
              </ol>
              <p className="mt-6 flex items-center gap-1 text-sm font-medium leading-6 text-[var(--color-text-primary)]">一次对话 · 一份资料 · 一份成果，三条路径可交互展开 <ArrowUpRight size={15} className="shrink-0 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" /></p>
            </Link>
          </div>
        </section>
        <section data-home-section="scroll" id="how-to" className="scroll-mt-20">
          <div className={`${layout.frame} flex flex-col gap-6 py-10 lg:flex-row lg:items-center lg:justify-between lg:py-12`}>
            <div className="max-w-xl">
              <h2 className="text-2xl font-semibold tracking-tight text-[var(--color-text-primary)]">新建项目</h2>
              <p className="mt-2 text-sm leading-6 text-[var(--color-text-secondary)]">为每门课建立独立项目，资料、对话与成果保存在一起，回答中的引用可定位到对应来源。</p>
            </div>
            <Button asChild className="h-11 w-fit shrink-0 rounded-full px-5">
              <Link href={projectHref}>用自己的资料开始 <ArrowUpRight size={16} /></Link>
            </Button>
          </div>
        </section>
      </main>
      <LandingFooter homeSection />
    </LandingSections>
  );
}
