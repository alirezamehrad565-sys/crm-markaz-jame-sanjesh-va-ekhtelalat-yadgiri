-- 0168 — موج ۲ ابزارهای شواهد: پروب‌های v۲ (تحلیل‌گرمحور) + گزارش بیرونی + SCARED نسخه ۲ با چیدمان ترازشده
-- ردیف‌ها فقط-افزودنی‌اند (INSERT OR IGNORE؛ کلیدهای تازه، بدون دست‌زدن به نسخه‌های ۱):
--   ce-probe-read-v2 / ce-probe-write-v2 / ce-probe-calc-v2 — پروب عملکردی با تحلیل‌گر pure در src/domain/tools
--   (registry.ts) و باندهای تحلیل‌محور؛ به همین دلیل bands و subscales در DB عمداً NULL است و تحلیل را
--   «کلید تحلیل» می‌سازد. کلیدهای فیلدها عیناً canonicalKeys تحلیل‌گرهاست (grade/text_id/words_total/... )
--   تا analyzeToolEvent بدون نگاشت میانی بخواند؛ فیلدهای اختیاری الزامی نشده‌اند.
--   ce-external-note-v1 — ثبت گزارش بیرونی (مدرسه/کلینیک/شنوایی‌سنجی/بینایی‌سنجی) بدون نمره‌دهی.
--   ce-scared-p-v2 — SCARED-41 والد با چیدمان رسمی ۱۳/۹/۸/۷/۴ (گویه‌های sc12 و sc19 به جسمانی، sc13 به
--   فراگیر و sc16 به مدرسه منتقل شدند؛ کلیدها و متن گویه‌ها عین نسخه ۱). برش مدرسه طبق برگه رسمی: ۳+
--   باند «هشدار» (نه خطا) و گویه پیوند اضطراب امتحان (sc39) بحرانی علامت‌خورده تا در flags ارجاع ظاهر شود.
-- tool_source/tool_norm هر ردیف عیناً با بلوک همان کلید در battery-*.json برابر است (گیت e2e-tool-metadata).
-- Idempotent — اجرای دوباره همان ردیف‌ها را می‌سازد؛ timestamp ثابت.

INSERT OR IGNORE INTO case_event_types (id, key, title, description, category, icon, family_fillable, fields, bands, tags, audience, active, created_by, subscales, is_system, tool_source, tool_norm)
VALUES (
  'bbbbbbbb-8168-4000-8000-000000000001',
  'ce-probe-read-v2',
  'آزمون کوتاه خواندن نسخه ۲ — ثبت درمانگر',
  'یک دقیقه خواندن بلند از متن هم‌پایه با ثبت کل واژه‌ها و خطاها + ده شبه‌واژه و سه پرسش درک مطلب. تحلیل خودکار نسخه ۲ بر پایه جدول تخمین داخلی مرکز (probe-norms.config.ts) انجام می‌شود و با نسخه ۱ هم‌مقیاس نیست — نسخه ۱ فقط برای سابقه است.',
  'session',
  '⏱️',
  0,
  '[{"key":"grade","label":"پایه تحصیلی","type":"select","options":["اول","دوم","سوم","چهارم","پنجم","ششم","هفتم","هشتم"],"required":true},{"key":"text_id","label":"شماره/نام متن","type":"text","required":false},{"key":"words_total","label":"تعداد کل واژه خوانده‌شده در ۱ دقیقه","type":"number","required":true},{"key":"errors","label":"تعداد خطا","type":"number","required":false},{"key":"pseudo_correct","label":"شبه‌واژه درست از ۱۰","type":"number","required":false},{"key":"comprehension","label":"درک مطلب درست از ۳","type":"number","required":false},{"key":"dominant_error","label":"الگوی خطای غالب","type":"select","options":["هجی/بخش‌خوانی","حدس از شکل/عجله","ردشدن خط یا تکرار","گیر در کسره اضافه/بی‌اعرابی","روان ولی بی‌درک"],"required":false},{"key":"condition","label":"شرایط اجرا","type":"select","options":["مستقل","کمکی","خسته/پرت"],"required":false}]',
  NULL,
  '[]',
  'family',
  1,
  'seed-0168',
  NULL,
  1,
  'پروب عملکردی فارسی — تخمین داخلی مرکز، قابل ویرایش (probe-norms.config.ts)',
  'تخمین داخلی — رتبه رسمی نیست'
);

INSERT OR IGNORE INTO case_event_types (id, key, title, description, category, icon, family_fillable, fields, bands, tags, audience, active, created_by, subscales, is_system, tool_source, tool_norm)
VALUES (
  'bbbbbbbb-8168-4000-8000-000000000002',
  'ce-probe-write-v2',
  'آزمون کوتاه نوشتن نسخه ۲ — ثبت درمانگر',
  'یک دیکته هم‌پایه با شمارش کل واژه‌ها و واژه‌های درست + خطا به تفکیک نوع (آوایی، هم‌آوا، دیداری-فضایی/دست‌خط، قاعده‌ای) + رونویسی ۱۵ ثانیه‌ای. تحلیل خودکار نسخه ۲ درصد املای درست و الگوی خطا را بر پایه تخمین داخلی مرکز می‌سازد.',
  'session',
  '⏱️',
  0,
  '[{"key":"grade","label":"پایه","type":"select","options":["اول","دوم","سوم","چهارم","پنجم","ششم","هفتم","هشتم"],"required":true},{"key":"dict_words_total","label":"کل واژه‌های املا","type":"number","required":true},{"key":"dict_words_correct","label":"واژهٔ درست","type":"number","required":true},{"key":"err_phonetic","label":"خطای آوایی","type":"number","required":false},{"key":"err_homophone","label":"خطای هم‌آوا/املایی","type":"number","required":false},{"key":"err_visual_motor","label":"خطای دیداری-فضایی/دست‌خط","type":"number","required":false},{"key":"err_rule","label":"خطای قاعده‌ای","type":"number","required":false},{"key":"quality","label":"کیفیت نوشتن","type":"select","options":["روان و خوانا","کند ولی خوانا","ناخوانا","خستگی دست"],"required":false},{"key":"transcription_15s","label":"رونویسی ۱۵ ثانیه","type":"number","required":true}]',
  NULL,
  '[]',
  'family',
  1,
  'seed-0168',
  NULL,
  1,
  'پروب عملکردی فارسی — تخمین داخلی مرکز، قابل ویرایش (probe-norms.config.ts)',
  'تخمین داخلی — رتبه رسمی نیست'
);

INSERT OR IGNORE INTO case_event_types (id, key, title, description, category, icon, family_fillable, fields, bands, tags, audience, active, created_by, subscales, is_system, tool_source, tool_norm)
VALUES (
  'bbbbbbbb-8168-4000-8000-000000000003',
  'ce-probe-calc-v2',
  'آزمون کوتاه حساب نسخه ۲ — ثبت درمانگر',
  'دو دقیقه محاسبه سریع + ده پرسش حس عدد + شش جای‌گذاری روی خط عددی + یک مسئله کلامی. تحلیل خودکار نسخه ۲ روانی محاسبه و نشانه‌های مفهومی را بر پایه تخمین داخلی مرکز می‌سازد.',
  'session',
  '⏱️',
  0,
  '[{"key":"grade","label":"پایه","type":"select","options":["اول","دوم","سوم","چهارم","پنجم","ششم","هفتم","هشتم"],"required":true},{"key":"number_sense","label":"حس عدد از ۱۰","type":"number","required":false},{"key":"calc_correct_2min","label":"پاسخ درست در ۲ دقیقه","type":"number","required":true},{"key":"number_line_score","label":"خط عدد از ۶","type":"number","required":false},{"key":"word_problem","label":"مسئلهٔ کلامی","type":"select","options":["مستقل","با تصویر/جسم ملموس","با توضیح کلامی","بی‌راه‌حل"],"required":false}]',
  NULL,
  '[]',
  'family',
  1,
  'seed-0168',
  NULL,
  1,
  'پروب عملکردی فارسی — تخمین داخلی مرکز، قابل ویرایش (probe-norms.config.ts)',
  'تخمین داخلی — رتبه رسمی نیست'
);

INSERT OR IGNORE INTO case_event_types (id, key, title, description, category, icon, family_fillable, fields, bands, tags, audience, active, created_by, subscales, is_system, tool_source, tool_norm)
VALUES (
  'bbbbbbbb-8168-4000-8000-000000000004',
  'ce-external-note-v1',
  'گزارش بیرونی — مدرسه یا متخصص دیگر',
  'ثبت خلاصه گزارش‌های بیرونی (مدرسه، کلینیک/متخصص دیگر، شنوایی‌سنجی، بینایی‌سنجی) با نتیجه هر گزارش — بدون نمره‌دهی؛ کنار شواهد داخلی پرونده دیده می‌شود.',
  'note',
  '📎',
  0,
  '[{"key":"source_type","label":"منبع گزارش","type":"select","options":["مدرسه","کلینیک/متخصص دیگر","شنوایی‌سنجی","بینایی‌سنجی","سایر"],"required":false},{"key":"summary","label":"خلاصه گزارش","type":"longtext","required":true},{"key":"status","label":"نتیجه گزارش","type":"select","options":["رد شده","مشکل تأییدشده","نامشخص"],"required":true},{"key":"reported_at","label":"تاریخ گزارش","type":"text","required":false},{"key":"notes","label":"یادداشت درمانگر","type":"longtext","required":false}]',
  NULL,
  '[]',
  'family',
  1,
  'seed-0168',
  NULL,
  1,
  'گزارش بیرونی ثبت‌شده — منبع مشخص می‌شود',
  'بدون نمره‌دهی'
);

INSERT OR IGNORE INTO case_event_types (id, key, title, description, category, icon, family_fillable, fields, bands, tags, audience, active, created_by, subscales, is_system, tool_source, tool_norm)
VALUES (
  'bbbbbbbb-8168-4000-8000-000000000005',
  'ce-scared-p-v2',
  'پرسش‌نامه اضطراب کودک — فرم خانواده (SCARED نسخه ۲)',
  'چهل‌ویک جمله درباره ترس‌ها و نگرانی‌های فرزندتان — نسخه ۲ با چیدمان ترازشده زیرمقیاس‌ها (جسمانی ۱۳، فراگیر ۹، جدایی ۸، جمع ۷، مدرسه ۴). پاسخ درست یا غلط ندارد؛ حدود ۱۰ تا ۱۵ دقیقه وقت می‌برد. نسخه ۱ فقط برای سابقه قدیمی است.',
  'checklist',
  '😟',
  1,
  '[{"key":"sc01","label":"وقتی می‌ترسد، نفس کشیدن برایش سخت می‌شود","type":"scale","scaleMax":2,"scaleLabels":["درست نیست","کمی درست است","کاملاً درست است"],"required":true,"subscaleId":"panic"},{"key":"sc02","label":"وقتی با مشکلی روبرو می‌شود، دل‌درد یا سردرد می‌گیرد","type":"scale","scaleMax":2,"scaleLabels":["درست نیست","کمی درست است","کاملاً درست است"],"required":true,"subscaleId":"panic"},{"key":"sc03","label":"از خوابیدن تنها می‌ترسد","type":"scale","scaleMax":2,"scaleLabels":["درست نیست","کمی درست است","کاملاً درست است"],"required":true,"subscaleId":"sep"},{"key":"sc04","label":"درباره آینده نگران است","type":"scale","scaleMax":2,"scaleLabels":["درست نیست","کمی درست است","کاملاً درست است"],"required":true,"subscaleId":"gad"},{"key":"sc05","label":"بودن در جمع افراد ناآشنا را دوست ندارد","type":"scale","scaleMax":2,"scaleLabels":["درست نیست","کمی درست است","کاملاً درست است"],"required":true,"subscaleId":"soc"},{"key":"sc06","label":"احساس می‌کند چیزی وحشتناک در پیش است","type":"scale","scaleMax":2,"scaleLabels":["درست نیست","کمی درست است","کاملاً درست است"],"required":true,"subscaleId":"panic"},{"key":"sc07","label":"به من می‌چسبد و همه‌جا دنبال من می‌آید","type":"scale","scaleMax":2,"scaleLabels":["درست نیست","کمی درست است","کاملاً درست است"],"required":true,"subscaleId":"sep"},{"key":"sc08","label":"در جمع افراد ناآشنا عصبی است","type":"scale","scaleMax":2,"scaleLabels":["درست نیست","کمی درست است","کاملاً درست است"],"required":true,"subscaleId":"soc"},{"key":"sc09","label":"وقتی قلبش تند می‌زند می‌ترسد","type":"scale","scaleMax":2,"scaleLabels":["درست نیست","کمی درست است","کاملاً درست است"],"required":true,"subscaleId":"panic"},{"key":"sc10","label":"درباره کارهایی که در گذشته کرده نگران است","type":"scale","scaleMax":2,"scaleLabels":["درست نیست","کمی درست است","کاملاً درست است"],"required":true,"subscaleId":"gad"},{"key":"sc11","label":"لرزان و مضطرب به نظر می‌رسد","type":"scale","scaleMax":2,"scaleLabels":["درست نیست","کمی درست است","کاملاً درست است"],"required":true,"subscaleId":"panic"},{"key":"sc12","label":"کابوس جدایی از خانواده می‌بیند","type":"scale","scaleMax":2,"scaleLabels":["درست نیست","کمی درست است","کاملاً درست است"],"required":true,"subscaleId":"panic"},{"key":"sc13","label":"از نظر دیگران درباره خودش نگران است","type":"scale","scaleMax":2,"scaleLabels":["درست نیست","کمی درست است","کاملاً درست است"],"required":true,"subscaleId":"gad"},{"key":"sc14","label":"نگران است اتفاق بدی برای خودش بیفتد","type":"scale","scaleMax":2,"scaleLabels":["درست نیست","کمی درست است","کاملاً درست است"],"required":true,"subscaleId":"gad"},{"key":"sc15","label":"می‌ترسد برای والدینش اتفاق بدی بیفتد","type":"scale","scaleMax":2,"scaleLabels":["درست نیست","کمی درست است","کاملاً درست است"],"required":true,"subscaleId":"sep"},{"key":"sc16","label":"درباره مدرسه نگران است","type":"scale","scaleMax":2,"scaleLabels":["درست نیست","کمی درست است","کاملاً درست است"],"required":true,"subscaleId":"sch"},{"key":"sc17","label":"قلبش تند می‌زند یا ضربانش نامنظم می‌شود","type":"scale","scaleMax":2,"scaleLabels":["درست نیست","کمی درست است","کاملاً درست است"],"required":true,"subscaleId":"panic"},{"key":"sc18","label":"بدنش می‌لرزد یا دست‌هایش می‌لرزند","type":"scale","scaleMax":2,"scaleLabels":["درست نیست","کمی درست است","کاملاً درست است"],"required":true,"subscaleId":"panic"},{"key":"sc19","label":"کابوس بد شدن حال والدینش می‌بیند","type":"scale","scaleMax":2,"scaleLabels":["درست نیست","کمی درست است","کاملاً درست است"],"required":true,"subscaleId":"panic"},{"key":"sc20","label":"از دور بودن من نگران می‌شود","type":"scale","scaleMax":2,"scaleLabels":["درست نیست","کمی درست است","کاملاً درست است"],"required":true,"subscaleId":"sep"},{"key":"sc21","label":"منقبض، بی‌قرار و پرتنش است","type":"scale","scaleMax":2,"scaleLabels":["درست نیست","کمی درست است","کاملاً درست است"],"required":true,"subscaleId":"gad"},{"key":"sc22","label":"توجه جمع را به خودش نمی‌خواهد","type":"scale","scaleMax":2,"scaleLabels":["درست نیست","کمی درست است","کاملاً درست است"],"required":true,"subscaleId":"soc"},{"key":"sc23","label":"وقتی می‌ترسد عرق می‌کند","type":"scale","scaleMax":2,"scaleLabels":["درست نیست","کمی درست است","کاملاً درست است"],"required":true,"subscaleId":"panic"},{"key":"sc24","label":"درباره اتفاق‌های آینده زیاد فکر می‌کند و نگران می‌شود","type":"scale","scaleMax":2,"scaleLabels":["درست نیست","کمی درست است","کاملاً درست است"],"required":true,"subscaleId":"gad"},{"key":"sc25","label":"جدا شدن از من برایش سخت است و مقاومت می‌کند","type":"scale","scaleMax":2,"scaleLabels":["درست نیست","کمی درست است","کاملاً درست است"],"required":true,"subscaleId":"sep"},{"key":"sc26","label":"در موقعیت‌های تازه یا ناآشنا سخت می‌ترسد","type":"scale","scaleMax":2,"scaleLabels":["درست نیست","کمی درست است","کاملاً درست است"],"required":true,"subscaleId":"panic"},{"key":"sc27","label":"دست‌هایش عرق می‌کند یا می‌لرزد","type":"scale","scaleMax":2,"scaleLabels":["درست نیست","کمی درست است","کاملاً درست است"],"required":true,"subscaleId":"panic"},{"key":"sc28","label":"نگران اتفاق بد برای خانواده است","type":"scale","scaleMax":2,"scaleLabels":["درست نیست","کمی درست است","کاملاً درست است"],"required":true,"subscaleId":"gad"},{"key":"sc29","label":"از حرف زدن و بازی با هم‌سن‌ها می‌ترسد","type":"scale","scaleMax":2,"scaleLabels":["درست نیست","کمی درست است","کاملاً درست است"],"required":true,"subscaleId":"soc"},{"key":"sc30","label":"وقتی در جمع توجه می‌شود صورتش سرخ می‌شود یا دست‌پاچه می‌شود","type":"scale","scaleMax":2,"scaleLabels":["درست نیست","کمی درست است","کاملاً درست است"],"required":true,"subscaleId":"soc"},{"key":"sc31","label":"از مهمانی و جمع‌های شلوغ پرهیز می‌کند","type":"scale","scaleMax":2,"scaleLabels":["درست نیست","کمی درست است","کاملاً درست است"],"required":true,"subscaleId":"soc"},{"key":"sc32","label":"از خانه دور بودن را دوست ندارد","type":"scale","scaleMax":2,"scaleLabels":["درست نیست","کمی درست است","کاملاً درست است"],"required":true,"subscaleId":"sep"},{"key":"sc33","label":"نگرانی‌هایش ذهنش را می‌گیرد و رها نمی‌کند","type":"scale","scaleMax":2,"scaleLabels":["درست نیست","کمی درست است","کاملاً درست است"],"required":true,"subscaleId":"gad"},{"key":"sc34","label":"در اتاقش تنها نمی‌ماند","type":"scale","scaleMax":2,"scaleLabels":["درست نیست","کمی درست است","کاملاً درست است"],"required":true,"subscaleId":"sep"},{"key":"sc35","label":"می‌گوید چیزی در گلویش گیر می‌کند یا نفسش بند می‌آید","type":"scale","scaleMax":2,"scaleLabels":["درست نیست","کمی درست است","کاملاً درست است"],"required":true,"subscaleId":"panic"},{"key":"sc36","label":"وقتی از خانه دور است، دلتنگی و نگرانی شدید دارد","type":"scale","scaleMax":2,"scaleLabels":["درست نیست","کمی درست است","کاملاً درست است"],"required":true,"subscaleId":"sep"},{"key":"sc37","label":"از رفتن به مدرسه پرهیز یا مقاومت می‌کند","type":"scale","scaleMax":2,"scaleLabels":["درست نیست","کمی درست است","کاملاً درست است"],"required":true,"subscaleId":"sch"},{"key":"sc38","label":"در موقعیت‌های جدید مدرسه (کلاس یا معلم جدید) مضطرب می‌شود","type":"scale","scaleMax":2,"scaleLabels":["درست نیست","کمی درست است","کاملاً درست است"],"required":true,"subscaleId":"sch"},{"key":"sc39","label":"برای امتحان یا موقعیت‌های ارزشیابی شدیداً نگران می‌شود","type":"scale","scaleMax":2,"scaleLabels":["درست نیست","کمی درست است","کاملاً درست است"],"required":true,"subscaleId":"sch","critical":true},{"key":"sc40","label":"درباره درست انجام دادن کارها و اشتباه کردنش نگران است","type":"scale","scaleMax":2,"scaleLabels":["درست نیست","کمی درست است","کاملاً درست است"],"required":true,"subscaleId":"gad"},{"key":"sc41","label":"با کسی که خوب نمی‌شناسد راحت حرف نمی‌زند","type":"scale","scaleMax":2,"scaleLabels":["درست نیست","کمی درست است","کاملاً درست است"],"required":true,"subscaleId":"soc"}]',
  '[{"max":24,"label":"در محدوده عادی","color":"ok","advice":"نمره کل اضطراب زیر برش است — عامل‌ها را هم ببینید."},{"max":9999,"label":"بالای برش — نیاز به بررسی تخصصی","color":"danger","advice":"نمره کل بالای برش است؛ عامل پرنمره در تفسیر بالینی دیده شود و برنامه مواجهه پله‌پله بچیند."}]',
  '["aaaaaaaa-0000-4000-8000-000000000007"]',
  'family',
  1,
  'seed-0168',
  '[{"id":"panic","name":"ترس‌های جسمانی","bands":[{"max":6,"label":"در محدوده عادی","color":"ok"},{"max":9999,"label":"قابل توجه — نیاز به بررسی بیشتر","color":"danger","advice":"نشانه‌های جسمانی اضطراب بالاست؛ علت پزشکی با والدین بررسی و ارزیابی اضطراب انجام شود."}]},{"id":"gad","name":"نگرانی فراگیر","bands":[{"max":8,"label":"در محدوده عادی","color":"ok"},{"max":9999,"label":"قابل توجه — نیاز به بررسی بیشتر","color":"danger","advice":"نگرانی فراگیر بالای حد انتظار است؛ مداخله اضطراب (مواجهه پله‌پله) پیشنهاد می‌شود."}]},{"id":"sep","name":"نگرانی از جدایی","bands":[{"max":4,"label":"در محدوده عادی","color":"ok"},{"max":9999,"label":"قابل توجه — نیاز به بررسی بیشتر","color":"danger"}]},{"id":"soc","name":"خجالت در جمع","bands":[{"max":7,"label":"در محدوده عادی","color":"ok"},{"max":9999,"label":"قابل توجه — نیاز به بررسی بیشتر","color":"danger"}]},{"id":"sch","name":"ترس از مدرسه","bands":[{"max":2,"label":"در محدوده عادی","color":"ok"},{"max":9999,"label":"اجتناب از مدرسه — قابل توجه","color":"warn","advice":"اجتناب از مدرسه بالای برش است — با خانواده و مدرسه بررسی شود و در صورت تداوم ارجاع داده شود."}]}]',
  1,
  'Birmaher SCARED-41 — بازآفرینی فارسی عملی؛ چیدمان زیرمقیاس‌ها تراز شد',
  'برش‌های منبع با بازآفرینی فارسی'
);
