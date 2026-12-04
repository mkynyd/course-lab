import { cn } from "@/lib/utils";
import styles from "./progressive-blur.module.css";

export function ProgressiveBlur({ className, direction, active = true, tone }: {
  className?: string;
  direction: "top" | "bottom" | "left";
  active?: boolean;
  tone?: "overlay";
}) {
  return (
    <div className={cn(styles.root, className)} data-progressive-blur data-direction={direction} data-inactive={!active || undefined} data-tint={tone} aria-hidden="true">
      <span /><span /><span /><span /><span /><span /><span />
    </div>
  );
}
