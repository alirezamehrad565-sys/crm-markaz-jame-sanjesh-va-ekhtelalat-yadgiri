// مولد قطعی مایگریشن 0152 — موج کپی بازی‌ها: قطع هر سه نسخهٔ بانک شولته و بازی حافظهٔ ترتیب هم‌صداها (retire)
// خروجی: استرینگ SQL هم‌بایت با migrations/0152_retire_schulte_simon.sql (گیت طلایی:
// src/__tests__/retire-0152-golden.test.ts). قطعیت: هیچ Date/Math.random — عکس D1 به‌صورت
// ثابت در این فایل مُهر شده و مولد فقط آن را به SQL ترجمه می‌کند؛ ویرایش دستی SQL ممنوع.
// ممیزی مبنای عکس: دفتر مایگریشن ریموت D1 تا 0151_mathfacts_bank.sql (بند ۷ RULES.md) و
// SELECT id,version,status,title_fa FROM game_packages — جدول کامل در docs/games/retire-0152.md.

export const AUDIT_CAPTURED_AT = '2026-12-05';
export const LEDGER_MAX = '0151_mathfacts_bank.sql';

/** نگاشت بسته ← kind جاری رجیستری (GAME_KIND_IDS در src/domain/games/registry.ts) */
export const PACKAGE_KIND = {
  attention2: 'gonogo',
  flanker1: 'flanker',
  mathfacts1: 'mathfacts',
  numcompare1: 'numcompare',
  numline1: 'numline',
  schulte1: 'schulte',
  schulte2: 'schulte',
  simon1: 'simon',
  stroop1: 'stroop',
  swarm1: 'scan',
  trail1: '(حذف‌شده از رجیستری — بازنشسته در 0101)',
};

/**
 * عکس کامل game_packages تولیدی در لحظهٔ ممیزی (۱۴ ردیف — بدون ردیف دیگر).
 * هر ردیفی جز «نگه‌داشتن» و «قبلاً بازنشسته» در RETIRE_TARGETS می‌افتد.
 */
export const AUDIT_ROWS = [
  { id: 'attention2', version: '1.2.0', status: 'published', decision: 'keep' },
  { id: 'flanker1', version: '1.0.0', status: 'published', decision: 'keep' },
  { id: 'mathfacts1', version: '1.0.0', status: 'published', decision: 'keep' },
  { id: 'numcompare1', version: '1.0.0', status: 'published', decision: 'keep' },
  { id: 'numline1', version: '1.0.0', status: 'published', decision: 'keep' },
  { id: 'numline1', version: '1.1.0', status: 'published', decision: 'keep' },
  { id: 'schulte1', version: '1.0.0', status: 'published', decision: 'retire' },
  { id: 'schulte2', version: '1.0.0', status: 'published', decision: 'retire' },
  { id: 'schulte2', version: '1.1.0', status: 'published', decision: 'retire' },
  { id: 'simon1', version: '1.0.0', status: 'published', decision: 'retire' },
  { id: 'stroop1', version: '1.0.0', status: 'retired', decision: 'already_retired' },
  { id: 'stroop1', version: '1.1.0', status: 'published', decision: 'keep' },
  { id: 'swarm1', version: '1.0.0', status: 'published', decision: 'keep' },
  { id: 'trail1', version: '1.0.0', status: 'retired', decision: 'already_retired' },
];

/** دلیل قطع هر هدف — دستور کارفرمای ۲۰۲۶-۱۲-۰۵ (سند docs/games/design/VENDOR-COPY-PIVOT.fa.md) */
const RETIRE_REASONS = {
  'schulte1@1.0.0': 'نسخهٔ منتشرِ شولتهٔ ۴–۶ سال (بانک 0144) — دستور کارفرمای ۲۰۲۶-۱۲-۰۵ خروج کاربر-پیدای هر سه نسخهٔ شولته را صریح کرده است («سه نسخهٔ شولته که هیچ‌کدام کار نمی‌کنند حذف شوند»)؛ طبق قرارداد retire مخزن «حذف» فقط به قطع ترجمه می‌شود — UPDATE با گارد سه‌بندی، ردیف و تاریخچهٔ جلسه‌ها دست‌نخورده می‌ماند.',
  'schulte2@1.0.0': 'نسخهٔ موج ۱ شولتهٔ ۷–۱۲ سال (بانک 0144) — مشمول همان دستور کارفرمای ۲۰۲۶-۱۲-۰۵؛ هر دو نسخهٔ منتشرِ schulte2 هم‌زمان قطع می‌شوند چون کل بازی شولته از دسترس کاربر خارج می‌شود و دو نسخهٔ منتشرِ باقی‌مانده معنا ندارند؛ فقط UPDATE — تجویزهای قفل‌برنسخهٔ موجود باز می‌مانند.',
  'schulte2@1.1.0': 'نسخهٔ موج شش‌مرحله‌ای شولتهٔ ۷–۱۲ سال (بانک 0149) — مشمول همان دستور کارفرمای ۲۰۲۶-۱۲-۰۵؛ با قطع هر دو نسخهٔ منتشر، کل kind schulte بستهٔ منتشری ندارد و تجویز تازهٔ شولته بسته می‌شود (فیلتر وضعیت در مسیر تجویز)؛ گارد سه‌بندی اجرای دوباره را بی‌اثر می‌کند.',
  'simon1@1.0.0': 'بازی حافظهٔ ترتیب «هم‌صداها» (kind simon — تقلید متوالی نورها) — دستور کارفرمای ۲۰۲۶-۱۲-۰۵ («بازی حافظهٔ ترتیب — هم‌صداها هم همین‌طور») خروج کاربر-پیدای آن را صریح کرده است؛ تنها نسخهٔ منتشر simon1 است و با قطع آن کل kind simon بدون بستهٔ منتشر می‌ماند؛ فقط UPDATE با گارد سه‌بندی.',
};

/** بازهٔ بازنشستگی قبلی هر ردیف already_retired — برای سربرگ SQL */
const RETIRED_IN_WAVE = {
  'stroop1@1.0.0': '0145',
  'trail1@1.0.0': '0101',
};

export const KEEP_ROWS = AUDIT_ROWS.filter((r) => r.decision === 'keep');
export const RETIRE_TARGETS = AUDIT_ROWS
  .filter((r) => r.decision === 'retire')
  .map((r) => ({
    id: r.id,
    version: r.version,
    reason: RETIRE_REASONS[`${r.id}@${r.version}`],
  }));
export const ALREADY_RETIRED = AUDIT_ROWS.filter((r) => r.decision === 'already_retired');

/** استرینگ SQL مایگریشن — قطعی و هم‌بایت با فایل مایگریشن */
export function buildRetire0152Sql() {
  const keep = KEEP_ROWS.map((r) => `${r.id}@${r.version}`).join(' · ');
  const retiredBefore = ALREADY_RETIRED
    .map((r) => `${r.id}@${r.version} — بازهٔ ${RETIRED_IN_WAVE[`${r.id}@${r.version}`]}`)
    .join(' · ');
  const targets = RETIRE_TARGETS.map((t) => `${t.id}@${t.version}`).join(' · ');
  const updates = RETIRE_TARGETS
    .map(
      (t) => `UPDATE game_packages
SET status = 'retired',
    updated_at = datetime('now')
WHERE id = '${t.id}'
  AND version = '${t.version}'
  AND status = 'published';`,
    )
    .join('\n');
  return `-- 0152 — موج کپی بازی‌ها: قطع هر سه نسخهٔ بانک شولته و بازی حافظهٔ ترتیب هم‌صداها (retire فقط-به‌روزرسانی)
-- این فایل: 0152_retire_schulte_simon.sql — خروجی مولد قطعی؛ ویرایش دستی ممنوع.
-- ممیزی مبدأ: D1 تولیدی در ${AUDIT_CAPTURED_AT} — دفتر مایگریشن ریموت تا ${LEDGER_MAX}؛
-- شماره‌گذاری طبق بند ۷ RULES.md (بعدیِ بیشینهٔ دفتر ریموت، نه شکاف‌ها). جدول کامل
-- نگه‌داشتن/قطع با مستندات در docs/games/retire-0152.md؛ مولد قطعی: scripts/make-retire-0152.mjs
--   نگه‌داشتن (${keep})
--   قبلاً بازنشسته (${retiredBefore})
--   قطع (${targets}) — دستور کارفرمای ۲۰۲۶-۱۲-۰۵: «سه نسخهٔ شولته که هیچ‌کدام کار نمی‌کنند حذف شوند؛ بازی حافظهٔ ترتیب — هم‌صداها هم همین‌طور» (سند docs/games/design/VENDOR-COPY-PIVOT.fa.md)
-- قرارداد بازنشستگی (RULES.md بند ۷): فقط UPDATE؛ هیچ حذف و هیچ جایگزینی ناقص؛ تاریخچهٔ
-- جلسه‌ها و پاسخ‌های ثبت‌شده دست‌نخورده می‌ماند؛ تجویزهای قفل‌برنسخهٔ موجود باز می‌مانند و
-- فقط تجویز تازه بسته می‌شود (فیلتر وضعیت در مسیر تجویز). اجرای دوباره بی‌اثر است.
${updates}
`;
}

// اجرای مستقیم: چاپ SQL برای تولید فایل مایگریشن (node scripts/make-retire-0152.mjs > migrations/0152_retire_schulte_simon.sql)
if (process.argv[1] && process.argv[1].endsWith('make-retire-0152.mjs')) {
  process.stdout.write(buildRetire0152Sql());
}
