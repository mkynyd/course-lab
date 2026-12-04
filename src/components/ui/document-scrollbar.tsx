"use client";

import { useEffect, useRef, useState } from "react";

/**
 * 文档级自定义滚动条：只替换外观，不劫持滚动（wheel/键盘/触摸全走原生）。
 * 原生滚动条透明化但保留几何占位；模态锁滚动时由根部 padding 补偿宽度，
 * 因此开合模态零布局位移。thumb 为 fixed overlay，仅写 transform。
 */
export function DocumentScrollbar() {
  const thumbRef = useRef<HTMLDivElement>(null);
  const hitRef = useRef<HTMLDivElement>(null);
  const [metrics, setMetrics] = useState({ track: 0, thumb: 0, gutter: 0, scrollable: false });
  const [active, setActive] = useState(false);
  const stateRef = useRef({ track: 0, thumb: 0, max: 0, dragging: false, idleTimer: 0, raf: 0 });

  useEffect(() => {
    const html = document.documentElement;
    const hit = hitRef.current;
    html.classList.add("lumen-custom-scrollbar");
    const state = stateRef.current;

    const measure = () => {
      const track = html.clientHeight;
      const scrollHeight = html.scrollHeight;
      const max = Math.max(0, scrollHeight - track);
      const gutter = Math.max(0, window.innerWidth - html.clientWidth);
      // 锁定时原生 gutter 消失但 html padding 补偿占位：thumb 始终停在占位条内，不跳
      const strip = Math.max(gutter, parseFloat(getComputedStyle(html).paddingRight) || 0);
      const thumb = max > 0 ? Math.max(48, Math.round((track * track) / scrollHeight)) : 0;
      state.track = track;
      state.thumb = thumb;
      state.max = max;
      setMetrics((prev) =>
        prev.track === track && prev.thumb === thumb && prev.gutter === strip && prev.scrollable === (max > 0)
          ? prev
          : { track, thumb, gutter: strip, scrollable: max > 0 },
      );
      paint();
    };

    const paint = () => {
      const el = thumbRef.current;
      if (!el || state.max <= 0) return;
      const ratio = Math.min(1, Math.max(0, window.scrollY / state.max));
      el.style.transform = `translateY(${Math.round(ratio * (state.track - state.thumb))}px)`;
    };

    const schedulePaint = () => {
      if (state.raf) return;
      state.raf = window.requestAnimationFrame(() => {
        state.raf = 0;
        paint();
      });
    };

    const wake = () => {
      setActive(true);
      window.clearTimeout(state.idleTimer);
      state.idleTimer = window.setTimeout(() => setActive(false), 900);
    };

    const onScroll = () => {
      schedulePaint();
      wake();
    };

    const scrollToPointer = (clientY: number, center: boolean) => {
      const offset = center ? state.thumb / 2 : 0;
      const usable = Math.max(1, state.track - state.thumb);
      const ratio = Math.min(1, Math.max(0, (clientY - offset) / usable));
      window.scrollTo({ top: ratio * state.max, behavior: "instant" as ScrollBehavior });
    };

    const onPointerDown = (event: PointerEvent) => {
      if (state.max <= 0 || event.button !== 0) return;
      const onThumb = thumbRef.current?.contains(event.target as Node);
      state.dragging = true;
      hit?.setPointerCapture(event.pointerId);
      if (!onThumb) scrollToPointer(event.clientY, true);
      const startY = event.clientY;
      const startTop = window.scrollY;
      const move = (moveEvent: PointerEvent) => {
        if (!state.dragging) return;
        const usable = Math.max(1, state.track - state.thumb);
        const delta = ((moveEvent.clientY - startY) / usable) * state.max;
        window.scrollTo({ top: startTop + delta, behavior: "instant" as ScrollBehavior });
      };
      const up = () => {
        state.dragging = false;
        hit?.removeEventListener("pointermove", move);
        hit?.removeEventListener("pointerup", up);
        hit?.removeEventListener("pointercancel", up);
      };
      hit?.addEventListener("pointermove", move);
      hit?.addEventListener("pointerup", up);
      hit?.addEventListener("pointercancel", up);
      wake();
      event.preventDefault();
    };

    const observer = new ResizeObserver(measure);
    observer.observe(html);
    observer.observe(document.body);
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", measure);
    hit?.addEventListener("pointerdown", onPointerDown);
    measure();
    wake();

    return () => {
      html.classList.remove("lumen-custom-scrollbar");
      observer.disconnect();
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", measure);
      window.clearTimeout(state.idleTimer);
      if (state.raf) window.cancelAnimationFrame(state.raf);
      hit?.removeEventListener("pointerdown", onPointerDown);
    };
  }, []);

  const hitWidth = Math.max(metrics.gutter, 10);
  const thumbRight = Math.max(0, (metrics.gutter - 6) / 2);

  return (
    <div
      ref={hitRef}
      aria-hidden="true"
      className="lumen-doc-scrollbar fixed inset-y-0 right-0 z-50 touch-none print:hidden"
      style={{ width: hitWidth, pointerEvents: metrics.scrollable ? "auto" : "none" }}
    >
      <div
        ref={thumbRef}
        className="absolute top-0 w-1.5 rounded-full bg-[var(--color-text-tertiary)] transition-opacity duration-200 motion-reduce:transition-none"
        style={{
          right: thumbRight,
          height: metrics.thumb,
          opacity: metrics.scrollable ? (active ? 0.55 : 0.25) : 0,
        }}
      />
    </div>
  );
}