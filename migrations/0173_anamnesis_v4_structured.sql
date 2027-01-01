-- 0173 — شرح‌حال نسخه ۴ — سید ساخت‌یافتهٔ شروع و مدت و اختلال (فقط-افزودنی):
--   ce-anamnesis-v4 — مصاحبهٔ بالینی پنج‌سؤالی مکمل فرم خانوادگی نسخهٔ ۳:
--   شروع پیش از ۱۲ سالگی (onset_before_12، مقیاس ۰–۲)، شمار ماه‌های ادامهٔ نشانه‌ها (duration_months، عدد nullable)،
--   شروع دشواری در سال‌های دبستان (school_onset، مقیاس ۰–۲)، اختلال کارکرد درسی یا اجتماعی (impairment_visible، مقیاس ۰–۲)،
--   دیده‌شدن نشانه‌ها در خانه و مدرسه (multi_setting، مقیاس ۰–۲).
--   بزرگ‌ترین شکاف ملاک‌های دستی درخت مادر تشخیص بسته می‌شود: شش ملاک a3-adhd.cB و a3-adhd.cC و a3-adhd.cE و
--   a5-read.cC و a5-write.cC و a5-math.cC از tallyMode «anamnesis_v4» در dx-tree/criteria-records.ts خوانده می‌شوند؛
--   بدون رویداد نسخهٔ ۴ همان ملاک‌ها ارزیابی‌نشده و صادقانه می‌مانند و هیچ حدسی زده نمی‌شود.
--   باندها و زیرمقیاس عمداً NULL است (فرم جلسه‌ای بدون نمره‌دهی کل — برش‌ها در درخت تک‌مبدأ است) و نسخهٔ ۳
--   برای سیگنال‌های شکایت و هشدارها فعال می‌ماند؛ هیچ ردیف کهنی بازنویسی نمی‌شود.
-- tool_source/tool_norm عیناً با بلوک JSON باتری هم‌موج برابر است (گیت e2e-tool-metadata).
-- Idempotent — INSERT OR IGNORE؛ timestamp ثابت.

INSERT OR IGNORE INTO case_event_types (id, key, title, description, category, icon, family_fillable, fields, bands, tags, audience, active, created_by, subscales, is_system, tool_source, tool_norm)
VALUES (
  'bbbbbbbb-8173-4000-8000-000000000001',
  'ce-anamnesis-v4',
  'گفت‌وگوی اول — شرح‌حال کودک (نسخه ۴)',
  'مصاحبهٔ پنج‌سؤالی ساخت‌یافتهٔ نسخهٔ ۴ — برش تشخیصی مکمل فرم خانوادگی نسخهٔ ۳: شروع نشانه‌ها پیش از ۱۲ سالگی، شمار ماه‌های ادامهٔ نشانه‌ها، آغاز دشواری در سال‌های دبستان، اختلال کارکرد درسی یا اجتماعی و دیده‌شدن نشانه‌ها در خانه و مدرسه. این فرم در گفت‌وگوی بالینی پر می‌شود و خوانش ملاک‌های شروع و مدت و اختلال درخت مادر تشخیص را ماشینی می‌کند؛ حدود پنج دقیقه وقت می‌برد.',
  'session',
  NULL,
  0,
  '[{"key":"onset_before_12","label":"آیا نشانه‌ها پیش از ۱۲ سالگی شروع شده‌اند؟","type":"scale","scaleMax":2,"scaleLabels":["نه","نمی‌دانم","بله"],"required":true},{"key":"duration_months","label":"شمار ماه‌هایی که نشانه‌ها ادامه دارد","type":"number"},{"key":"school_onset","label":"آیا دشواری از سال‌های دبستان آغاز شده؟","type":"scale","scaleMax":2,"scaleLabels":["نه","نمی‌دانم","بله"],"required":true},{"key":"impairment_visible","label":"آیا این دشواری کارکرد درسی یا اجتماعی را مختل کرده؟","type":"scale","scaleMax":2,"scaleLabels":["آشکار نیست","کم و گاهی","آشکار و مکرر"],"required":true},{"key":"multi_setting","label":"نشانه‌ها هم در خانه و هم در مدرسه دیده می‌شود؟","type":"scale","scaleMax":2,"scaleLabels":["نه","نمی‌دانم","بله"],"required":true}]',
  NULL,
  '[]',
  'both',
  1,
  'seed-0173',
  NULL,
  1,
  'نسخهٔ ۴ شرح‌حال — m173: پنج سؤال ساخت‌یافتهٔ مصاحبهٔ بالینی با کلیدهای ثابت onset_before_12 و duration_months و school_onset و impairment_visible و multi_setting — مبدأ ماشینی‌شدن شش ملاک درخت تشخیص (شروع و مدت و اختلال ADHD و شروع SLD) در dx-tree/criteria-records.ts با tallyMode «anamnesis_v4». نسخهٔ ۳ فرم خانوادگی می‌ماند و برای سیگنال‌های شکایت و هشدارها فعال است.',
  'بدون نمره‌دهی'
);
