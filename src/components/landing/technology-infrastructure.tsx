"use client";

import { useState } from "react";
import { Database, GitBranch, ShieldCheck } from "lucide-react";
import { CapsuleTrigger, ModalCardOverlay, type CardData } from "@/components/react-bits/modal-cards";

const infrastructure = [
  {
    id: "data",
    name: "数据与检索",
    icon: Database,
    summary: "PostgreSQL 持久化项目、对话和成果，pgvector 支持语义检索，Redis 支持缓存与任务协调。",
    points: ["解析保留页 / 块 / 对象结构", "关键词与向量检索限定资料范围", "引用可回查对应来源"],
    body: [
      "文件归属到项目或资料库，处理任务记录解析阶段与失败原因；解析保留页面、分块和可提取对象，支持回看来源。",
      "项目中的关键词与向量检索遵循当前可访问的资料范围；被选入上下文的片段作为回答依据，用户可以回到对应来源检查。",
    ],
  },
  {
    id: "execution",
    name: "执行与恢复",
    icon: GitBranch,
    summary: "多步骤 Agent 和深度研究任务记录计划、工具执行及进度；工作台可重新连接长任务。",
    points: ["计划与工具执行全程留痕", "断线后重连长任务", "SSE 增量回流回答与进度"],
    body: [
      "主 Agent 经阿里云百炼 Responses 接口执行，只有经过授权的工具才能读取项目资源、检索网页或执行专用任务。",
      "回答与工具进度通过 SSE 逐步返回；消息与长期执行状态持久化，断线后回到工作台可继续查看进度与结果。",
    ],
  },
  {
    id: "boundary",
    name: "运行边界",
    icon: ShieldCheck,
    summary: "Auth.js 管理会话，服务端检查资料归属。自定义图示在隔离 iframe 中渲染。",
    points: ["会话与资源归属服务端校验", "图示隔离 iframe 渲染", "模型调用写入用量账本"],
    body: [
      "每次请求先校验会话身份与资源归属，再建立执行上下文；检索与工具调用不越出当前项目范围。",
      "智能界面声明校验组件、属性与变量引用，自定义图示在隔离 iframe 中渲染；模型调用按请求时间冻结价格版本写入用量账本。",
    ],
  },
] as const;

const CARD_SHADOW =
  "shadow-[0_0_0_0.5px_rgb(15_23_42/0.03),0_1px_2px_rgb(15_23_42/0.04),0_3px_8px_rgb(15_23_42/0.05),0_10px_24px_rgb(15_23_42/0.06),0_24px_48px_rgb(15_23_42/0.05)] dark:shadow-[0_0_0_0.5px_rgb(255_255_255/0.04),0_1px_2px_rgb(0_0_0/0.24),0_3px_8px_rgb(0_0_0/0.22),0_10px_24px_rgb(0_0_0/0.2),0_24px_48px_rgb(0_0_0/0.18),inset_0_1px_0_rgb(255_255_255/0.06)]";

export function TechnologyInfrastructure() {
  const [open, setOpen] = useState<string | null>(null);
  const current = infrastructure.find((item) => item.id === open);
  const card: CardData | null = current
    ? {
        id: current.id,
        title: current.name,
        face: <current.icon size={21} className="text-[var(--color-accent)]" />,
        triggerLabel: "查看详情",
        detail: (
          <div>
            <p className="text-sm leading-6 text-[var(--color-text-secondary)]">{current.summary}</p>
            <ul className="mt-4 space-y-2">
              {current.points.map((point) => (
                <li key={point} className="flex items-start gap-2.5 text-sm text-[var(--color-text-primary)]">
                  <span aria-hidden="true" className="mt-[7px] size-1.5 shrink-0 rounded-full bg-[var(--color-accent)]" />
                  {point}
                </li>
              ))}
            </ul>
            <div className="mt-5 space-y-3 border-t border-[var(--color-border-light)] pt-5">
              {current.body.map((paragraph) => (
                <p key={paragraph.slice(0, 12)} className="text-sm leading-6 text-[var(--color-text-secondary)]">{paragraph}</p>
              ))}
            </div>
          </div>
        ),
      }
    : null;

  return (
    <>
      <div className="mt-6 grid gap-3 sm:grid-cols-3">
        {infrastructure.map(({ id, name, icon: Icon, summary, points }) => (
          <div key={id} className={`rounded-[24px] bg-[var(--color-panel)] p-5 sm:p-6 ${CARD_SHADOW}`}>
            <Icon size={21} className="text-[var(--color-accent)]" />
            <h3 className="mt-4 font-semibold text-[var(--color-text-primary)]">{name}</h3>
            <p className="mt-1.5 text-sm leading-6 text-[var(--color-text-secondary)]">{summary}</p>
            <ul className="mt-3 space-y-1.5">
              {points.map((point) => (
                <li key={point} className="flex items-start gap-2 text-sm text-[var(--color-text-secondary)]">
                  <span aria-hidden="true" className="mt-[7px] size-1 shrink-0 rounded-full bg-[var(--color-text-tertiary)]" />
                  {point}
                </li>
              ))}
            </ul>
            <CapsuleTrigger label="查看详情" onClick={() => setOpen(id)} className="mt-4" />
          </div>
        ))}
      </div>
      <ModalCardOverlay card={card} onClose={() => setOpen(null)} ariaLabel="基础设施详情" />
    </>
  );
}