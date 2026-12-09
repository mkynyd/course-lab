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
          particles={0.6000000000000001}
          strands={1}
          grainSize={4}
          fuzz={0}
          opacity={0.8300000000000001}
          size={0.9500000000000001}
          width={2.5}
          curl={1.1400000000000001}
          twist={0}
          folds={1.08}
          speed={0.6}
          maxFps={30}
          flow={0.9}
          gradient={0.66}
          depth={0.24}
          faces={0}
          sheen={0.34}
          shade={0.17}
          highlight={0}
          contrast={0.3}
          blur={2}
          intro={false}
          interactive={false}
          stir={0.48}
          scatter={0.97}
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
