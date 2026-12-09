"use client";

import { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import styles from "./landing-backdrop.module.css";

const GrainMass = dynamic(() => import("@/components/react-bits/grain-mass"), { ssr: false });

export function LandingBackdrop({ grain = false }: { grain?: boolean }) {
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
      {grain ? (
        <GrainMass
          className={styles.grain}
          colors={["var(--grain-light)", "var(--grain-deep)"]}
          backgroundColor="var(--color-bg)"
          layers={8}
          particles={0.64}
          strands={1}
          grainSize={4}
          fuzz={0}
          opacity={0.81}
          size={1.09}
          width={2.5}
          curl={2}
          twist={1.72}
          billow={2.11}
          folds={0.78}
          tilt={45}
          centerX={0.050000000000000044}
          centerY={-0.36}
          speed={0.64}
          maxFps={30}
          flow={0.72}
          drift={0.46}
          sway={0}
          lightX={-0.16999999999999993}
          gradient={1}
          depth={1}
          faces={0}
          sheen={2}
          shade={1}
          highlight={1}
          contrast={0.3}
          blur={2}
          intro={false}
          interactive={false}
          scatter={0}
          seed={50}
          quality={0.25}
          paused={overlay}
        />
      ) : (
        <>
          <div className="absolute -inset-[12%] opacity-60 [mask-image:linear-gradient(to_bottom,transparent,rgba(0,0,0,0.28)_22%,black_66%,black)] dark:opacity-20">
            <div className={`absolute inset-0 bg-cover bg-center ${styles.layerA}`} style={{ backgroundImage: "url(/landing/bg-a.webp)" }} />
            <div className={`absolute inset-0 bg-cover bg-center ${styles.layerB}`} style={{ backgroundImage: "url(/landing/bg-b.webp)" }} />
          </div>
          <div className="absolute inset-0 opacity-70" style={{ backgroundImage: "url(/landing/grain.png)" }} />
        </>
      )}
    </div>
  );
}
