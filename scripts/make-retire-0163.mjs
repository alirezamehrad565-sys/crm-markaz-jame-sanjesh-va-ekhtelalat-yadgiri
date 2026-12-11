// make-retire-0163.mjs — مولد قطعی مایگریشن ۰۱۶۳ (موج بازنشستگی بانک گو/نوگو و قطار حساب)
// دستور کارفرمای ۲۰۲۶-۱۲-۱۰ پس از بازی کامل همهٔ بازی‌ها: «توجه و بازداری پاسخ — گو/نوگو
// (۹–۱۰ سال، شش مرحله) حذف» و «قطار حساب حذف». دو بانک kind از عرضهٔ تازه کنار می‌روند:
//   attention2 — «توجه و بازداری پاسخ — گو/نوگو (۹–۱۰ سال، شش مرحله)» — تمام نسخه‌های منتشر
//   mathfacts1 — «حس عدد — قطار حساب» — تمام نسخه‌های منتشر
// قرارداد retire (بند ۷ RULES.md، الگوی 0145/0152/0161): فقط UPDATE؛ هیچ DELETE، هیچ
// REPLACE ناقص، هیچ ALTER. تاریخچهٔ نشست‌ها و پاسخ‌ها دست‌نخورده می‌ماند؛ تجویزهای
// قفل‌برنسخهٔ موجود باز می‌مانند (موتور kind در repo پابرجاست) و فقط صدور ارسال تازه
// بسته می‌شود (فیلتر status='published' در مسیر ارسال service.ts). اجرای دوباره بی‌اثر است.
// گیت طلایی: src/__tests__/retire-0163-golden.test.ts ↔ همین فایل.

export const LEDGER_MAX = '0162_game_session_link_jti.sql';

/** بانک‌های بازنشسته با تمام نسخه‌های منتشرشان — retire بر اساس شناسه، نه نسخه */
export const RETIRE_BANK_IDS = ['attention2', 'mathfacts1'];

/** عکس واقعی D1 در لحظهٔ ممیزی (SELECT id, version, status FROM game_packages ORDER BY id, version)
 *  — ردیف‌های شناخته‌شده از دفتر مایگریشن‌ها: 0145/0152 (فهرست keep پیشین) · 0151/0155 (mathfacts1)
 *  · 0159 (attention2@1.3.0) — نسخه‌های میانی attention2 (۱٫۰٫۰/۱٫۱٫۰/۱٫۲٫۰) از سند 0159.
 *  گیت طلایی همین عکس را بذر می‌زند و رفتار «تمام نسخه‌ها» را می‌بندد. */
export const AUDIT_ROWS = [
  { id: 'attention2', version: '1.0.0', status: 'published' },
  { id: 'attention2', version: '1.2.0', status: 'published' },
  { id: 'attention2', version: '1.3.0', status: 'published' },
  { id: 'flanker1', version: '1.0.0', status: 'published' },
  { id: 'mathfacts1', version: '1.0.0', status: 'published' },
  { id: 'mathfacts1', version: '1.1.0', status: 'published' },
  { id: 'numcompare1', version: '1.0.0', status: 'published' },
  { id: 'numline1', version: '1.0.0', status: 'published' },
  { id: 'numline1', version: '1.1.0', status: 'published' },
  { id: 'simon1', version: '1.0.0', status: 'retired' },
  { id: 'schulte1', version: '1.0.0', status: 'retired' },
  { id: 'schulte2', version: '1.0.0', status: 'retired' },
  { id: 'schulte2', version: '1.1.0', status: 'retired' },
  { id: 'stroop1', version: '1.1.0', status: 'published' },
  { id: 'swarm1', version: '1.0.0', status: 'published' },
  { id: 'trail1', version: '1.0.0', status: 'retired' }
];

export function buildRetire0163Sql() {
  const bankList = RETIRE_BANK_IDS.map((id) => `'${id}'`).join(', ');
  const keepList = [...new Set(AUDIT_ROWS.filter((r) => r.status === 'published' && !RETIRE_BANK_IDS.includes(r.id)).map((r) => `${r.id}@${r.version}`))].join(' · ');
  const retireList = [...new Set(AUDIT_ROWS.filter((r) => RETIRE_BANK_IDS.includes(r.id)).map((r) => `${r.id}@${r.version}`))].join(' · ');
  return `-- 0163 — موج حکم کامل بازی‌ها: بازنشستگی بانک گو/نوگو و بانک قطار حساب (retire فقط-به‌روزرسانی)
-- این فایل: 0163_retire_gonogo_bank.sql — خروجی مولد قطعی؛ ویرایش دستی ممنوع.
-- پیشینه: دستور کارفرمای ۲۰۲۶-۱۲-۱۰ پس از بازی کامل همهٔ بازی‌ها — «توجه و بازداری پاسخ —
--   گو/نوگو (۹–۱۰ سال، شش مرحله) حذف» و «قطار حساب حذف». هر دو بانک از عرضهٔ تازه کنار
--   می‌روند: کنسول بازی‌ها فقط منتشرها را نشان می‌دهد و مسیر ارسال (service.ts) بستهٔ
--   بازنشسته را نمی‌پذیرد؛ موتور kind (play/kinds/gonogo.js و mathfacts.js) و نگاشت‌های
--   نتایج قدیمی در repo پابرجاست، پس تجویزهای قفل‌برنسخهٔ موجود باز می‌مانند و کودکی که
--   امروز لینک بازی گو/نوگو یا قطار حساب دارد، تا پایان همان جلسه می‌تواند بازی کند.
-- ممیزی مبدأ: دفتر مایگریشن ریموت تا ${LEDGER_MAX}؛ شماره‌گذاری طبق بند ۷ RULES.md
--   (بعدیِ بیشینهٔ دفتر ریموت، نه شکاف‌ها). مولد قطعی: scripts/make-retire-0163.mjs
--   قطع (تمام نسخه‌های منتشر) — ${retireList}
--   نگه‌داشتن (بقیهٔ بانک‌ها) — ${keepList}
-- قرارداد retire (RULES.md بند ۷): فقط UPDATE؛ هیچ حذف و هیچ جایگزینی ناقص؛ تاریخچهٔ
-- جلسه‌ها و پاسخ‌های ثبت‌شده دست‌نخورده می‌ماند. اجرای دوباره بی‌اثر است.
UPDATE game_packages
SET status = 'retired',
    updated_at = datetime('now')
WHERE id IN (${bankList})
  AND status = 'published';
`;
}
