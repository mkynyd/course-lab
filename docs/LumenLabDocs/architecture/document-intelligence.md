# Document Intelligence

> 面向开发者：文档解析如何保留页/对象身份，而不是只产出一段 Markdown。

## 数据链路

1. `src/lib/document-pipeline/pipeline.ts` 选择解析器：`text-local` → `office-local` → `mineru-office`。
2. `office-local` 只在没有 MinerU Token 时接管 Office 文件，避免静默替换云端多模态结果。
3. `parse-job.ts` 每次解析创建 `DocumentParseRun`，成功后写 `DocumentPage` / `DocumentObject`、结构报告与 `parseReport.structure`。
4. MinerU 的内容列表用于保留正式页码和公式、对象的关系。解析结果中声明的空页有独立记录，原有 Markdown 继续供预览和文本索引使用。

## OOXML 对象解析

`src/lib/document-intelligence/ooxml.ts`：

- PPTX 按 `ppt/slides/slideN.xml` 排序，页号即幻灯片序号。
- 段落写为 `text` / `heading`，表格转 Markdown，图片记 `image` 对象。
- OMML 公式保留 MathML；MathType/Visio OLE 不猜内容，写 `formula` 对象并标 `unparsedReason`。
- DOCX 以显式分页符推进页号；XLSX 以工作表为页。

## 旧版 Office

`legacy.ts` 通过 LibreOffice 转 `.pptx/.docx/.xlsx` 后复用同一解析器；转换失败抛 `LegacyOfficeUnavailableError`，由 API 返回明确错误，不产出空内容。

旧版 `.ppt` 的页数和对象以原件的 LibreOffice 结构为准，从 FODP 保留 MathML 与 StarMath。MinerU 继续提供 Markdown 预览与图片资源。原生结构提取失败时保留云解析结果并标记。嵌入图像或页图可通过 `document.visual` 限量核对，调用作用域限定到当前项目与选定资料。

## 页级读取

`src/lib/files/document-pages.ts` 提供 `assembleDocumentPages`（页文本、空页原因、公式/图片/表格计数）与 `readPageWindow`（硬字符预算、`truncated` 标记），供 Knowledge Access 使用。
