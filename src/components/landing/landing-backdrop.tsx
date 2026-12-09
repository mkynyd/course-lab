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
          quality={0.55}
          particles={0.53}
          strands={1}
          grainSize={2.5500000000000003}
          fuzz={1.4000000000000001}
          size={0.75}
          width={2.4800000000000004}
          twist={0.96}
          billow={0}
          folds={1.25}
          tilt={18}
          turn={21}
          speed={0.84}
          maxFps={30}
          flow={0.9}
          drift={1.69}
          lightX={-0.06999999999999995}
          gradient={0.37}
          depth={0.12}
          sheen={0.86}
          shade={0.48}
          contrast={2.14}
          blur={2}
          intro={false}
          interactive={false}
          scatter={0.89}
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
