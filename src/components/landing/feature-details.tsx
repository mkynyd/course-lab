"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowDown, ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import ModalCards, { ModalCardOverlay, type CardData } from "@/components/react-bits/modal-cards";
import { cn } from "@/lib/utils";

import { featureDetails, type FeatureKey } from "./feature-data";
export { featureDetails, type FeatureKey } from "./feature-data";

function FeatureDetailBody({ feature, href }: { feature: FeatureKey; href?: string }) {
  const detail = featureDetails[feature];
  return (
    <>
      <p className="text-sm leading-7 text-[var(--color-text-secondary)] sm:text-base">{detail.description}</p>
      <ol className="mt-5 grid gap-2 sm:grid-cols-3 sm:gap-3">
        {detail.stages.map(([title, content], i) => (
          <li key={title} className="relative rounded-2xl bg-[var(--color-panel-muted)] px-4 py-3 sm:p-5">
            <p className="font-semibold text-[var(--color-text-primary)]">{title}</p>
            <p className="mt-1 text-sm text-[var(--color-text-secondary)]">{content}</p>
            {i < detail.stages.length - 1 && <ArrowDown size={14} className="absolute right-3 top-3.5 text-[var(--color-accent)] sm:rotate-[-90deg]" />}
          </li>
        ))}
      </ol>
      {"rows" in detail && (
        <section className="mt-5 rounded-2xl bg-[var(--color-panel-muted)] p-4">
          <h4 className="text-sm font-semibold">{detail.example}</h4>
          <dl className="mt-2 divide-y divide-[var(--color-border-light)]">
            {detail.rows.map(([label, kind]) => <div key={label} className="flex items-baseline justify-between gap-4 py-2 text-sm">
              <dt>{label}</dt><dd className="shrink-0 text-xs text-[var(--color-text-secondary)]">{kind}</dd>
            </div>)}
          </dl>
        </section>
      )}
      <ul className="mt-5 grid gap-2.5">
        {detail.highlights.map((point) => (
          <li key={point} className="flex items-start gap-2.5 text-sm leading-6 text-[var(--color-text-secondary)]">
            <span aria-hidden="true" className="mt-2 size-1.5 shrink-0 rounded-full bg-[var(--color-accent)]" />
            {point}
          </li>
        ))}
      </ul>
      <div className="mt-6 flex flex-wrap gap-2">
        {href && <Button asChild className="rounded-full"><Link href={href}>前往工作台 <ArrowRight size={16} /></Link></Button>}
        <Button asChild variant="ghost" className="rounded-full"><Link href={detail.guide}>阅读文档 <ArrowRight size={16} /></Link></Button>
      </div>
    </>
  );
}

export function featureCardData(feature: FeatureKey, signedIn: boolean): CardData {
  const detail = featureDetails[feature];
  const sample = "example" in detail ? detail : null;
  return {
    id: feature,
    title: detail.title,
    gradientColor: detail.gradientColor,
    face: (
      <>
        <p className="text-sm leading-6 text-[var(--color-text-secondary)]">{detail.tagline}</p>
        {sample && (
          <div className="mt-4 rounded-[14px] bg-[var(--color-surface)] p-3.5">
            <p className="text-sm font-semibold text-[var(--color-text-primary)]">{sample.example}</p>
            <ul className="mt-2 text-sm text-[var(--color-text-secondary)]">
              {sample.rows.map(([label, kind]) => (
                <li key={label} className="flex items-center justify-between gap-3 border-t border-[var(--color-border-light)] py-2">
                  <span className="min-w-0 truncate">{label}</span>
                  <span className="shrink-0 text-xs">{kind}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </>
    ),
    detail: <FeatureDetailBody feature={feature} href={signedIn && "href" in detail ? detail.href : undefined} />,
  };
}

/** Apple 式卡片网格：视觉在上，胶囊按钮展开详情 sheet。 */
export function FeatureModalCards({ features, signedIn, className, gridClassName }: {
  features: readonly FeatureKey[];
  signedIn: boolean;
  className?: string;
  gridClassName?: string;
}) {
  return (
    <ModalCards
      cards={features.map((feature) => featureCardData(feature, signedIn))}
      className={className}
      gridClassName={gridClassName}
      ariaLabel="功能详情"
    />
  );
}

/** 行内胶囊触发器：就地展开同一份详情 sheet。 */
export function FeatureModalTrigger({ feature, signedIn = false, label, className }: {
  feature: FeatureKey;
  signedIn?: boolean;
  label: string;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const detail = featureDetails[feature];
  return (
    <>
      <button type="button" aria-haspopup="dialog" onClick={() => setOpen(true)} className={cn("inline-flex min-h-11 items-center gap-1 px-2 text-sm text-[var(--color-text-secondary)]", className)}>{label}<ArrowRight size={14} /></button>
      <ModalCardOverlay
        card={open ? {
          id: feature,
          title: detail.title,
          gradientColor: detail.gradientColor,
          face: null,
          detail: <FeatureDetailBody feature={feature} href={signedIn && "href" in detail ? detail.href : undefined} />,
        } : null}
        onClose={() => setOpen(false)}
        ariaLabel="功能详情"
      />
    </>
  );
}