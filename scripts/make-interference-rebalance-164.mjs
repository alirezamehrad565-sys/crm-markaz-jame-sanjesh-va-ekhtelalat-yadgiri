// make-interference-rebalance-164.mjs — مولد قطعی مایگریشن ۰۱۶۴ (موج گسترش بانک تداخل)
// گیت پذیرش سنجهٔ تداخل (G5، سند متخصص D3.1 — pure.ts INTERFERENCE_MIN_CONGRUENT_RT=8)
// در بانک‌های فعلی هرگز برقرار نمی‌شود: فلنکر پروب ۱۲ آیتمی با ۶ هم‌خوان (flp1,3,5,7,9,11)
// و استروپ پروب ۱۲ آیتمی با ۳ هم‌خوان (stp1,4,6) دارد؛ شمار هم‌خوانِ سنجش‌پذیرِ نشست
// کامل سقف ۶ و ۳ است و میانهٔ تداخل با نمونهٔ کم همیشه برچسب «نامعتبر — نمونهٔ کم» می‌گیرد.
// این مایگریشن دو نسخهٔ تازهٔ بانک می‌سازد — flanker1@۱٫۲٫۰ و stroop1@۱٫۳٫۰ — با پروب
// ۲۴ آیتمی تراز ۱۲ هم‌خوان + ۱۲ ناهم‌خوان (نسخهٔ تجویز کامنت G5 «حداقل ۱۲ هم‌خوان» و
// تراز ناهم‌خوان) تا هر دو سرِ interferenceRtCountOf(s, true/false) گیت ۸ را با اطمینان
// پاس کنند: آیتم‌های تازه فقط افزودنی‌اند — flp13..flp24 (saltهای ۷۹..۹۰، ادامهٔ دنبالهٔ
// ۶۱+ موج آهسته) و stp13..stp24 (saltهای ۸۱..۹۲)؛ هر ۱۰۸ آیتم نسخه‌های پیشین عیناً
// می‌مانند و هیچ نسخهٔ قدیمی حذف یا بازنشسته نمی‌شود (کلید یکتا زوج (id,version)) پس
// تجویزهای قفل‌برنسخهٔ موجود به همان بانک کوتاه و گیتِ صادقانهٔ «نامعتبر — نمونهٔ کم»
// ادامه می‌دهند و تنها تجویزهای تازه بانک پر می‌گیرند.
// بانک‌ها از مولدهای تک‌منبع می‌آیند: scripts/make-flanker-seed-sql.mjs و
// scripts/make-stroop-seed-sql.mjs (RNG قطعی mulberry32 + salt per item).
// گیت طلایی: src/__tests__/interference-rebalance-0164-golden.test.ts ↔ همین خروجی.
// ممیزی مبدأ: دفتر مایگریشن ریموت تا 0163_retire_gonogo_bank.sql؛ شماره‌گذاری طبق
// بند ۷ RULES.md (بعدیِ بیشینهٔ دفتر ریموت، نه شکاف‌ها). اجرای دوباره بی‌اثر است.

import { pathToFileURL } from 'node:url';
import { FLANKER_INTERFERENCE_BANK } from './make-flanker-seed-sql.mjs';
import { STROOP_INTERFERENCE_BANK } from './make-stroop-seed-sql.mjs';

export const LEDGER_MAX = '0163_retire_gonogo_bank.sql';

export const INTERFERENCE_BANKS = [FLANKER_INTERFERENCE_BANK, STROOP_INTERFERENCE_BANK];

const esc = (s) => s.replace(/'/g, "''");
const STAMP = '2026-12-12T00:00:00.000Z';

function pkgRowOf(b) {
  return "  ('" + b.package_id + "', '" + b.version + "', '" + b.title_fa + "', '" + b.evidence_level +
    "', '" + esc(JSON.stringify(b.dose)) + "', '" + b.status + "', '" + esc(JSON.stringify(b.body)) +
    "', NULL, '" + STAMP + "', '" + STAMP + "')";
}

function itemsOf(bank) {
  return bank.body.missions[0].items;
}

export function buildInterferenceRebalance164Sql() {
  for (const b of INTERFERENCE_BANKS) {
    const items = itemsOf(b);
    const probes = items.filter((it) => it.phase === 'probe');
    const isCong = (it) => (it.stim?.congruent === true) || (it.stim?.cond === 'congruent');
    const cong = probes.filter(isCong).length;
    const inc = probes.length - cong;
    if (cong < 12 || inc < 12) {
      throw new Error('تراز تداخل ' + b.package_id + '@' + b.version + ' ناکافی است: هم‌خوان ' + cong + ' ناهم‌خوان ' + inc);
    }
  }
  return [
    '-- 0164 — موج گسترش بانک تداخل — seed نسخهٔ ۱٫۲٫۰ بانک flanker1 «گلهٔ فریبکار» و نسخهٔ ۱٫۳٫۰ بانک stroop1 «حقه‌باز رنگ‌ها» — idempotent',
    '-- این فایل: 0164_interference_probe_rebalance.sql — خروجی مولد قطعی؛ ویرایش دستی ممنوع.',
    '-- کشف شمارشی دور ۸ (سند r8-kind، کشف §۴) و گیت G5 سند متخصص D3.1: بانک flanker1@1.1.0 (0156) پروب ۱۲ آیتمی با ۶ هم‌خوان',
    '-- (flp1,3,5,7,9,11) و بانک stroop1@1.2.0 (0157) پروب ۱۲ آیتمی با ۳ هم‌خوان (stp1,4,6) دارد؛ شمار هم‌خوانِ سنجش‌پذیرِ',
    '-- نشست کامل سقف ۶ و ۳ است و گیت ≥۸ هم‌خوان RT-دار (pure.ts INTERFERENCE_MIN_CONGRUENT_RT=8) هرگز برقرار نمی‌شود —',
    '-- سنجهٔ تداخل هر دو بازی همیشه «نامعتبر — نمونهٔ کم» می‌گیرد.',
    '-- درمان این موج فقط-افزودنی است: پروب هر دو بانک ۱۲ → ۲۴ آیتم با تراز ۱۲ هم‌خوان + ۱۲ ناهم‌خوان (نسخهٔ تجویز کامنت',
    '-- G5 «حداقل ۱۲ هم‌خوان» و تراز ناهم‌خوان) — تازه‌ها flp13..flp24 با saltهای ۷۹..۹۰ و stp13..stp24 با saltهای ۸۱..۹۲',
    '-- (ادامهٔ دنبالهٔ saltهای ۶۱+ موج آهسته؛ الگوی pack/card و پنجرهٔ باند p بدون تغییر) و هیچ آیتم موجودی حذف یا',
    '-- ویرایش نمی‌شود؛ پنجرهٔ محرک و شیب سختی بانک ثابت می‌ماند و فقط بار پایان نشست می‌گیرد (پروب معاف از فیلتر پله است',
    '-- — باند p در همهٔ پله‌های registry.ts شمول دارد). بار هر پله: فلنکر s1 ۲۴→۳۶ · s2 ۳۴→۴۶ · s3 ۴۴→۵۶ · s4/s5 ۵۴→۶۶',
    '-- و استروپ همان پنج‌تایی؛ دوز ۱۵ دقیقه پابرجا.',
    '-- نسخه‌های پیشین 1.1.0 و 1.2.0 سرجایشان می‌مانند (کلید یکتای game_packages زوج (id,version)) پس تجویزهای',
    '-- قفل‌برنسخهٔ موجود به همان بانک کوتاه و برچسب صادقانهٔ «نامعتبر — نمونهٔ کم» ادامه می‌دهند و تنها تجویزهای تازه',
    '-- بانک پر می‌گیرند و سنجهٔ تداخل را واجد می‌سازند؛ بدون حذف و بدون بازنشستگی (الگوی D7).',
    '-- تولید قطعی: scripts/make-interference-rebalance-164.mjs (بانک‌ها از مولدهای تک‌منبع make-flanker-seed-sql.mjs و',
    '-- make-stroop-seed-sql.mjs با RNG قطعی mulberry32 + salt per item)؛ گیت طلایی: src/__tests__/interference-rebalance-0164-golden.test.ts',
    'INSERT OR REPLACE INTO game_packages (id, version, title_fa, evidence_level, dose_json, status, body_json, reviewed_by, reviewed_at, created_at) VALUES',
    pkgRowOf(FLANKER_INTERFERENCE_BANK) + ',',
    pkgRowOf(STROOP_INTERFERENCE_BANK) + ';',
    "-- پیوند هدف با بسته (UPDATE گارددار، no-op روی نصب موجود):",
    "UPDATE game_goals SET package_id = 'flanker1'",
    "  WHERE id = 'flanker_attention' AND package_id <> 'flanker1';",
    "UPDATE game_goals SET package_id = 'stroop1'",
    "  WHERE id = 'stroop_attention' AND package_id <> 'stroop1';",
    ''
  ].join('\n');
}

function isMain() {
  try {
    return process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
  } catch {
    return false;
  }
}

if (isMain()) {
  const sql = buildInterferenceRebalance164Sql();
  process.stdout.write(sql);
  console.error('SQL ready — bytes:', sql.length,
    'banks:', INTERFERENCE_BANKS.map((b) => b.package_id + '@' + b.version + ' items=' + itemsOf(b).length).join(' · '));
}
