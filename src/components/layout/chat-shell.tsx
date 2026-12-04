"use client";

import { useState, type ReactNode } from "react";
import { SessionProvider } from "next-auth/react";
import { usePathname } from "next/navigation";

import { MobileFloatingNav } from "@/components/layout/mobile-floating-nav";
import { Sidebar } from "@/components/layout/sidebar";
import { NotificationBell } from "@/components/notifications/notification-bell";
import { NotificationProvider } from "@/components/notifications/notification-provider";
import { NotificationToastHost } from "@/components/notifications/notification-toast-host";
import { QueryProvider } from "@/components/providers/query-provider";
import { cn } from "@/lib/utils";

export function ChatShell({
  children,
  learningNavigationVisible,
}: {
  children: ReactNode;
  learningNavigationVisible: boolean;
}) {
  const pathname = usePathname();
  const section = pathname.startsWith("/projects")
    ? "projects"
    : pathname.startsWith("/tools")
      ? "tools"
      : pathname.startsWith("/learning")
        ? "learning"
        : "chat";
  const isInsideProject = /^\/projects\/[^/]+/.test(pathname || "");
  // 聊天路由移动端不做顶部固定占位：悬浮菜单按钮直接压在正文上，
  // 落位空间由消息滚动内容自带 padding 承担（滚走后正文铺到视口顶）。
  const isChatRoute = pathname === "/chat" || pathname.startsWith("/chat/");
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [userCollapsed, setUserCollapsed] = useState(false);
  // 项目页把整个主导航让给项目资料栏；离开后恢复用户在其他工作区的偏好。
  const sidebarCollapsed = isInsideProject || userCollapsed;

  function toggleSidebar() {
    if (window.matchMedia("(min-width: 1024px)").matches) {
      if (isInsideProject) return;
      setUserCollapsed((current) => !current);
      return;
    }

    setMobileSidebarOpen((current) => !current);
  }

  return (
    <SessionProvider>
      <QueryProvider>

          <NotificationProvider>
            <a
              href="#workbench-main"
              className={cn(
                "sr-only focus:not-sr-only",
                "fixed left-2 top-2 z-[100]",
                "rounded-[var(--radius-md)] bg-[var(--color-accent)] px-3 py-2",
                "text-sm font-medium text-[var(--color-accent-contrast)]",
                "focus:outline-none focus-visible:outline-none"
              )}
            >
              跳到主内容
            </a>
            <div className="fixed inset-x-0 top-0 flex h-dvh overflow-clip bg-[var(--color-bg)]">
              <Sidebar
                mobileOpen={mobileSidebarOpen}
                collapsed={sidebarCollapsed}
                hiddenOnDesktop={isInsideProject}
                learningNavigationVisible={learningNavigationVisible}
                onClose={() => setMobileSidebarOpen(false)}
                onExpand={() => {
                  if (isInsideProject) return;
                  setUserCollapsed(false);
                }}
                onCollapse={() => {
                  if (isInsideProject) return;
                  setUserCollapsed(true);
                }}
              />
              <div
                className={cn(
                  "flex min-w-0 flex-1 flex-col overflow-hidden"
                )}
              >
                {!isInsideProject && (
                  <MobileFloatingNav
                    mobileSidebarOpen={mobileSidebarOpen}
                    onMenuToggle={toggleSidebar}
                  />
                )}
                {!isInsideProject && (
                  // 移动端不提供通知入口（只保留顶部胶囊提示），从 md 起显示桌面铃铛。
                  // 右边距对齐反馈按钮与消息区 md:px-6 的节奏，不再贴页面边缘。
                  <div className="pointer-events-none fixed right-6 top-3 z-40 hidden md:block">
                    <div className="pointer-events-auto">
                      <NotificationBell className="bg-[var(--color-panel)] shadow-[var(--shadow-pill)]" />
                    </div>
                  </div>
                )}
                <main
                  key={section}
                  id="workbench-main"
                  className={cn(
                    "workbench-view-enter flex min-h-0 flex-1 flex-col overflow-hidden bg-[var(--color-bg)]",
                    // 非聊天视图仍为悬浮胶囊留出落位空间；聊天路由正文全高，桌面端无顶栏
                    !isInsideProject && (isChatRoute ? "lg:pt-0" : "pt-16 lg:pt-0")
                  )}
                >
                  {children}
                </main>
              </div>
            </div>
            <NotificationToastHost />
          </NotificationProvider>
      </QueryProvider>
    </SessionProvider>
  );
}
