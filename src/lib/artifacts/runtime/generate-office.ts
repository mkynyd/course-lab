/**
 * P5 structured Office builders. These are deterministic generators used when
 * a task has structured content (outline, tables) and no need for LaTeX.
 */
import { writeFile } from "node:fs/promises";
import { join } from "node:path";
import {
  Document,
  HeadingLevel,
  Packer,
  Paragraph,
  Table,
  TableCell,
  TableRow,
  TextRun,
  WidthType,
} from "docx";
import PptxGenJS from "pptxgenjs";

export interface DocumentSection {
  heading?: string;
  paragraphs?: string[];
  bullets?: string[];
  table?: { header: string[]; rows: string[][] };
}

export interface DocumentSpec {
  title: string;
  subtitle?: string;
  sections: DocumentSection[];
}

export interface OfficeBuildResult {
  ok: boolean;
  path: string;
  bytes: number;
}

const HEADING_LEVELS = [
  HeadingLevel.TITLE,
  HeadingLevel.HEADING_1,
  HeadingLevel.HEADING_2,
  HeadingLevel.HEADING_3,
] as const;

export async function buildDocx(spec: DocumentSpec, outputDir: string, filename = "document.docx"): Promise<OfficeBuildResult> {
  const children: (Paragraph | Table)[] = [
    new Paragraph({ text: spec.title, heading: HeadingLevel.TITLE }),
  ];
  if (spec.subtitle) {
    children.push(new Paragraph({ children: [new TextRun({ text: spec.subtitle, italics: true })] }));
  }
  for (const section of spec.sections) {
    if (section.heading) {
      children.push(new Paragraph({ text: section.heading, heading: HEADING_LEVELS[1] }));
    }
    for (const paragraph of section.paragraphs ?? []) {
      children.push(new Paragraph({ children: [new TextRun(paragraph)] }));
    }
    for (const bullet of section.bullets ?? []) {
      children.push(new Paragraph({ text: bullet, bullet: { level: 0 } }));
    }
    if (section.table) {
      children.push(
        new Table({
          width: { size: 100, type: WidthType.PERCENTAGE },
          rows: [
            new TableRow({
              tableHeader: true,
              children: section.table.header.map(
                (cell) => new TableCell({ children: [new Paragraph({ children: [new TextRun({ text: cell, bold: true })] })] })
              ),
            }),
            ...section.table.rows.map(
              (row) =>
                new TableRow({
                  children: row.map((cell) => new TableCell({ children: [new Paragraph(cell)] })),
                })
            ),
          ],
        })
      );
    }
  }
  const document = new Document({ sections: [{ children }] });
  const buffer = await Packer.toBuffer(document);
  const path = join(outputDir, filename);
  await writeFile(path, buffer);
  return { ok: true, path, bytes: buffer.byteLength };
}

export async function buildPptx(spec: DocumentSpec, outputDir: string, filename = "slides.pptx"): Promise<OfficeBuildResult> {
  const pptx = new PptxGenJS();
  pptx.layout = "LAYOUT_16x9";
  pptx.title = spec.title;

  const cover = pptx.addSlide();
  cover.addText(spec.title, { x: 0.6, y: 1.8, w: 8.8, h: 1.2, fontSize: 34, bold: true });
  if (spec.subtitle) {
    cover.addText(spec.subtitle, { x: 0.6, y: 3.0, w: 8.8, h: 0.6, fontSize: 16, color: "555555" });
  }

  for (const section of spec.sections) {
    const slide = pptx.addSlide();
    if (section.heading) {
      slide.addText(section.heading, { x: 0.5, y: 0.4, w: 9, h: 0.7, fontSize: 24, bold: true });
    }
    const body: string[] = [
      ...(section.paragraphs ?? []),
      ...(section.bullets ?? []).map((bullet) => `• ${bullet}`),
    ];
    if (body.length) {
      slide.addText(body.join("\n"), { x: 0.6, y: 1.3, w: 8.8, h: 4.6, fontSize: 16, lineSpacingMultiple: 1.2 });
    }
    if (section.table) {
      slide.addTable(
        [section.table.header, ...section.table.rows].map((row) => row.map((cell) => ({ text: cell }))),
        { x: 0.6, y: 1.3, w: 8.8, fontSize: 12 }
      );
    }
  }

  const buffer = (await pptx.write({ outputType: "nodebuffer" })) as Buffer;
  const path = join(outputDir, filename);
  await writeFile(path, buffer);
  return { ok: true, path, bytes: buffer.byteLength };
}
