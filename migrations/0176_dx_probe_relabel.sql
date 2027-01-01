-- 0176 — دور ۸ ساده‌سازی زبان درمانگر: یک‌دست‌سازی شناسنامه سه آزمون کوتاه عملکردی نسخهٔ ۲
-- حکم کارفرما: واژهٔ فنی «پروب» نباید جایی برای درمانگر دیده شود. برچسب فارسی ابزار در همهٔ سطوح کلاینت
-- و موتور به «آزمون کوتاه عملکردی» برگردانده شده است (CONVERGENCE_SOURCE_FA و DX_INSTRUMENT_CLASS_FA و
-- ATOM_SOURCE_FA و خلاصهٔ خانوادهٔ SLD و بلوک‌های battery-clinical.json)؛ این مایگریشن همان متن را
-- در ستون tool_source سه قالب مقیم DB هم‌تراز می‌کند تا گیت e2e-tool-metadata سبز بماند.
-- فقط UPDATE متن شناسنامه؛ هیچ ستونی اضافه یا حذف نمی‌شود و گارد هم‌ترازی با متن قدیمی اجرای دوباره را بی‌اثر می‌کند.
UPDATE case_event_types SET
  tool_source = 'آزمون کوتاه عملکردی فارسی — تخمین داخلی مرکز، قابل ویرایش',
  updated_at = datetime('now')
WHERE key IN ('ce-probe-read-v2', 'ce-probe-write-v2', 'ce-probe-calc-v2')
  AND tool_source = 'پروب عملکردی فارسی — تخمین داخلی مرکز، قابل ویرایش (probe-norms.config.ts)';
