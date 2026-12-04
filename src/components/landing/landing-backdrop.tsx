"use client";

import { useEffect, useState } from "react";
import StippleGradient from "@/components/react-bits/stipple-gradient";

const colors: [string, string] = ["#0052ff", "#a4edff"];

export function LandingBackdrop() {
  const [overlay, setOverlay] = useState(false);
  const [scrolling, setScrolling] = useState(false);

  useEffect(() => {
    const handle = (event: Event) => setOverlay(Boolean((event as CustomEvent).detail));
    window.addEventListener("lumen:overlay", handle);
    return () => window.removeEventListener("lumen:overlay", handle);
  }, []);

  // 滚动期间背景静止：导航 7 层 backdrop-filter 的 backdrop 不变即可缓存，
  // 避免「动画背景 × 逐帧重模糊」的乘法开销；停滚 180ms 后恢复 drift。
  useEffect(() => {
    let timer = 0;
    const onScroll = () => {
      setScrolling(true);
      window.clearTimeout(timer);
      timer = window.setTimeout(() => setScrolling(false), 180);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("scroll", onScroll);
    };
  }, []);

  const paused = overlay || scrolling;

  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-y-0 left-0 right-[var(--lumen-lock-gutter,0px)] -z-10 bg-[radial-gradient(ellipse_at_54%_72%,var(--color-accent-soft),transparent_75%)]">
      <div
        data-stipple-stage
        className="h-full w-full opacity-60 [mask-image:linear-gradient(to_bottom,transparent,rgba(0,0,0,0.28)_22%,black_66%,black)] dark:opacity-20"
      >
        <StippleGradient
          colors={colors}
          backgroundColor="#ffffff"
          levels={12}
          pixelSize={0.5}
          warp={2.5}
          scale={2}
          layers={6}
          spread={1.2000000000000002}
          drift={15}
          speed={0.5}
          seed={6}
          interactive={false}
          paused={paused}
        />
      </div>
    </div>
  );
}