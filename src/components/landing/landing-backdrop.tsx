"use client";

import { useEffect, useState } from "react";
import styles from "./landing-backdrop.module.css";

// 预渲染柔边渐变两帧（现配色 + seed 6 烘入 WebP）错向慢漂移，仅 transform/opacity；
// 细噪点静态平铺。无 WebGL、无逐帧 backdrop 重算。
export function LandingBackdrop() {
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
      <div className="absolute -inset-[12%] opacity-60 [mask-image:linear-gradient(to_bottom,transparent,rgba(0,0,0,0.28)_22%,black_66%,black)] dark:opacity-20">
        <div
          className={`absolute inset-0 bg-cover bg-center ${styles.layerA}`}
          style={{ backgroundImage: "url(/landing/bg-a.webp)" }}
        />
        <div
          className={`absolute inset-0 bg-cover bg-center ${styles.layerB}`}
          style={{ backgroundImage: "url(/landing/bg-b.webp)" }}
        />
      </div>
      <div
        className="absolute inset-0 opacity-70"
        style={{ backgroundImage: "url(/landing/grain.png)", backgroundRepeat: "repeat" }}
      />
    </div>
  );
}