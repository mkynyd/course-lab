import Link from "next/link";
import { ArrowDown, ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ProjectSample } from "./demos/project-sample";

export function HeroSection({ startHref, startLabel, signedIn }: {
  startHref: string;
  startLabel: string;
  signedIn: boolean;
}) {
  return (
    <section className="relative isolate overflow-hidden">
      <div className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_83%_24%,var(--color-accent-soft),transparent_63%)] opacity-70" />
      <div className="mx-auto grid max-w-7xl items-center gap-8 px-4 pb-12 pt-10 sm:gap-10 sm:px-8 sm:pb-20 sm:pt-16 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-12 lg:py-24">
        <div className="min-w-0">
          <h1 className="text-[clamp(2rem,4.2vw,3.75rem)] font-semibold leading-[1.12] tracking-[-0.055em] text-[var(--color-text-primary)]">
            <span className="block">用课程资料提问，</span>
            <span className="block">把结果留在项目里</span>
          </h1>
          <p className="mt-4 max-w-[28rem] text-[15px] leading-7 text-[var(--color-text-secondary)] sm:mt-6 sm:text-base">
            上传讲义和实验数据，核对回答依据，保存成复习提纲。
          </p>
          <div className="mt-5 flex flex-wrap gap-2 sm:mt-8">
            <Button asChild className="h-11 rounded-full px-5">
              <Link href={startHref}>{startLabel} <ArrowRight size={16} /></Link>
            </Button>
            <Button asChild variant="ghost" className="h-11 rounded-full px-4">
              <a href="#features">体验示例 <ArrowDown size={15} /></a>
            </Button>
          </div>
          {!signedIn && <p className="mt-3 text-xs text-[var(--color-text-secondary)]">Alpha 阶段免费 · 邮箱或手机号注册</p>}
        </div>
        <div id="features" className="min-w-0 scroll-mt-20">
          <ProjectSample />
        </div>
      </div>
    </section>
  );
}
