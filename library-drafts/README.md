# library-drafts — پیش‌نویس صفحات مرجع کتابخانهٔ مداخلات (فاز ۰ رودمپ)

این پوشه خانهٔ **پیش‌نویس‌های انسانی** کتابخانه است: کتابخانه از دلِ محتوا متولد می‌شود، نه از کد.
هر فایل، پیش‌نویس صفحهٔ مرجعِ یک هدف کاتالوگ (۲۲ هدف) است که با seed خودکار از `src/domain/clinical-engine/targets.ts` ساخته شده — همهٔ بخش‌ها از دادهٔ کاتالوگ پر شده و **فقط بخش ارجاع‌ها** برای تکمیل تیم محتوا باز مانده است.

## فرمان‌ها

```bash
bun scripts/seed-library-drafts.ts        # تولید پیش‌نویس‌های گم‌شده (فایل موجود را بازنویسی نمی‌کند؛ --force برای بازنویسی)
node scripts/library-drafts-lint.mjs      # لینت ساختار — پیش‌نویس شکسته = خروج non-zero
node scripts/library-drafts-lint.mjs --gate   # گیت G1: ۰ شکسته + حداقل ۱۰ پیش‌نویس «آماده» (با ارجاع)
```

## قالب شش‌بخشی صفحهٔ مرجع

| # | بخش | قاعدهٔ نوشتن |
|---|---|---|
| ۱ | **این مهارت چیست؟** | ۳ تا ۵ جملهٔ ساده با یک مثال ملموس از خانه/کلاس؛ هیچ اصطلاح علمی |
| ۲ | **کِی سراغش می‌رویم؟** | حداکثر ۴ نشانهٔ خانه و کلاس + افتراق ساده (چه وقت مشکل جای دیگری است) |
| ۳ | **وضعیت الان را چه‌طور ببینیم؟** | فقط فرم/پروب واقعی سامانه + چک ساختارمند جلسه‌ای به شکل «X از Y» |
| ۴ | **چه‌طور کار کنیم؟** | روش‌های ساده + کارت‌های بانک فقط با پیوند (linkId) — کپی متن کارت ممنوع؛ تک‌منبع حقیقت |
| ۵ | **چه‌طور بفهمیم بهتر شده؟** | شاخص پیشرفت با عدد + معیار موفقیت (پیش‌فرض: دو جلسهٔ پشت‌سرهم ۸۰٪) |
| ۶ | **خانه و کلاس چه‌کار کنند؟** | دو پاراگراف جداگانه به زبان محاوره، قابل کپی برای پیام خانواده |
| — | **شناسنامهٔ نسخه** | مؤلف، داور، تاریخ، نسخه، ارجاع‌ها — ادعای علمی فقط اینجا با ارجاع |

## قواعد زبان درمانگر (در داوری چک می‌شود)

1. جملهٔ کوتاه — حداکثر دو معنی در جمله.
2. هر تعریف با یک تصویر ذهنی ملموس همراه شود.
3. واژهٔ علمی در بدنهٔ ساده ممنوع؛ فقط در شناسنامه/ارجاع یا داخل پرانتز با توضیح.
4. واژه‌گزینی: «مهارت» نه «ظرفیت شناختی»؛ «برنامهٔ کار» نه «پروتکل مداخله»؛ «بهتر شدن» نه «بهبود عملکرد».
5. خطاب به درمانگر («بچه را ببینید…»)، نه متن کتاب‌درسی بی‌خطاب.
6. هیچ ادعایی بی‌ارجاع — بدون ارجاع، انتشار ناممکن است (گیت سرویس در فاز ۱).

## نگاشت هدف ↔ مهارت درخت (v2)

مهارت‌های هر هدف؛ کلیدها عضو `FOCUS_TREE` (focus.ts) و با هر بازسازی seed راستی‌آزمایی می‌شوند:

| هدف | مهارت‌های متصل |
|---|---|
| `dyslexia` | lang_phonology · lang_ran · reading_decode · reading_multisyllable · fluency_auto · lang_comprehension |
| `dysgraphia` | handwriting_tidy · spelling · written_expr · perception_visomotor |
| `dyscalculia` | number_sense · calc_facts · word_problems · spatial_relations · math_calm |
| `adhd` | attention_sustained · attention_selective · ef_inhibition · ef_time · ef_initiation |
| `speech_language` | lang_phonology · lang_expression · lang_comprehension · memory_auditory |
| `anxiety` | test_calm · ef_emotion · academic_selfesteem |
| `motor_coordination` | perception_visomotor · handwriting_tidy · spatial_relations |
| `odd` | ef_inhibition · ef_emotion · frustration_tolerance |
| `slow_learner` | fluency_auto · memory_longterm · study_review · ef_planning |
| `working_memory` | memory_working · memory_sequence · memory_shortterm |
| `opportunity_gap` | study_review · fluency_auto · calc_facts · reading_decode |
| `demotivation` | motivation_learning · academic_selfesteem · effort_belief |
| `test_anxiety` | test_calm · test_taking · study_review · academic_selfesteem |
| `study_habits` | study_review · ef_org_materials · ef_planning · ef_time |
| `transition` | ef_flexibility · ef_planning · academic_selfesteem |
| `family_stress` | ef_emotion · frustration_tolerance · help_seeking |
| `single_subject` | study_review · calc_facts · spelling · reading_decode (بسته به درس) |
| `rehab_cognitive` | attention_sustained · memory_working · ef_flexibility · speed_processing |
| `rehab_motor` | perception_visomotor · spatial_relations · spatial_maze |
| `rehab_adl` | ef_planning · ef_org_materials · ef_initiation · ef_time |
| `rehab_family` | ef_emotion · frustration_tolerance · help_seeking |
| `autism` | — خارج از مأموریت SLD جاری؛ نگاشت تعریف نمی‌شود |

## گیت‌ها

- هر پیش‌نویس: شش بخش پر (لینت) + **حداقل یک ارجاع** برای گذار به داوری.
- دروازهٔ G1 رودمپ: حداقل ۱۰ پیش‌نویس «آماده» (با ارجاع) و صفر پیش‌نویس شکسته → مجوز شروع فاز ۱.
- قوانین پایداری درخت: کلیدها immutable، فقط افزودن، یک خانه برای هر مهارت، گیت مصرف‌کننده — متن کامل در سند بیس اسکیل v2 و `focus.ts`.
