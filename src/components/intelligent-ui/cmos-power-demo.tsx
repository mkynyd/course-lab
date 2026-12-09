"use client";

import type { Expression } from "@/lib/chat/intelligent-ui/catalog";
import IntelligentSurface from "@/components/chat/intelligent-ui/surface";
import { makeSurface, type UISurface } from "@/lib/chat/intelligent-ui/surface-data";

// 动态功耗 P = C·V²·f，取 C = 10 pF、V = 1.2 V：P(µW) = 14.4 × f(MHz)。
const power: Expression = { op: "*", args: [14.4, { ref: "frequency" }] };
// 平均电流 I = P / V：I(µA) = 12 × f(MHz)。
const current: Expression = { op: "*", args: [12, { ref: "frequency" }] };

const CMOS_POWER_LAB: UISurface = makeSurface("landing-cmos-power", [
  {
    id: "controls",
    state: [{ name: "frequency", kind: "number", initial: 4, min: 1, max: 8, step: 1 }],
    nodes: [
      { id: "intro", type: "text", props: { text: "供电电压恒为 1.2 V。拖动时钟频率，观察动态功耗与平均电流如何变化。" } },
      { id: "frequency", type: "slider", props: { label: "时钟频率 f（MHz）", bind: "frequency" } },
    ],
  },
  {
    id: "readout",
    nodes: [
      { id: "power", type: "value", props: { label: "动态功耗 P", value: power, unit: "µW", digits: 1 } },
      { id: "current", type: "value", props: { label: "平均电流 I", value: current, unit: "µA", digits: 0 } },
      {
        id: "chart",
        type: "bar",
        props: {
          label: "频率变化时的动态功耗",
          unit: "µW",
          source: "demo",
          labels: ["当前功耗"],
          series: [
            {
              label: "当前值",
              values: [power],
            },
          ],
        },
      },
      { id: "note", type: "text", props: { text: "**演示数据**：只算动态功耗 P = C·V²·f，忽略静态功耗与温度。" } },
    ],
  },
]);

/**
 * 与 /chat 共用的真实智能界面渲染器，只换数据源。
 * 不启动 INP 上报，避免把落地页和文档访客计入聊天面板样本。
 */
export function CmosPowerDemo() {
  return <IntelligentSurface surface={CMOS_POWER_LAB} reportInp={false} />;
}
