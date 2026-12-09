"use client";

import { useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { ChevronUp, ExternalLink, Link2 } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";

export interface CitationSource {
  id: string;
  title: string;
  domain: string;
  href?: string;
  sameTab?: boolean;
  icon?: ReactNode;
}

interface CitationRowProps {
  sources: CitationSource[];
  maxIcons?: number;
  previewCount?: number;
}

function Favicon({ source }: { source: CitationSource }) {
  return (
    <span aria-hidden className="grid size-5 shrink-0 place-items-center rounded-full bg-popover text-[11px] font-medium text-text-secondary">
      {source.icon ?? source.domain.charAt(0).toUpperCase()}
    </span>
  );
}

const sourceFocus = "focus-visible:bg-[var(--color-interaction-hover)] focus-visible:text-text-primary focus-visible:outline-none";

export function CitationRow({ sources, maxIcons = 4, previewCount = 4 }: CitationRowProps) {
  const [showAll, setShowAll] = useState(false);
  const openWithArrow = useRef(false);
  const panel = useRef<HTMLDivElement>(null);
  const visible = showAll ? sources : sources.slice(0, previewCount);
  const countLabel = `${sources.length} 个来源`;

  function navigate(event: KeyboardEvent) {
    if (!["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)) return;
    const items = Array.from(panel.current?.querySelectorAll<HTMLElement>("[data-source]") ?? []);
    if (!items.length) return;
    event.preventDefault();
    const current = items.indexOf(document.activeElement as HTMLElement);
    const next = {
      Home: 0,
      End: items.length - 1,
      ArrowDown: Math.min(items.length - 1, current + 1),
      ArrowUp: Math.max(0, current - 1),
    }[event.key];
    if (next !== undefined) items[next]?.focus();
  }

  if (sources.length === 0) return null;

  return (
    <Popover onOpenChange={(open) => { if (!open) setShowAll(false); }}>
      <PopoverTrigger asChild>
        <button
          type="button"
          aria-label={countLabel}
          onKeyDown={(event) => {
            if (event.key !== "ArrowUp" && event.key !== "ArrowDown") return;
            if (event.currentTarget.getAttribute("aria-expanded") === "true") return;
            event.preventDefault();
            openWithArrow.current = true;
            event.currentTarget.click();
          }}
          className={`group inline-flex min-h-10 min-w-10 items-center justify-center gap-0.5 rounded-full px-1.5 md:gap-1.5 md:px-2 text-xs font-medium text-text-secondary hover:bg-[var(--color-interaction-hover)] hover:text-text-primary aria-expanded:bg-[var(--color-interaction-hover)] ${sourceFocus}`}
        >
          <span aria-hidden className="hidden items-center -space-x-1 md:flex">
            {sources.slice(0, maxIcons).map((source) => <Favicon key={source.id} source={source} />)}
          </span>
          <Link2 size={17} aria-hidden className="md:hidden" />
          <span className="hidden md:inline">{countLabel}</span>
          <ChevronUp size={14} aria-hidden className="group-aria-expanded:rotate-180 motion-safe:transition-transform" />
        </button>
      </PopoverTrigger>
      <PopoverContent
        aria-label={countLabel}
        ref={panel}
        align="start"
        side="top"
        sideOffset={6}
        collisionPadding={12}
        onKeyDown={navigate}
        onOpenAutoFocus={(event) => {
          if (!openWithArrow.current) return;
          openWithArrow.current = false;
          const first = panel.current?.querySelector<HTMLElement>("[data-source]");
          if (first) {
            event.preventDefault();
            first.focus();
          }
        }}
        className="max-h-[var(--radix-popover-content-available-height)] w-[min(22rem,var(--radix-popover-content-available-width))] overflow-y-auto overscroll-contain rounded-xl border-0 bg-popover p-2 shadow-lg! motion-reduce:animate-none"
      >
        <ul className="flex flex-col">
          {visible.map((source) => {
            const details = (
              <>
                <Favicon source={source} />
                <span className="min-w-0 flex-1">
                  <span className="block break-words text-sm font-medium text-text-primary">{source.title}</span>
                  <span className="block truncate text-xs text-text-secondary">{source.domain}</span>
                </span>
                {source.href && <ExternalLink size={14} className="shrink-0 text-text-secondary" aria-hidden />}
              </>
            );
            const row = "flex min-h-11 items-center gap-2.5 rounded-md px-2 py-1.5";
            return (
              <li key={source.id}>
                {source.href ? (
                  <a data-source href={source.href} target={source.sameTab ? undefined : "_blank"} rel="noreferrer" className={`${row} hover:bg-[var(--color-interaction-hover)] ${sourceFocus}`}>
                    {details}
                  </a>
                ) : (
                  <div data-source tabIndex={-1} className={`${row} ${sourceFocus}`}>{details}</div>
                )}
              </li>
            );
          })}
        </ul>
        {sources.length > previewCount && (
          <button
            type="button"
            data-source
            aria-expanded={showAll}
            onClick={() => setShowAll((previous) => !previous)}
            className={`mt-1 min-h-10 rounded-md px-2 text-xs font-medium text-text-primary hover:bg-[var(--color-interaction-hover)] ${sourceFocus}`}
          >
            {showAll ? "收起部分来源" : `查看全部 ${sources.length} 个来源`}
          </button>
        )}
      </PopoverContent>
    </Popover>
  );
}
