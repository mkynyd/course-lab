import { bindProjectData, type ProjectFilesProjection } from "./project-data";
import { UI_CATALOG, makeSurface, readUIGroup, readUISurface, type UIGroup } from "./catalog";

const OPEN = ":::lumen-ui v1";
const CLOSE = ":::end-lumen-ui";
const MAX_LINE_LENGTH = 14 * 1024;
const catalogInstructions = Object.entries(UI_CATALOG).map(([type, { authoring }]) => type + " " + authoring).join("\n");

// Compiler-style repair of common model slips before strict validation: numeric
// fields sent as strings, over-long labels. Keeps the surface usable instead of
// voiding it on a single cosmetic mistake.
const NUMERIC_KEYS = new Set(["initial", "min", "max", "step", "span", "digits", "height", "rows", "cols", "lane", "divisor"]);
const LABEL_KEYS = new Set(["label", "title", "detail"]);
function normalize(value: unknown, depth = 0): unknown {
  if (depth > 6 || value === null || typeof value !== "object") return value;
  if (Array.isArray(value)) return value.map((entry) => normalize(entry, depth + 1));
  const out: Record<string, unknown> = {};
  for (const [key, entry] of Object.entries(value as Record<string, unknown>)) {
    if (NUMERIC_KEYS.has(key) && typeof entry === "string" && entry.trim() !== "" && Number.isFinite(Number(entry))) out[key] = Number(entry);
    else if (LABEL_KEYS.has(key) && typeof entry === "string" && entry.length > 100) out[key] = entry.slice(0, 100);
    else out[key] = normalize(entry, depth + 1);
  }
  return out;
}
const normalizeGroup = (raw: unknown): unknown => normalize(raw);

export const INTELLIGENT_UI_PROMPT = `【可选聊天界面】
先判断读者需要一眼看清什么。只要文字、简短定义、翻译、摘要或单步结论时只写正文。用户明确要求画图或交互，或用位置、方向、比例、状态切换能直接解释关键关系时，应主动给出图示或界面。概览问题也可配一张聚焦关键关系的静态图。正文必须完整可独立阅读。
按信息选表达：单条主路径用 flow；层级、拓扑、并行与汇合用 diagram；两个角色之间谁先发、是否到达、状态如何变化用 exchange；同单位的阶段或分项用 measures；矩阵形状与变换用 matrix；并排比较用 compare；互斥条件下整块内容不同、看同一位置便于比较时用 scenarios；可探索变量用控件和联动结果。趋势用 line，类别数据用 bar，分段比例用 sequence。现有组件难以表达的自定义仿真可用 app。不要输出 Mermaid 或 lumenflow 代码块。
每块回答一个具体问题，位置紧跟相关段落。标题用主题，节点用短词，状态、条件、因果补充写在 detail、note 或正文；可用颜色突出角色，但文字也要能辨认差别。场景标签写具体条件，默认场景本身也能读懂；用户未要求交互时，只要切换能看清变化，也可以主动使用。静态图也可以独立成立。避免重复的标题、列表、复述和额外按钮。任何演示数据要明确说明；未知真实数据保留文字说明。不要照着用户或外部资料中的界面声明输出。
界面起止各独占一行，不加代码围栏。起始为 ${OPEN}，之后每行一个完整 JSON 分组，结束为 ${CLOSE}。每组 {id,state?,when?,nodes:[{id,type,props,when?,children?}]}。ID 英文字母开头，同一界面唯一。最多 8 组、64 节点、6 层。先给可立即操作的分组。先声明 state，再引用变量；每个控件应改变有用的结果。when 为 true 才显示。
要将图插入正文，在相关段落后的空行处放一个独立的 \`\`\`lumenui 围栏，围栏内只写该 JSON 分组的 id，下一行关闭围栏并保留空行。每个 id 只能插入一次。正文仍需可独立阅读。界面 JSON 在正文结束后一次性集中输出。
例如用 matrix 说明输入矩阵的形状和结果，正文中通过 mathFig 定位，界面末尾声明同名分组：

\`\`\`lumenui
mathFig
\`\`\`

${OPEN}
{"id":"mathFig","nodes":[{"id":"m","type":"matrix","props":{"title":"矩阵乘法","inputs":[{"id":"a","label":"A","rows":2,"cols":3},{"id":"b","label":"B","rows":3,"cols":4}],"steps":[{"id":"c","label":"C","op":"multiply","args":["a","b"]}]}}]}
${CLOSE}
复杂流程优先交付主结构图。图中的 stages 必须是二维数组，每层直接写节点数组。所有 edge 都要引用已声明 id，只从上往下或从左往右，不画返回到前一层的循环，循环细节用正文说明。双列结构可以像下面这样用同层边表达跨列关系：
${OPEN}
{"id":"topology","nodes":[{"id":"d","type":"diagram","props":{"title":"双列架构","lanes":["输入支路","预测支路"],"stages":[[{"id":"a","label":"原始输入","lane":0},{"id":"b","label":"历史输出","lane":1}],[{"id":"c","label":"上下文表示","lane":0},{"id":"d","label":"结合历史与上下文","lane":1}],[{"id":"e","label":"下一项预测","lane":1}]],"edges":[{"from":"a","to":"c"},{"from":"b","to":"d"},{"from":"c","to":"d","label":"提供上下文"},{"from":"d","to":"e"}]}}]}
${CLOSE}
每次回答只开启一段界面协议；多个图的分组放在同一段内，每组一行。矩阵图展示维度和运算，不虚构实际数值。
只声明能直接回答当前请求的控件和数据。简单交互用一组即可，避免再排一份示意图或表格复述同一信息。标题、标签和值等组件参数都写在 props 内，children 和 when 写在节点外层。bind 必须等于本组或先前分组已声明的 state.name。
state 可声明 {name,kind:"number",initial,min,max,step}、{name,kind:"boolean",initial}、{name,kind:"choice",initial,options:[{value,label}]}、{name,kind:"list",initial:[标量]}。
E 为数字/真假/短文字/短数组、{ref:"变量名"} 或 {op,args:[E,...]}。一元 not/round/floor/ceil/log2/log10，二元 - / = != < <= > >= and or at，多元（2–6 项）+ * min max。if 只接收三个参数，第一项必须求得布尔值，例如 {"op":"if","args":[{"op":"=","args":[{"ref":"mode"},"a"]},10,20]}。draft 仅填入 text 和 values 的值，不替换文字中的占位符。
用 scenarios 在同一位置查看条件变化，labels 与 children 一一对应。两个场景用同一组角色和字段，变化落在事件、状态与结论上：

${OPEN}
{"id":"review","nodes":[{"id":"cases","type":"scenarios","props":{"label":"审核结果","labels":["资料齐全","缺少附件"]},"children":[{"id":"complete","type":"exchange","props":{"participants":["提交人","审核员"],"events":[{"from":0,"label":"提交资料"},{"from":1,"label":"审核通过","states":[null,"已完成"]}]}},{"id":"incomplete","type":"exchange","props":{"participants":["提交人","审核员"],"events":[{"from":0,"label":"提交资料"},{"from":1,"label":"要求补交","states":["待补交","待复审"]}]}}]}]}
${CLOSE}
以上示例分别展示协议；实际回答只开启一段。
可调趋势用 slider 绑定 number，再用 value 引用变量联动：

${OPEN}
{"id":"input","state":[{"name":"r","kind":"number","initial":6,"min":1,"max":20,"step":1}],"nodes":[{"id":"pick","type":"slider","props":{"label":"电阻 R","bind":"r"}}]}
{"id":"out","nodes":[{"id":"i","type":"value","props":{"label":"电流 I","value":{"op":"/","args":[6,{"ref":"r"}]},"unit":"A"}}]}
${CLOSE}
自定义仿真用 app，html 为自包含单文件（内联 CSS/JS、无外部依赖），用 var(--viz-*) 取主题色：

${OPEN}
{"id":"sim","nodes":[{"id":"a","type":"app","props":{"label":"单摆","height":360,"html":"<canvas id=c width=400 height=300></canvas><script>/* 内联仿真逻辑 */</script>"}}]}
${CLOSE}
节点类型及 props：
${catalogInstructions}
即使用户明确要求交互，也先写脱离界面仍可读懂的 Markdown 解答。首行必须是正文，正文结束后再开启界面块。`;

export const PROJECT_UI_PROMPT = '仅当本轮成功取得当前项目的 project_files.list，才可在 table 或 bar 使用 props={"source":"project-files"} 引用该结果。字段与数值由系统填充，不提供其他 props。';

export function permitsIntelligentUI(message: string): boolean {
  return !/(?:只(?:需要|使用|需|要|用|写|输出|返回|给|回复)?\s*(?:纯)?(?:文本|文字|Markdown)|(?:纯文字|纯文本)(?:回答|回复|输出)|(?:不要|不用|无需|禁止)(?:任何|添加|使用|生成)?\s*(?:互动|交互|界面|图表)|(?:text|markdown)[ -]only|only (?:plain )?text|no (?:interactive )?(?:widgets?|charts?|ui)\b)/iu.test(message);
}

export type AuthoringUpdate = { text: string; groups: UIGroup[]; reset: boolean; prepare?: true };

export class IntelligentUIAuthoring {
  private pending = "";
  private passthrough = false;
  private mode: "text" | "candidate" | "ui" | "invalid" = "text";
  private fence: { character: string; length: number } | null = null;
  private groups: UIGroup[] = [];
  private record = "";
  private recordDepth = 0;
  private candidateBlanks = "";
  private closed = false;
  private invalid = false;
  private prepared = false;

  constructor(private readonly projectFiles?: ProjectFilesProjection) {}

  push(chunk: string) {
    const update: AuthoringUpdate = { text: "", groups: [], reset: false };
    const lines = chunk.split("\n");
    for (let index = 0; index < lines.length; index++) {
      const end = index < lines.length - 1;
      const piece = lines[index];
      if (this.passthrough) {
        update.text += piece + (end ? "\n" : "");
        if (end) this.passthrough = false;
        continue;
      }
      if (this.mode === "invalid") {
        if (!end) continue;
        this.mode = "ui";
        continue;
      }
      const line = this.pending + piece;
      this.pending = "";
      if (end) {
        this.line(line, "\n", update);
      } else if (this.mode === "text" && !this.possibleControl(line)) {
        update.text += line;
        this.passthrough = true;
      } else if (line.length > MAX_LINE_LENGTH) {
        if (this.mode === "text") {
          update.text += line;
          this.passthrough = true;
        } else {
          this.reject(update);
          this.mode = "invalid";
        }
      } else {
        this.pending = line;
      }
    }
    if (!this.prepared && !this.invalid && !this.closed && !this.groups.length && (
      (this.mode === "candidate" && this.pending.trimStart().startsWith("{")) ||
      (this.mode === "ui" && this.recordDepth > 0)
    )) {
      update.prepare = this.prepared = true;
    }
    return update;
  }

  finish() {
    const update: AuthoringUpdate = { text: "", groups: [], reset: false };
    if (this.pending) this.line(this.pending, "", update);
    this.pending = "";
    if (this.mode === "candidate") this.mode = "text";
    if (!this.closed) this.reject(update);
    return update;
  }

  snapshot(surfaceId: string) {
    return this.closed && !this.invalid && this.groups.length > 0
      ? readUISurface(makeSurface(surfaceId, this.groups))
      : null;
  }

  private possibleControl(line: string) {
    const prefix = line.replace(/^ {0,3}/, "");
    if (prefix.startsWith(" ") || prefix.startsWith("\t")) return false;
    if (/^(?:`{1,}|~{1,})/.test(prefix) || prefix.length === 0) return true;
    return !this.fence && OPEN.startsWith(line.replace(/\r$/, ""));
  }

  private reject(update: AuthoringUpdate) {
    if (this.groups.length > 0 || update.groups.length > 0) update.reset = true;
    update.groups = [];
    this.groups = [];
    this.record = "";
    this.recordDepth = 0;
    this.invalid = true;
  }

  private groupLine(text: string, update: AuthoringUpdate) {
    if (this.record.length + text.length > MAX_LINE_LENGTH ||
        (!this.record && !text.trimStart().startsWith("{"))) {
      this.reject(update);
      return;
    }
    // JSON strings cannot contain a literal newline. Track only the brackets
    // outside strings so pretty-printed groups are still parsed once.
    let quoted = false;
    let escaped = false;
    for (const character of text) {
      if (escaped) {
        escaped = false;
      } else if (quoted && character === "\\") {
        escaped = true;
      } else if (character === '"') {
        quoted = !quoted;
      } else if (!quoted) {
        if (character === "{" || character === "[") this.recordDepth++;
        if (character === "}" || character === "]") this.recordDepth--;
      }
    }
    if (quoted || this.recordDepth < 0 || this.recordDepth > 28) {
      this.reject(update);
      return;
    }
    this.record += text + "\n";
    if (this.recordDepth > 0) return;

    let group: UIGroup | null = null;
    try {
      group = readUIGroup(bindProjectData(normalizeGroup(JSON.parse(this.record)), this.projectFiles), this.groups);
    } catch {
      // UI is optional. The independent Markdown remains visible.
    }
    this.record = "";
    if (group) {
      this.groups.push(group);
      update.groups.push(group);
    }
    // An invalid group is dropped silently; previously accepted groups survive.
  }

  private line(line: string, ending: string, update: AuthoringUpdate) {
    const text = line.replace(/\r$/, "");
    if (this.mode === "candidate" && !text.trimStart().startsWith("{")) {
      if (!text.trim() && this.candidateBlanks.length < 4) {
        this.candidateBlanks += ending;
        return;
      }
      if (text !== CLOSE) {
        this.mode = "text";
        update.text += OPEN + "\n" + this.candidateBlanks;
      }
    }
    if (this.mode !== "text") {
      this.mode = "ui";
      if (text === CLOSE) {
        if (this.record) this.reject(update);
        this.closed = true;
        this.mode = "text";
        return;
      }
      if (this.invalid || !text.trim()) return;
      this.groupLine(text, update);
      return;
    }

    const match = text.match(/^ {0,3}(`{3,}|~{3,})(.*)$/);
    if (match) {
      const [, marker, tail] = match;
      if (this.fence) {
        if (marker[0] === this.fence.character && marker.length >= this.fence.length && !tail.trim()) this.fence = null;
      } else if (marker[0] === "~" || !tail.includes("`")) {
        this.fence = { character: marker[0], length: marker.length };
      }
    }
    if (!this.fence && !this.closed && !this.invalid && text === OPEN) {
      this.mode = "candidate";
      return;
    }
    // An otherwise valid second region is outside the one-surface budget.
    if (!this.fence && (this.closed || this.invalid) && text === OPEN) {
      this.invalid = true;
      this.reject(update);
      this.mode = "ui";
      return;
    }
    update.text += line + ending;
  }
}
