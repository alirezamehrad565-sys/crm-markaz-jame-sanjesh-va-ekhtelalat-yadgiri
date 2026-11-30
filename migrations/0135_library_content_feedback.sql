-- 0135 — تجربهٔ میدان روی هر محتوای کتابخانه (فعالیت/تمرین/بازی/مطلب خانواده/مهارت)
-- زمینه: بازخورد میدانِ 0133 (intervention_feedback) فقط به مدخل‌های کتابخانهٔ مداخلات می‌چسبید؛
-- تجربهٔ درمانگر اما به همهٔ محتواهای کتابخانه تعلق دارد — کارت تمرین، بازی، مطلب خانواده و برگ مهارت.
-- این مایگریشن فقط ساختار می‌سازد — یک جدول با CREATE فقط و بدون هیچ UPDATE/INSERT تا رول‌بک امن باشد و
-- نصب تازه و پروداکشن موجود یکسان بمانند.
-- تصمیم‌های ثبت‌شده:
--   · بدون FK: content_key شناسهٔ پایدارِ هر محتوا در نوع خودش است (کلید مدخل lib-<هدف>-<۸>، شناسهٔ کارت
--     بانک تمرین، کلید بازی، کلید مطلب خانواده، برگ درخت اسکیل) — اعتبار kind/key در سرویس، نه با پیوند جدول.
--   · author_name در لحظهٔ ثبت از actor snapshot می‌شود (الگوی bug_reports.staff_name) — ردیف تجربه
--     مستند میدان است و نام نویسنده باید همان لحظهٔ ثبت بماند؛ staff_id هم برای ردگیری کاربر ذخیره است.
--   · verdict سه‌حکمی میدانی: مؤثر بود / با تنظیم مؤثر بود / هنوز مؤثر نبود — CHECK همان الگوی
--     intervention_feedback در 0133؛ یادداشت اختیاری با سقف ۵۰۰ نویسه (اعتبارسنجی zod در سرویس).
--   · ایندکس خواندن بر مبنای «کل محتوا»: آخرین تجربه‌ها + شمارش حکم‌ها همیشه با یک محدودهٔ
--     (content_kind, content_key) پرس‌وجو می‌شود و created_at ترتیب تازه‌ترین‌ها را می‌دهد.
CREATE TABLE IF NOT EXISTS library_content_feedback (
  id           TEXT PRIMARY KEY,
  content_kind TEXT NOT NULL CHECK (content_kind IN ('entry', 'exercise', 'game', 'family', 'skill')),
  content_key  TEXT NOT NULL,                          -- شناسهٔ پایدار محتوا در نوع خودش — اعتبار در سرویس
  verdict      TEXT NOT NULL CHECK (verdict IN ('worked', 'adjusted', 'weak')),
  note         TEXT,                                   -- یادداشت اختیاری درمانگر — سقف ۵۰۰ نویسه در سرویس
  staff_id     TEXT NOT NULL,                          -- ثبت‌کنندهٔ تجربه (درمانگر/مدیر)
  author_name  TEXT NOT NULL,                          -- snapshot نام نمایشی در لحظهٔ ثبت
  created_at   TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_library_content_feedback_content ON library_content_feedback(content_kind, content_key, created_at);
