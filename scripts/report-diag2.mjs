// عیب‌یابی گام ۶ — سه واریانت برای یافتن رانِ مشکل‌ساز
import { t, code, para, Document, Packer, fs } from "./library-loop-report.mjs";
const variant = process.env.V ?? "A";
const p6 = para([
  t("بستن حلقه: درمانگر از پیام یا کارت داشبورد به "),
  code("#/library"),
  t(" می‌رسد، با دکمهٔ «ثبت بازخورد» مودال موجود را باز می‌کند و پس از ثبت، مدخل با گارد haveFeedback از صف خارج می‌شود ("),
  code("service.ts:849"),
  t(" تا ۸۵۹)؛ بستن بازخورد فقط-مدیر است ("),
  code("routes.ts:176"),
  t(" تا ۱۸۱) و با ممیزی "),
  code("library.feedback.resolved"),
  t(" ثبت می‌شود ("),
  code("service.ts:687"),
  t(").")
]);
let children;
if (variant === "A") children = [para([t("بستن حلقه: درمانگر از پیام یا کارت داشبورد به "), t("کتابخانه"), t(" می‌رسد و پس از ثبت، مدخل از صف خارج می‌شود.")])];
else if (variant === "B") children = [para([t("بستن حلقه: درمانگر به "), code("#/library"), t(" می‌رسد و پس از ثبت، مدخل از صف خارج می‌شود.")])];
else if (variant === "C") children = [p6];
else if (variant === "D") children = [para([t("ممیزی "), code("library.feedback.resolved"), t(" ثبت می‌شود.")])];
else children = [para([t("تا ۸۵۹)؛ بستن بازخورد فقط-مدیر است ("), code("routes.ts:176"), t(" تا ۱۸۱).")])];
const doc = new Document({
  styles: { default: { document: { run: { font: { ascii: "Tahoma", hAnsi: "Tahoma", cs: "Tahoma" }, size: 24 }, paragraph: { spacing: { line: 312 } } } } },
  sections: [{ children }]
});
const buf = await Packer.toBuffer(doc);
fs.writeFileSync(`/tmp/render/p6-${variant}.docx`, buf);
console.log("WROTE p6-" + variant);
