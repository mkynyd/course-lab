# 0021 P2–P7 运行时边界与交付门

状态：已接受（2026-11-29）

## 背景

P0 实测显示“解析成功”只等于文本落库：191 份资料没有页/对象元数据，长任务只读 2.3% 内容，产物无 PDF。P1 已建立页/对象表与模型层，P2–P7 需要把“能读全、能构建、能验证、能恢复”补齐，同时不整体替换现有 Harness。

## 决策

1. **三个逻辑 Worker**：Document Worker 负责 Office 转换/对象解析/OLE 标记；Artifact Worker 负责 LaTeX/Office 产物与构建日志；Compute Worker 负责受限 Python。初期共享设施，但依赖环境、权限、预算与故障隔离分开。
2. **本地 Office 解析只作兜底**：有 MinerU Token 时仍走云端多模态解析；没有 Token 时 `office-local` 接管，并把 OLE/MathType 明确标为未解析对象，不静默丢内容。
3. **Knowledge Access 读持久化结构**：六操作 + 全量 `walk` + 五级覆盖；禁止用 Top-K 结果冒充“已读全”。
4. **任务图节点级绑定**：TaskRun/TaskNode 落库，节点冻结 ModelBinding，状态每步写入；重启把 `running` 节点重试，已完成节点不重跑。
5. **构建即验证**：`artifact.build` 先构建再独立读字节验证；验证不通过不记录 `ArtifactVersion`，不返回可交付产物。
6. **错误必须分类**：构建失败返回 `missing_executable / missing_package / font_missing / latex_syntax / timeout / office_conversion` 等类别与 file:line，禁止伪造空 PDF。

## 后果

- 不迁移框架，复用 Durable Execution、Tool Registry、Policy、Audit、Paper Compiler；新增模块均为独立目录。
- 模型生成、VLM 回退、191 份全量任务与生产灰度仍依赖 Ark 模型服务开通；P7 只提供无模型基线。
- `office-local` 的图片暂不产出二进制资源，仅有对象标记；EMF/WMF 渲染与对象级置信度留待后续。
