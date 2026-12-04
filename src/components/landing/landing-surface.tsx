import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { projectEntry } from "@/lib/auth/project-entry";
import { Button } from "@/components/ui/button";
import { HeroSection } from "./hero-section";
import { LandingBackdrop } from "./landing-backdrop";
import { LandingFooter } from "./landing-footer";
import { LandingNav } from "./landing-nav";
import { ScenarioStack } from "./scenario-stack";
import { SmartUiSection } from "./smart-ui-section";

export function LandingSurface({ signedIn }: { signedIn: boolean }) {
  const startHref = signedIn ? "/chat" : "/register";
  const startLabel = signedIn ? "进入工作台" : "免费开始";
  const projectHref = signedIn ? projectEntry.target : projectEntry.registration;

  return (
    <div className="relative isolate min-h-screen bg-[var(--color-bg)]">
      <LandingBackdrop />
      <LandingNav startHref={startHref} startLabel={startLabel} />
      <main>
        <HeroSection signedIn={signedIn} />
        <ScenarioStack signedIn={signedIn} />
        <SmartUiSection />
        <section id="how-to" className="scroll-mt-20 border-y border-[var(--color-border-light)]">
          <div className="mx-auto flex max-w-7xl flex-col gap-6 px-4 py-10 sm:px-8 lg:flex-row lg:items-center lg:justify-between lg:py-12">
            <div>
              <h2 className="text-2xl font-semibold tracking-tight text-[var(--color-text-primary)]">新建项目</h2>
            </div>
            <Button asChild className="h-11 w-fit shrink-0 rounded-full px-5">
              <Link href={projectHref}>用自己的资料开始 <ArrowUpRight size={16} /></Link>
            </Button>
          </div>
        </section>
      </main>
      <LandingFooter />
    </div>
  );
}
