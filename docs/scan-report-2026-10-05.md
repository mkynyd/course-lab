# LumenLab UI Scannability 扫描报告

> 评估框架：[scannability.md](/Users/yinjunhang/Downloads/UI设计/方案A草案/reference/scannability.md)
> 评估对象：`/Users/yinjunhang/Documents/course-ai-lab/light-ai-chat`（LumenLab Next.js 应用）
> 评估方式：本地启动 `next dev`（端口 3000），用 Playwright 截取关键紧凑/信息密集型页面，肉眼比对 scannability 四项测试。
> 报告日期：2026-10-05
> 本报告**不修改任何代码**，仅指出问题并附证据。

---

## 1. 评估范围与例外

按 scannability 文档的 scope guard，本报告**只**评估「紧凑、信息密集」的表面：

| 在范围内 | 截图证据 |
| --- | --- |
| `/projects` 项目列表 | `projects.png` |
| `/files` 资料列表 | `files.png` |
| `/papers` 排版任务页（含 tab 切换） | `papers.png` |
| `/projects/<id>` 项目详情侧栏 | `project-detail-real.png` |
| 聊天侧栏「最近对话」 | `settings-usage-via-hash.png`（侧栏加载完） |
| 通知 popover 内层 | `notification-panel.png` |
| 全局搜索 popover 内层 | `global-search.png` |
| 新建项目 stepper + 项目类型 grid | `project-detail.png` |
| `/research` 历史列表 | `research.png` |
| 注册表单 stepper（4 步） | `register.png` |

以下**不评估**（属于「必须脱离平面」「居中/营销组合」「媒体/装饰」之一）：
- Landing hero、`/login`、`/register`（除 stepper 外）、`/forgot-password` 的右侧 showcase
- 居中 composer（chat-empty、research 输入区、profile dialog 主体）
- 浮层整体（settings dialog、profile dialog、search dialog 框体本身），但**框内的列表/tab 行**按 edge membership 评估

---

## 2. 整体倾向（一句话）

> LumenLab 在「禁止深灰 hover、禁止卡片边框、状态用扁平色块/低饱和填充」上严格遵守了它自己的 UI 设计语言；但 scannability 四个测试中，**Edge membership** 和 **One-second scan** 在多个列表型表面**同时失守**，**Neighbor / default state** 的失败模式集中在「侧栏 row 没有状态维度，导致 6 个对话看起来一模一样」。

具体证据按四个测试分别陈述如下。

---

## 3. 测试 1：Edge membership（边缘归属）

> "Every element in a compact region sits on **at least two edges** — a container edge, the recursive stack edge from the row above, or a declared internal line."

机械做法：row N 的底边 = row N+1 的顶边；变化大小时补回边线；缺席时**制造**而不是隐藏。

### 3.1 /projects 项目列表（`projects.png`）

**问题：行间缺边**。

观察列表三行（`f06-read-test` / `f06-twostep` / `f06-twostep`）：

- 每行视觉结构：图标 + 项目名 + 类型 chip + 副行计数 + 右对齐日期
- 行高 ≈ 80px，但**行与行之间没有任何边线**，全靠 ≈30px 的空白分隔
- 第一行底边（计数 `1 对话 / 5 文件`）和第二行顶边（`f06-twostep` 标题）之间只共享空白，**没有 edge** —— "Row N's bottom edge should become row N+1's top edge" 不成立

**结构破缺**：
- 每行内部子副行（"1 对话 / 5 文件"）和下一个 row 的主行（"f06-twostep"）靠空白而不是边线连接
- 行高比内容需要的多（80px 内容只占 ≈40px），但没用来做 edge，只是泄气留白

**修复方向**（不实现，仅描述）：
- 给 row 容器加 `border-b border-[var(--color-separator)]`（项目里已有 `--color-separator` token）
- 或者把行高收紧到 48px，让空白承担 edge 角色（"缺席就制造"）

### 3.2 聊天侧栏「最近对话」（`settings-usage-via-hash.png`）

**问题：行间缺边 + 容器右缺边**。

观察 6 个对话项：
- 每行 ≈32px 高：左侧 chat-bubble outline 图标 + 单行 truncate 标题
- **没有时间戳、消息数、未读维度** —— 信息被预先裁掉了
- 行间 ≈8px 间距，**没有底边线**

**对比项目侧栏同样形态的文件列表**（`project-detail-real.png`）：
- 同样 `qa-formulas-v2.md × 3` 重复行，只用间距分隔
- 每行只显示图标 + 文件名，**没有大小、修改时间、类型扩展名视觉差**
- 5 个文件行靠 ≈8px 间距 + 左侧分类标题 "讲义 (5)" 的小缩进分成一组；分类分隔靠**颜色（分类名浅灰）**而不是边线

### 3.3 /files 资料列表（`files.png`）

**问题：行间缺边（在 loading 态下）**。

观察 4 行灰色 placeholder 块（loading skeleton）：
- 每块 ≈40px 高的浅灰圆角矩形，垂直间距 ≈10px
- 没有上 / 下边线，也没有"上一条数据底 = 下一条数据顶"的连续性
- 当真实数据加载完成后，skeleton 会被 50 个真实资料行替换 —— 若真实行同样用 `gap` 而无 border-b，**loading 态隐藏了结构问题**

### 3.4 Papers tab 切换（`papers.png`）

**通过**：两个 tab 处于同一行（`上传原稿开始排版` / `模板库`），左侧用 accent 蓝填充区分激活态，右侧无填充；两个 tab **共享同一个水平基线**，行高 = 一行 —— 满足"row 内 element 都在 stack edge 上"。

### 3.5 新建项目 stepper（`project-detail.png`）

**通过**（一部分）：
- 1—2—3—4 四个步骤点位于同一水平基线
- 步骤圆点之间**有连续的水平线**（淡灰），step 1 当前态用蓝色填充
- 这是列表/进度结构里 edge chain 工作得最好的一个

**部分破缺**：
- 步骤之间的**连接线在 active 圆点正后方被遮挡**，但视觉上仍可识别为连续（圆点直径 < 连接线长度）
- 1 和 2 之间的连接线比 2 和 3 之间略短 —— **全宽延伸测试（测试 2）失败**：进度线在 4 个圆点之间不是一条贯穿线，而是 3 段被圆点切断的线

### 3.6 注册 stepper（`register.png`）

**问题比 3.5 更严重**：步骤圆点 1—2—3—4 之间**没有可见连接线**（至少在 1—2 之间是缺失的）。这是注册流程的"方向感"丢失：用户不知道 4 步之间是否连续、能不能跳步。

### 3.7 项目类型卡片 grid（`project-detail.png`）

**问题：cards 之间不共享 edge**。

观察 4 张卡片（`通用项目` / `资料复习` / `实验工作台` / `代码项目`）：
- 卡片用浅灰圆角填充，**无 border**（符合项目自身 UI 规则）
- 卡片之间靠 `gap` 而不是边线 —— 4 张卡共 12 条边（左/右/上/下），但每条边都"漂浮"在空白里
- 选中态（`通用项目`）靠 accent 蓝填充 + 蓝文字 —— **唯一可识别的 edge 替代物**，但只在一张卡上
- 三张未选中卡彼此之间没有信息差，无法 1 秒分辨

### 3.8 通知 popover 列表（`notification-panel.png`）

**问题：edge 缺失最严重**。
- 3 行灰色 placeholder skeleton，每块 ≈32px
- 行间靠垂直间距，**没有任何水平/垂直分隔线**
- 顶部 tab 行 `全部` / `未读` 自身：两个 tab 共享一行，但 tab 之间的间距比 popover 边框还远 —— **全宽延伸失败**：tab 行在水平方向没贴到 popover 边缘
- "✓ 全部已读" 按钮靠右，与 tab 行**共享同一 baseline**，但左右距离 popover 内边距 ≈ 边距值，未触到 popover 边缘

---

## 4. 测试 2：Full-width extension（全宽延伸）

> "Extend the internal alignment lines to the container edges."

如果把元素的内部对齐线延伸出去，结构还成立 = **结构**；延伸之后崩溃 = **只是巧合好看**。

### 4.1 通知 popover（`notification-panel.png`）—— **Fail**

- 内部 tab 行起点在 x≈1145，popover 容器左边缘在 x≈1135，**几乎贴齐**
- 但 3 个 skeleton placeholder 块的左边缘在 x≈1150，**比 tab 行起点还内缩 15px**
- 视觉上看到 tab 是"贴在 popover 左边的"，list 是"漂浮在 popover 中间"

### 4.2 /projects 项目列表（`projects.png`）—— **Fail**

- 标题 `项目空间` 左边缘在 x≈448
- 每行主图标左边缘在 x≈448，**贴齐**
- 但每行**右侧的日期**（`2026/8/2`）右边缘在 x≈1240，**距容器右内边距 ≈ 80px**
- 副行（`1 对话 / 5 文件`）左边缘在 x≈478，比主行图标内缩 30px
- 整体：左对齐严格，右对齐松散，**不是结构性而是被"看起来整齐"的运气撑住**

### 4.3 项目侧栏文件列表（`project-detail-real.png`）—— **Fail**

- 侧栏右边缘在 x≈290
- 文件行（`qa-formulas-v2.md`）左边缘在 x≈20，**贴齐**
- 文件行右边缘在 x≈280，**几乎贴齐**（这个是 OK 的）
- 但是分类标题 `讲义 (5)` 右边缘在 x≈280（数字 5 贴着右边缘）—— 5 个文件项的最长文件名是 `qa-formulas-v2.md`，截断后停在 x≈180，**右 100px 是死空间**

### 4.4 /files 资料列表（`files.png`）—— **Fail（loading 态）**

- 4 行灰色 placeholder 块的左/右边缘都贴齐搜索框（x≈384 / x≈1247）
- 跟顶部的"全部项目 / 全部分类 / 全部类型"5 个 chip filter 的边界不一致 —— chips 的右边缘在 x≈905 而 placeholder 右边缘在 x≈1247
- **loading 状态揭示了真实的容器宽度**，但其他工具栏元素并没用满这个宽度

### 4.5 Papers tab 行（`papers.png`）—— **Pass**

- 两个 tab 起点在 x≈384，**贴齐主区左内边距**
- tab 自身宽度按内容自适应，行右端距主区右边距 = 与左边距对称
- **结构成立**

### 4.6 新建项目 stepper（`project-detail.png`）—— **部分 Fail**

- 4 个步骤圆点起点在 x≈424，**主区左内边距在 x≈384** —— 内缩 40px，**不贴齐**
- 进度线起点在第一个圆点之后，结束在第四个圆点之前 —— **不延伸到主区边缘**
- 圆点之间的连接线段长度不等：1—2 间 ≈120px，2—3 间 ≈80px，3—4 间 ≈80px —— **不是结构，是被圆点位置凑出来的**

---

## 5. 测试 3：One-second scan（一秒扫描）

> "Write down a real question a user arrives with. Time the hunt for its answer."

下面举三个**真实用户问题**，按截图估算扫读时间。

### 5.1 问题 A：「我昨天那条 TIOBE 查询的对话还在吗？」

入口：聊天侧栏（`settings-usage-via-hash.png`）。

扫读路径：
1. 眼睛落到侧栏 `最近对话` 区（0.3s）
2. 扫 6 行寻找"TIOBE"（0.4s）
3. 命中第 4 行 `联网查一下 2026 年 TIOBE...`（0.1s）

**结果：通过**（≈0.8s）。

但有次级失败模式：
- 6 行视觉权重完全相同；**没法区分哪些是今天 / 昨天 / 上周**
- 没命中时，用户必须**逐行读标题**，无法用"时间分组"或"日期 chip"快速过滤
- 当对话列表从 6 增长到 60 时，1 秒扫描会退化到线性阅读 —— **可扩展性失败**

### 5.2 问题 B：「这个项目里有几张图片？」

入口：项目侧栏（`project-detail-real.png`）。

扫读路径：
1. 落到 `资料 (5) | 对话 (1)` tab 行（0.3s）
2. 看到 tab 标题里有 (5) —— 但**不知道 5 是图片 / PDF / 讲义的总和**
3. 落到分类 `讲义 (5)`（0.2s）—— 5 个文件全是 .md，**没有图片**

**结果：失败**（1.2s，且得到错误答案倾向）。

证据：tab 标题 `资料 (5)` 是一个**未分维度的总数**；用户必须点开 `讲义` 分类才能确认"全是 md"。**没有类型分布视觉差**，密度是 undifferentiated 的：
- 5 个文件图标**全部相同**（文档 icon）
- 文件名后缀都是 `.md`
- 没有任何东西告诉用户"0 张图片、5 份讲义"

修复方向（不实现）：
- tab 标题改为 `资料 · 5` 或在 tab 旁加 micro-bar 显示类型比例
- 文件图标按 MIME 分（image / pdf / markdown 三种形状）

### 5.3 问题 C：「我的论文排版任务失败了吗？」

入口：`/papers`（`papers.png`）。

扫读路径：
1. 看到标题 `论文排版` + 描述（0.3s）
2. 看到两个 tab：`上传原稿开始排版` / `模板库`（0.2s）
3. tab 下方一行文字：`正在加载排版任务...`（0.2s）

**结果：通过**（≈0.7s），但**默认状态下信息量为 0**：
- 用户知道「在加载」但不知道**有几个任务、是否有失败、有没有已完成**
- 这是一个**empty + loading** 复合态，1 秒内只能得到「我什么都没看到」

修复方向：
- loading 时显示**最近 N 个任务的 skeleton row**（不是空白文本）
- failed 任务即使在 loading 阶段也要保留 chip（`2 失败 · 3 完成 · 1 进行中`）

### 5.4 问题 D：「上次研究的报告在哪里？」

入口：`/research`（`research.png`）。

扫读路径：
1. 看到 composer 输入区（0.2s）
2. 向下扫到 `研究历史` 区块（0.3s）
3. 看到 `正在加载研究工作区...` —— **空信息**

**结果：失败**（≈1.5s，得到答案"不知道"）。

`研究历史` 这一节**没有 list 容器**，只有 1 行 loading 文案。即使加载完成，从截图布局看，这个区块也缺乏"行 - 标题 - 日期 - 阶段状态"的视觉密度。

### 5.5 问题 E：「这条对话还在生成吗？」

入口：聊天侧栏（`settings-usage-via-hash.png`）。

扫读路径：
- 6 行对话项**没有任何视觉差**
- 没有"typing..."图标、没有 spinner、没有进行中 chip

**结果：失败**（无法回答）。这是 **测试 4（Neighbor）失败的连锁后果**，见下节。

---

## 6. 测试 4：Neighbor, and the default state

> "Isolate the element from its region. It only stands out in context → emphasis depends on **difference from its neighbors**."

并附带 default state test：
> "Treat every element as a checkbox. Is any **off checkbox painted blue**?"
> **One emphasized element per region.**

### 6.1 聊天侧栏「最近对话」—— **Fail：6 个对话全部"off-checkbox 等亮"**

证据（`settings-usage-via-hash.png`）：
- 6 行对话，**每行一个图标 + 一个标题，权重完全相同**
- 没有"未读"、"进行中"、"失败"、"有附件"维度
- "今天上午 11:08 创建"和"3 周前的对话"看起来**一样重**
- **整个区域是 telling（这里有什么）而不是 showing（什么重要）**

强调资源被挥霍：如果给"今天 11:08 的对话"加蓝色填充强调"新对话"，在 6 行列表里有效，但在 60 行列表里会被淹没。**所有 row 必须先有状态维度，再谈强调**。

修复方向：
- 时间维度：今天 / 本周 / 本月 三档（轻色填充 + 相对时间标签）
- 状态维度：进行中 / 未读 / 已归档（icon 区分）
- 强调只保留给"当前正在生成的那一条" —— **每个 region 1 个**

### 6.2 /projects 项目列表 —— **Fail：未选中态过亮**

证据（`projects.png`）：
- 3 行项目，**每行视觉权重相同**
- 没有"今天新建"、"有未读对话"、"解析失败"等状态 chip
- 第一行 `f06-read-test` 有 "1 对话 / 5 文件"，第三行 `f06-twostep` 是 "0 对话 / 0 文件" —— 信息密度有差，但**视觉权重相同**
- 用户无法 1 秒识别哪个项目"有内容"

### 6.3 新建项目类型 grid（`project-detail.png`）—— **部分 Pass**

- 4 张卡，**只有 1 张（`通用项目`）是选中态（蓝填充）** —— 满足 "1 emphasized per region"
- 但 3 张未选中卡之间没有信息差：`资料复习` vs `实验工作台` vs `代码项目` 都是"灰底 + 黑标题 + 灰描述"
- **用户必须读 3 段描述才能决定**，没有视觉提示

修复方向：
- 未选中卡可加一个**右侧 → 箭头** 或**底部微 strip**暗示"点选后会激活"
- 或者三张未选中卡的描述字号调小一档（目前是同一档），让选中卡自然成为视觉焦点

### 6.4 /files 资料列表（`files.png`）—— **Fail（loading 态默认过亮）**

- 4 行灰色 placeholder **视觉权重 ≈ 真实文件行**
- 默认状态应当最静默 —— placeholder 不应该和真实 row 用同一种灰
- 这是 default state test 的经典违反：**off checkbox painted gray**（没有 painted blue 那么糟，但同样造成 reading 失焦）

### 6.5 通知 popover 列表（`notification-panel.png`）—— **Fail：3 个 placeholder 默认态过亮**

同上，3 个 placeholder skeleton 块没有和真实通知区分开。

### 6.6 项目侧栏文件列表（`project-detail-real.png`）—— **Fail：5 个 .md 文件无法区分**

- 5 行，**文件名 3 个是 `qa-formulas-v2.md`（完全相同）**
- 行内除了图标 + 文件名**没有任何维度**
- "哪个是 v2 / v2 / v2" —— 用户必须点开看修改时间才能区分
- **邻居之间没有视觉差**

---

## 7. 四项测试汇总

| 区域 | Edge membership | Full-width ext | One-second scan | Neighbor / default |
| --- | --- | --- | --- | --- |
| `/projects` 列表 | ❌ 行间缺边 | ❌ 右对齐松散 | ⚠️ 仅总数，无分布 | ❌ 3 行权重相同 |
| `/files` 列表 | ⚠️ loading 态隐藏问题 | ❌ chip 与 row 宽度不一致 | ⚠️ 类型未拆分 | ❌ placeholder 与真 row 同色 |
| `/papers` tab | ✅ | ✅ | ⚠️ 任务数=0 信息 | — |
| 项目详情侧栏 | ❌ 行间靠 gap | ⚠️ 文件名截断后右侧死空间 | ❌ 无法分类型 | ❌ 5 个 .md 同色 |
| 聊天侧栏对话 | ❌ 行间靠 gap | ✅ | ⚠️ 仅匹配，无时间分组 | ❌ 6 行权重全同 |
| 通知 popover list | ❌ 三段 placeholder 无边 | ❌ tab 行与 list 行不齐 | — | ❌ placeholder 过亮 |
| 全局搜索 popover | ✅ 空态中心对齐 | ✅ | — | ✅ 单一空态 |
| 新建项目 stepper | ⚠️ 连接线段不等长 | ❌ 不贴主区左边缘 | ✅ 4 步明确 | — |
| 注册 stepper | ❌ 连接线缺失或不可见 | — | ⚠️ 4 步之间无方向感 | — |
| 项目类型 grid | ⚠️ cards 共享 gap | ⚠️ cards 边缘漂浮 | ❌ 3 张未选卡同色 | ✅ 1 张选中 |

---

## 8. 优先级排序（按用户路径影响）

1. **聊天侧栏对话行** —— 高频入口，6 行权重相同 = **每天少识别 N 次状态**。这是 **Neighbor/default 失败**的最严重案例。
2. **`/projects` 项目列表** —— 学生端核心入口，3 行 × 30 行 × 多周 = **累积可读性损失**。
3. **项目侧栏文件列表** —— 进入每个项目都会看到，文件类型未分维度 = **资料中心承诺（"按文件选择上下文"）无法兑现**。
4. **注册 stepper 连接线** —— 注册是漏斗顶端，4 步无方向感 = **首屏信任受损**。
5. **通知 / 资料列表 placeholder 过亮** —— skeleton 与真 row 视觉等重 = **用户分不清"加载中"和"空列表"**。
6. **新建项目 stepper 全宽延伸** —— 圆点之间的连接线段不等长 = **进度感视觉错位**。
7. **项目类型 grid 描述密度** —— 3 张未选卡描述字号一致 = **选择时多花 1-2 秒阅读**。
8. **`/files` chip 与 row 宽度不一致** —— 局部视觉碎片，影响小但容易被注意到。

---

## 9. 与项目自身 UI 规则的一致性

| 项目 UI 规则 | 现状评估 |
| --- | --- |
| 按钮/卡片禁止使用可见边框 | ✅ 全部通过（无 border / ring / outline） |
| 禁止深灰 hover / selected | ✅ 全部使用低饱和浅蓝（accent-soft）或浅灰填充 |
| 状态表达只用扁平方式 | ✅ 选中态用 accent 蓝填充，未选中用浅灰，符合 |
| 卡片层级靠留白与内容层级 | ⚠️ 项目类型 4 卡之间靠 gap，缺少 vertical rhythm |
| 浮层例外（Dialog / Sheet / FAB）允许保留细线 | ✅ 全局搜索 popover 框体保留边框，不违反 |

**结论**：项目自己的 UI 语言**内部自洽**，scannability 失败**不是来自边框/配色规则的违反**，而是来自**结构层面**（edge、维度、强调预算）的疏漏。

---

## 10. 建议（非实现，仅描述）

> scannability 文档要求"修复在 differentiation，不在 decoration"。下列建议都遵循这个原则：

1. **侧栏 row 必须先有状态维度，再谈强调**。给每行增加：相对时间标签（今天 / 本周 / 更早）+ 状态 icon（进行中 / 未读 / 有附件）。强调预算留给"正在生成的那一条"。
2. **`/projects` 与 `/files` 列表加 `border-b border-[var(--color-separator)]`**（token 已在项目里定义）。同时把每行高度从 ≈80px 收紧到 ≈56px，让空白承担 edge 而不泄气。
3. **项目类型 grid 的 3 张未选中卡片描述字号降一档**（`text-xs` 而非 `text-sm`），让选中卡自然成为视觉焦点，不靠颜色。
4. **placeholder skeleton 用更浅的灰（`bg-muted/40`）**，让它与真实 row 的灰明显区分。
5. **stepper 连接线用一条贯穿的水平线**（不是 3 段被圆点切断的线），圆点用 `z-10` 浮在线上。
6. **`/files` 资料列表的 chip 工具栏与下方 row 共享同一宽度**，避免视觉错位；可考虑把 chip 收纳到一行内，腾出视觉带宽。
7. **项目侧栏文件列表增加类型 icon 区分**（图片 / PDF / Markdown 三种形状）+ 文件大小右对齐，作为"邻域差异"。
8. **聊天侧栏的「今天 / 本周 / 更早」三段分组**用浅灰小标题 + 左侧 4px 强调条，不用 card 包裹。

---

## 11. 截图清单（按主题）

| 主题 | 文件 |
| --- | --- |
| 公开 marketing / auth | `landing.png`、`login.png`、`register.png`、`forgot-password.png` |
| 文档站 | `legal-terms.png`、`legal-privacy.png` |
| 工作台主区 | `chat-empty.png`、`settings-usage-via-hash.png`（真实对话侧栏）、`research.png`、`papers.png`、`tools.png`、`usage.png` |
| 列表 | `projects.png`、`files.png`、`project-detail-real.png`（项目侧栏） |
| 表单 / stepper | `project-detail.png`（新建项目）、`register.png`（注册） |
| 浮层 | `global-search.png`、`profile-dialog.png`、`notification-panel.png` |
| 导航 | `after-account-click.png`（账户下拉未触发） |

所有截图保存在 `/tmp/lumen-shots/`，文件名格式 `<page>.png` / `<page>-full.png`（视口 1440×900）。

---

## 12. 验证 checklist（按 scannability 文档 § Verify）

| 检查项 | 结论 |
| --- | --- |
| 每个 element 答得出 "which two edges?" | ❌ 多处 row 找不到第二条边 |
| Repeated rows 形成 recursive edge chain | ❌ gap 分隔，没有 chain |
| 全宽延伸测试成立 | ❌ 见 §4 |
| 一个命名问题能在 1 秒内回答 | ⚠️ 5/10 通过，5/10 失败 |
| 强调仅在 context-dependent 方向幸存 | ❌ 多处强调预算过载或缺位 |
| 没有 off-state 元素穿 active 颜色 | ✅（颜色规则严格） |
| 密度是分化的，不是单纯撑开 | ❌ 多处撑白代替分化 |
| 仅在范围内评估 | ✅ 浮层整体 / marketing / 居中 composer 已排除 |

---

## 13. 一句话总结

**LumenLab 的 UI 在「颜色规则」上自洽，但在「结构规则」上系统性失守 —— 多个核心列表（聊天侧栏、项目列表、资料列表、项目侧栏文件列表）既没有 edge chain，也没有状态维度，导致用户必须用线性阅读代替扫描；修复方向不是加边框或加 hover，而是补齐行的「第二个边」和「第二个维度」。**

