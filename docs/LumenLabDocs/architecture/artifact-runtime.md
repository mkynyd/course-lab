# Artifact Runtime

> 面向开发者：构建产物是可版本、可验证、失败不伪造的字节，不是“模型说完成了”。

## 入口

`src/lib/artifacts/runtime/build-service.ts` 的 `buildArtifact`：

1. 在 `ARTIFACT_WORKSPACE_DIR`（默认 `output/artifact-runtime`）下建隔离目录。
2. 按 kind 构建：`latex-pdf` 写 `main.tex` 编译；`docx` / `pptx` 由结构化 spec 生成。
3. 立即调用独立验证；不通过返回 `ok=false`，不写版本记录。
4. 通过后 `recordArtifactBuild` 写 `ArtifactBuild` + `ArtifactVersion`（sha256、bytes、mime）。

## 执行器

| 文件 | 职责 |
|---|---|
| `process.ts` | 进程组超时终止、日志脱敏截断、固定 HOME/TEXINPUTS 环境 |
| `latex.ts` | latexmk 优先，缺失时引擎直跑两次；零字节 PDF 视为失败 |
| `office.ts` | LibreOffice 独立 bridge（`ARTIFACT_SOFFICE_PATH`），与 TeX 环境解耦 |
| `generate-office.ts` | DOCX / PPTX 确定性生成 |
| `manifest.ts` | 内容寻址、版本号、失败标记 |

## 错误分类

`errors.ts` 输出 `missing_executable / missing_package / font_missing / latex_syntax / timeout / office_conversion / resource_limit / unknown`，并从 `file:line: ! ...` 提取首个诊断。

## 工具

`artifact.build`（L2）与 `artifact.verify` 已注册；构建工具返回路径、验证报告与版本信息，不自动发布到项目成果列表。

## 与 Paper 的关系

Paper Compiler 保持原路径不变；通用 Runtime 复用同名策略（进程上限、`-no-shell-escape`、日志脱敏），后续再抽取共享执行器。
