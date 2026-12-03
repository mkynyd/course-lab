import { FigureText } from "./figure-text";
import { formatValue } from "@/lib/chat/intelligent-ui/expression";
import { FigureSource } from "./teaching-content";
import { ArrowLeft, ArrowRight, X } from "lucide-react";
import type { UINode } from "@/lib/chat/intelligent-ui/catalog";

type Props<T extends "exchange" | "measures"> = Extract<UINode, { type: T }>["props"];

const participantColor = [
  "text-[var(--color-accent)]",
  "text-[var(--color-warning)]",
] as const;

function States({ states, participants }: {
  states: [string | null, string | null];
  participants: [string, string];
}) {
  return (
    <div className="grid grid-cols-2 text-center">
      {states.map((status, index) => (
        <div key={index} className="min-w-0 px-1">
          {status && <span className="rounded-md bg-[var(--color-panel-muted)] px-2 py-1 text-sm font-medium [overflow-wrap:anywhere]">
            <span className="sr-only">{participants[index]}：</span>{status}
          </span>}
        </div>
      ))}
    </div>
  );
}

export function Exchange({ title, participants, initial, events, note }: Props<"exchange">) {
  return (
    <figure aria-label={title ?? participants.join("与")} className="min-w-0 space-y-3">
      {title && <figcaption className="text-base font-semibold">{title}</figcaption>}
      <div className="grid grid-cols-2 text-center">
        {participants.map((participant, index) => (
          <div key={index} className={`min-w-0 text-base font-semibold [overflow-wrap:anywhere] ${participantColor[index]}`}>{participant}</div>
        ))}
      </div>
      <div className="relative space-y-2 pt-2 pb-3">
        <div aria-hidden="true" className="pointer-events-none absolute inset-y-0 left-1/4 -translate-x-1/2 border-l border-dashed border-border" />
        <div aria-hidden="true" className="pointer-events-none absolute inset-y-0 left-3/4 -translate-x-1/2 border-l border-dashed border-border" />
        {initial && <div className="relative"><States states={initial} participants={participants} /></div>}
        <ol aria-label="按时间排列的事件" className="relative m-0 list-none space-y-1 p-0">
          {events.map(({ from, label, detail, outcome, states }, index) => {
            const blocked = outcome === "blocked";
            const Arrow = from === 0 ? ArrowRight : ArrowLeft;
            const to = from === 0 ? 1 : 0;
            return (
              <li key={index} className="space-y-2 py-2">
                <div className={`mx-auto w-fit max-w-[72%] rounded-md bg-[var(--color-surface-solid)] px-2 text-center text-sm leading-snug font-semibold [overflow-wrap:anywhere] ${participantColor[from]}`}>
                  <span className="sr-only">{participants[from]} → {participants[to]}：</span><FigureText text={label} />
                </div>
                <div aria-hidden="true" className={`relative mx-auto flex h-4 w-1/2 items-center ${blocked ? "text-[var(--color-danger)]" : participantColor[from]}`}>
                  <span style={{ borderColor: "currentColor" }} className={blocked
                    ? `absolute w-1/2 border-t-2 border-dashed ${from === 0 ? "left-0" : "right-0"}`
                    : "w-full border-t-2"} />
                  {blocked
                    ? <X className="absolute left-1/2 size-5 -translate-x-1/2 bg-[var(--color-surface-solid)]" />
                    : <Arrow className={`absolute size-5 ${from === 0 ? "-right-1" : "-left-1"}`} />}
                </div>
                {(blocked || detail) && (
                  <div className="mx-auto w-fit max-w-[72%] rounded-md bg-[var(--color-surface-solid)] px-2 text-center text-sm leading-snug break-words">
                    {blocked && <span className="font-medium text-[var(--color-danger)]">未到达{detail ? " · " : ""}</span>}
                    {detail && <span className="text-muted-foreground">{detail}</span>}
                  </div>
                )}
                {states && <States states={states} participants={participants} />}
              </li>
            );
          })}
        </ol>
      </div>
      {note && <p className="text-sm leading-relaxed break-words text-muted-foreground">{note}</p>}
    </figure>
  );
}

export function Measures({ title, unit, items, digits, alt, attribution }: Omit<Props<"measures">, "items"> & {
  items: { label: string; value: number | null; detail?: string }[];
}) {
  const max = Math.max(0, ...items.map(({ value }) => value ?? 0));
  return (
    <figure aria-label={title} className="space-y-3">
      {title && <figcaption className="text-base font-semibold">{title}</figcaption>}
      {alt && <p className="text-sm text-muted-foreground">{alt}</p>}
      <ol className="m-0 list-none space-y-4 p-0">
        {items.map(({ label, value, detail }, index) => (
          <li key={index} className="grid grid-cols-[minmax(3.5rem,auto)_minmax(0,1fr)] items-baseline gap-x-3 sm:gap-x-5">
            <span className="text-base font-semibold tabular-nums text-muted-foreground [overflow-wrap:anywhere]">
              {formatValue(value ?? undefined, digits)} <span className="text-xs font-normal">{unit}</span>
            </span>
            <div className="min-w-0 space-y-1">
              <div className="text-sm font-semibold [overflow-wrap:anywhere]"><FigureText text={label} /></div>
              {detail && <p className="text-sm leading-snug text-muted-foreground [overflow-wrap:anywhere]"><FigureText text={detail} /></p>}
              <div aria-hidden="true" className="mt-2 h-1 overflow-hidden rounded-full bg-[var(--color-panel-muted)]">
                <div className="h-full rounded-full bg-[var(--color-accent)]" style={{ width: `${max === 0 ? 0 : (value ?? 0) / max * 100}%` }} />
              </div>
            </div>
          </li>
        ))}
      </ol>
      <FigureSource attribution={attribution} />
    </figure>
  );
}
