import Image from "next/image";
import Link from "next/link";
import { BrandWordmark } from "@/components/brand/brand-wordmark";
import { Button } from "@/components/ui/button";
import { ProgressiveBlur } from "@/components/ui/progressive-blur";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import { cn } from "@/lib/utils";
import styles from "./landing-nav.module.css";

export function LandingNav({ startHref, startLabel }: { startHref: string; startLabel: string }) {
  return (
    <header className="pointer-events-none sticky top-3 z-40 mx-auto w-full max-w-7xl px-3 pt-3 sm:px-8">
      <ProgressiveBlur direction="top" className="absolute -top-3 left-1/2 h-[5.75rem] w-screen -translate-x-1/2" />
      <nav className="relative flex items-center justify-between gap-3">
        <Link href="/home" aria-label="LumenLab 首页" className={cn(styles.glass, "pointer-events-auto flex h-12 min-w-12 shrink-0 items-center justify-center gap-2 rounded-full px-2.5 text-sm font-semibold min-[380px]:px-3.5 sm:h-13 sm:px-4")}>
          <Image src="/LumenLab.png" alt="" width={24} height={24} priority />
          <span className="hidden min-[380px]:inline"><BrandWordmark /></span>
        </Link>
        <div className={cn(styles.glass, "pointer-events-auto flex h-12 items-center gap-0.5 rounded-full p-0.5 sm:h-13 sm:gap-1.5 sm:px-1.5")}>
          <ThemeToggle compact className="sm:hidden" />
          <ThemeToggle className="hidden bg-transparent sm:flex" />
          <Button asChild variant="ghost" className="h-8 rounded-full px-2.5 text-xs font-medium sm:h-9 sm:px-3.5 sm:text-sm">
            <Link href="/docs">文档</Link>
          </Button>
          <Button asChild className="h-8 rounded-full px-2.5 text-xs sm:h-9 sm:px-3.5 sm:text-sm">
            <Link href={startHref}>{startLabel}</Link>
          </Button>
        </div>
      </nav>
    </header>
  );
}
