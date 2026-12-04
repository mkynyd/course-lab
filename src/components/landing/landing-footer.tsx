import Link from "next/link";
import { BrandWordmark } from "@/components/brand/brand-wordmark";

export function LandingFooter() {
  return (
    <footer className="border-t border-[var(--color-border-light)]">
      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-8">
        <div className="flex flex-wrap items-center justify-between gap-3 text-sm text-[var(--color-text-secondary)]">
          <Link href="/home"><BrandWordmark /></Link>
          <div className="flex gap-4">
            <Link href="/technology">技术架构</Link>
            <Link href="/docs">文档</Link>
            <span>© 2026 LumenLab</span>
          </div>
        </div>
      </div>
    </footer>
  );
}
