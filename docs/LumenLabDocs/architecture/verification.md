# Verification

> 面向开发者：交付前必须读产物字节，验证不通过就阻止交付。

## 检查项

`src/lib/verification/artifact-verifier.ts`：

- 文件：存在、非空、扩展名与文件头一致。
- PDF：pdfjs 解析页数、逐页可提取文本、空页比例、全文最小字符、页面尺寸一致性。
- OOXML（DOCX/PPTX/XLSX）：解包回读正文，统计页/幻灯片、字符、空页。
- 内容：占位词（TODO/待补充/XXX/lorem 等）、预期章节、必需术语。

## 结果

```ts
{ pass, findings: [{ code, severity, message, page?, repair }], stats, checkedAt }
```

`repair` 路由到 `rebuild_artifact` / `regenerate_section` / `fix_text` / `attach_page_render` / `manual_review`。

## 交付门

`assertDeliverable(report)` 在有 error 时抛错。`artifact.build` 仅在验证通过后记录版本，因此“编译成功但内容为空/缺章”不会成为可下载产物。

## 评测

P7 基线脚本 `scripts/p7-e2e-baseline.ts` 在真实 21 页 `.ppt` 上执行解析 → 知识访问 → DOCX/LaTeX 构建 → 验证，报告写入 `_eval/signal-systems-2026/reports/p7-baseline/p7-report.md`。
