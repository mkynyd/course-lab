"use client";

import Link from "next/link";
import { ArrowDown, ArrowRight, Plus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

export const featureDetails = {
  chat: {
    title: "聊天工作台",
    description: "发送时可以带上文件，选择模型与思考档位。会话会保存在工作台，便于回到同一个问题继续追问。",
    stages: [["输入", "文字、截图或文件"], ["执行", "自动路由或手动选模"], ["回答", "流式正文、引用与交互图示"]],
    guide: "/docs/guides/agent-mode",
  },
  project: {
    title: "从资料到项目成果",
    description: "光电效应是一个演示项目。正式项目可为独立主题保存资料、对话与成果，回答里的引用可定位到对应来源。",
    stages: [["资料", "上传、解析并建立索引"], ["问答", "按项目范围检索相关内容"], ["成果", "保存到项目，按所需格式导出"]],
    guide: "/docs/guides/projects",
  },
  learning: {
    title: "错题复习",
    description: "题集、错题本和学习日历各有入口。把题目收录到错题本后，可以保留题面及分析状态，再决定是否安排复习。",
    stages: [["收录", "从题集选题，或上传自己的题目"], ["复盘", "核对题目与解题过程"], ["安排", "确认后写入学习日历"]],
    guide: "/docs/user-guide",
  },
  research: {
    title: "深度研究",
    description: "先确认研究范围，再按计划收集并核对公开资料。报告保留证据与出处，便于回到来源复查。",
    stages: [["范围", "确认问题、边界与交付要求"], ["证据", "按阶段检索、筛选和归纳来源"], ["报告", "按提纲成文，并保留引用"]],
    guide: "/docs/guides/deep-research",
  },
  conversion: {
    title: "文档转换",
    description: "文档经过解析后可预览并导出 Markdown。转换结果可保留解析到的图片、公式与结构，供后续编辑。",
    stages: [["上传", "选择待转换的文档"], ["解析", "提取文字、结构、公式和图片"], ["导出", "预览 Markdown 或下载完整包"]],
    guide: "/docs/guides/files-and-rag",
  },
  visual: {
    title: "交互图示",
    description: "智能界面随聊天回答提供图表、流程和可操作的组件。恒压电路示例可直接调整电阻，并同时更新电流和功率。",
    stages: [["生成", "模型给出正文和结构化组件声明"], ["校验", "检查组件、参数和变量引用"], ["渲染", "用工作台内置组件更新图表与读数"]],
    guide: "/docs/guides/intelligent-ui",
  },
} as const;

export function FeatureDetails({ feature, href, className, label = "详情" }: {
  feature: keyof typeof featureDetails;
  href?: string;
  className?: string;
  label?: string;
}) {
  const detail = featureDetails[feature];
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button type="button" variant="ghost" size="sm" className={cn("rounded-full px-3 text-[var(--color-accent)]", className)}>
          <Plus size={16} /> {label}<span className="sr-only"> · {detail.title}</span>
        </Button>
      </DialogTrigger>
      <DialogContent
        showCloseButton={false}
        className="max-h-[min(82dvh,46rem)] gap-0 overflow-y-auto rounded-[28px] bg-[var(--color-bg)] p-0 shadow-[var(--shadow-pill)] sm:max-w-3xl sm:rounded-[36px]"
      >
        <header className="relative border-b border-[var(--color-border-light)] bg-[radial-gradient(ellipse_at_100%_0%,var(--color-accent-soft),transparent_73%)] px-5 pb-5 pt-10 sm:px-9 sm:pb-7 sm:pt-12">
          <DialogTitle className="pr-9 text-3xl font-semibold tracking-tight text-[var(--color-text-primary)] sm:text-5xl">{detail.title}</DialogTitle>
          <DialogDescription className="mt-3 max-w-xl text-sm leading-7 text-[var(--color-text-secondary)] sm:text-base">{detail.description}</DialogDescription>
          <DialogClose asChild>
            <Button size="icon" variant="ghost" className="absolute right-4 top-4 rounded-full bg-[var(--color-interaction-hover)]" aria-label="关闭详情"><X size={18} /></Button>
          </DialogClose>
        </header>
        <div className="px-5 py-6 sm:px-9 sm:py-8">
          <ol className="grid gap-2 sm:grid-cols-3 sm:gap-3">
            {detail.stages.map(([title, content], i) => (
              <li key={title} className="relative rounded-2xl bg-[var(--color-panel)] px-4 py-3 sm:p-5">
                <p className="font-semibold text-[var(--color-text-primary)]">{title}</p>
                <p className="mt-1 text-sm text-[var(--color-text-secondary)]">{content}</p>
                {i < detail.stages.length - 1 && <ArrowDown size={14} className="absolute right-3 top-3.5 text-[var(--color-accent)] sm:rotate-[-90deg]" />}
              </li>
            ))}
          </ol>
          <div className="mt-5 flex flex-wrap gap-2">
            {href && <Button asChild className="rounded-full"><Link href={href}>前往工作台 <ArrowRight size={16} /></Link></Button>}
            <Button asChild variant="ghost" className="rounded-full"><Link href={detail.guide}>阅读文档 <ArrowRight size={16} /></Link></Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
