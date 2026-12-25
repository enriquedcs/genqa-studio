import {
  AlignmentType,
  BorderStyle,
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
import type { OnePagePlan } from "@genqa/core/export";

const FONT = "Calibri";
const body = (text: string, opts: { bold?: boolean; italics?: boolean } = {}) =>
  new Paragraph({ spacing: { after: 40 }, children: [new TextRun({ text, font: FONT, size: 20, ...opts })] });
const heading = (text: string) =>
  new Paragraph({
    heading: HeadingLevel.HEADING_2,
    spacing: { before: 100, after: 30 },
    children: [new TextRun({ text, font: FONT, size: 21, bold: true, color: "1F4E79" })],
  });
const bullets = (items: string[]) =>
  items.map(
    (t) => new Paragraph({ bullet: { level: 0 }, spacing: { after: 0 }, children: [new TextRun({ text: t, font: FONT, size: 20 })] }),
  );

function cell(text: string, header = false, width?: number) {
  return new TableCell({
    width: width ? { size: width, type: WidthType.PERCENTAGE } : undefined,
    margins: { top: 40, bottom: 40, left: 80, right: 80 },
    shading: header ? { fill: "DCE6F1" } : undefined,
    children: [new Paragraph({ children: [new TextRun({ text, font: FONT, size: 18, bold: header })] })],
  });
}

const WIDTHS = [8, 40, 7, 7, 38];
const none = { style: BorderStyle.NONE, size: 0, color: "FFFFFF" };

/** Two sections side by side, to keep the plan on one page. */
function twoUp(left: Paragraph[], right: Paragraph[]) {
  const side = (children: Paragraph[]) =>
    new TableCell({ width: { size: 50, type: WidthType.PERCENTAGE }, margins: { right: 120 }, children });
  return new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    borders: { top: none, bottom: none, left: none, right: none, insideHorizontal: none, insideVertical: none },
    rows: [new TableRow({ children: [side(left), side(right)] })],
  });
}

/** Builds a Word document from the same one-page plan the Markdown export uses. */
export async function planToDocx(p: OnePagePlan): Promise<Blob> {
  const line = { style: BorderStyle.SINGLE, size: 4, color: "BFBFBF" };
  const riskTable = new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    borders: { top: line, bottom: line, left: line, right: line, insideHorizontal: line, insideVertical: line },
    rows: [
      new TableRow({ tableHeader: true, children: ["Risk", "Description", "Exp.", "Prio.", "Why"].map((h, i) => cell(h, true, WIDTHS[i])) }),
      ...p.risks.map(
        (r) => new TableRow({ children: [r.id, r.description, String(r.exposure), r.priority, r.rationale].map((t, i) => cell(t, false, WIDTHS[i])) }),
      ),
    ],
  });

  const children = [
    new Paragraph({
      heading: HeadingLevel.TITLE,
      spacing: { after: 40 },
      children: [new TextRun({ text: p.title, font: FONT, size: 32, bold: true })],
    }),
    ...(p.meta.length ? [body(p.meta.map((m) => `${m.label}: ${m.value}`).join("   ·   "))] : []),
    heading("Objective"),
    body(p.objective),
    ...(p.whatWeWillTest ? [heading("What we will test"), body(p.whatWeWillTest)] : []),
    twoUp([heading("In scope"), ...bullets(p.inScope)], [heading("Out of scope"), ...bullets(p.outOfScope)]),
    heading("Approach"),
    body(p.approach),
    ...bullets(p.layers),
    heading("Risks and priorities"),
    riskTable,
    twoUp([heading("Entry criteria"), ...bullets(p.entryCriteria)], [heading("Exit criteria"), ...bullets(p.exitCriteria)]),
    ...(p.openQuestions.length ? [heading("Open questions (answer before testing starts)"), ...bullets(p.openQuestions)] : []),
    twoUp(
      [heading("Deliverables"), ...bullets(p.deliverables)],
      [heading("Roles"), ...bullets(p.roles.map((r) => `${r.role}: ${r.responsibility}`))],
    ),
    ...(p.notes ? [heading("Notes and assumptions"), body(p.notes)] : []),
    heading("Approval"),
    body(`Reviewed and approved by ${p.approval.name || "________________"} (${p.approval.role}).   Date: ____________   Signature: ____________`),
    new Paragraph({
      alignment: AlignmentType.RIGHT,
      spacing: { before: 120 },
      children: [new TextRun({ text: "Drafted with GenQA Studio: AI drafts, code verifies, you sign off.", font: FONT, size: 16, italics: true, color: "7F7F7F" })],
    }),
  ];

  const doc = new Document({
    creator: "GenQA Studio",
    title: p.title,
    sections: [{ properties: { page: { margin: { top: 680, bottom: 680, left: 820, right: 820 } } }, children }],
  });
  return Packer.toBlob(doc);
}
