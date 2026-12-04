import Image from "next/image";
import Link from "next/link";
import { Menu } from "lucide-react";
import { BrandWordmark } from "@/components/brand/brand-wordmark";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { ThemeToggle } from "@/components/ui/theme-toggle";

const links = [
  { href: "#features", label: "体验示例" },
  { href: "#learning-how-to", label: "使用场景" },
  { href: "#smart-ui", label: "智能界面" },
  { href: "/docs", label: "文档" },
];

export function LandingNav({ signedIn, startHref, startLabel }: {
  signedIn: boolean;
  startHref: string;
  startLabel: string;
}) {
  return (
    <header className="sticky top-0 z-40 border-b border-[var(--color-border-light)] bg-[var(--color-bg)]">
      <nav className="relative mx-auto flex min-h-14 max-w-7xl items-center justify-between gap-2 px-4 sm:px-8">
        <Link href="/home" className="flex shrink-0 items-center gap-2 text-sm font-semibold">
          <Image src="/LumenLab.png" alt="" width={27} height={27} priority />
          <BrandWordmark />
        </Link>
        <div className="hidden items-center gap-1 md:flex">
          {links.map(({ href, label }) => (
            <a key={href} href={href} className="rounded-full px-3 py-2 text-sm text-[var(--color-text-secondary)] hover:bg-[var(--color-interaction-hover)]">{label}</a>
          ))}
        </div>
        <div className="flex shrink-0 items-center gap-1">
          <div className="hidden lg:block"><ThemeToggle /></div>
          {!signedIn && <Button asChild variant="ghost" className="hidden sm:inline-flex"><Link href="/login">登录</Link></Button>}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" className="size-10 rounded-full md:hidden" aria-label="页面菜单"><Menu size={19} /></Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-48 md:hidden">
              {links.map(({ href, label }) => (
                <DropdownMenuItem key={href} asChild><a href={href}>{label}</a></DropdownMenuItem>
              ))}
              {!signedIn && <DropdownMenuItem asChild className="sm:hidden"><Link href="/login">登录</Link></DropdownMenuItem>}
            </DropdownMenuContent>
          </DropdownMenu>
          <Button asChild className="h-9 rounded-full px-3 text-[13px] sm:px-4"><Link href={startHref}>{startLabel}</Link></Button>
        </div>
      </nav>
    </header>
  );
}
