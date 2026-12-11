-- 0138 — ستون‌های شناسنامهٔ تمرین بانک تمرین‌ها (سند جهت‌گیری محصول §۴ + متن‌های رابط §۴/§۶)
-- زمینه: تجربهٔ تازهٔ بانک تمرین‌ها برای هر تمرین «شناسنامه» با بخش‌های اختیاری می‌سازد؛ این ستون‌ها
-- بستر دادهٔ همان بخش‌ها و فیلتر «مخاطب» هستند. هیچ backfill انجام نمی‌شود — قاعدهٔ سند مهاجرت:
-- «اگر داده‌ای موجود نیست، سیستم نباید آن را حدس بزند» و «مقادیر مخاطب پس از ممیزی تمرین‌های
-- فعلی نهایی شوند». فیلتر مخاطب/بخش‌های اختیاری تا وقتی داده ثبت نشود رندر نمی‌شوند.
-- معناشمینی:
--   · audience: CSV کلیدهای بستهٔ مخاطب (child|therapist|family|teacher — enum در constants.ts + Zod)؛
--     چندبه‌چند روی یک ستون با فیلتر LIKE احاطه‌ای کاما — کلیدهای بسته زیررشتهٔ هم نیستند.
--   · duration_minutes: عدد صحیح دقیقه (سقف ثبت در Zod)؛ تهی = «مدت تقریبی» در شناسنامه نمی‌آید.
--   · method/materials/easier/harder/execution_note: متن آزاد بخش‌های اختیاری شناسنامه؛ تهی = بخش رندر نمی‌شود.
--   · description/format/focus/برچسب‌ها دست‌نخورده‌اند — «درباره تمرین»، «هدف تمرین» و «مناسب برای» از همان‌ها می‌آید.
-- Idempotency: ledger مایگریشن‌ها (d1_migrations) اجرای تکراری را می‌بندد؛ ستون تازه فقط-افزودنی است (حذف فقط نرم، الگوی D7).
-- گیت: فاقد سازه‌های ناسازگار با D1 (پویش گیت check-d1-compat — بدون تراکنش دستی، بدون تریگر، بدون دستور نگه‌داری فیزیکی).
-- اعمال: در چرخهٔ رسمی scripts/update-remote.mjs (wrangler d1 migrations apply center-system-db --remote).

ALTER TABLE exercises ADD COLUMN audience TEXT;            -- CSV مخاطب — بدون مقدار پیش‌فرض (حدس ممنوع)
ALTER TABLE exercises ADD COLUMN duration_minutes INTEGER; -- دقیقه — تهی یعنی ثبت نشده
ALTER TABLE exercises ADD COLUMN method TEXT;              -- روش اجرا مرحله‌بندی‌شده
ALTER TABLE exercises ADD COLUMN materials TEXT;           -- وسایل مورد نیاز
ALTER TABLE exercises ADD COLUMN easier TEXT;              -- ساده‌تر کردن تمرین
ALTER TABLE exercises ADD COLUMN harder TEXT;              -- دشوارتر کردن تمرین
ALTER TABLE exercises ADD COLUMN execution_note TEXT;      -- نکتهٔ اجرایی
