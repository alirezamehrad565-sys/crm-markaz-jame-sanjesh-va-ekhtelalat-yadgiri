-- 0152 — موج کپی بازی‌ها: قطع هر سه نسخهٔ بانک شولته و بازی حافظهٔ ترتیب هم‌صداها (retire فقط-به‌روزرسانی)
-- این فایل: 0152_retire_schulte_simon.sql — خروجی مولد قطعی؛ ویرایش دستی ممنوع.
-- ممیزی مبدأ: D1 تولیدی در 2026-12-05 — دفتر مایگریشن ریموت تا 0151_mathfacts_bank.sql؛
-- شماره‌گذاری طبق بند ۷ RULES.md (بعدیِ بیشینهٔ دفتر ریموت، نه شکاف‌ها). جدول کامل
-- نگه‌داشتن/قطع با مستندات در docs/games/retire-0152.md؛ مولد قطعی: scripts/make-retire-0152.mjs
--   نگه‌داشتن (attention2@1.2.0 · flanker1@1.0.0 · mathfacts1@1.0.0 · numcompare1@1.0.0 · numline1@1.0.0 · numline1@1.1.0 · stroop1@1.1.0 · swarm1@1.0.0)
--   قبلاً بازنشسته (stroop1@1.0.0 — بازهٔ 0145 · trail1@1.0.0 — بازهٔ 0101)
--   قطع (schulte1@1.0.0 · schulte2@1.0.0 · schulte2@1.1.0 · simon1@1.0.0) — دستور کارفرمای ۲۰۲۶-۱۲-۰۵: «سه نسخهٔ شولته که هیچ‌کدام کار نمی‌کنند حذف شوند؛ بازی حافظهٔ ترتیب — هم‌صداها هم همین‌طور» (سند docs/games/design/VENDOR-COPY-PIVOT.fa.md)
-- قرارداد بازنشستگی (RULES.md بند ۷): فقط UPDATE؛ هیچ حذف و هیچ جایگزینی ناقص؛ تاریخچهٔ
-- جلسه‌ها و پاسخ‌های ثبت‌شده دست‌نخورده می‌ماند؛ تجویزهای قفل‌برنسخهٔ موجود باز می‌مانند و
-- فقط تجویز تازه بسته می‌شود (فیلتر وضعیت در مسیر تجویز). اجرای دوباره بی‌اثر است.
UPDATE game_packages
SET status = 'retired',
    updated_at = datetime('now')
WHERE id = 'schulte1'
  AND version = '1.0.0'
  AND status = 'published';
UPDATE game_packages
SET status = 'retired',
    updated_at = datetime('now')
WHERE id = 'schulte2'
  AND version = '1.0.0'
  AND status = 'published';
UPDATE game_packages
SET status = 'retired',
    updated_at = datetime('now')
WHERE id = 'schulte2'
  AND version = '1.1.0'
  AND status = 'published';
UPDATE game_packages
SET status = 'retired',
    updated_at = datetime('now')
WHERE id = 'simon1'
  AND version = '1.0.0'
  AND status = 'published';
