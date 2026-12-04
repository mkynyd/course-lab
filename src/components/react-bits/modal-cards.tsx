"use client";

/**
 * Adapted from ReactBits `modal-cards` for LumenLab.
 * Cards expand into a full-screen modal (Apple product-page pattern).
 * Content cards instead of photo cards; project tokens, no borders,
 * flat light hover, focus trap + restore, reduced-motion support.
 */

import { motion, AnimatePresence, useReducedMotion } from "motion/react";
import { useState, useEffect, useRef, useCallback, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { cn } from "@/lib/utils";

export interface CardData {
  /** Unique identifier for the card */
  id: string;
  /** Title displayed on the card and modal header */
  title: string;
  /** Low-saturation hue for the backdrop gradient edge */
  gradientColor?: string;
  /** Card face content */
  face: ReactNode;
  /** Expanded modal body */
  detail: ReactNode;
}

export interface ModalCardsProps {
  cards: CardData[];
  className?: string;
  gridClassName?: string;
  /** Aria label for the expanded dialog */
  ariaLabel?: string;
}

const SPRING = { type: "spring" as const, stiffness: 300, damping: 30 };
const EASE = [0.32, 0.72, 0, 1] as const;

function PlusGlyph({ size = 16 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <path d="M8 3V13M3 8H13" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

function CloseGlyph({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <path d="M12 4L4 12M4 4L12 12" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

/**
 * Portal overlay shared by the card grid (shared-element expand) and
 * standalone triggers (fade/scale in place when `shared` is false).
 */
export function ModalCardOverlay({ card, onClose, shared = true, ariaLabel }: {
  card: CardData;
  onClose: () => void;
  shared?: boolean;
  ariaLabel?: string;
}) {
  const reduceMotion = useReducedMotion();
  const panelRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const restoreRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    restoreRef.current = document.activeElement as HTMLElement | null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeRef.current?.focus();
    return () => {
      document.body.style.overflow = previousOverflow;
      restoreRef.current?.focus?.();
    };
  }, []);

  useEffect(() => {
    function handleKey(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.stopPropagation();
        onClose();
        return;
      }
      if (event.key !== "Tab" || !panelRef.current) return;
      const focusables = panelRef.current.querySelectorAll<HTMLElement>(
        'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])'
      );
      if (focusables.length === 0) return;
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }
    document.addEventListener("keydown", handleKey, true);
    return () => document.removeEventListener("keydown", handleKey, true);
  }, [onClose]);

  const layout = (key: string) => (shared && !reduceMotion ? `${key}-${card.id}` : undefined);
  const instant = reduceMotion;

  return createPortal(
    <AnimatePresence>
      <motion.div
        key="backdrop"
        initial={instant ? { opacity: 1 } : { opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={instant ? { opacity: 0 } : { opacity: 0 }}
        transition={instant ? { duration: 0 } : { duration: 0.32, ease: EASE }}
        onClick={onClose}
        className="fixed inset-0 z-[90] cursor-pointer backdrop-blur-[8px]"
        style={{
          background: `radial-gradient(125% 125% at 50% 10%, color-mix(in srgb, var(--color-bg) 88%, transparent) 40%, ${card.gradientColor || "var(--color-accent-muted)"} 100%)`,
        }}
        role="button"
        aria-label="关闭详情"
        tabIndex={-1}
      />
      <div
        key="stage"
        className="pointer-events-none fixed inset-0 z-[91] flex items-center justify-center p-4 sm:p-8"
        role="dialog"
        aria-modal="true"
        aria-label={ariaLabel || card.title}
      >
        <motion.div
          ref={panelRef}
          layoutId={layout("card")}
          initial={instant ? { opacity: 1 } : shared ? undefined : { opacity: 0, scale: 0.94 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={instant ? { opacity: 0 } : shared ? undefined : { opacity: 0, scale: 0.94 }}
          transition={instant ? { duration: 0 } : SPRING}
          onClick={(event) => event.stopPropagation()}
          className="pointer-events-auto relative flex max-h-[84dvh] w-full max-w-2xl flex-col overflow-hidden rounded-[26px] bg-[var(--color-bg)] shadow-[var(--shadow-pill)] sm:rounded-[32px]"
        >
          <div className="flex items-start justify-between gap-4 px-6 pb-4 pt-6 sm:px-8 sm:pt-8">
            <motion.h3
              layoutId={layout("title")}
              className="text-2xl font-semibold tracking-tight text-[var(--color-text-primary)] sm:text-3xl"
            >
              {card.title}
            </motion.h3>
            <motion.button
              ref={closeRef}
              layoutId={layout("icon")}
              type="button"
              onClick={onClose}
              aria-label="关闭详情"
              className="grid size-9 shrink-0 place-items-center rounded-full bg-[var(--color-interaction-hover)] text-[var(--color-text-secondary)] transition-colors hover:bg-[var(--color-interaction-active)] hover:text-[var(--color-text-primary)]"
            >
              <CloseGlyph />
            </motion.button>
          </div>
          <motion.div
            initial={instant ? { opacity: 1 } : { opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={instant ? { duration: 0 } : { duration: 0.24, delay: 0.1, ease: EASE }}
            className="min-h-0 overflow-y-auto px-6 pb-6 sm:px-8 sm:pb-8"
          >
            {card.detail}
          </motion.div>
        </motion.div>
      </div>
    </AnimatePresence>,
    document.body
  );
}

const ModalCards = ({ cards, className, gridClassName, ariaLabel }: ModalCardsProps) => {
  const [selected, setSelected] = useState<CardData | null>(null);
  const reduceMotion = useReducedMotion();
  const close = useCallback(() => setSelected(null), []);

  return (
    <div className={cn("relative w-full", className)}>
      <div className={cn("grid grid-cols-1 gap-4 md:grid-cols-3 sm:gap-5", gridClassName)}>
        {cards.map((card) => (
          <motion.div
            key={card.id}
            layoutId={reduceMotion ? undefined : `card-${card.id}`}
            role="button"
            tabIndex={0}
            aria-haspopup="dialog"
            onClick={() => setSelected(card)}
            onKeyDown={(event) => {
              if (event.key === "Enter" || event.key === " ") {
                event.preventDefault();
                setSelected(card);
              }
            }}
            whileTap={reduceMotion ? undefined : { scale: 0.98 }}
            transition={SPRING}
            className="group relative cursor-pointer overflow-hidden rounded-[22px] bg-[var(--color-panel)] p-5 text-left outline-none transition-colors hover:bg-[var(--color-surface)] focus-visible:bg-[var(--color-surface)] sm:p-6"
          >
            <motion.h3
              layoutId={reduceMotion ? undefined : `title-${card.id}`}
              className="pr-10 text-lg font-semibold tracking-tight text-[var(--color-text-primary)]"
            >
              {card.title}
            </motion.h3>
            <div className="mt-3">{card.face}</div>
            <motion.span
              layoutId={reduceMotion ? undefined : `icon-${card.id}`}
              aria-hidden="true"
              className="absolute right-4 top-4 grid size-8 place-items-center rounded-full bg-[var(--color-interaction-hover)] text-[var(--color-text-secondary)] transition-colors group-hover:bg-[var(--color-accent-soft)] group-hover:text-[var(--color-accent)]"
            >
              <PlusGlyph />
            </motion.span>
          </motion.div>
        ))}
      </div>
      {selected && <ModalCardOverlay card={selected} onClose={close} ariaLabel={ariaLabel} />}
    </div>
  );
};

ModalCards.displayName = "ModalCards";

export default ModalCards;