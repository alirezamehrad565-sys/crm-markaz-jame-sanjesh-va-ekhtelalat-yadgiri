// گزارش طرح ارتقای «مداخله‌ها و کتابخانه» — حلقهٔ داده و بینش مدیر
// تولید docx فارسی RTL با docx-js — الگوی پوش R1 (سازگار با MS Office/WPS) + پالت MC-1 پزشکی
import {
  AlignmentType, BorderStyle, Document, Footer, HeadingLevel, LevelFormat,
  NumberFormat, PageBreak, PageNumber, Packer, Paragraph, SectionType,
  ShadingType, Table, TableCell, TableLayoutType, TableRow, TableOfContents,
  TextRun, WidthType
} from "docx";
import fs from "node:fs";

// ─── پالت MC-1 (Medical Blue) از design-system + توکن جدول ───
const P = {
  bg: "F5F8FC", primary: "1A5276", accent: "2E86C1", body: "000000", secondary: "707070",
  cover: { titleColor: "1A5276", subtitleColor: "606060", metaColor: "707070", footerColor: "A0A0A0" },
  table: { headerBg: "2E86C1", headerText: "FFFFFF", innerLine: "D0DDE8", surface: "EDF3F8" }
};

const FA = { ascii: "Tahoma", hAnsi: "Tahoma", cs: "Tahoma" };
const MONO = { ascii: "Courier New", hAnsi: "Courier New", cs: "Courier New" };

const NB = { style: BorderStyle.NONE, size: 0, color: "FFFFFF" };
const noBorders = { top: NB, bottom: NB, left: NB, right: NB };
const allNoBorders = { top: NB, bottom: NB, left: NB, right: NB, insideHorizontal: NB, insideVertical: NB };

// ─── ران‌ها و پاراگراف‌های RTL ───
function t(text, o = {}) {
  return new TextRun({
    text, font: FA, size: o.size ?? 24, sizeComplexScript: o.size ?? 24,
    bold: !!o.bold, boldComplexScript: !!o.bold,
    italics: !!o.italics, color: o.color ?? P.body, rightToLeft: true
  });
}
function code(text, o = {}) {
  return new TextRun({
    text, font: MONO, size: o.size ?? 20, sizeComplexScript: o.size ?? 20,
    bold: !!o.bold, color: o.color ?? "20547E", rightToLeft: false
  });
}
function para(runs, o = {}) {
  return new Paragraph({
    bidirectional: true,
    // تراز راست (نه justify) — مایگریشن justify فارسی در برخی چیدمان‌ها حلقهٔ بی‌پایان چیدمان می‌سازد
    alignment: o.align ?? AlignmentType.RIGHT,
    spacing: { line: 312, after: o.after ?? 140, before: o.before ?? 0 },
    children: runs,
    ...(o.indent ? { indent: o.indent } : {})
  });
}
function heading(text, level, o = {}) {
  const size = level === HeadingLevel.HEADING_1 ? 30 : 26;
  const before = o.before ?? (level === HeadingLevel.HEADING_1 ? 360 : 280);
  return new Paragraph({
    heading: level,
    bidirectional: true,
    alignment: AlignmentType.RIGHT,
    keepNext: true,
    spacing: { line: Math.ceil((size / 2) * 23), lineRule: "atLeast", before, after: 160 },
    children: [new TextRun({
      text, font: FA, size, sizeComplexScript: size,
      bold: true, boldComplexScript: true, color: P.primary, rightToLeft: true
    })]
  });
}
function item(num, runs, o = {}) {
  // بند شماره‌دار دستی (بدون شماره‌گذاری خودکار Word) — شماره فارسی پررنگ در آغاز
  return para([t(`${num} `, { bold: true, color: P.primary }), ...runs], o);
}

// ─── جدول RTL افقی-خطی (الگوی Horizontal-Only) ───
function cell(runsOrText, o = {}) {
  const runs = Array.isArray(runsOrText) ? runsOrText : [t(String(runsOrText), { size: o.size ?? 21, bold: o.bold, color: o.color })];
  return new TableCell({
    ...(o.width ? { width: { size: o.width, type: WidthType.PERCENTAGE } } : {}),
    ...(o.fill ? { shading: { type: ShadingType.CLEAR, fill: o.fill } } : {}),
    margins: { top: 70, bottom: 70, left: 110, right: 110 },
    verticalAlign: "top",
    children: [new Paragraph({
      bidirectional: true,
      alignment: o.align ?? AlignmentType.RIGHT,
      spacing: { line: 312, after: 0 },
      children: runs
    })]
  });
}
function makeTable(headers, rows, widths) {
  const headerRow = new TableRow({
    tableHeader: true, cantSplit: true,
    children: headers.map((h, i) => new TableCell({
      width: { size: widths[i], type: WidthType.PERCENTAGE },
      shading: { type: ShadingType.CLEAR, fill: P.table.headerBg },
      margins: { top: 80, bottom: 80, left: 110, right: 110 },
      verticalAlign: "top",
      children: [new Paragraph({
        bidirectional: true, alignment: AlignmentType.RIGHT, spacing: { line: 312, after: 0 },
        children: [new TextRun({ text: h, font: FA, size: 21, sizeComplexScript: 21, bold: true, boldComplexScript: true, color: P.table.headerText, rightToLeft: true })]
      })]
    }))
  });
  const dataRows = rows.map((r, ri) => new TableRow({
    cantSplit: true,
    children: r.map((c, ci) => cell(c, { width: widths[ci], fill: ri % 2 === 0 ? P.table.surface : "FFFFFF" }))
  }));
  return new Table({
    visuallyRightToLeft: true,
    width: { size: 100, type: WidthType.PERCENTAGE },
    layout: TableLayoutType.FIXED,
    borders: {
      top: { style: BorderStyle.SINGLE, size: 6, color: P.accent },
      bottom: { style: BorderStyle.SINGLE, size: 6, color: P.accent },
      left: NB, right: NB,
      insideHorizontal: { style: BorderStyle.SINGLE, size: 2, color: P.table.innerLine },
      insideVertical: NB
    },
    rows: [headerRow, ...dataRows]
  });
}
function tableTitle(text) {
  return new Paragraph({
    bidirectional: true, alignment: AlignmentType.RIGHT, keepNext: true,
    spacing: { line: 312, before: 160, after: 100 },
    children: [t(text, { bold: true, size: 22, color: P.primary })]
  });
}

// ─── بلوک وایرفریم متنی (خانهٔ سایه‌دار با خط حاشیهٔ راست) ───
function wireBox(lines, caption) {
  const paras = lines.map((ln) => new Paragraph({
    bidirectional: true,
    alignment: AlignmentType.RIGHT,
    spacing: { line: 312, after: 40 },
    children: [t(ln, { size: 21, color: "1C2A3D" })]
  }));
  const cap = caption ? [new Paragraph({
    bidirectional: true, alignment: AlignmentType.RIGHT,
    spacing: { line: 280, before: 60, after: 40 },
    children: [t(caption, { size: 18, italics: true, color: P.secondary })]
  })] : [];
  return new Table({
    visuallyRightToLeft: true,
    width: { size: 100, type: WidthType.PERCENTAGE },
    layout: TableLayoutType.FIXED,
    borders: { ...allNoBorders, right: { style: BorderStyle.SINGLE, size: 12, color: P.accent } },
    rows: [new TableRow({
      children: [new TableCell({
        shading: { type: ShadingType.CLEAR, fill: P.bg },
        margins: { top: 120, bottom: 120, left: 220, right: 220 },
        verticalAlign: "top",
        children: [...paras, ...cap]
      })]
    })]
  });
}
function gap(after = 160) { return new Paragraph({ spacing: { after }, children: [] }); }

// ─── پوش R1 (نسخهٔ RTL — تراز راست، حاشیهٔ اکسنت راست) ───
function splitFaTitle(title, charsPerLine) {
  if (title.length <= charsPerLine) return [title];
  const words = title.split(" ");
  const lines = [];
  let cur = "";
  for (const w of words) {
    if ((cur + " " + w).trim().length > charsPerLine && cur) { lines.push(cur.trim()); cur = w; }
    else cur = (cur + " " + w).trim();
  }
  if (cur) lines.push(cur.trim());
  if (lines.length > 1 && lines[lines.length - 1].length <= 2) {
    const last = lines.pop();
    lines[lines.length - 1] += " " + last;
  }
  return lines;
}
function calcTitleLayoutFa(title, maxWidthTwips, preferredPt = 38, minPt = 24) {
  const charWidth = (pt) => pt * 11; // میانگین عرض نویسهٔ فارسی (شامل فاصله) — تنگ‌تر از CJK
  let pt = preferredPt, lines;
  while (pt >= minPt) {
    const cpl = Math.floor(maxWidthTwips / charWidth(pt));
    if (cpl < 2) { pt -= 2; continue; }
    lines = splitFaTitle(title, cpl);
    if (lines.length <= 3) break;
    pt -= 2;
  }
  if (!lines || lines.length > 3) { lines = splitFaTitle(title, Math.floor(maxWidthTwips / charWidth(minPt))); pt = minPt; }
  return { titlePt: pt, titleLines: lines };
}
function calcCoverSpacing(p) {
  const SAFETY = 1200, FOOTER_MIN = 800;
  const usable = 16838 - SAFETY;
  const titleH = p.titleLineCount * (p.titlePt * 23 + 200);
  const subH = p.hasSubtitle ? (12 * 23 + 600) : 0;
  const lblH = p.hasLabel ? (10 * 23 + 600) : 0;
  const metaH = p.metaLineCount * (11 * 23 + 110);
  const fixedH = 500 + 3 * 300;
  const content = titleH + subH + lblH + metaH + fixedH;
  const remaining = Math.max(usable - content, 400);
  const rawTop = Math.floor(remaining * 0.45), rawBottom = Math.floor(remaining * 0.45);
  const bottomSpacing = Math.max(rawBottom, FOOTER_MIN);
  const topSpacing = Math.max(rawTop - Math.max(0, FOOTER_MIN - rawBottom), 400);
  return { topSpacing, bottomSpacing };
}
function buildCoverR1RTL(cfg) {
  const C = cfg.palette;
  const padR = 1200, padL = 800;
  const availableWidth = 11906 - padR - padL - 300;
  const { titlePt, titleLines } = calcTitleLayoutFa(cfg.title, availableWidth, 38, 24);
  const titleSize = titlePt * 2;
  const sp = calcCoverSpacing({
    titleLineCount: titleLines.length, titlePt,
    hasSubtitle: !!cfg.subtitle, hasLabel: !!cfg.kicker,
    metaLineCount: (cfg.metaLines || []).length
  });
  const accentRight = { style: BorderStyle.SINGLE, size: 8, color: C.accent, space: 12 };
  const children = [];
  children.push(new Paragraph({ spacing: { before: sp.topSpacing }, children: [] }));
  if (cfg.kicker) {
    children.push(new Paragraph({
      bidirectional: true, alignment: AlignmentType.RIGHT,
      indent: { right: padR, left: padL }, spacing: { after: 500 },
      border: { bottom: { style: BorderStyle.SINGLE, size: 6, color: C.accent, space: 8 } },
      children: [new TextRun({ text: cfg.kicker, font: FA, size: 21, sizeComplexScript: 21, color: C.accent, rightToLeft: true })]
    }));
  }
  for (let i = 0; i < titleLines.length; i++) {
    children.push(new Paragraph({
      bidirectional: true, alignment: AlignmentType.RIGHT,
      indent: { right: padR, left: padL },
      spacing: { after: i < titleLines.length - 1 ? 100 : 300, line: Math.ceil(titlePt * 23), lineRule: "atLeast" },
      children: [new TextRun({ text: titleLines[i], font: FA, size: titleSize, sizeComplexScript: titleSize, bold: true, boldComplexScript: true, color: C.titleColor, rightToLeft: true })]
    }));
  }
  if (cfg.subtitle) {
    children.push(new Paragraph({
      bidirectional: true, alignment: AlignmentType.RIGHT,
      indent: { right: padR, left: padL }, spacing: { after: 800, line: Math.ceil(13 * 23), lineRule: "atLeast" },
      children: [new TextRun({ text: cfg.subtitle, font: FA, size: 26, sizeComplexScript: 26, color: C.subtitleColor, rightToLeft: true })]
    }));
  }
  for (const line of (cfg.metaLines || [])) {
    children.push(new Paragraph({
      bidirectional: true, alignment: AlignmentType.RIGHT,
      indent: { right: padR + 200, left: padL }, spacing: { after: 90, line: Math.ceil(11 * 23), lineRule: "atLeast" },
      border: { right: accentRight },
      children: [new TextRun({ text: line, font: FA, size: 22, sizeComplexScript: 22, color: C.metaColor, rightToLeft: true })]
    }));
  }
  children.push(new Paragraph({ spacing: { before: sp.bottomSpacing }, children: [] }));
  children.push(new Paragraph({
    bidirectional: true, alignment: AlignmentType.RIGHT,
    indent: { right: padR, left: padL },
    border: { top: { style: BorderStyle.SINGLE, size: 2, color: C.accent, space: 8 } },
    spacing: { before: 200 },
    children: [new TextRun({ text: cfg.footerText || "", font: FA, size: 17, sizeComplexScript: 17, color: C.footerColor, rightToLeft: true })]
  }));
  return [new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    layout: TableLayoutType.FIXED,
    borders: allNoBorders,
    rows: [new TableRow({
      height: { value: 16838, rule: "exact" },
      children: [new TableCell({
        shading: { type: ShadingType.CLEAR, fill: C.bg }, borders: noBorders,
        verticalAlign: "top",
        children
      })]
    })]
  })];
}

// ─── پاصفحه‌ها (شمارهٔ صفحه) ───
function pageFooter() {
  return new Footer({
    children: [new Paragraph({
      alignment: AlignmentType.CENTER,
      children: [new TextRun({ children: [PageNumber.CURRENT], font: FA, size: 18, color: P.secondary })]
    })]
  });
}

export {
  P, FA, MONO, NB, noBorders, allNoBorders,
  t, code, para, heading, item, cell, makeTable, tableTitle, wireBox, gap,
  buildCoverR1RTL, pageFooter,
  AlignmentType, BorderStyle, Document, Footer, HeadingLevel, NumberFormat,
  PageBreak, PageNumber, Packer, Paragraph, SectionType, ShadingType, Table,
  TableCell, TableLayoutType, TableRow, TableOfContents, TextRun, WidthType, fs
};
