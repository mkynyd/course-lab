"use client";

import Image from "next/image";
import Link from "next/link";
import { motion, useScroll } from "motion/react";
import { usePrefersReducedMotion } from "./prefers-motion";
import { Menu } from "lucide-react";
import { BrandWordmark } from "@/components/brand/brand-wordmark";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { ThemeToggle } from "@/components/ui/theme-toggle";

const destinations = [
  ["实验示例", "/home#features"], ["应用场景", "/home#learning-how-to"],
  ["技术架构", "/technology"], ["文档", "/docs"],
];

export function LandingNav({ startHref, startLabel }: { startHref: string; startLabel: string }) {
  const { scrollYProgress } = useScroll();
  const reduced = usePrefersReducedMotion();
  const guest = startHref === "/register";
  return (
    <header className="sticky top-0 z-40 bg-[var(--color-bg)]/90 backdrop-blur-md">
      <nav aria-label="主导航" className="mx-auto flex max-w-[86rem] items-center justify-between gap-2 px-3 py-2 sm:px-8 sm:py-3">
        <Link href="/home" aria-label="LumenLab 首页" className="flex shrink-0 items-center gap-2 text-[1.15rem] sm:text-xl">
          <Image src="/LumenLab.png" alt="" width={28} height={28} priority/><BrandWordmark/>
        </Link>
        <div className="hidden items-center gap-1 lg:flex">
          {destinations.map(([label, href]) => <Button key={href} asChild variant="ghost" className="rounded-full"><Link href={href}>{label}</Link></Button>)}
        </div>
        <div className="flex items-center gap-1 sm:gap-2">
          <ThemeToggle compact/>
          {guest && <Button asChild variant="ghost" className="hidden rounded-full sm:inline-flex"><Link href="/login">登录</Link></Button>}
          <Button asChild className="rounded-full px-3 sm:px-5"><Link href={startHref}>{startLabel}</Link></Button>
          <div className="lg:hidden">
            <DropdownMenu>
              <DropdownMenuTrigger asChild><Button variant="ghost" size="icon" aria-label="导航菜单"><Menu size={20}/></Button></DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-48">
                {destinations.map(([label, href]) => <DropdownMenuItem key={href} asChild><Link href={href}>{label}</Link></DropdownMenuItem>)}
                {guest && <DropdownMenuItem asChild><Link href="/login">登录</Link></DropdownMenuItem>}
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
      </nav>
      {!reduced && <motion.div aria-hidden="true" style={{ scaleX: scrollYProgress }} className="absolute inset-x-0 bottom-0 h-0.5 origin-left bg-[var(--color-accent)]/55"/>}
    </header>
  );
}
