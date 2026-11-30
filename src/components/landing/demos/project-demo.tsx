"use client";

import { FileText, Folder, Search } from "lucide-react";
import { ChatLines, InfoCircle, NavArrowLeft } from "iconoir-react";
import { Spinner } from "@/components/ui/spinner";
import { cn } from "@/lib/utils";
import { FILE_CATEGORIES, type FileCategory } from "@/lib/file-categories";
import { MOCK_PROJECT, type MockProjectFile } from "@/lib/mock/landing-fixtures";

/**
 * 缩放版项目演示。纯 mock 数据驱动。
 * 视觉贴近 /projects/[id] 真实侧栏（project-sidebar）：
 *  - 头部：返回 + Folder + 项目名 + 详情入口，下方类型与描述
 *  - 资料 / 对话 分段控件（bg-project-control，选中 bg-surface + 轻阴影）
 *  - 搜索资料框 + 按 FILE_CATEGORIES 分组的资料列表
 */
export function ProjectDemo({ className }: { className?: string }) {
  const grouped = groupFilesByCategory(MOCK_PROJECT.files);

  return (
    <div
      className={cn(
        "flex h-full min-h-0 flex-col overflow-hidden rounded-[inherit] bg-[var(--color-panel)]",
        className
      )}
    >
      <div className="shrink-0 px-3 pb-2 pt-3 sm:px-4">
        <div className="flex min-w-0 items-center gap-1.5">
          <span className="flex size-6 shrink-0 items-center justify-center text-[var(--color-text-tertiary)]">
            <NavArrowLeft width={14} height={14} strokeWidth={2} />
          </span>
          <Folder size={16} strokeWidth={1.8} className="shrink-0 text-[var(--color-text-tertiary)]" />
          <h3 className="min-w-0 flex-1 truncate text-sm font-semibold text-[var(--color-text-primary)]">
            {MOCK_PROJECT.name}
          </h3>
          <span className="flex size-6 shrink-0 items-center justify-center rounded-[var(--radius-sm)] text-[var(--color-text-tertiary)]">
            <InfoCircle width={14} height={14} strokeWidth={1.5} />
          </span>
        </div>
        <p className="mt-1 truncate pl-14 text-[11px] text-[var(--color-text-tertiary)]">
          {MOCK_PROJECT.type}
        </p>
        <p className="mt-1 line-clamp-2 pl-14 text-xs leading-relaxed text-[var(--color-text-secondary)]">
          {MOCK_PROJECT.description}
        </p>
      </div>

      <div
        className="mx-3 mb-1 flex shrink-0 rounded-[var(--radius-md)] bg-[var(--color-project-control)] p-0.5 sm:mx-4"
        role="group"
        aria-label="项目侧栏视图"
      >
        <span className="flex-1 rounded-[calc(var(--radius-md)-2px)] bg-[var(--color-surface)] py-1.5 text-center text-xs font-medium text-[var(--color-text-primary)] shadow-[0_1px_2px_rgba(0,0,0,0.05)] dark:shadow-none">
          资料 ({MOCK_PROJECT.files.length})
        </span>
        <span className="flex-1 rounded-[calc(var(--radius-md)-2px)] py-1.5 text-center text-xs font-medium text-[var(--color-text-tertiary)]">
          对话 ({MOCK_PROJECT.conversationCount})
        </span>
      </div>

      <div className="mx-3 mt-2 flex shrink-0 items-center gap-1.5 rounded-[var(--radius-md)] bg-[var(--color-project-control)] px-2 py-2 sm:mx-4">
        <Search size={13} className="shrink-0 text-[var(--color-text-tertiary)]" />
        <span className="flex-1 text-xs text-[var(--color-text-tertiary)]">搜索资料</span>
      </div>

      <ul className="flex min-h-0 flex-1 flex-col gap-3 overflow-auto px-3 py-3 sm:px-4">
        {FILE_CATEGORIES.map((category) => {
          const items = grouped.get(category) ?? [];
          if (items.length === 0) return null;
          return (
            <li key={category} className="flex flex-col gap-1">
              <div className="flex items-center gap-1.5 px-1 text-[11px] font-medium text-[var(--color-text-tertiary)]">
                {category}
                <span className="tabular-nums">{items.length}</span>
              </div>
              <ul className="flex flex-col gap-0.5">
                {items.map((file) => (
                  <FileRow key={file.id} file={file} />
                ))}
              </ul>
            </li>
          );
        })}
      </ul>

      <div className="flex shrink-0 items-center gap-3 border-t border-[var(--color-border-light)] px-4 py-2.5 text-xs text-[var(--color-text-tertiary)]">
        <span className="inline-flex items-center gap-1">
          <ChatLines width={11} height={11} strokeWidth={2} />
          {MOCK_PROJECT.conversationCount} 对话
        </span>
        <span className="inline-flex items-center gap-1">
          <FileText size={11} />
          {MOCK_PROJECT.artifactCount} 成果
        </span>
        <span className="ml-auto">2 小时前</span>
      </div>
    </div>
  );
}

function FileRow({ file }: { file: MockProjectFile }) {
  return (
    <li className="flex min-h-9 items-center gap-2 rounded-lg px-2 text-[12px] hover:bg-[var(--color-surface-hover)]">
      <FileText size={12} className="shrink-0 text-[var(--color-text-tertiary)]" />
      <span className="flex-1 truncate text-[var(--color-text-primary)]">{file.name}</span>
      <span className="shrink-0 text-xs tabular-nums text-[var(--color-text-tertiary)]">{file.size}</span>
      {file.status === "parsing" && (
        <span className="inline-flex items-center gap-1 rounded-4xl bg-[var(--color-info-muted)] px-1.5 py-0.5 text-xs font-medium text-[var(--color-info)]">
          <Spinner className="size-2.5" />
          解析中
        </span>
      )}
      {file.status === "ready" && file.pageCount && (
        <span className="shrink-0 text-xs tabular-nums text-[var(--color-text-tertiary)]">
          {file.pageCount} 页
        </span>
      )}
    </li>
  );
}

function groupFilesByCategory(files: MockProjectFile[]): Map<FileCategory, MockProjectFile[]> {
  const map = new Map<FileCategory, MockProjectFile[]>();
  for (const category of FILE_CATEGORIES) map.set(category, []);
  for (const file of files) {
    const list = map.get(file.category);
    if (list) list.push(file);
  }
  return map;
}
