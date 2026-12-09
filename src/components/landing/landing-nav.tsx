import { BrandMark } from "@/components/brand/brand-mark";
import Link from "next/link";
import { BrandWordmark } from "@/components/brand/brand-wordmark";
import { Button } from "@/components/ui/button";
import { ProgressiveBlur } from "@/components/ui/progressive-blur";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import { cn } from "@/lib/utils";
import styles from "./landing-nav.module.css";

export function LandingNav({ startHref, startLabel, frameClassName = "mx-auto w-full max-w-7xl px-3 sm:px-8" }: { startHref: string; startLabel: string; frameClassName?: string }) {
  return (
    <header className="pointer-events-none sticky top-3 z-40 pt-3">
      <ProgressiveBlur direction="top" className="absolute inset-x-0 -top-3 h-[5.75rem] w-full" />
      <nav aria-label="主导航" className={cn("relative flex items-center justify-between gap-1 sm:gap-3", frameClassName)}>
        <Link href="/home" aria-label="LumenLab 首页" className={cn(styles.glass, "pointer-events-auto flex h-[42px] min-w-[42px] max-sm:min-h-0! shrink-0 items-center justify-center gap-2 rounded-full px-2.5 text-sm font-semibold min-[380px]:px-3.5 sm:h-13 sm:px-4")}>
          <BrandMark size={24} />
          <span className="hidden min-[380px]:inline"><BrandWordmark /></span>
        </Link>
        <div className={cn(styles.glass, "pointer-events-auto flex h-[42px] items-center gap-0.5 rounded-full p-0.5 sm:h-13 sm:gap-1.5 sm:px-1.5")}>
          <ThemeToggle compact className="size-9 min-h-0! min-w-0! sm:hidden" />
          <ThemeToggle className="hidden bg-transparent sm:flex" />
          <Button asChild variant="ghost" className="h-9 rounded-full px-2 text-xs font-medium max-sm:min-h-0! sm:h-9 sm:px-3.5 sm:text-sm">
            <Link href="/technology">技术架构</Link>
          </Button>
          <Button asChild variant="ghost" className="h-9 rounded-full px-2 text-xs font-medium max-sm:min-h-0! sm:h-9 sm:px-3.5 sm:text-sm">
            <Link href="/docs">文档</Link>
          </Button>
          <Button asChild className="h-9 rounded-full px-2 text-xs max-sm:min-h-0! sm:h-9 sm:px-3.5 sm:text-sm">
            <Link href={startHref}>{startLabel}</Link>
          </Button>
        </div>
      </nav>
    </header>
  );
}
