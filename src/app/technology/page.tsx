import type { Metadata } from "next";
import Link from "next/link";
import { ArrowUpRight, Database, GitBranch, ShieldCheck } from "lucide-react";
import Timeline1 from "@/components/blocks/timeline-1";
import { ArchitectureExplorer } from "@/components/landing/architecture-explorer";
import { LandingFooter } from "@/components/landing/landing-footer";
import { LandingNav } from "@/components/landing/landing-nav";
import { auth } from "@/lib/auth";

export const metadata: Metadata = {
  title: "技术架构",
  description: "LumenLab 的对话、资料索引和成果导出架构。",
};

const infrastructure = [
  { name: "数据与检索", icon: Database, description: "PostgreSQL 持久化项目、对话和成果，pgvector 支持语义检索，Redis 支持缓存与任务协调。", href: "/docs/guides/files-and-rag" },
  { name: "执行与恢复", icon: GitBranch, description: "多步骤 Agent 和深度研究任务记录计划、工具执行及进度；工作台可重新连接长任务。", href: "/docs/guides/agent-mode" },
  { name: "运行边界", icon: ShieldCheck, description: "Auth.js 管理会话，服务端检查资料归属。自定义图示在隔离 iframe 中渲染。", href: "/docs/guides/intelligent-ui" },
] as const;

export default async function TechnologyPage() {
  const signedIn = Boolean((await auth())?.user?.id);
  return (
    <div className="min-h-screen bg-[var(--color-bg)]">
      <LandingNav startHref={signedIn ? "/chat" : "/register"} startLabel={signedIn ? "进入工作台" : "免费开始"} />
      <main>
        <div className="bg-[radial-gradient(ellipse_at_50%_50%,var(--color-accent-soft),transparent_69%)] px-4 pb-14 pt-12 sm:px-8 sm:pb-20 sm:pt-20">
          <div className="mx-auto max-w-6xl">
            <h1 className="mb-6 text-[clamp(2.75rem,7vw,6rem)] font-semibold leading-none tracking-[-0.065em] text-[var(--color-text-primary)] sm:mb-9">技术架构</h1>
            <ArchitectureExplorer />
          </div>
        </div>
        <Timeline1 />
        <section className="mx-auto max-w-6xl px-4 py-12 sm:px-8 sm:py-20">
          <h2 className="text-3xl font-semibold tracking-tight text-[var(--color-text-primary)] sm:text-4xl">基础设施</h2>
          <div className="mt-5 grid gap-3 sm:grid-cols-3">
            {infrastructure.map(({name,icon:Icon,description,href}) => (
              <Link key={name} href={href} className="group rounded-[24px] bg-[var(--color-panel)] p-5 transition-colors hover:bg-[var(--color-interaction-hover)] sm:p-6">
                <div className="flex items-center justify-between text-[var(--color-accent)]"><Icon size={21} /><ArrowUpRight size={17} className="transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" /></div>
                <h3 className="mt-4 font-semibold text-[var(--color-text-primary)]">{name}</h3>
                <p className="mt-1.5 text-sm leading-6 text-[var(--color-text-secondary)]">{description}</p>
              </Link>
            ))}
          </div>
        </section>
      </main>
      <LandingFooter />
    </div>
  );
}
