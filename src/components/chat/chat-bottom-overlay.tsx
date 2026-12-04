import type { ReactNode } from "react";
import { ProgressiveBlur } from "@/components/ui/progressive-blur";
import { cn } from "@/lib/utils";

/**
 * 贴底输入区overlay：消息滚动区全高铺到视口底，本组件覆盖其上，
 * 单一渐进式模糊从坞顶向上渐隐，把组件与文本区分开；组件自身无背景硬边。
 * 模糊盒高度 = 内容高度 + 5rem 渐隐段，最强模糊落在视口底边。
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
      <ProgressiveBlur
        direction="bottom"
        className="absolute inset-x-0 bottom-0 h-[calc(100%+5rem)]"
      />
      <div className="pointer-events-auto relative">{children}</div>
    </div>
  );
}