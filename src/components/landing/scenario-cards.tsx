import { ArrowDown } from "lucide-react";
import { FeatureModalCards } from "./feature-details";

export function ScenarioCards({ signedIn }: { signedIn: boolean }) {
  return (
    <section id="learning-how-to" className="scroll-mt-20 border-b border-[var(--color-border-light)] px-4 py-12 sm:px-8 sm:py-16">
      <div className="mx-auto max-w-6xl">
        <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
          <h2 className="text-3xl font-semibold tracking-tight text-[var(--color-text-primary)] sm:text-4xl">学习、研究与文档</h2>
          <a href="#smart-ui" className="inline-flex items-center gap-1.5 text-sm text-[var(--color-accent)] transition-colors hover:text-[var(--color-accent-hover)]">
            体验交互图示 <ArrowDown size={15} />
          </a>
        </div>
        <FeatureModalCards
          features={["learning", "research", "conversion"]}
          signedIn={signedIn}
          className="mt-6 sm:mt-8"
        />
      </div>
    </section>
  );
}