"use client";

import { useEffect, useId, useRef, useState } from "react";
import { motion, useMotionValue } from "motion/react";

import layout from "@/components/landing/landing-frame.module.css";
import { usePrefersReducedMotion } from "@/components/landing/prefers-motion";

const EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

// React Bits Pro Timeline 1, adapted to the public LumenLab request pipeline.
const milestones = [
  { stage: "接入", title: "输入解析与权限校验", copy: "聊天、项目和文件共用同一工作台。服务端检查会话身份及资源归属，再建立执行上下文。" },
  { stage: "编排", title: "模型路由与执行计划", copy: "Model Registry 维护模型能力、任务路由和部署映射。单次 Agent 执行固定主模型绑定。" },
  { stage: "检索", title: "项目资料、公开网页与学术来源", copy: "检索工具按任务范围提供结构化证据；长任务把计划和证据保存在执行记录中。" },
  { stage: "回流", title: "流式响应、成果与用量", copy: "聊天通过 SSE 接收增量回答；结构化成果可进入项目，模型调用结果记录到用量账本。" },
];

export default function Timeline1() {
  const id = useId();
  const reduce = usePrefersReducedMotion();
  const list = useRef<HTMLOListElement>(null);
  const dots = useRef<(HTMLSpanElement | null)[]>([]);
  const progress = useMotionValue(0);
  const [reached, setReached] = useState(0);
  const [track, setTrack] = useState({ top: 0, height: 0 });

  useEffect(() => {
    const el = list.current;
    if (!el) return;
    const doc = el.ownerDocument;
    const view = doc.defaultView ?? window;
    let frame = 0;
    const update = () => {
      const marks = dots.current.filter((dot): dot is HTMLSpanElement => !!dot);
      if (!marks.length) return;
      const rect = el.getBoundingClientRect();
      const centers = marks.map((dot) => {
        const box = dot.getBoundingClientRect();
        return box.top + box.height / 2 - rect.top;
      });
      const top = centers[0];
      const height = Math.max(centers[centers.length - 1] - top, 1);
      setTrack((value) =>
        value.top === top && value.height === height ? value : { top, height },
      );
      const line = view.innerHeight * 0.6 - rect.top - top;
      const value = Math.min(Math.max(line / height, 0), 1);
      progress.set(value);
      setReached(
        centers.filter((center) => center - top <= value * height + 1).length,
      );
    };
    const schedule = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(update);
    };
    update();
    doc.addEventListener("scroll", schedule, { capture: true, passive: true });
    view.addEventListener("resize", schedule);
    const observer = new ResizeObserver(schedule);
    observer.observe(el);
    return () => {
      cancelAnimationFrame(frame);
      doc.removeEventListener("scroll", schedule, { capture: true });
      view.removeEventListener("resize", schedule);
      observer.disconnect();
    };
  }, [progress]);

  return (
    <section
      aria-labelledby={id}
      className="relative overflow-hidden py-12 sm:py-20"
    >
      <div className={layout.frame}>
        <motion.div
          initial={{ opacity: 0, y: reduce ? 0 : 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-80px" }}
          transition={{ duration: reduce ? 0 : 0.6, ease: EASE }}
          className="max-w-3xl"
        >
          <h2
            id={id}
            className="text-3xl font-medium leading-[1.08] tracking-tight text-[var(--color-text-primary)] sm:text-4xl lg:text-5xl"
          >
            请求生命周期
          </h2>
        </motion.div>

        <ol
          ref={list}
          className="relative mt-8 grid gap-10 sm:mt-12 lg:gap-14"
        >
          <span
            aria-hidden="true"
            style={{ top: track.top, height: track.height }}
            className="absolute left-[5px] w-px bg-[var(--color-border-light)] lg:left-1/2 lg:-translate-x-1/2"
          />
          <motion.span
            aria-hidden="true"
            style={{
              top: track.top,
              height: track.height,
              scaleY: reduce ? 1 : progress,
            }}
            className="absolute left-[5px] w-px origin-top bg-[var(--color-accent)] lg:left-1/2 lg:-translate-x-1/2"
          />

          {milestones.map((milestone, index) => {
            const flip = index % 2 === 1;
            const done = reduce || index < reached;
            return (
              <li
                key={milestone.stage}
                className="relative grid gap-4 pl-10 lg:grid-cols-[minmax(0,1fr)_112px_minmax(0,1fr)] lg:gap-0 lg:pl-0"
              >
                <span
                  ref={(node) => {
                    dots.current[index] = node;
                  }}
                  aria-hidden="true"
                  className={`absolute left-0 top-3.5 h-[11px] w-[11px] rounded-full transition-all duration-500 sm:top-[18px] lg:left-1/2 lg:top-[19px] lg:-translate-x-1/2 ${
                    done
                      ? "bg-[var(--color-accent)] shadow-[0_0_0_4px_var(--color-accent-soft)]"
                      : "bg-[var(--color-border-light)]"
                  }`}
                />

                <motion.p
                  initial={{ opacity: 0, y: reduce ? 0 : 16 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, margin: "-80px" }}
                  transition={{ duration: reduce ? 0 : 0.6, ease: EASE }}
                  className={`text-2xl font-semibold leading-none tracking-tight text-[var(--color-accent)] sm:text-3xl lg:row-start-1 lg:pt-1 ${
                    flip ? "lg:col-start-3" : "lg:col-start-1 lg:text-right"
                  }`}
                >
                  {milestone.stage}
                </motion.p>

                <motion.div
                  initial={{ opacity: 0, y: reduce ? 0 : 16 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, margin: "-80px" }}
                  transition={{ duration: reduce ? 0 : 0.6, ease: EASE, delay: 0.08 }}
                  className={`lg:row-start-1 ${
                    flip ? "lg:col-start-1 lg:text-right" : "lg:col-start-3"
                  }`}
                >
                  <div className={flip ? "lg:ml-auto lg:max-w-[400px]" : "lg:max-w-[400px]"}>
                    <h3 className="text-base font-medium tracking-tight text-[var(--color-text-primary)] sm:text-lg">
                      {milestone.title}
                    </h3>
                    <p className="mt-1.5 text-sm leading-relaxed text-[var(--color-text-secondary)] sm:text-base">
                      {milestone.copy}
                    </p>
                  </div>
                </motion.div>
              </li>
            );
          })}
        </ol>
      </div>
    </section>
  );
}
