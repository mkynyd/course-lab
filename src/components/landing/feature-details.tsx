"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowDown, ArrowRight, ArrowUpRight } from "lucide-react";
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
      <div className="mt-6 flex flex-wrap gap-2">
        {href && <Button asChild className="rounded-full"><Link href={href}>前往工作台 <ArrowRight size={16} /></Link></Button>}
        <Button asChild variant="ghost" className="rounded-full"><Link href={detail.guide}>阅读文档 <ArrowRight size={16} /></Link></Button>
      </div>
    </>
  );
}

function featureCard(feature: FeatureKey, signedIn: boolean): CardData {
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

/** Apple 式卡片网格：点卡片放大为详情 modal。 */
export function FeatureModalCards({ features, signedIn, className, gridClassName }: {
  features: readonly FeatureKey[];
  signedIn: boolean;
  className?: string;
  gridClassName?: string;
}) {
  return (
    <ModalCards
      cards={features.map((feature) => featureCard(feature, signedIn))}
      className={className}
      gridClassName={gridClassName}
      ariaLabel="功能详情"
    />
  );
}

/** 行内文字触发器：无共享元素，就地放大同一份详情。 */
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
      <Button
        type="button"
        variant="ghost"
        size="sm"
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
        className={cn("rounded-full px-3 text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]", className)}
      >
        {label}<ArrowUpRight size={14} className="text-[var(--color-text-tertiary)]" />
      </Button>
      {open && (
        <ModalCardOverlay
          card={{
            id: feature,
            title: detail.title,
            gradientColor: detail.gradientColor,
            face: null,
            detail: <FeatureDetailBody feature={feature} href={signedIn && "href" in detail ? detail.href : undefined} />,
          }}
          onClose={() => setOpen(false)}
          shared={false}
        />
      )}
    </>
  );
}