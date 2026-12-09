"use client";

import { useState, type CSSProperties, type ReactNode } from "react";

export function BlurPreview({ children }: { children: ReactNode }) {
  const [radius, setRadius] = useState(24);
  const style = {
    "--landing-canvas-filter": radius === 0 ? "none" : `blur(${radius}px)`,
  } as CSSProperties;

  return (
    <div style={style}>
      {children}
      <aside
        aria-label="背景预览设置"
        className="fixed right-4 bottom-[max(1rem,env(safe-area-inset-bottom))] z-40 w-64 max-w-[calc(100vw-2rem)] rounded-3xl bg-[var(--color-panel)] px-5 pt-4 pb-2 text-[var(--color-text-primary)] shadow-(--shadow-lift) sm:right-6 sm:bottom-6"
      >
        <div className="flex items-baseline justify-between gap-4 text-sm">
          <label htmlFor="background-blur" className="font-medium">背景模糊</label>
          <span aria-hidden="true" className="tabular-nums">{radius} px</span>
        </div>
        <input
          id="background-blur"
          type="range"
          min={0}
          max={24}
          step={0.5}
          value={radius}
          aria-valuetext={`${radius} 像素`}
          onChange={(event) => setRadius(event.currentTarget.valueAsNumber)}
          className="block h-9 w-full cursor-pointer accent-[var(--color-accent)]"
        />
      </aside>
    </div>
  );
}
