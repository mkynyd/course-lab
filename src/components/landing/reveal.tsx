"use client";

import { useEffect, useRef, type ReactNode } from "react";
import styles from "./reveal.module.css";

export function LandingSections({ children }: { children: ReactNode }) {
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!root.current || !("IntersectionObserver" in window)) return;
    const sections = root.current.querySelectorAll<HTMLElement>('[data-home-section="scroll"]');
    // Allow for the sections' top/bottom padding before playing the reveal.
    const inset = Math.min(144, Math.round(window.innerHeight * 0.18));
    const enter = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) (entry.target as HTMLElement).dataset.reveal = "entered";
      }
    }, { rootMargin: `-${inset}px 0px` });
    // Re-arm only after a full exit, so reversing near the trigger never flickers.
    const exit = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) (entry.target as HTMLElement).dataset.reveal = "pending";
      }
    });

    for (const section of sections) {
      section.dataset.reveal = "pending";
      enter.observe(section);
      exit.observe(section);
    }
    return () => {
      enter.disconnect();
      exit.disconnect();
      for (const section of sections) delete section.dataset.reveal;
    };
  }, []);

  return (
    <div ref={root} data-public-surface className={`${styles.home} relative isolate min-h-screen bg-[var(--color-bg)]`}>
      {children}
    </div>
  );
}
