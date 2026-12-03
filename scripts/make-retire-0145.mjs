// مولد قطعی مایگریشن 0145 — موج ۰ بازی‌ها: قطع نسخه‌های قدیمی بانک بازی‌ها (retire)
// خروجی: استرینگ SQL هم‌بایت با migrations/0145_retire_old_packages.sql (گیت طلایی:
// src/__tests__/retire-0145-golden.test.ts). قطعیت: هیچ Date/Math.random — عکس D1 به‌صورت
// ثابت در این فایل مُهر شده و مولد فقط آن را به SQL ترجمه می‌کند؛ ویرایش دستی SQL ممنوع.
// ممیزی مبنای عکس: دفتر مایگریشن ریموت D1 تا 0144_schulte_bank.sql (بند ۷ RULES.md) و
// SELECT id,version,status,title_fa FROM game_packages — جدول کامل در docs/games/retire-0145.md.

export const AUDIT_CAPTURED_AT = '2026-12-04';
export const LEDGER_MAX = '0144_schulte_bank.sql';

/** نگاشت بسته ← kind جاری رجیستری (GAME_KIND_IDS در src/domain/games/registry.ts) */
export const PACKAGE_KIND = {
  attention2: 'gonogo',
  flanker1: 'flanker',
  numline1: 'numline',
  schulte1: 'schulte',
  schulte2: 'schulte',
  simon1: 'simon',
  stroop1: 'stroop',
  swarm1: 'scan',
  trail1: '(حذف‌شده از رجیستری — بازنشسته در 0101)',
};

/**
 * عکس کامل game_packages تولیدی در لحظهٔ ممیزی (۱۰ ردیف — بدون ردیف دیگر).
 * هر ردیفی جز «نگه‌داشتن» و «قبلاً بازنشسته» در RETIRE_TARGETS می‌افتد.
 */
export const AUDIT_ROWS = [
  { id: 'attention2', version: '1.2.0', status: 'published', decision: 'keep' },
  { id: 'flanker1', version: '1.0.0', status: 'published', decision: 'keep' },
  { id: 'numline1', version: '1.0.0', status: 'published', decision: 'keep' },
  { id: 'schulte1', version: '1.0.0', status: 'published', decision: 'keep' },
  { id: 'schulte2', version: '1.0.0', status: 'published', decision: 'keep' },
  { id: 'simon1', version: '1.0.0', status: 'published', decision: 'keep' },
  { id: 'stroop1', version: '1.0.0', status: 'published', decision: 'retire' },
  { id: 'stroop1', version: '1.1.0', status: 'published', decision: 'keep' },
  { id: 'swarm1', version: '1.0.0', status: 'published', decision: 'keep' },
  { id: 'trail1', version: '1.0.0', status: 'retired', decision: 'already_retired' },
];

export const KEEP_ROWS = AUDIT_ROWS.filter((r) => r.decision === 'keep');
export const RETIRE_TARGETS = AUDIT_ROWS
  .filter((r) => r.decision === 'retire')
  .map((r) => ({
    id: r.id,
    version: r.version,
    reason: 'نسخهٔ جاافتادهٔ حقه‌باز رنگ‌ها — سخت‌سازی میدانی ۱.۲۵.۵۱ با 1.1.0 جایگزین شد؛ دو نسخهٔ منتشر موازی برای یک بازی مجاز نیست و نسخهٔ قدیمی باید فقط برای تجویز تازه بسته شود.',
  }));
export const ALREADY_RETIRED = AUDIT_ROWS.filter((r) => r.decision === 'already_retired');

/** استرینگ SQL مایگریشن — قطعی و هم‌بایت با فایل مایگریشن */
export function buildRetire0145Sql() {
  const keep = KEEP_ROWS.map((r) => `${r.id}@${r.version}`).join(' · ');
  const retiredBefore = ALREADY_RETIRED.map((r) => `${r.id}@${r.version}`).join(' · ');
  const targets = RETIRE_TARGETS.map((t) => `${t.id}@${t.version}`).join(' · ');
  return `-- 0145 — موج ۰ بازی‌ها: قطع نسخه‌های قدیمی بانک بازی‌ها (retire فقط-به‌روزرسانی)
-- این فایل: 0145_retire_old_packages.sql — خروجی مولد قطعی؛ ویرایش دستی ممنوع.
-- ممیزی مبدأ: D1 تولیدی در ${AUDIT_CAPTURED_AT} — دفتر مایگریشن ریموت تا ${LEDGER_MAX}؛
-- شماره‌گذاری طبق بند ۷ RULES.md (بعدیِ بیشینهٔ دفتر ریموت، نه شکاف‌ها). جدول کامل
-- نگه‌داشتن/قطع با مستندات در docs/games/retire-0145.md؛ مولد قطعی: scripts/make-retire-0145.mjs
--   نگه‌داشتن (${keep})
--   قبلاً بازنشسته (${retiredBefore} — بازهٔ 0101)
--   قطع (${targets}) — جاافتاده با 1.1.0 (سخت‌سازی میدانی ۱.۲۵.۵۱؛ مولد make-stroop-seed-sql)
-- قرارداد بازنشستگی (RULES.md بند ۷): فقط UPDATE؛ هیچ حذف و هیچ جایگزینی ناقص؛ تاریخچهٔ
-- جلسه‌ها و پاسخ‌های ثبت‌شده دست‌نخورده می‌ماند؛ تجویزهای قفل‌برنسخهٔ موجود باز می‌مانند و
-- فقط تجویز تازه بسته می‌شود (فیلتر وضعیت در مسیر تجویز). اجرای دوباره بی‌اثر است.
UPDATE game_packages
SET status = 'retired',
    updated_at = datetime('now')
WHERE id = 'stroop1'
  AND version = '1.0.0'
  AND status = 'published';
`;
}

// اجرای مستقیم: چاپ SQL برای تولید فایل مایگریشن (node scripts/make-retire-0145.mjs > migrations/0145_retire_old_packages.sql)
if (process.argv[1] && process.argv[1].endsWith('make-retire-0145.mjs')) {
  process.stdout.write(buildRetire0145Sql());
}
