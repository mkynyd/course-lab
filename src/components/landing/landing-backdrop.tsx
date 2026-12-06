"use client";

import { useEffect, useState } from "react";
import styles from "./landing-backdrop.module.css";

// 首页按原着色器的时间顺序交叉淡化，技术页沿用双图漂移。
// 首页帧保留连续颜色，技术页保留颗粒贴图。
export function LandingBackdrop({ sequence = false }: { sequence?: boolean }) {
  const [overlay, setOverlay] = useState(false);

  useEffect(() => {
    const handle = (event: Event) => setOverlay(Boolean((event as CustomEvent).detail));
    window.addEventListener("lumen:overlay", handle);
    return () => window.removeEventListener("lumen:overlay", handle);
  }, []);

  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none fixed inset-y-0 left-0 right-[var(--lumen-lock-gutter,0px)] -z-10 overflow-hidden bg-[radial-gradient(ellipse_at_54%_72%,var(--color-accent-soft),transparent_75%)] ${overlay ? styles.paused : ""}`}
    >
      <div className={`absolute ${sequence ? "inset-0" : "-inset-[12%]"} opacity-60 [mask-image:linear-gradient(to_bottom,transparent,rgba(0,0,0,0.28)_22%,black_66%,black)] dark:opacity-20`}>
        <div
          className={`absolute inset-0 bg-cover bg-center ${sequence ? styles.flowBase : styles.layerA}`}
          style={sequence ? undefined : { backgroundImage: "url(/landing/bg-a.webp)" }}
        />
        <div
          className={`absolute inset-0 bg-cover bg-center ${sequence ? styles.flowBlend : styles.layerB}`}
          style={sequence ? undefined : { backgroundImage: "url(/landing/bg-b.webp)" }}
        />
      </div>
      {!sequence && (
        <div
          className="absolute inset-0 opacity-70"
          style={{ backgroundImage: "url(/landing/grain.png)", backgroundRepeat: "repeat" }}
        />
      )}
    </div>
  );
}