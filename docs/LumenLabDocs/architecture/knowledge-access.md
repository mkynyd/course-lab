# Knowledge Access

> 面向开发者：Agent 读资料走页/对象结构，不再用 Top-K 采样代替全量覆盖。

## 模块

| 文件 | 职责 |
|---|---|
| `src/lib/knowledge/document-access.ts` | 纯函数：toc / read / search / locate / objects / condition / walk / coverage |
| `src/lib/knowledge/repository.ts` | 从 `DocumentParseRun` 载入内存索引，校验 `FileAsset.userId` |
| `src/lib/knowledge/service.ts` | 统一入口，按请求路由，可选写台账 |
| `src/lib/knowledge/ledger.ts` | `KnowledgeCoverage` / `EvidenceRecord` |

## 六操作语义

- `document.read` 支持按页或对象序号，`maxChars` 是硬预算，超出返回 `truncated=true`。
- `document.search` 返回页码、对象 id、摘录与 locator；省略 `file` 时跨项目文件检索。
- `document.condition` 用于结构条件（空页、类型、最小长度）。
- `document.walk` 按 ordinal 遍历全部对象，是“读全”的入口。

## 覆盖与证据

`gradeCoverage` 输出 `none / mentioned / described / detailed / complete`；`verdictFor` 区分 `material_absent`、`retrieval_miss`、`covered`。任务传入 `taskId` 时，检索与遍历会写入证据和覆盖台账，后续验证与交付可回指页码/对象。

## 工具

`registry.ts` 注册 `document.toc`、`document.read`、`document.search`、`document.locate`、`document.objects`、`document.condition`，均为 L1 只读，作用域 `project.read`。
