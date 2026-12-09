"use client";

import { useEffect, useRef, type ReactNode } from "react";
import styles from "./reveal.module.css";

export function LandingSections({ children }: { children: ReactNode }) {
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!root.current || !("IntersectionObserver" in window)) return;
    const sections = root.current.querySelectorAll<HTMLElement>('[data-home-section="scroll"]');
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        const section = entry.target as HTMLElement;
        section.dataset.reveal = reduced.matches ? "done" : "entered";
        observer.unobserve(section);
      }
    }, { rootMargin: "0px 0px 8px" });

    for (const section of sections) {
      section.dataset.reveal = "pending";
      observer.observe(section);
    }
    return () => {
      observer.disconnect();
      for (const section of sections) delete section.dataset.reveal;
    };
  }, []);

  return (
    <div ref={root} data-public-surface className={`${styles.home} relative isolate min-h-screen bg-[var(--color-bg)]`}>
      {children}
    </div>
  );
}
