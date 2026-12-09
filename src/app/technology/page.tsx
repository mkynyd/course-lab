import type { Metadata } from "next";
import Timeline1 from "@/components/blocks/timeline-1";
import { ArchitectureExplorer } from "@/components/landing/architecture-explorer";
import { LandingBackdrop } from "@/components/landing/landing-backdrop";
import layout from "@/components/landing/landing-frame.module.css";
import { LandingFooter } from "@/components/landing/landing-footer";
import { LandingNav } from "@/components/landing/landing-nav";
import { ModelRouting } from "@/components/landing/model-routing";
import { TechnologyInfrastructure } from "@/components/landing/technology-infrastructure";
import { auth } from "@/lib/auth";

export const metadata: Metadata = {
  title: "技术架构",
  description: "LumenLab 的对话、资料索引和成果导出架构。",
};

export default async function TechnologyPage() {
  const signedIn = Boolean((await auth())?.user?.id);
  return (
    <div data-public-surface className="relative isolate min-h-screen bg-[var(--color-bg)]">
      <LandingBackdrop grain />
      <LandingNav startHref={signedIn ? "/chat" : "/register"} startLabel={signedIn ? "进入工作台" : "免费开始"} />
      <main>
        <header className={`${layout.frame} pb-10 pt-12 sm:pb-14 sm:pt-20`}>
          <h1 className="text-[clamp(2.75rem,7vw,6rem)] font-semibold leading-none tracking-[-0.065em] text-[var(--color-text-primary)]">技术架构</h1>
          <p className="mt-5 max-w-2xl text-base leading-7 text-[var(--color-text-secondary)]">一条请求从输入到成果的完整路径：统一模型路由、范围化资料检索与可回查的证据。</p>
        </header>
        <div className={layout.frame}>
          <ArchitectureExplorer />
        </div>
        <Timeline1 />
        <ModelRouting />
        <section className={`${layout.frame} pb-16 sm:pb-24`}>
          <h2 className="text-3xl font-semibold tracking-tight text-[var(--color-text-primary)] sm:text-4xl">基础设施</h2>
          <TechnologyInfrastructure />
        </section>
      </main>
      <LandingFooter />
    </div>
  );
}