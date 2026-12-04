import Link from "next/link";
import { ArrowUpRight, BookOpen, FileOutput, Search } from "lucide-react";
import { projectEntry } from "@/lib/auth/project-entry";
import { Button } from "@/components/ui/button";
import { HeroSection } from "./hero-section";
import { LandingFooter } from "./landing-footer";
import { LandingNav } from "./landing-nav";
import { SmartUiSection } from "./smart-ui-section";

const scenarios = [
  { title: "错题复习", description: "收录试卷里的错题，查看解析，再安排下一次复习。", icon: BookOpen, href: "/learning", guide: "/docs/user-guide" },
  { title: "深度研究", description: "从一个问题出发，按来源核对证据，形成研究报告。", icon: Search, href: "/research", guide: "/docs/guides/deep-research" },
  { title: "文档转换", description: "将课件解析成可编辑的 Markdown，保留标题、公式和图片。", icon: FileOutput, href: "/tools", guide: "/docs/guides/artifacts" },
] as const;

export function LandingSurface({ signedIn }: { signedIn: boolean }) {
  const startHref = signedIn ? "/chat" : "/register";
  const startLabel = signedIn ? "进入工作台" : "免费开始";
  const projectHref = signedIn ? projectEntry.target : projectEntry.registration;

  return (
    <div className="min-h-screen bg-[var(--color-bg)]">
      <LandingNav signedIn={signedIn} startHref={startHref} startLabel={startLabel} />
      <main>
        <HeroSection startHref={startHref} startLabel={startLabel} signedIn={signedIn} />
        <section id="how-to" className="scroll-mt-20 border-y border-[var(--color-border-light)]">
          <div className="mx-auto flex max-w-7xl flex-col gap-6 px-4 py-10 sm:px-8 lg:flex-row lg:items-center lg:justify-between lg:py-12">
            <div>
              <h2 className="text-2xl font-semibold tracking-tight text-[var(--color-text-primary)]">从你正在学的一门课开始</h2>
              <p className="mt-2 text-sm leading-7 text-[var(--color-text-secondary)]">创建课程项目，上传讲义或实验数据，再选定资料提问。</p>
            </div>
            <Button asChild className="h-11 w-fit shrink-0 rounded-full px-5">
              <Link href={projectHref}>用自己的资料开始 <ArrowUpRight size={16} /></Link>
            </Button>
          </div>
        </section>
        <SmartUiSection />
        <section id="learning-how-to" className="mx-auto max-w-7xl scroll-mt-20 px-4 py-14 sm:px-8 sm:py-20">
          <h2 className="text-3xl font-semibold tracking-tight text-[var(--color-text-primary)]">课上和课后的其他任务</h2>
          <div className="mt-7 grid gap-3 sm:grid-cols-3">
            {scenarios.map(({ title, description, icon: Icon, href, guide }) => (
              <Link
                key={href}
                href={signedIn ? href : guide}
                className="group min-w-0 rounded-2xl bg-[var(--color-panel)] p-5 transition-colors hover:bg-[var(--color-interaction-hover)] sm:p-6"
              >
                <div className="flex items-center justify-between gap-3 text-[var(--color-accent)]">
                  <Icon size={19} strokeWidth={1.7} />
                  <ArrowUpRight size={16} />
                </div>
                <h3 className="mt-4 text-lg font-semibold text-[var(--color-text-primary)]">{title}</h3>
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
