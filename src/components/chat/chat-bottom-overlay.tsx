import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * 贴底输入区overlay：消息滚动区全高铺到视口底，本组件覆盖其上。
 * 不做渐进式模糊：输入坞以自身半透明材质＋抬升阴影与正文分离，无背景硬边。
 */
export function ChatBottomOverlay({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "pointer-events-none absolute inset-x-0 bottom-0 z-10",
        className
      )}
    >
      <div className="pointer-events-auto relative">{children}</div>
    </div>
  );
}