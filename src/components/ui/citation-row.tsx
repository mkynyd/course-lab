"use client";

import { useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { ChevronDown, ExternalLink } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";

export interface CitationSource {
  id: string;
  title: string;
  domain: string;
  href?: string;
  icon?: ReactNode;
}

interface CitationRowProps {
  sources: CitationSource[];
  maxIcons?: number;
  previewCount?: number;
}

function Favicon({ source }: { source: CitationSource }) {
  return (
    <span aria-hidden className="grid size-5 shrink-0 place-items-center rounded-full bg-[var(--surface)] text-[11px] font-medium text-fg-muted">
      {source.icon ?? source.domain.charAt(0).toUpperCase()}
    </span>
  );
}

const sourceFocus = "focus-visible:bg-subtle focus-visible:text-fg focus-visible:outline-none";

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
          onKeyDown={(event) => {
            if (event.key !== "ArrowDown" || event.currentTarget.getAttribute("aria-expanded") === "true") return;
            event.preventDefault();
            openWithArrow.current = true;
            event.currentTarget.click();
          }}
          className={`inline-flex min-h-10 items-center gap-1.5 rounded-full px-2 text-xs font-medium text-fg-muted hover:bg-subtle hover:text-fg aria-expanded:bg-subtle ${sourceFocus}`}
        >
          <span aria-hidden className="flex items-center -space-x-1">
            {sources.slice(0, maxIcons).map((source) => <Favicon key={source.id} source={source} />)}
          </span>
          <span>{countLabel}</span>
          <ChevronDown size={14} aria-hidden />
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
        className="max-h-[var(--radix-popover-content-available-height)] w-[min(22rem,var(--radix-popover-content-available-width))] overflow-y-auto overscroll-contain rounded-xl border-0 bg-[var(--surface)] p-2 shadow-lg! motion-reduce:animate-none"
      >
        <ul className="flex flex-col">
          {visible.map((source) => {
            const details = (
              <>
                <Favicon source={source} />
                <span className="min-w-0 flex-1">
                  <span className="block break-words text-sm font-medium text-fg">{source.title}</span>
                  <span className="block truncate text-xs text-fg-muted">{source.domain}</span>
                </span>
                {source.href && <ExternalLink size={14} className="shrink-0 text-fg-muted" aria-hidden />}
              </>
            );
            const row = "flex min-h-11 items-center gap-2.5 rounded-md px-2 py-1.5";
            return (
              <li key={source.id}>
                {source.href ? (
                  <a data-source href={source.href} target="_blank" rel="noreferrer" className={`${row} hover:bg-subtle ${sourceFocus}`}>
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
            className={`mt-1 min-h-10 rounded-md px-2 text-xs font-medium text-fg hover:bg-subtle ${sourceFocus}`}
          >
            {showAll ? "收起部分来源" : `查看全部 ${sources.length} 个来源`}
          </button>
        )}
      </PopoverContent>
    </Popover>
  );
}
