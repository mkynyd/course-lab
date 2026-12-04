"use client";

import { useEffect, useState } from "react";
import StippleGradient from "@/components/react-bits/stipple-gradient";

const colors: [string, string] = ["#0052ff", "#a4edff"];

export function LandingBackdrop() {
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    const handle = (event: Event) => setPaused(Boolean((event as CustomEvent).detail));
    window.addEventListener("lumen:overlay", handle);
    return () => window.removeEventListener("lumen:overlay", handle);
  }, []);

  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 -z-10 bg-[radial-gradient(ellipse_at_54%_72%,var(--color-accent-soft),transparent_75%)]">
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
          paused={paused}
        />
      </div>
    </div>
  );
}