/**
 * 统一任务路由表：业务模块只引用任务场景，不硬编码模型 ID。
 * 用户手动选择只影响普通主对话；标题、OCR、成果物等后台任务始终按本表调度。
 */
import {
  DEEPSEEK_CHAT_MODEL,
  KIMI_RESEARCH_MODEL,
  QWEN4_MAX_CHAT_MODEL,
  QWEN_CHAT_MODEL,
  isModelAvailable,
  isModelAllowedForScope,
  type ChatModel,
} from "@/lib/chat/model-catalog";

export type ModelTask =
  | "general_chat"
  | "deep_thinking"
  | "math_reasoning"
  | "coding"
  | "course_qa"
  | "rag_qa"
  | "latex"
  | "quick_chat"
  | "ocr"
  | "formula_recognition"
  | "basic_vision"
  | "title"
  | "intent"
  | "background"
  | "complex_vision"
  | "courseware_analysis"
  | "long_document"
  | "complex_agent"
  | "artifact_generation"
  | "artifact_quality_review"
  | "study_solve"
  | "study_second_opinion"
  | "study_verdict"
  | "deep_research";

type TaskRoute = {
  model: ChatModel;
  reasoningEffort: "low" | "high" | "max";
  description: string;
};

export const TASK_ROUTES: Readonly<Record<ModelTask, TaskRoute>> = {
  general_chat: { model: DEEPSEEK_CHAT_MODEL, reasoningEffort: "high", description: "通用对话与深度思考" },
  deep_thinking: { model: DEEPSEEK_CHAT_MODEL, reasoningEffort: "max", description: "复杂推理与长链思考" },
  math_reasoning: { model: DEEPSEEK_CHAT_MODEL, reasoningEffort: "max", description: "数学推导与核验" },
  coding: { model: DEEPSEEK_CHAT_MODEL, reasoningEffort: "high", description: "编程与代码修复" },
  course_qa: { model: DEEPSEEK_CHAT_MODEL, reasoningEffort: "high", description: "专业课问答" },
  rag_qa: { model: DEEPSEEK_CHAT_MODEL, reasoningEffort: "high", description: "RAG 知识库问答" },
  latex: { model: DEEPSEEK_CHAT_MODEL, reasoningEffort: "high", description: "LaTeX 生成与修复" },
  quick_chat: { model: QWEN_CHAT_MODEL, reasoningEffort: "low", description: "快速对话" },
  ocr: { model: QWEN_CHAT_MODEL, reasoningEffort: "low", description: "OCR 与文字识别" },
  formula_recognition: { model: QWEN_CHAT_MODEL, reasoningEffort: "low", description: "数学公式识别" },
  basic_vision: { model: QWEN_CHAT_MODEL, reasoningEffort: "low", description: "基础视觉理解" },
  title: { model: QWEN_CHAT_MODEL, reasoningEffort: "low", description: "会话标题生成" },
  intent: { model: QWEN_CHAT_MODEL, reasoningEffort: "low", description: "意图识别与分类" },
  background: { model: QWEN_CHAT_MODEL, reasoningEffort: "low", description: "低成本后台任务" },
  complex_vision: { model: QWEN4_MAX_CHAT_MODEL, reasoningEffort: "high", description: "复杂图表理解" },
  courseware_analysis: { model: QWEN4_MAX_CHAT_MODEL, reasoningEffort: "high", description: "课件分析" },
  long_document: { model: QWEN4_MAX_CHAT_MODEL, reasoningEffort: "high", description: "长文档处理" },
  complex_agent: { model: QWEN4_MAX_CHAT_MODEL, reasoningEffort: "max", description: "复杂 Agent 任务" },
  artifact_generation: { model: QWEN4_MAX_CHAT_MODEL, reasoningEffort: "high", description: "PDF/Word/PPT 成果物生成" },
  artifact_quality_review: { model: QWEN4_MAX_CHAT_MODEL, reasoningEffort: "high", description: "成果物质量验收" },
  study_solve: { model: DEEPSEEK_CHAT_MODEL, reasoningEffort: "high", description: "学习题主解" },
  study_second_opinion: { model: QWEN4_MAX_CHAT_MODEL, reasoningEffort: "high", description: "学习题第二独立解" },
  study_verdict: { model: DEEPSEEK_CHAT_MODEL, reasoningEffort: "high", description: "学习题核验裁决" },
  deep_research: { model: KIMI_RESEARCH_MODEL, reasoningEffort: "high", description: "Deep Research 专属" },
};

export function taskRoute(task: ModelTask): TaskRoute {
  return TASK_ROUTES[task];
}

/** 业务调用唯一入口：任务场景 → 逻辑模型。 */
export function modelForTask(task: ModelTask): ChatModel {
  const route = TASK_ROUTES[task];
  if (!isModelAvailable(route.model)) {
    throw new Error(`任务 ${task} 的目标模型不可用：${route.model}`);
  }
  const scope = task === "deep_research" ? "deep_research" : task === "title" || task === "intent" || task === "background" || task === "ocr" || task === "formula_recognition" ? "background" : "chat";
  if (!isModelAllowedForScope(route.model, scope)) {
    throw new Error(`模型 ${route.model} 不允许用于任务 ${task}`);
  }
  return route.model;
}

export function reasoningEffortForTask(task: ModelTask): "low" | "high" | "max" {
  return TASK_ROUTES[task].reasoningEffort;
}
