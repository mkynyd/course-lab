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
- `document.search` 支持对有歧义的候选启用百炼精排。精排请求限量发送摘录并记录用量，失败时保留关键词排序。
- `document.condition` 用于结构条件（空页、类型、最小长度）。
- `document.walk` 按 ordinal 分页枚举对象，以 `nextOrdinal` 续读。正文由 `document.read` 提供。
- `document.visual` 在资料包含未读出的公式、坐标或图形时读取指定页或对象，并记录可回指的视觉证据。

## 覆盖与证据

`gradeCoverage` 输出 `none / mentioned / described / detailed / complete`；`verdictFor` 区分 `material_absent`、`retrieval_miss`、`covered`。任务传入 `taskId` 时，检索与遍历会写入证据和覆盖台账，后续验证与交付可回指页码/对象。

## 工具

`registry.ts` 把文档工具接入项目 Agent，作用域为 `project.read`。工具依据本轮项目和勾选文件限定范围，覆盖记录关联当前执行。
