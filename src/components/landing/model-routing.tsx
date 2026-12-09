import { Cpu, Layers3, Telescope, Zap } from "lucide-react";

import layout from "./landing-frame.module.css";

const models = [
  { name: "DeepSeek V4.1 Flash", role: "默认主力", icon: Cpu, tasks: ["通用对话", "数学推导", "代码修复"] },
  { name: "Qwen3.8-Flash", role: "快速与后台", icon: Zap, tasks: ["OCR", "会话标题", "意图识别"] },
  { name: "Qwen4-Max", role: "旗舰与成果物", icon: Layers3, tasks: ["长文档", "复杂 Agent", "成果生成"] },
  { name: "Kimi K3.1 Pro", role: "Deep Research 专属", icon: Telescope, tasks: ["深度研究"] },
] as const;

export function ModelRouting() {
  return (
    <section className={`${layout.frame} py-12 sm:py-20`}>
      <h2 className="text-3xl font-semibold tracking-tight text-[var(--color-text-primary)] sm:text-4xl">模型路由</h2>
      <p className="mt-3 max-w-2xl text-sm leading-6 text-[var(--color-text-secondary)]">业务只声明任务场景，注册表把场景映射到逻辑模型；一次 Agent 执行冻结主模型绑定，不逐轮切换。</p>
      <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {models.map(({ name, role, icon: Icon, tasks }) => (
          <div key={name} className="rounded-[24px] bg-[var(--color-panel)] p-5 shadow-[0_0_0_0.5px_rgb(15_23_42/0.03),0_1px_2px_rgb(15_23_42/0.04),0_3px_8px_rgb(15_23_42/0.05),0_10px_24px_rgb(15_23_42/0.06),0_24px_48px_rgb(15_23_42/0.05)] sm:p-6 dark:shadow-[0_0_0_0.5px_rgb(255_255_255/0.04),0_1px_2px_rgb(0_0_0/0.24),0_3px_8px_rgb(0_0_0/0.22),0_10px_24px_rgb(0_0_0/0.2),0_24px_48px_rgb(0_0_0/0.18),inset_0_1px_0_rgb(255_255_255/0.06)]">
            <div className="flex items-center justify-between">
              <Icon size={20} className="text-[var(--color-accent)]" />
              <span className="font-mono text-[11px] text-[var(--color-text-tertiary)]">{role}</span>
            </div>
            <h3 className="mt-4 font-semibold text-[var(--color-text-primary)]">{name}</h3>
            <ul className="mt-3 flex flex-wrap gap-1.5">
              {tasks.map((task) => (
                <li key={task} className="rounded-full bg-[var(--color-interaction-hover)] px-2.5 py-1 text-xs text-[var(--color-text-secondary)]">{task}</li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </section>
  );
}