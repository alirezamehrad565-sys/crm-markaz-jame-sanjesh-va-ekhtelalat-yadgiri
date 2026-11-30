// عیب‌یابی تعلیق LibreOffice — ساخت واریانت‌های کوچک با MODE=cover|body|toc
import {
  buildCoverR1RTL, pageFooter, t, P,
  Document, Packer, Paragraph, SectionType, NumberFormat,
  TableOfContents, AlignmentType, fs
} from "./library-loop-report.mjs";
import { buildSummary, buildFindings, buildPlan } from "./report-content1.mjs";
import { buildWireframes, buildFlow, buildEffort, buildRisks, buildCriteria } from "./report-content2.mjs";

const MODE = process.env.MODE ?? "cover";
const TAG = process.env.FLOW_IDX ? `idx${process.env.FLOW_IDX}` : (process.env.FLOW_RANGE ? `rg${process.env.FLOW_RANGE.replace(/-/g, "_")}` : (process.env.PARTS ?? "all").replace(/,/g, "_"));
const OUT = `/tmp/render/diag-${MODE}-${TAG}.docx`;

const cover = buildCoverR1RTL({
  title: "طرح ارتقای حلقهٔ داده و بینش مدیر",
  subtitle: "بخش «مداخله‌ها و کتابخانه» — پنل کارکنان مرکز",
  kicker: "سند طرح — ممیزی فقط-خواندنی مخزن",
  metaLines: ["مأموریت: زنده‌بودن کتابخانه", "تاریخ: ۱۴۰۵/۰۹/۰۸"],
  footerText: "گزارش طراحی داخلی — نسخهٔ ۱٫۰",
  palette: { bg: P.bg, ...P.cover, accent: P.accent }
});

const builders = { summary: buildSummary, findings: buildFindings, plan: buildPlan, wireframes: buildWireframes, flow: buildFlow, effort: buildEffort, risks: buildRisks, criteria: buildCriteria };
const PARTS = (process.env.PARTS ?? "summary,findings,plan,wireframes,flow,effort,risks,criteria").split(",");
let body = (process.env.FLOW_IDX || process.env.FLOW_RANGE ? [] : PARTS.filter((k) => builders[k]).flatMap((k) => builders[k]()));
if (process.env.FLOW_HALF === "1") body = buildFlow().slice(0, 5);
if (process.env.FLOW_HALF === "2") body = buildFlow().slice(5);
if (process.env.FLOW_IDX) body = buildFlow().slice(Number(process.env.FLOW_IDX), Number(process.env.FLOW_IDX) + 1);
if (process.env.FLOW_RANGE) { const [a, b] = process.env.FLOW_RANGE.split("-").map(Number); body = buildFlow().slice(a, b); }

const toc = [
  new Paragraph({ alignment: AlignmentType.CENTER, children: [t("فهرست", { bold: true, size: 32 })] }),
  new TableOfContents("Table of Contents", { hyperlink: true, headingStyleRange: "1-2" })
];

function section(children, extra = {}) {
  return {
    properties: {
      type: SectionType.NEXT_PAGE,
      page: {
        size: { width: 11906, height: 16838 },
        margin: { top: 1440, bottom: 1440, left: 1417, right: 1701 },
        ...extra
      }
    },
    ...(process.env.NOFOOT === "1" ? {} : { footers: { default: pageFooter() } }),
    children
  };
}

let sections;
if (MODE === "cover") sections = [{ properties: { page: { size: { width: 11906, height: 16838 }, margin: { top: 0, bottom: 0, left: 0, right: 0 } } }, children: cover }];
else if (MODE === "body") sections = [section(body)];
else if (MODE === "toc") sections = [section(toc)];
else if (MODE === "full") sections = [
  { properties: { page: { size: { width: 11906, height: 16838 }, margin: { top: 0, bottom: 0, left: 0, right: 0 } } }, children: cover },
  section(toc, { pageNumbers: { start: 1, formatType: NumberFormat.UPPER_ROMAN } }),
  section(body, { pageNumbers: { start: 1, formatType: NumberFormat.DECIMAL } })
];

const doc = new Document({
  styles: { default: { document: { run: { font: { ascii: "Tahoma", hAnsi: "Tahoma", cs: "Tahoma" }, size: 24 }, paragraph: { spacing: { line: 312 } } } } },
  sections
});
const buf = await Packer.toBuffer(doc);
fs.writeFileSync(OUT, buf);
console.log("WROTE", OUT, buf.length);
