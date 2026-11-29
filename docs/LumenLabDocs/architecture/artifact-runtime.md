# Artifact Runtime

> 面向开发者：构建产物是可版本、可验证、失败不伪造的字节，不是“模型说完成了”。

## 入口

`src/lib/artifacts/runtime/build-service.ts` 的 `buildArtifact`：

1. 在 `ARTIFACT_WORKSPACE_DIR`（默认系统临时目录）下为每次构建分配独立目录。
2. 按 kind 构建：`latex-pdf` 写 `main.tex` 编译；`docx` / `pptx` 由结构化 spec 生成。
3. 立即调用独立验证；不通过返回 `ok=false`，不写版本记录。
4. 通过后把原始文件保存到私有对象存储，`recordArtifactBuild` 记录版本、SHA-256、大小和 MIME。下载时验证文件指纹。

## 执行器

| 文件 | 职责 |
|---|---|
| `process.ts` | 进程组超时终止、日志脱敏截断、固定 HOME/TEXINPUTS 环境 |
| `latex.ts` | latexmk 优先，缺失时引擎直跑两次；零字节 PDF 视为失败 |
| `office.ts` | LibreOffice 独立 bridge（`ARTIFACT_SOFFICE_PATH`），与 TeX 环境解耦 |
| `generate-office.ts` | DOCX / PPTX 确定性生成 |
| `compute.ts` | 隔离 Python 进程将数值坐标转换成黑白 TikZ 线图或杆图 |
| `manifest.ts` | 内容寻址、版本号、失败标记 |

## 错误分类

`errors.ts` 输出 `missing_executable / missing_package / font_missing / latex_syntax / timeout / office_conversion / resource_limit / unknown`，并从 `file:line: ! ...` 提取首个诊断。

## 工具

- `artifact.compose` 从选定项目资料生成内容，复核后构建，通过后发布到对话和成果库。
- `artifact.build` 直接编译指定内容。`artifact.verify` 使用成果物 ID 读取已归属并发布的构建版本。
- 生成式 LaTeX 的生产编译由 Linux mount、PID 和网络命名空间隔离，只读挂载工具链，在一次性目录写入输出。

## 与 Paper 的关系

Paper Compiler 保持原路径不变；通用 Runtime 复用同名策略（进程上限、`-no-shell-escape`、日志脱敏），后续再抽取共享执行器。
