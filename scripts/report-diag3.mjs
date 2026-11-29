// عیب‌یابی گام ۷ — جداسازی بخش‌های متن فارسیِ حاوی توکن لاتین
import { P, t, para, Document, Packer, fs, SectionType as SectionTypeValue } from "./library-loop-report.mjs";
const V = process.env.V ?? "G3";
const full = "اندازه‌گیری: همان اعداد به کارت نبض (P0-2) و گزارش ماهانه (P1-3) می‌روند؛ چون محاسبه در هر دو سطح نما و cron از یک تابع سرویس خوانده می‌شود، اختلاف عدد ممکن نیست.";
const s1 = "اندازه‌گیری: همان اعداد به کارت نبض (P0-2) و گزارش ماهانه (P1-3) می‌روند؛";
const s2 = "چون محاسبه در هر دو سطح نما و cron از یک تابع سرویس خوانده می‌شود، اختلاف عدد ممکن نیست.";
const noLatin = "اندازه‌گیری: همان اعداد به کارت نبض و گزارش ماهانه می‌روند؛ چون محاسبه در هر دو سطح از یک تابع سرویس خوانده می‌شود، اختلاف عدد ممکن نیست.";
const map = { G1: s1, G2: s2, G3: full, GN: noLatin };
const V2 = process.env.V2;
const runs = V2 === "H"
  ? [t("گام ۷ ", { bold: true, color: P.primary }), t(full)]
  : [t(map[V])];
const doc = new Document({
  styles: { default: { document: { run: { font: { ascii: "Tahoma", hAnsi: "Tahoma", cs: "Tahoma" }, size: 24 }, paragraph: { spacing: { line: 312 } } } } },
  sections: [{
    properties: process.env.MARGINS === "1"
      ? { type: process.env.NEXTPAGE === "1" ? SectionTypeValue : undefined, page: { size: { width: 11906, height: 16838 }, margin: { top: 1440, bottom: 1440, left: 1417, right: 1701 } } }
      : {},
    children: [para(runs, { align: undefined })]
  }]
});
const buf = await Packer.toBuffer(doc);
fs.writeFileSync(`/tmp/render/g7-${V2 ?? V}.docx`, buf);
console.log("WROTE g7-" + (V2 ?? V));
