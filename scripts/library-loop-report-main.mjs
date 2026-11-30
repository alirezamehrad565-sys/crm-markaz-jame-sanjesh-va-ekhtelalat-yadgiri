// مونتاژ نهایی سند — پوش (بخش ۱) + فهرست (بخش ۲، شمارهٔ رومی) + بدنه (بخش ۳، شمارهٔ عربی از ۱)
import {
  P, buildCoverR1RTL, pageFooter, t,
  Document, Footer, HeadingLevel, NumberFormat, PageBreak, Packer,
  Paragraph, SectionType, TableOfContents, TextRun,
  AlignmentType, fs
} from "./library-loop-report.mjs";
import { buildSummary, buildFindings, buildPlan } from "./report-content1.mjs";
import { buildWireframes, buildFlow, buildEffort, buildRisks, buildCriteria } from "./report-content2.mjs";

const OUT = "/home/z/my-project/download/طرح-ارتقای-حلقه-داده-و-بینش-مدیر.docx";

// ─── پوش ───
const cover = buildCoverR1RTL({
  title: "طرح ارتقای حلقهٔ داده و بینش مدیر",
  subtitle: "بخش «مداخله‌ها و کتابخانه» — پنل کارکنان مرکز (SPA وانیلا، RTL فارسی)",
  kicker: "سند طرح — ممیزی فقط-خواندنی مخزن",
  metaLines: [
    "مأموریت: مدیر ببیند کتابخانه زنده است و حلقهٔ بهبود می‌چرخد",
    "دامنه: صف بازخورد میدانی · کهنگی مدخل‌ها · یادآورها · داشبورد و گزارش ماهانه",
    "مبنای داده: جدول‌ها و چرخه‌های موجود مخزن — بدون دادهٔ تازه تا لایهٔ P1",
    "تاریخ تهیه: ۱۴۰۵/۰۹/۰۸ (۲۹ نوامبر ۲۰۲۶)",
  ],
  footerText: "گزارش طراحی داخلی — نسخهٔ ۱٫۰",
  palette: { bg: P.bg, ...P.cover, accent: P.accent }
});

// ─── فهرست (بخش پیش‌متن) — SKIP_TOC=1 برای عیب‌یابی رندر ───
const tocChildren = process.env.SKIP_TOC === "1" ? [new Paragraph({ children: [] })] : [
  new Paragraph({
    bidirectional: true,
    alignment: AlignmentType.CENTER,
    spacing: { before: 480, after: 360, line: Math.ceil(16 * 23), lineRule: "atLeast" },
    children: [new TextRun({ text: "فهرست", font: { ascii: "Tahoma", hAnsi: "Tahoma", cs: "Tahoma" }, size: 32, sizeComplexScript: 32, bold: true, boldComplexScript: true, color: P.primary, rightToLeft: true })]
  }),
  new TableOfContents("Table of Contents", { hyperlink: true, headingStyleRange: "1-2" }),
  new Paragraph({
    bidirectional: true,
    alignment: AlignmentType.RIGHT,
    spacing: { before: 200 },
    children: [t("یادآوری: این فهرست با کد فیلد ساخته می‌شود؛ پس از هر ویرایش، روی فهرست راست‌کلیک کنید و «به‌روزرسانی فیلد» را بزنید تا شمارهٔ صفحه‌ها درست شود.", { size: 18, italics: true, color: "888888" })]
  })
  // شکست صفحه لازم نیست — بخش بدنه با SectionType.NEXT_PAGE خودش صفحهٔ تازه باز می‌کند
];

// ─── بدنه ───
const body = [
  ...buildSummary(),
  ...buildFindings(),
  ...buildPlan(),
  ...buildWireframes(),
  ...buildFlow(),
  ...buildEffort(),
  ...buildRisks(),
  ...buildCriteria()
];

const doc = new Document({
  creator: "مرکز",
  title: "طرح ارتقای حلقهٔ داده و بینش مدیر — مداخله‌ها و کتابخانه",
  styles: {
    default: {
      document: {
        run: { font: { ascii: "Tahoma", hAnsi: "Tahoma", cs: "Tahoma" }, size: 24, color: "000000" },
        paragraph: { spacing: { line: 312 } }
      }
    }
  },
  features: { updateFields: process.env.NO_UPDATE_FIELDS !== "1" },
  sections: [
    {
      // بخش ۱: پوش — حاشیهٔ صفر، بدون شمارهٔ صفحه
      properties: {
        page: { size: { width: 11906, height: 16838 }, margin: { top: 0, bottom: 0, left: 0, right: 0 } }
      },
      children: cover
    },
    {
      // بخش ۲: فهرست — شمارهٔ رومی
      properties: {
        type: SectionType.NEXT_PAGE,
        page: {
          size: { width: 11906, height: 16838 },
          margin: { top: 1440, bottom: 1440, left: 1417, right: 1701 },
          pageNumbers: { start: 1, formatType: NumberFormat.UPPER_ROMAN }
        }
      },
      footers: { default: pageFooter() },
      children: tocChildren
    },
    {
      // بخش ۳: بدنه — شمارهٔ عربی از ۱ (حاشیهٔ راست بزرگ‌تر برای RTL)
      properties: {
        type: SectionType.NEXT_PAGE,
        page: {
          size: { width: 11906, height: 16838 },
          margin: { top: 1440, bottom: 1440, left: 1417, right: 1701 },
          pageNumbers: { start: 1, formatType: NumberFormat.DECIMAL }
        }
      },
      footers: { default: pageFooter() },
      children: body
    }
  ]
});

const buf = await Packer.toBuffer(doc);
fs.writeFileSync(OUT, buf);
console.log("WROTE", OUT, buf.length, "bytes");
