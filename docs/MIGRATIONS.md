# فهرست مایگریشن‌های D1 — مرجع شماره‌گذاری

> سامانهٔ مرکز جامع سنجش، آموزش، توان‌بخشی و مداخلات بهنگام · @sdt144
>
> این سند مرجع رسمی مایگریشن‌های D1 است: فهرست کامل فایل‌ها، وضعیت اعمال در پروداکشن، شماره‌های تکراریِ تأییدشده و سیاست شماره‌گذاری برای مایگریشن‌های آینده.
>
> **روش راستی‌آزمایی (۲۰۲۶-۱۱-۱۱ — تازه‌سازی ف۲، انتشار ۱.۲۵.۶۸):** فهرست فایل‌ها از `migrations/` (طبق `migrations_dir = "migrations"` در `wrangler.toml` و `wrangler.prod.toml`) و وضعیت پروداکشن فقط با کوئری‌های **فقط-خواندنی** (SELECT روی `d1_migrations`) بررسی شد. هیچ مایگریشنی اجرا نشد و هیچ فایلی تغییر نکرد. از همین انتشار گیت CI «همگامی MIGRATIONS.md» (`scripts/check-migrations-doc.mjs`) هر فایلِ بی‌سطر را پیش از دیپلوی قرمز می‌کند — بدهی ردیف‌های 0075–0105 در همین نسخه بازپرداخت شد.

## وضعیت کلی

| سنجه | مقدار |
|---|---|
| تعداد فایل‌های مایگریشن (`migrations/*.sql`) | **۱۳۹** (به‌روز ۲۰۲۶-۱۱-۳۰ — افزودن 0136؛ چهار شمارهٔ تکراری: 0026/0046/0047/0101 با پنج فایل افزوده؛ شمار قبلی ۱۳۴ یک واحد کم‌ثبت بود) |
| ردیف‌های جدول `d1_migrations` در پروداکشن | **۱۱۷** در راستی‌آزمایی ۲۰۲۶-۱۱-۱۱ (= ۱۱۱ فایل اعمال‌شده تا آن تاریخ + ۶ رکورد میراث)؛ مایگریشن‌های بعدی با دیپلوی‌های ۱.۲۶/۱.۲۷ اعمال شده‌اند — شمار زنده با `wrangler d1 migrations list --remote` |
| آخرین فایل مخزن | `0138_exercise_bank_audience.sql` (ستون‌های شناسنامهٔ تمرین بانک تمرین‌ها؛ نگاه کامل در ردیف 138)؛ پیش از آن: 0137 شارژ بازنگری سبکی دستهٔ ۲۲ کتابخانهٔ مداخلات (نگاه کامل در ردیف 137)؛ تاریخی‌تر: 0136 شارژ محتوای عمل‌پذیر دستهٔ ۲۱ کتابخانهٔ مداخلات + مدخل جاافتادهٔ 05-autism.md (نگاه کامل در ردیف 136)؛ تاریخی: 0135 تجربهٔ میدان روی هر محتوای کتابخانه — فعالیت/تمرین/بازی/مطلب خانواده/مهارت (نگاه کامل در ردیف 135)؛ قدیمی‌تر: 0134 بازگشایی کتابخانهٔ مداخلات — انتشار یک‌جای همهٔ مدخل‌ها (نگاه کامل در ردیف 134)؛ قدیمی‌تر: 0133 ستون فقرات کتابخانهٔ مداخلات — فاز ۱ رودمپ (نگاه کامل در ردیف 133)؛ قدیمی‌تر: 0132 بازگشت پنج فرم هم‌بودی و افتراق به گردش با نگاه متخصص (نگاه کامل در ردیف 132) |
| وضعیت هم‌گامی | ردیف هر فایل با گیت CI `check-migrations-doc` مقید است؛ انحراف محتوای فایل‌های اعمال‌شده با گیت `check-migrations-manifest` (SHA-256 — sdt156) گرفته می‌شود |

نکتهٔ ردیف‌های مازاد (به‌روز ۲۰۲۶-۱۱-۱۱ شب — ۱۱۷ ردیف = ۱۱۱ فایل اعمال‌شده + ۶ رکورد میراث): علاوه بر ردیف‌های هم‌نام فایل‌ها، شش **رکورد میراث** در جدول هست که به هیچ فایل موجودی وصل نیستند و بی‌ضررند — wrangler فقط فایل‌های «بدون ردیف» را اعمال می‌کند، نه برعکس:

| رکورد میراث | شرح |
|---|---|
| `0045_narrative_texts_m86.sql` | نام قدیمی اعمال‌شده — پیش‌آمد ثبت‌شدهٔ تغییر نام (درس آموخته؛ بخش «شماره‌های تکراری») |
| `0065_rehab_cogperf_baseline.sql` | پروتکل cogperf ساخته و کامل بازنشسته شد؛ فایلش حذف شد — بازنسخته نمی‌شود |
| `0090_games_preview_links_m3.sql` | نام قدیمیِ اعمال‌شده در مسیر m260→m267؛ فایل نهایی `0090_games_preview_tokens_m267.sql` است |
| `0090_games_preview_m260.sql` | همان مسیر — پلهٔ میان نام‌ها؛ هر دو بی‌ضرر (جدول با IF NOT EXISTS) |
| `0100_screening_profile_m6.sql` | نام قدیمی اعمال‌شده؛ فایل نهایی `0100_screening_extra.sql` است — ردیف‌ها additive و دوباره‌اجرایی امن |
| `0107_audit_request_id.sql` | ستون `audit_log.request_id` را در ۱۷:۵۸ روز انتشار ۱.۲۵.۷۰ روی پروداکشن افزود (نشست قبلی که پیش از کامیت مُرد و فایلش با بازیابی سندباکس گم شد)؛ فایل رسمی ف۵ با شمارهٔ 0108 آمد و چون اثرش از پیش بود، در دیپلوی «دوباره ستون» خطای 7500 داد — فایل 0108 با مُهر دستی در `d1_migrations` ثبت شد (اثر واقعی از پیش برقرار؛ معادل‌سنجی `pragma_table_info` انجام شد: TEXT، nullable، بدون پیش‌فرض) |

سه رکورد دوم تا پنجم نشانهٔ پیش‌آمدهای تغییر نام در دورهٔ بازی‌ها/سنجش‌اند — همان ریسکی که بند «⛔ چرا تغییر نام فایل‌های مایگریشن ممنوع است» ثبتش کرده؛ همه با ساختار additive/idempotent بی‌ضرر مانده‌اند و طبق سیاست، هیچ رکوردی حذف یا فایل بازنسخته نمی‌شود.

- شکاف شماره: **0031 وجود ندارد** (نه فایل، نه ردیف) — این شماره مصرف نشده ولی به‌عنوان سیاست، هرگز پس‌گردانی/پُرکردن شکاف انجام نمی‌شود (بخش «سیاست شماره‌گذاری»).
- شکاف 0065: فایل در مخزن ندارد ولی ردیف پروداکشن دارد (`0065_rehab_cogperf_baseline.sql` — پروتکل cogperf ساخته و سپس کامل بازنشسته شد و فایلش حذف شد؛ بند «سوابق تکراری» پایین) — طبق سیاست، فایل بازنسخته نمی‌شود.

## ایندکس کامل مایگریشن‌ها

| # | نام فایل | خلاصهٔ یک‌خطی هدف | وضعیت |
|---|---|---|---|
| 1 | `0001_initial.sql` | اسکیمای اولیهٔ سامانه — جداول هسته: staff، students، schools، appointments، appointment_students و… | اعمال‌شده در پروداکشن |
| 2 | `0002_notifications.sql` | صف اعلان‌ها (notifications) + ترجیحات اعلان دانش‌آموز + کدهای اتصال بات (bot_links) | اعمال‌شده در پروداکشن |
| 3 | `0003_working_hours.sql` | ساعات کاری هفتگی هر همکار (working_hours؛ روز هفتهٔ ایرانی ۰=شنبه) | اعمال‌شده در پروداکشن |
| 4 | `0004_settings_staff_links.sql` | تنظیمات key/value با مقدار JSON (settings) + اتصال بات کارکنان (staff_bot_links) | اعمال‌شده در پروداکشن |
| 5 | `0005_api_keys.sql` | کلیدهای API برای سرویس‌های خارجی — فقط هش SHA-256 + prefix (api_keys) | اعمال‌شده در پروداکشن |
| 6 | `0006_tags.sql` | تاکسونومی برچسب‌ها (tags) + برچسب‌گذاری دانش‌آموز با حفظ تاریخچه (student_tags) | اعمال‌شده در پروداکشن |
| 7 | `0007_staff_attendance.sql` | حضور و غیاب روزانهٔ همکاران (staff_attendance؛ present/absent/leave/sick) | اعمال‌شده در پروداکشن |
| 8 | `0008_announcements.sql` | اعلان‌های مدیر — بنر صفحه ورود/پنل + ارسال با بات (announcements) | اعمال‌شده در پروداکشن |
| 9 | `0009_schools_classes.sql` | مدیر مدرسه + کلاس‌ها با معلم + اتصال بات معلم مدرسه (classes، class_bot_links) | اعمال‌شده در پروداکشن |
| 10 | `0010_assessments.sql` | پروندهٔ ارزیابی دانش‌آموز + پیوست سند تا ۱۰×۵۱۲KB در D1 (assessments، assessment_files) | اعمال‌شده در پروداکشن |
| 11 | `0011_staff_login.sql` | ورود با رمز — افزودن username/password_hash/phone/national_id به staff (یونیک با ایندکس جزئی) | اعمال‌شده در پروداکشن |
| 12 | `0012_working_day.sql` | روز کاری — یادداشت‌های روزانه (day_notes) + نگاشت مقادیر قدیمی پایهٔ تحصیلی | اعمال‌شده در پروداکشن |
| 13 | `0013_waitlist.sql` | لیست انتظار نوبت‌دهی پیش از پذیرش (waitlist؛ اولویت urgent+FIFO، حذف نرم) | اعمال‌شده در پروداکشن |
| 14 | `0014_board_ops.sql` | وضعیت عملیاتی نوبت روی بورد (appointment_status: checked_in/delayed/in_session/…) + تفکیک یادداشت انسانی/سیستمی | اعمال‌شده در پروداکشن |
| 15 | `0015_session_notes.sql` | گزارش جلسه روی appointment_students (session_note، next_action، session_type_id) | اعمال‌شده در پروداکشن |
| 16 | `0016_followups.sql` | پیگیری‌های ساختاریافته متصل به موجودیت‌ها (followups؛ entity_type/entity_id، due_at) | اعمال‌شده در پروداکشن |
| 17 | `0017_todos.sql` | کارهای داخلی هماهنگی منشی↔مدیر (todos؛ حذف نرم، بدون حذف فیزیکی) | اعمال‌شده در پروداکشن |
| 18 | `0018_student_waitlist_link.sql` | اتصال ورودی لیست انتظار به پروندهٔ دانش‌آموز (waitlist.student_id — کاملاً افزودنی) | اعمال‌شده در پروداکشن |
| 19 | `0019_case_status.sql` | وضعیت پروندهٔ دانش‌آموز (students.case_status — identified/awaiting_assessment/in_intervention/monitoring/archived) | اعمال‌شده در پروداکشن |
| 20 | `0020_special_needs.sql` | نیازهای ویژهٔ ساختاریافتهٔ دانش‌آموز (special_need_type/severity/notes — جدا از تگ‌های آزاد) | اعمال‌شده در پروداکشن |
| 21 | `0021_hot_query_indexes.sql` | ایندکس داغ `idx_appointments_start_at` برای پرس‌وجوهای بازه‌ای تابلو/داشبورد | اعمال‌شده در پروداکشن |
| 22 | `0022_committee.sql` | کمیسیون — جلسات و مصوبات روی پروندهٔ ارزیابی (committee_meetings، committee_items) | اعمال‌شده در پروداکشن |
| 23 | `0023_exercise_bank.sql` | بانک تمرین و کاربرگ (exercises، exercise_tags، exercise_assignments، exercise_files، bot_menu_state) | اعمال‌شده در پروداکشن |
| 24 | `0024_exercise_submissions.sql` | حلقهٔ بازگشت تکلیف — فایل نتیجه از خانواده در بله (exercise_submissions) | اعمال‌شده در پروداکشن |
| 25 | `0025_screening.sql` | غربالگری نوآموزان بدو ورود به دبستان (screening_entries — نام + روز + برچسب‌ها) | اعمال‌شده در پروداکشن |
| 26 | `0026_central_data.sql` | مخزن عمومی «دادهٔ مرکزی» (central_records — dataset با payload JSON آزاد) | اعمال‌شده در پروداکشن |
| 27 | `0026_drop_central_records.sql` | حذف جدول central_records (خروج ماژول دادهٔ مرکزی — `DROP TABLE IF EXISTS`) | اعمال‌شده در پروداکشن |
| 28 | `0027_school_code_notes.sql` | کد رسمی مدرسه (schools.code) + یادداشت آزاد مرکز دربارهٔ مدرسه (schools.notes) | اعمال‌شده در پروداکشن |
| 29 | `0028_supervisor_send_at.sql` | نقش «ناظر اداره» (staff.role_ext — بدون بازسازی جدول به دلیل محدودیت CHECK/FK) + زمان ارسال پیش‌نویس اعلان | اعمال‌شده در پروداکشن |
| 30 | `0029_case_events.sql` | رویدادساز/تایم‌لاین (case_event_types فرم‌ساز + case_events) + students.owner_staff_id + feedback تکلیف | اعمال‌شده در پروداکشن |
| 31 | `0030_standard_flow.sql` | جریان استاندارد پرونده — مهاجرت assessments به case-events + پیوست رویداد + seed پروندهٔ وکسلر v1 | اعمال‌شده در پروداکشن |
| 32 | `0032_waitlist_admission_exit.sql` | قاعدهٔ «پذیرش = خروج از لیست انتظار» — soft-delete ورودی‌های admitted قدیمی (UPDATE) | اعمال‌شده در پروداکشن |
| 33 | `0033_waitlist_stale_appt_refs.sql` | پاک‌سازی ارجاع‌های کهنهٔ نوبت در waitlist (رفع خطای FOREIGN KEY constraint failed) | اعمال‌شده در پروداکشن |
| 34 | `0034_knowledge_items.sql` | پایگاه دانش داخلی همکاران — مقاله/پروتکل/خبر (knowledge_items) | اعمال‌شده در پروداکشن |
| 35 | `0035_student_education_history.sql` | تاریخچهٔ تحصیلی سال‌به‌سال دانش‌آموز (student_education_history) | اعمال‌شده در پروداکشن |
| 36 | `0036_exercise_attachments.sql` | پیوست‌های چندگانهٔ تمرین — چند فایل برای هر تمرین (exercise_attachments؛ سازگار با ستون‌های file_* قدیمی) | اعمال‌شده در پروداکشن |
| 37 | `0037_checklist_intelligence.sql` | هوش رویدادساز — tags/audience روی قالب‌ها + sent_at/sent_count + seed چک‌لیست‌های سنجش (SDQ/کانرز/اخنباخ/معلم) | اعمال‌شده در پروداکشن |
| 38 | `0038_checklist_scoring_v2.sql` | نمره‌گذاری حرفه‌ای چک‌لیست (subscales، scoredOptions، reverse، critical) + حذف نرم رویداد فقط برای مدیر | اعمال‌شده در پروداکشن |
| 39 | `0039_exercise_packages.sql` | بانک تمرین ۲.۰ — بستهٔ تمرینی و بستهٔ تکلیف (exercise_packages/items/tags/batches) | اعمال‌شده در پروداکشن |
| 40 | `0040_exercise_external_url.sql` | لینک بازی/تمرین آنلاین بیرونی برای هر تمرین (exercises.external_url) | اعمال‌شده در پروداکشن |
| 41 | `0041_tag_slow_learner.sql` | seed برچسب «دیرآموز» (نهمین برچسب دستهٔ disorder — هم‌تراز SPECIAL_NEED_TYPES) | اعمال‌شده در پروداکشن |
| 42 | `0042_clinical_battery.sql` | هستهٔ علمی موتور بالینی — is_system + وکسلر v2 (FRI/سن) + برچسب ODD و وضعیت‌های غیراختلالی + باتری battery-v1 | اعمال‌شده در پروداکشن |
| 43 | `0043_exercise_seed.sql` | seed ۵۴ تمرین فوری بانک تمرین (هستهٔ ۱۸ دفتر آموزشی — idempotent با id ثابت) | اعمال‌شده در پروداکشن |
| 44 | `0044_intervention_paths.sql` | مسیرهای مداخله — چرخهٔ پیشنهاد←بازبینی←تأیید/رد←فعال←بسته (intervention_paths + snapshot فرضیهٔ موتور) | اعمال‌شده در پروداکشن |
| 45 | `0045_narrative_texts.sql` | بازنویسی روایی متن فرم‌ها + لنگرهای پاسخ + تصحیح علمی باندها (ستون description + UPDATE از JSON تک‌منبع) | اعمال‌شده در پروداکشن |
| 46 | `0046_attendance_unify_late_check.sql` | افزودن وضعیت «تأخیر» (late) به حضور همکار — بازسازی staff_attendance با CHECK جدید | اعمال‌شده در پروداکشن |
| 47 | `0046_session_types_pathways.sql` | نوع جلسه (appointments.session_type) + مسیر پرونده (students.pathway) + فرم‌های سیستمی مسیر تفسیر (ce-results/ce-wechsler-w4/ce-rehab-*) | اعمال‌شده در پروداکشن |
| 48 | `0047_bot_link_revoked.sql` | وضعیت «revoked» برای لینک‌های بات — بازسازی bot_links با CHECK جدید | اعمال‌شده در پروداکشن |
| 49 | `0047_identification_intervention_ot7.sql` | فلو دوفازی شناسایی→مداخله — students.protocol + ot_skills (۸۴ مهارت) + ot_progress + فرم‌های ce-needs-v1/ce-ot-session-v1 | اعمال‌شده در پروداکشن |
| 50 | `0047_login_throttle.sql` | تلاش‌محدود ورود — شمارندهٔ پنجره‌ای per-identity (login_throttle) | اعمال‌شده در پروداکشن |
| 51 | `0048_ot_scientific_review.sql` | اصلاحات علمی داوری دو متخصص OT — expected_age/skill_group/is_primary/prompt_level + بازنویسی معیارها + ۴ نیاز ویژهٔ تکمیلی | اعمال‌شده در پروداکشن |
| 52 | `0049_standard_clinical_pathway.sql` | فلو استاندارد مسیر بالینی (99: شرح‌حال←چک‌لیست‌ها←وکسلر←نتایج←مسیر) — seed/UPDATE فرم‌های سیستمی از JSON تک‌منبع، بدون تغییر ساختار | اعمال‌شده در پروداکشن |
| 53 | `0050_wechsler_raw_form.sql` | seed فرم «وکسلر ۴ (WISC-IV) — ثبت نمرهٔ خام» (stub تک‌فیلدی — تکمیل نهایی در 0054) | اعمال‌شده در پروداکشن |
| 54 | `0051_template_session_protocol.sql` | قالب‌های مسیر + پروتکل جلسه‌به‌جلسه با تمرین/تکلیف/بازی (pathway_templates و جداول همراه) | اعمال‌شده در پروداکشن |
| 55 | `0052_original_content_contrib_scores.sql` | نشانه‌گذاری فرم‌های دست‌ساز (is_system=0) به‌عنوان محتوای اصیل برای فرمول امتیاز مشارکت — بدون تغییر ساختار | اعمال‌شده در پروداکشن |
| 56 | `0053_todos_checklist.sql` | چک‌لیست کار داخلی — ستون JSON روی todos (تا ۲۰ مورد) + مجوز «کار شخصی» | اعمال‌شده در پروداکشن |
| 57 | `0054_wechsler_w4_fields_retire_legacy.sql` | تکمیل ۲۲ فیلد واقعی فرم وکسلر ۴ (هم‌ارز JSON پروداکشن) + بازنشستگی فرم قدیمی wechsler (active=0 + deleted_at) | اعمال‌شده در پروداکشن |
| 58 | `0055_form_content_polish.sql` | پیراستن فرم‌ها: غیرفعال‌سازی دو فرم موازی + لنگر توصیفی مقیاس‌ها + بازنویسی آیتم‌های home_behavior  | اعمال‌شده در پروداکشن |
| 59 | `0056_exercise_visibility_team.sql` | بانک تمرین: ستون `visibility` ('public'/'private') + `team_created` (۰/۱ — امتیاز نصف در تابلوی پیشرفت) + اندیس `idx_exercises_visibility` | اعمال‌شده در پروداکشن (رکورد ردیاب در ترمیم شد) |
| 60 | `0057_client_errors.sql` | جدول `client_errors` (خطاهای سمت مرورگر — مانیتورینگ بدون سرویس خارجی) + اندیس زمان `idx_client_errors_time`؛ مصرف‌کننده: POST /api/client-errors با سقف ۵۰۰/شبانه‌روز | اعمال‌شده در پروداکشن |
| 61 | `0058_exercise_owner_repair_m141.sql` | ترمیم دادهٔ `created_by` تمرین‌های تیم‌ساخته (فقط UPDATE — بدون تغییر اسکیما) | اعمال‌شده در پروداکشن |
| 62 | `0059_document_requests.sql` | درخواست مدرک از خانواده (فرم عمومی) + مدارک دریافتی (`document_requests`، `student_received_docs` — وضعیت sent→received→closed) | اعمال‌شده در پروداکشن |
| 63 | `0060_anamnesis_v3.sql` | فرم «گفت‌وگوی اول — شرح‌حال کودک (نسخهٔ ۳)» — seed رویدادساز (INSERT OR IGNORE) | اعمال‌شده در پروداکشن |
| 64 | `0061_comp_family.sql` | «پرسش‌نامهٔ رفتار کودک — فرم خانواده (SDQ)» — seed رویدادساز | اعمال‌شده در پروداکشن |
| 65 | `0062_student_teachers.sql` | نگاشت چندمعلمهٔ دانش‌آموز (`student_teachers`) | اعمال‌شده در پروداکشن |
| 66 | `0063_knowledge_attachments.sql` | پیوست‌های مقاله‌های پایگاه دانش (`knowledge_attachments`) | اعمال‌شده در پروداکشن |
| 67 | `0064_exercise_co_creator.sql` | ستون `exercises.co_created_by` — تمرین‌های هم‌ساختهٔ درمانگر/همکار | اعمال‌شده در پروداکشن |
| 68 | `0066_sld_plain_language.sql` | بازنویسی زبان سادهٔ چهار فرم اختلال یادگیری — متن خانواده/معلم | اعمال‌شده در پروداکشن |
| 69 | `0067_informant_bands_m176.sql` | اصلاحات عددی باندهای بازبینی بیرونی: SNAP-IV/SCARED/DCDQ/SDQ  | اعمال‌شده در پروداکشن |
| 70 | `0068_plain_descriptions_m178.sql` | بازنویسی محاوره‌ای توضیح ابزارها — فقط description  | اعمال‌شده در پروداکشن |
| 71 | `0069_clinical_suspicion_seed.sql` | بازسازی seed رویداد «جمع‌بندی شک بالینی» برای نصب‌های تازه | اعمال‌شده در پروداکشن |
| 72 | `0070_drop_composite_packages.sql` | حذف دو «فرم جامع» آزمایشی — جایگزینی با فرم‌های تکی | اعمال‌شده در پروداکشن |
| 73 | `0071_clearbook.sql` | کلر بوک مرکز: خط زمانی فعالیت‌ها + تقویم اجرایی — ۴ جدول | اعمال‌شده در پروداکشن |
| 74 | `0072_docs.sql` | نمون‌برگ‌ها و اسناد خام — مخزن اداری مدیر/منشی (`docs`، `docs_files`)  | اعمال‌شده در پروداکشن |
| 75 | `0073_finance.sql` | بودجه و مالی مرکز — فاکتور + کمک خانواده‌ها + تراز (`finance_*`، فقط مدیر)  | اعمال‌شده در پروداکشن |
| 76 | `0074_docs_categories.sql` | دسته‌بندی ۷گانهٔ «نمون‌برگ‌ها و اسناد خام» — نگاشت ستون `category` | اعمال‌شده در پروداکشن |
| 77 | `0075_treatment_plan_cards_m213.sql` | طرح درمان کارت‌محور — معیار تسلط و نتیجهٔ جلسه (m213) | اعمال‌شده در پروداکشن |
| 78 | `0076_pathway_probes_m215.sql` | پایش پیشروی SLD — سری زمانی پراپ‌های جلسه‌ای مسیر مداخله، معیار ۸۰٪ در دو جلسهٔ پیاپی (m215) | اعمال‌شده در پروداکشن |
| 79 | `0077_triad_accounts_m219.sql` | فعال‌سازی سه‌گانهٔ بالینی با حساب‌های بی‌شناسهٔ نقش‌محور (m219 — در m220 حذف شد) | اعمال‌شده در پروداکشن |
| 80 | `0078_remove_triad_accounts_m220.sql` | حذف سه‌گانهٔ بالینی به تصمیم کاربر — قطع‌شدن بازپخش 0077 روی دیتابیس تازه (m220) | اعمال‌شده در پروداکشن |
| 81 | `0079_hypothesis_log_m223.sql` | لج فرضیه — نوع رویداد سیستمی برای اسنپ‌شات هر محاسبهٔ موتور بالینی (m223) | اعمال‌شده در پروداکشن |
| 82 | `0080_pathway_goal_m224.sql` | پیوند نیم‌رخ به مداخله — هدف اندازه‌پذیر (SMART) + اسنپ‌شات مبنا روی مسیر (m224) | اعمال‌شده در پروداکشن |
| 83 | `0081_session_fidelity_m225.sql` | وفاداری اجرای جلسه — چک‌لیست سه‌گانهٔ JSON {protocol,homework,parent} (m225) | اعمال‌شده در پروداکشن |
| 84 | `0082_validation_m227.sql` | اعتبارسنجی بیرونی — حسابرسی موردی دو-ارزیاب + فرم پیگیری ۳–۶ماهه (m227) | اعمال‌شده در پروداکشن |
| 85 | `0083_exercise_focus_m229.sql` | درخت هدف‌های کتابخانهٔ کارت آماده — جدول پیوند چندبه‌چند کارت↔مهارت (m229) | اعمال‌شده در پروداکشن |
| 86 | `0084_remove_middle_high_grade_tags_m234.sql` | حذف شش برچسب پایهٔ متوسطه/دبیرستان از طبقه‌بندی — کلینیک فقط پیش‌دبستانی تا ششم (m234) | اعمال‌شده در پروداکشن |
| 87 | `0085_student_focus_m236.sql` | پیوند درخت هدف با پروفایل دانش‌آموز — همان زبان طبقه‌بندی کارت (m236) | اعمال‌شده در پروداکشن |
| 88 | `0086_rum_events_m244.sql` | جدول رویدادهای پایش کارایی (RUM) — تله‌متری بی‌نام بدون IP/UA/شناسهٔ کاربر (m244) | اعمال‌شده در پروداکشن |

### ضمیمه — سری بازی‌های تعاملی (۰۰۸۷–۰۰۹۷)

مایگریشن‌های ۰۰۷۵+ در واک‌های بعدی افزوده شدند؛ بلوک بازی‌های تعاملی (ماژول games، مایلستون‌های m251–m269):

| # | نام فایل | خلاصهٔ یک‌خطی هدف |
|---|---|---|
| 87 | `0087_games_registry_m251.sql` | رجیستری بازی: سنجه (game_metrics) و هدف (game_goals) با گیت انتشار |
| 88 | `0088_games_missions_m251.sql` | تجویز/مأموریت/جلسه/پاسخ (game_prescriptions, game_missions, game_sessions, game_attempts؛ idem_key یگانه) |
| 89 | `0089_games_links_m251.sql` | لینک امضاشدهٔ کودک (game_links) + تبعیت والد (game_adherence) |
| 90 | `0090_games_session_purpose_sequence_m262.sql` | دو حالت تمرین/ارزیابی + دنبالهٔ seed-دار جلسه |
| 91 | `0091_games_trial_evidence_m263.sql` | شواهد نمایش واقعی روی game_attempts (مُهر نمایش/افت فریم/لمس‌ها) |
| 92 | `0092_games_session_summary_m264.sql` | خلاصهٔ محاسبه‌شدهٔ جلسه (summary_json) |
| 93 | `0093_games_adaptive_history_m265.sql` | تاریخچهٔ تصمیم سازگاری (adaptive_json) |
| 94 | `0094_games_session_quality_m266.sql` | حکم کیفیت جلسه (quality_json — سه‌تایی قابل‌توضیح) |
| 95 | `0095_games_preview_tokens_m267.sql` | توکن پیش‌نمایش فقط-پرسنلی ۳۰دقیقه‌ای (game_preview_tokens؛ فقط هش) |
| 96 | `0096_games_session_stage_m268.sql` | مرحلهٔ منجمدشدهٔ جلسه (game_sessions.stage_id — نظام پنج‌مرحله‌ای تمرین) |
| 97 | `0097_games_attempt_integrity_m269.sql` | اعتبار سطح DB جمع‌آوری داده: یگانگی (session_id,item_id) پس از پاک‌سازی تکرارهای تاریخی + ایندکس سوییپ جلسهٔ رهاشده |

### ضمیمه — سری شبکه و پشتیبانی (۰۰۹۸–۰۱۰۶)

کتابخانهٔ شبکه، گزارش باگ و سنجش‌های افزوده — همهٔ فایل‌های این بلوک در پروداکشن اعمال شده‌اند (وریفای ۲۰۲۶-۱۱-۱۱):

| # | نام فایل | خلاصهٔ یک‌خطی هدف |
|---|---|---|
| 98 | `0098_network_content.sql` | کتابخانهٔ شبکه (محور دوم، ۱.۲۵.۴۶) — جدول `network_content`: همرسانی محلی + برگزیده‌های توزیع‌شدهٔ CP؛ قرارداد docs/cp-node-content-hub.md |
| 99 | `0099_cp_content_m6.sql` | m6 «امتیاز شناسنامه + هم‌قراردادی برگزیده‌ها با CP» — بازسازی network_content با شش گونه (exercise/card/document/plan/doc/clearbook) + شناسنامهٔ طراح/فایل/زیردسته/امتیاز + content_score_report؛ حفظ کامل ردیف‌ها |
| 100 | `0100_screening_extra.sql` | سنجش روزانه — دو فیلد اختیاری «تاریخ تولد» و «نمرهٔ آمادگی تحصیلی» (۱.۲۵.۵۰) |
| 101 | `0101_bug_reports.sql` | گزارش باگ سامانه به پشتیبانی CP — هم‌قراندادی گیرندهٔ m7؛ بازاعمال ۱.۲۵.۵۱ روی درخت ۱.۲۵.۵۳ (در تولید از قبل با همین نام) |
| 101 | `0101_trail_retire_m271.sql` | بازنشستگی بستهٔ «رد پای دزد» (trail1) — نقد سه‌گانهٔ سختی/آموزش/کارکرد (۱.۲۵.۵۱) |
| 102 | `0102_bug_report_replies.sql` | پاسخ پشتیبانی روی گزارش باگ — سه ستون additive (reply_text/reply_by/reply_at؛ ۱.۲۵.۵۷، هم‌قراندادی CP m8) |
| 103 | `0103_screening_note.sql` | فیلد اختیاری «توضیحات» در سنجش روزانه — سقف ۵۰۰ نویسه در اسکیما (۱.۲۵.۵۷) |
| 104 | `0104_registry_rebalance_survey.sql` | بازسازی رجیستری فرم‌ها — ضدتکرار + پایش خانهٔ نسخهٔ ۲ + نظرسنجی رضایت؛ چهار فرم تکراری غیرفعال نرم (۱.۲۵.۵۹) |
| 105 | `0105_family_survey_module.sql` | ماژول مستقل «نظرسنجی خانواده‌ها» فقط-مدیر — دو فرم سیستمی پایان دوره/حین درمان + NPS (۱.۲۵.۶۰) |
| 106 | `0106_client_errors.sql` | تکمیل لولهٔ خطای مرورگر روی جدول موجود 0057: `ALTER ADD app_version` + اندیس `idx_client_errors_ver` — مصرف‌کنندهٔ تازه: POST /public/client-errors بی‌احراز (هم‌الگوی /public/rum) + GET /api/client-errors فقط‌مدیر؛ نگه‌داری ۹۰روزه با کرون شبانه؛ ستون user_agent طبق قانون PII هرگز پر نمی‌شود (۱.۲۵.۶۶) |
| 107 | `0107_table_growth.sql` | گزارش رشد جدول‌ها (ف۴ بهداشت داده) — جدول فقط-افزودنیِ `table_growth_snapshots` با کلید مرکب (snapshot_date، table_name) + اندیس `idx_growth_table_date`؛ شمارش روزانهٔ ردیف‌ها فقط در کرون digest با UPSERT idempotent هم‌روز و مُهر ۲۴ساعتهٔ `growth.last_snapshot_at`؛ خواندن فقط‌مدیر: GET /api/growth/report در پنل سلامت (در انتظار اعمال در چرخهٔ انتشار بعدی) |
| 108 | `0108_audit_request_id.sql` | ستون nullable `request_id` روی `audit_log` + سیم‌کشی request-id سراسری ف۵ — روی پروداکشن اثرش از پیش بود (رکورد میراث ششم) و با مُهر دستی ثبت شد؛ روی نصب تازه واقعاً ستون می‌سازد (۱.۲۵.۷۰) |
| 109 | `0109_node_sync.sql` | سینک ترکیبی نودهای دسکتاپ (rust-f4 — design.md §۵): رجیستری `sync_nodes` (کلید فقط هش SHA-256 + اثر انگشت — همان مکانیزم cp-link؛ ثبت فقط-مدیر با audit) + `node_push_events` برای push نود با idempotency جفت `(node_code, id)` — فقط دامنه‌های فهرست سفید (usage_summary/client_errors/health_ping)؛ دادهٔ بالینی ساختاراً جایی ندارد |
| 110 | `0110_node_sync_inbox.sql` | صندوق ورودی سینک میز (rust-f9): `node_sync_inbox` با idempotency جفت `(domain, id)` و شمارش درج/تکرار — transport log صفحه‌به‌صفحهٔ pull؛ نگاشت نمایشی اطلاعیه‌ها به جدول مستقل 0112 |
| 111 | `0111_auth_sessions.sql` | ابطال سمت‌سرور نشست‌ها (rust-f10 — مایلستون ۱ بخش ۸): `auth_sessions` (sid/staff_id/issued_at/expires_at/revoked_at) + ایندکس staff/expiry — JWT دیگر بی‌حالت نیست: claim `sid` اجباری در صدور، چک ردیف در authMiddleware، هرس فرصت‌طلب منقضی‌ها در لاگین، ابطال در خروج |
| 112 | `0112_synced_announcements.sql` | نگاشت نمایشی اطلاعیه‌های سینک‌شده (rust-f12): جدول مستقل `synced_announcements` (title/body/published_at/active/received_at) — درج مستقیم در `announcements` دروغ FK است (created_by NOT NULL REFERENCES staff)؛ UPSERT نرم در ingest پس از نوشتن صندوق + فیلد شمارش در status |
| 113 | `0113_quota_usage.sql` | شمارش برآوردی مصرف روزانهٔ سهمیهٔ مرکز (rust-f15): جدول `quota_usage` با کلید `day` (UTC YYYY-MM-DD) و ستون‌های requests/rows_written/rows_read_est — UPSERT تک‌دستوری جمع‌کننده در سه مسیر شمرده‌شدهٔ pull نود، push نود و تلاش ورود (موفق/ناموفق)؛ خواندنی‌های مدیریتی شمرده نمی‌شوند؛ برآورد هندلرها ثابت‌های نام‌دار در `src/node-sync/service.ts` است و مصرف‌کننده: GET /api/central/quota (سطح ok/warn/danger بر آستانهٔ ۸۰/۹۵) |
| 114 | `0114_instance_sync.sql` | هستهٔ هم‌گامی دوسویه نمونه‌ها (فاز B — server-cloud-update-design.md §۲-۴ · بازنویسی SB2): سه جدول bookkeeping سینک `_sync_deleted` (تومب‌استون حذف‌ها با pk کانونی '|') · `_sync_conflicts` (دفتر داوری FWW با loser_payload کامل) · `_sync_state` (cursor دو-محوره pull/push هر جدول) + ستون `updated_at` برای ۲۹ جدول دامنهٔ فاقد آن با پسافت COALESCE(created_at, '2026-11-15T00:00:00.000Z') + بذر cursor اپوک؛ **بدون trigger و بدون تراکنش دستی (D1-clean)** — مایگریشن‌ها همیشه بدون trigger نگه داشته می‌شوند (گیت check-d1-compat ①/⑬: D1 هر /query را batch اجرا می‌کند و بدنهٔ چنددستوری trigger با جداکنندهٔ «;» در قطعه‌بندی می‌شکند)؛ ابر مُهر را خودش می‌نویسد (الگوی `updated_at = datetime('now')` و حذف نرم `deleted_at + updated_at` — نمونه: finance/service.ts) و نسخهٔ فقط-میز همان ۱۸۰ trigger (۶۰ جدول × ۳: مُهر درج/مُهر به‌روزرسانی-دستی/تومب‌استون حذف) در `scripts/engine/local-triggers.sql` است که بوت موتور محلی (`scripts/engine/engine.mjs`) پس از مایگریشن‌ها best-effort اعمال می‌کند — این فایل هرگز وارد migrations/ یا schema.sql نمی‌شود؛ فهرست جداول هم‌منبع مولد `scripts/gen-instance-sync-migration.mjs` ↔ `src/application/instance-sync/tables.ts` (مولد وارسی regex گیت هم دارد)؛ helper تومب‌استون برای DELETEهای سخت: `recordSyncTombstone` در service.ts؛ دود رفتاری هر دو حالت (با/بدون trigger): `scripts/smoke-instance-sync.mjs` |
| 115 | `0115_assessment_blocks.sql` | بلوک نوبت سنجش (خواست کارفرمای ۱.۲۷.۱۴): جدول `assessment_blocks` (id/block_date ymd تهران/start_minute/end_minute دقیقه از نیمه‌شب تهران/therapist_ids JSON درمانگران درگیر/note/version/deleted_at حذف نرم/created_by) + ایندکس `idx_assessment_blocks_date`؛ سد سخت ثبت/جابه‌جایی نوبت درمانگر/منشی در بازهٔ سنجش در `assertNoAssessmentBlockInRange` (src/domain/assessment-blocks/service.ts) که در create/move/resize سرویس نوبت صدا زده می‌شود — مدیر/ناظر معاف؛ مسیرها GET عمومی‌احراز + POST/DELETE فقط-مدیر (routes.ts)؛ دقیقه‌ها هم‌واژگان مرکز ساعات کاری، آفست ثابت +3:30 (tehranMinuteWindow در time.ts)؛ فقط-افزودنی و بدون CHECK (الگوی D7) |
| 116 | `0116_assessment_blocks_per_therapist.sql` | تفکیک کارت نوبت سنجش به‌ازای هر درمانگر (خواست کارفرمای ۱.۲۷.۱۵ — هم‌گامی با main ۱.۲۵.۷۹): ردیف‌های زندهٔ `assessment_blocks` با `therapist_ids` چندعنصری به ردیف‌های تک‌درمانگره شکسته می‌شوند (id تازه به شکل UUID، copy از window/note/version/created_by، حذف نرمِ ردیف چندنفرهٔ اصلی) تا هر درمانگر کارت مستقل درگ‌پذیر/حذف‌پذیر خودش را در تقویم داشته باشد — POST سرویس از همین نسخه فن‌اوت می‌شود و PATCH کارت (`AssessmentBlockPatchSchema` + قفل نسخه) می‌آید؛ ردیف بدون درمانگر (سد زمانی کل بازه) و ردیف‌های حذف‌نرم‌شده دست‌نخورده؛ فقط-داده و idempotent (الگوی D7) |
| 117 | `0117_tool_metadata.sql` | شناسنامهٔ ابزار فرم‌ساز (۱.۲۷.۲۸ — M5 POLISH-3): دو ستون فقط-افزودنی `tool_source` و `tool_norm` روی `case_event_types` — منبع و هنجار سنی/روایی هر قالب رویداد؛ قالب‌های موجود تا ثبت شناسنامه در فرم‌ساز null می‌مانند (ردیف سند پیش‌تر جامانده بود — با این انتشار تکمیل شد) |
| 118 | `0118_screening_iq_evaluations.sql` | ثبت نتیجهٔ ارزیابی تخصصی «اظهارنظر و پیشنهاد» (v1.27.33 — خواست کارفرما؛ INTAKE-DESIGN §۳.۵): جدول `iq_evaluations` (id/screening_entry_id FK/result_option ۱..۷ بدون CHECK — رنج در `IqEvaluationCreateSchema`/autism_referral/سه نمرهٔ اختیاری لی‌تر و وکسلر ۲ کلامی و گودیناف/clinical_observations/academic_year/created_by/حذف نرم) + ایندکس یکتای جزئی `idx_iq_eval_entry_active` (یک ردیف فعال به‌ازای هر سنجش — ثبت دوباره = upsert ویرایش) + `idx_iq_eval_year`؛ دو ستون `iq_referral_handled_at` و `academic_year` روی `screening_entries` — با ثبت نتیجه ردیف از کارت «نیازمند پیگیری (ارجاع هوش)» فعال خارج می‌شود (دکمهٔ واحد «ثبت تست تخصصی») و در بخش فقط‌خواندنی «نتایج ثبت‌شده» می‌نشیند؛ چهار دادهٔ مستقل (نتیجه/اتیسم/نمرات/مشاهدات) و تنها الزام ثبت انتخاب یکی از گزینه‌های ۱ تا ۷ |
| 119 | `0119_waitlist_referrals.sql` | معرفی به مرکز از فرم عمومی خانواده/معلم (v1.27.33 — REFERRAL-DESIGN): جدول `waitlist_referrals` متعلق به دامنهٔ موجود waitlist (ریورک ماژول) — نقش family/teacher، مشخصات معرف، اسنپ‌شات متن مدرسه/پایه/کلاس، دستهٔ دغدغه (delayed/learning_disorder/intellectual/autism/other — enum در constants+Zod)، چیپ‌های دغدغه JSON، ارزیابی قبلی، کانال web/bot/manual با توکن/چت بات و `submission_group` برای ثبت دسته‌ای معلم، وضعیت new/accepted/rejected با دلیل رد، `waitlist_id` و `academic_year`؛ ایندکس‌های status/phone/year؛ دو ستون `referral_id` و `academic_year` روی `waitlist` — پذیرش معرفی از مسیر create اتمیک لیست انتظار می‌گذرد و معرفی هرگز مستقیم دانش‌آموز نمی‌شود |
| 120 | `0120_form_builder.sql` | فرم‌ساز تعاملی عمومی (v1.27.34 — REFERRAL-DESIGN §A · M4/M8): جدول تازهٔ دامنهٔ `form-builder` — `forms` (id/slug یکتای جزئی روی حذف‌نرم‌شده‌ها/title/description/blocks JSON شِمادار با `FormBlockSchema`/published/academic_year/created_by/حذف نرم) و `form_responses` (id/form_id FK/answers JSON آرایهٔ {index,value}/respondent_name/phone/channel web-bot/token/status new-seen/academic_year) + ایندکس‌های form/status؛ اعتبارسنجی کامل پاسخ در سرویس (`validateAnswers` در pure.ts — اجباری‌ها، گزینه‌های معتبر، نرمال موبایل، بدون CHECK در SQL الگوی D7)؛ صفحهٔ عمومی بدون‌لاگین `/public/form/:slug` (الگوی referral-page: no-store/noindex/CSP) + ثبت با سقف نرخ درون‌حافظه؛ نمای `#/form-builder` ویرایشگر بلوکی برای مدیر/منشی |
| 121 | `0121_waitlist_referral_family_context.sql` | فرم تکمیلی خانواده برای معرفی دانش‌آموز (۱.۲۷.۳۶ — خواست کارفرما): ستون additive `family_context` (JSON) روی `waitlist_referrals` — وضع فرهنگی/سطح مالی/میزان همکاری خانواده با سطح سه‌گانه low/mid/high (enum `REFERRAL_FAMILY_LEVELS` در constants + Zod، بدون CHECK الگوی D7)؛ «نمی‌دانم» = null؛ سطح مالی فقط برای اولویت‌بندی خدمات رایگان است و روی پذیرش اثری ندارد؛ ردیف‌های موجود NULL می‌گیرند |
| 122 | `0122_report_snapshots.sql` | اسناد خروجی نسخه‌دار پرونده (۱.۲۷.۵۳ — موج ۳ ارتقای پرونده، طرح C «پروندهٔ ناشر»): جدول `report_snapshots` — snapshot-first؛ هر خروجی سند قطعی با `sections_json` (PathwayReport دورهٔ مداخله)، `content_hash` (SHA-256)، `report_no` سالانهٔ مرکزی `سال جلالی-ترتیب` (UNIQUE) و امضاکنندهٔ لحظهٔ قطعی‌سازی (نام/نقش snapshot از خود رکورد) + ایندکس student/created_at؛ چاپ/بازخوانی فقط از snapshot (گفتار «چاپ دیروز» قابل بازتولید می‌شود)؛ ارسال/توکن‌ها مال موج بعدی (report_sends) و امضای دیجیتال بدهی ثبت‌شده |
| 123 | `0123_attendance_late_and_followup_result.sql` | اصلاح نقص‌های اثبات‌شدهٔ نقد پروندهٔ دانش‌آموز (۱.۲۷.۵۹): بازسازی `appointment_students` با الگوی ۰۰۴۶ (_new + INSERT SELECT + DROP + RENAME) — CHECK قدیمی ۰۰۰۱ مقدار `late` را نمی‌پذیرفت و ثبت «حضور با تأخیر» روی سرور ۵۰۰ می‌داد؛ ستون‌های ۰۰۱۵/۰۱۱۴ حفظ شدند + ستون فقط-افزودنی `result` روی `followups` برای ثبت نتیجهٔ پیگیری؛ ردیف سند این فایل در ۱.۲۷.۷۹ (sdt156) تکمیل شد |
| 124 | `0124_reconcile_central_records.sql` | آشتی «نصب از صفر» با پروداکشن برای جفت تکراری 0026 (sdt156 — بستن data-001 رجیستری ممیزی): در پروداکشن ترتیب اعمال «حذف → ساخت» بود پس `central_records` موجود است، ولی اجرای لغوی نام فایل‌ها در نصب تازه «ساخت → حذف» است و جدول باقی نمی‌ماند — این مایگریشن انتهایی با `CREATE TABLE IF NOT EXISTS` (DDL عیناً از 0026_central_data.sql + دو ایندکس) روی پروداکشن no-op و روی نصب تازه سازنده است؛ فایل‌های اعمال‌شده هرگز ویرایش نمی‌شوند (سیاست بالا)؛ گیت `fresh-install-parity` هم‌ارزی را پین می‌کند |
| 125 | `0125_audit_log_created_at_index.sql` | ایندکس `idx_audit_created_at` روی `audit_log(created_at)` (sdt156 — بستن data-005 رجیستری ممیزی): هرس شبانهٔ نگه‌داشت ۱۸۰روزه و خواندنی‌های بازه‌تاریخ تا امروز اسکن کامل بزرگ‌ترین جدول لاگ بودند (فقط idx_audit_resource/idx_audit_actor بود)؛ فقط-افزودنی، هم‌الگوی idx_rum_ts/idx_client_errors_time |
| 126 | `0126_tool_metadata_backfill.sql` | پر کردن شناسنامهٔ ابزار برای ۱۹ قالب سیستمی باتری `ce-*`ِ مقیم DB (ممیزی روان‌سنجی — 1.27.89 quick wins): ستون‌های `tool_source`/`tool_norm` 0117 در seed خالی مانده بودند؛ مقادیر عیناً (verbatim) از فیلد `source` بلوک‌های JSON باتری (`battery-screening/specific/clinical.json` → `instruments.ts`) برداشت شده‌اند — `tool_norm` برچسب وضعیت باند/هنجار است (مستند / کالیبراسیون داخلی / بدون مبدأ — نیازمند تأیید) و فرم‌های بدون باند (شرح‌حال v2/v3) عمداً NULL می‌مانند؛ دو چیپ کد-مقیم (sensory-chip/read-core — ردیف DB ندارند) و قالب‌های خارج از باتری UPDATE نمی‌گیرند و NULL می‌مانند — رجیستری کامل: `docs/INSTRUMENT-SOURCES.md`؛ Idempotent، فقط-افزودنی |
| 127 | `0127_intake_v2_retire.sql` | بازنشستگی نهایی فرم ورودی نسخهٔ ۲ `ce-anamnesis-v2` با الگوی 0055 (ممیزی روان‌سنجی — 1.27.89 quick wins): 0060 همین کار را کرده بود و seed فعلی v2 را غیرفعال دارد؛ این مایگریشن انتهایی وضعیت مطلوب ممیزی را روی هر پایگاهی تضمین می‌کند (Idempotent — فقط ردیف فعال را خاموش می‌کند؛ v3 جایگزین ورودی جدید می‌ماند) |
| 128 | `0128_system_pathway_templates.sql` | هفت قالب مسیر سیستمی «طرح درمان» (is_system=1 — خواست کارفرما): ADHD پیش‌دبستانی، ADHD دبستان، یادگیری خواندن، نارسانویسی، یادگیری ریاضی، اضطراب/تنظیم هیجانی، تأخیر زبان-گفتار — هر قالب اکیداً از کلیدهای هدف/پراپ/ابزار authored موتور بالینی + کارت‌های بانک تمرین ساخته شده (بدون ابزار بداعی/هنجار جدید)؛ «حساسیت حسی» از دسته حذف شد چون هدف و پراپ حسی در دارایی‌های موجود نیست (سربرگ فایل)؛ فقط-افزودنی و idempotent (INSERT OR IGNORE — الگوی D7) |
| 129 | `0129_system_exercise_cards.sql` | دوازده کارت تمرین سیستمی تازه بانک تمرین (باندل «طرح درمان»): آواشناسی خانه، هم‌خانوادهٔ واژه، حرف‌های آینه‌ای، خط‌کشی نوشتن، مقایسهٔ مقدار، مسئلهٔ کلامی چهارگام، چراغ توجه، پنج قدم شروع کار، ترسومتر خانه، پنج بازی واژه‌ساز، دستور دومرحله‌ای، بازی نوبت‌گیری — شکل ردیف عین 0043 + برچسب disorder/grade + پیوند مهارت هدف (exercise_focus_links)؛ توصیف هر کارت خودبسنده است (بدون نیاز به پیوست)؛ idempotent با id ثابت لفظی (الگوی D7) |
| 130 | `0130_system_pathway_templates_g123.sql` | چهار بستهٔ چندجلسه‌ای سیستمی «طرح درمان» برای پایهٔ اول تا سوم (۷–۹ سال — خواست کارفرمای «از ترکیب کارت‌های آماده، بسته‌ها چند جلسه‌ای باشند»): بستهٔ حافظهٔ کاری (sys-wm-primary — هدف working_memory، ۶ جلسه)، نوشتن و املای پایهٔ اول و دوم (sys-writing-g12 — هدف dysgraphia، ۵ جلسه)، فعال‌سازی توجه (sys-attention-g123 — هدف adhd، ۶ جلسه)، پیش‌مطلب ریاضی پایهٔ اول (sys-math-g1 — هدف dyscalculia، ۵ جلسه) — هر بسته جلسه‌به‌جلسه با برنامهٔ تکرار خانگی؛ کارت‌های authored بانک (0043/0129) با linkId لینک و کارت‌های نگه‌داشتهٔ بانک تولید («حافظهٔ فعال» کانونی، شمارش برعکس، بازی‌های حافظه، فراستیگ/ماز، پروتکل‌های نوشتن/ریاضی، سری توجه) با عنوان رسمی در متن آیتم صدا زده شده‌اند (شناسهٔ پایدارشان در خروجی بانک ثبت نیست — لینک ساختگی ممنوع)؛ برای حافظهٔ کاری و توجه پراپ/فرم باتری نیست و پایش رفتاری/فرمیِ موجود صراحتاً ثبت شده؛ فقط-افزودنی و idempotent (INSERT OR IGNORE — الگوی D7) |
| 131 | `0131_sld_specialization.sql` | بازموضع‌سازی اختصاصی مرکز به «اختلال یادگیری (SLD) و دیرآموزی» (خواست کارفرما: بدون اتیسم) — چهار بلوک نرم و بازگشت‌پذیر: ① بایگانی پنج قالب سیستمی خارج از مأموریت (sys-adhd-preschool، sys-adhd-primary، sys-anxiety-emotion، sys-speech-delay، sys-attention-g123 → active=0 + یادداشت بایگانی در انتهای description؛ شش قالب SLD/حافظهٔ کاری/نوشتن/حساب فعال می‌مانند)؛ ② بایگانی چهار کارت اتیسم بانک تمرین (113 تابلوی پیش‌بینی، 114 بازی نوبت‌گیری، 115 قصهٔ اجتماعی، 212 بازی نوبت‌گیری خانه → published=0؛ کارت‌های توجه/حافظه/بازی دست‌نخورده — پشتیبان SLD)؛ ③ بایگانی شش فرم باتری خارج از مأموریت (ce-asd-criteria-v1، ce-odd-criteria-v1، ce-scared-p-v1، ce-snap-iv-p-v1، ce-snap-iv-t-v1، ce-dcdq-v1 → active=0 — الگوی 0127؛ SDQ والد/معلم، همهٔ probe/sld، شرح‌حال و فرم‌های حسی حفظ می‌شوند)؛ ④ پیوند واقعی کارت‌ها به آیتم‌های جلسه: ۱۸ آیتم از شش قالب فعال (یک لینک لفظی seed 103 + ۱۷ لینک عنوانی) که شناسهٔ ردیف‌های بانکِ تولید برایشان در لحظهٔ اجرا با زیرکوئری عنوانِ دقیق + گارد EXISTS از جدول exercises حل می‌شود (بدون کارت → linkId:null می‌ماند؛ هیچ شناسه‌ای ساختگی نمی‌شود؛ json_set شکل 0051 را دست‌نخورده نگه می‌دارد)؛ همه idempotent (الگوی D7)؛ پیش‌ثبت before-state با scripts/sld-backup.mjs |
| 132 | `0132_sld_comorbidity_forms_return.sql` | بازگشت فرم‌های هم‌بودی و افتراق به گردش (خواست کارفرما + نگاه متخصص: کلینیک اختلال یادگیری بدون اسکرین هم‌بودی کامل نیست) — پنج فرم 0131 دوباره فعال شدند (ce-snap-iv-p-v1، ce-snap-iv-t-v1، ce-scared-p-v1، ce-dcdq-v1، ce-odd-criteria-v1 → active=1؛ زمینهٔ بالینی در سربرگ فایل: هم‌بودگی ADHD ~۳۰-۴۵٪ در SLD، اضطراب مدرنه، DCD در دیسگرافی، ODD ~۳۰٪)؛ ce-asd-criteria-v1 عمداً آرشیو می‌ماند (مأموریت صریحاً بدون اتیسم)؛ Idempotent با گارد active=0 |
| 133 | `0133_intervention_library.sql` | ستون فقرات کتابخانهٔ مداخلات (فاز ۱ رودمپ — دستهٔ ۱۱): چهار جدول فقط با CREATE (رول‌بک امن، بدون هیچ UPDATE/INSERT) — ① `intervention_entries`: مدخل صفحهٔ مرجع شش‌بخشیِ هر هدف کاتالوگ (key پایدار برای پیوند کارت‌ها در فاز ۲؛ sections_json با کلیدهای what/when/assess/how/progress/family هم‌قالب پوشهٔ library-drafts؛ references_json با گیت «بدون ارجاع منتشر نمی‌شود»؛ گردش status: draft→in_review→published/archived؛ version/published_version برای نسخه‌بندی و قفل نسخهٔ منتشرشده؛ ماتریس داوری review_decision/review_note/reviewed_by) ② `intervention_versions`: نسخهٔ INSERT-only تغییرناپذیر — snapshot عنوان/محتوا/ارجاع/مهارت در لحظهٔ انتشار + UNIQUE(entry_id, version) ③ `intervention_entry_skills`: پیوند مدخل به برگ‌های درخت اسکیل v2 (PK مرکب + اندیس معکوس روی skill_key) ④ `intervention_feedback`: بازخورد میدان helpful/problem/suggestion با چرخهٔ open/resolved — بدون student_id طبق قاعدهٔ برش رودمپ (پیوند جلسه در فاز ۲ می‌آید)؛ گیت‌های سرویس: داور ≠ مؤلف، حداقل یک ارجاع برای انتشار، ویرایش مدخل منتشرشده ممنوع (supersede)؛ همه IF NOT EXISTS — اجرای دوباره امن | در انتظار اعمال در چرخهٔ انتشار بعدی |
| 134 | `0134_library_open_publish.sql` | بازگشایی کتابخانهٔ مداخلات (حذف گردش داوری/انتشار از رابط کاربری — همهٔ مدخل‌ها یک‌جا منتشرشده و برای همهٔ همکاران باز): یک UPDATE داده‌ای — هر ردیف غیرمنتشرشدهٔ `intervention_entries` (پیش‌نویس/در داوری/آرشیو) به `status='published'` می‌رود و `published_version=version` می‌گیرد (بدون ساخت ردیف intervention_versions — snapshot نسخه‌ها همان رفتار 0133)؛ Idempotent با گارد `WHERE status <> 'published'` (الگوی 0127 — اجرای دوباره no-op)؛ بدون هیچ DDL و بدون CHECK — فقط-افزودنی از نظر ساختار و امن روی نصب تازه (جدول‌ها خالی‌اند) و پروداکشن | در انتظار اعمال در چرخهٔ انتشار بعدی |
| 135 | `0135_library_content_feedback.sql` | تجربهٔ میدان روی هر محتوای کتابخانه (حکم سه‌حکمی درمانگر روی فعالیت/تمرین/بازی/مطلب خانواده/مهارت — نه فقط مدخل‌های 0133): یک جدول فقط با CREATE (رول‌بک امن، بدون هیچ UPDATE/INSERT) — `library_content_feedback` با `content_kind` پنج‌گانه و `verdict` سه‌حکمی (worked/adjusted/weak) در CHECK همان الگوی `intervention_feedback` 0133؛ `content_key` شناسهٔ پایدار محتوا در نوع خودش بدون FK (کلید مدخل lib-<هدف>-<۸>، شناسهٔ کارت بانک، کلید بازی، کلید مطلب خانواده، برگ اسکیل — اعتبار در سرویس)؛ `author_name` snapshot نام نمایشی در لحظهٔ ثبت (الگوی bug_reports.staff_name) + `staff_id` برای ردگیری؛ `note` اختیاری با سقف ۵۰۰ نویسه (zod در سرویس)؛ ایندکس `idx_library_content_feedback_content` روی (content_kind, content_key, created_at) — خواندن «آخرین تجربه‌ها + شمارش حکم‌ها» همیشه یک محدودهٔ کلیدی است؛ همه IF NOT EXISTS — اجرای دوباره امن | در انتظار اعمال در چرخهٔ انتشار بعدی |
| 136 | `0136_library_charge_batch21.sql` | شارژ محتوای «عمل‌پذیر» دستهٔ ۲۱ کتابخانهٔ مداخلات (متن عمل‌پذیرِ ۲۱ پیش‌نویس 01-22 پوشهٔ library-drafts که امروز به الگوی ۲۳-۳۰ شارژ شده‌اند) روی ۲۱ مدخل زندهٔ استاب + ورود مدخل جاافتادهٔ 05-autism.md: برای هر مدخل شارژشده معناشمیمی exact بازنگری سرویس — نسخهٔ جاری 1→2 (رفتار supersede) و `published_version=2` (رفتار publish) با **دو** ردیف آرشیو `intervention_versions` (جدول INSERT-only 0133): v1 = متن قبلیِ استاب با INSERT…SELECT مستقیم از ردیف زنده و گارد `version=1` (published_at = created_at ردیف = لحظهٔ ایمپورت) و v2 = snapshot متن جدید (published_at = تاریخ شناسنامهٔ نسخهٔ پیش‌نویس‌ها ۱۴۰۵/۰۹/۰۹ = 2026-11-30) — ردیف v2 برای سلامت JOIN نسخه در suggestByTarget/getProvenance (`v.version = e.published_version`) الزامی است؛ `reviewed_by=NULL` (مدخل‌های ایمپورتی گذر داوری نداشته‌اند) و مهارت‌ها بدون تغییر (skill_keys_json آرشیو = همان snapshot ایمپورت به ترتیب درخت اسکیل v2)؛ مدخل جاافتاده با همان الگوریتم id ایمپورت (seed «library-import/0133/<file>» → `lib-autism-144d0711`) INSERT OR IGNORE می‌شود: published، version 1، بدون ردیف مهارت (autism بیرون از مأموریت SLD — تصمیم ثبت‌شدهٔ پیش‌نویس) و بدون ردیف آرشیو (هم‌قرارداد import.sql)؛ ۲۳-۳۰ دست‌نخورده (متن‌شان از قبل زنده است)؛ idempotent — UPDATE با گارد «version=1 AND status=published» و همهٔ INSERTها OR IGNORE با id قطعی SHA-256؛ تولید قطعی با `scripts/make-library-charge-0136.mjs` | در انتظار اعمال در چرخهٔ انتشار بعدی |

| 137 | `0137_library_charge_batch22.sql` | شارژ بازنگری سبکی «دستهٔ ۲۲» کتابخانهٔ مداخلات روی ۲۵ مدخل زندهٔ تغییرکرده (فایل‌های 01-22 در نسخهٔ ۲ پس از 0136 + 05-autism و 23 و 24 و 29 در نسخهٔ ۱ — مجموعهٔ دقیق `git diff 91b6d7b..HEAD -- library-drafts`): برای هر مدخل معناشمینی exact بازنگری سرویس — نسخهٔ جاری +۱ (رفتار supersede) و `published_version=version` (رفتار publish) با **دو** ردیف آرشیو `intervention_versions`: v_prev = متن قبلیِ واقعی با INSERT…SELECT مستقیم از ردیف زنده و گارد `version=مبدأ` (published_at = created_at ردیف) و v_new = snapshot متن بازنگری‌شده (published_at = 2026-12-01 = ۱۴۰۵/۰۹/۱۰ روز بازنگری؛ ثابت صریح مولد چون شناسنامهٔ «تاریخ ساخت» پیش‌نویس‌ها به‌روز نشده)؛ `reviewed_by=NULL` و مهارت‌ها بدون تغییر (آرشیو v_prev/v_new هر دو نگاشت ثابت TARGET_SKILL_MAP مرتب درختی — همان قرارداد 0136؛ autism `[]`)؛ نسخهٔ مبدأ قطعی: 01-22 → 2 و 05/23/24/29 → 1 (دست‌نخوردهٔ 0136)؛ فایل‌های 25-28 و 30 شارژ نمی‌شوند (متن‌شان با import.sql برابر است)؛ Idempotent — UPDATE با گارد «version=مبدأ AND status=published» و همهٔ INSERTها OR IGNORE با id قطعی SHA-256؛ هم‌زمان `scripts/library-import.sql` با متن‌های بازنگری‌شده بازتولید شد (seed نصب تازه) تا گیت هم‌ارزی پارسر برقرار بماند؛ تولید قطعی با `scripts/make-library-charge-0137.mjs` | در انتظار اعمال در چرخهٔ انتشار بعدی |
| 138 | `0138_exercise_bank_audience.sql` | ستون‌های شناسنامهٔ تمرین بانک تمرین‌ها (سند جهت‌گیری محصول §۴ + متن‌های رابط §۴/§۶): هفت ستون فقط-افزودنی روی `exercises` با ALTER ADD COLUMN — `audience` (CSV کلیدهای بستهٔ مخاطب child/therapist/family/teacher؛ enum در constants.ts + Zod به‌الگوی D7 — بدون CHECK در SQL؛ فیلتر با LIKE احاطه‌ای کاما؛ کلیدهای بسته زیررشتهٔ هم نیستند) و `duration_minutes` (عدد صحیح دقیقه) و `method` و `materials` و `easier` و `harder` و `execution_note` (متن بخش‌های اختیاری شناسنامه؛ تهی یعنی ثبت نشده)؛ **بدون backfill** — قاعدهٔ سند مهاجرت «اگر داده‌ای موجود نیست، سیستم نباید آن را حدس بزند»: فیلتر مخاطب و بخش‌های اختیاری تا ثبت دادهٔ واقعی رندر نمی‌شوند؛ description/format/focus/برچسب‌ها دست‌نخورده‌اند؛ Idempotent با ledger مایگریشن‌ها (d1_migrations) — اجرای تکراری بسته است | در انتظار اعمال در چرخهٔ انتشار بعدی |

## شماره‌های تکراری

چهار شماره در نام فایل‌ها تکرار شده است — **وضعیت فعلی با کوئری فقط-خواندنی روی `d1_migrations` پروداکشن تأیید شد:**

| شماره | فایل‌ها (به ترتیب اعمال در پروداکشن) | تعداد |
|---|---|---|
| **0026** | `0026_drop_central_records.sql` (2026-10-10 05:29) → `0026_central_data.sql` (2026-10-10 18:49) | ۲ |
| **0046** | `0046_attendance_unify_late_check.sql` (2026-10-13 14:31) → `0046_session_types_pathways.sql` (2026-10-13 20:43) | ۲ |
| **0047** | `0047_bot_link_revoked.sql` (2026-10-13 15:06) → `0047_identification_intervention_ot7.sql` (2026-10-14 04:57) → `0047_login_throttle.sql` (2026-10-14 12:57) | ۳ |
| **0101** | `0101_bug_reports.sql` → `0101_trail_retire_m271.sql` (ترتیب لغوی؛ زمان اعمال پروداکشن ثبت نشده — دامنه‌های مستقل و ترتیب‌بی‌اثر) | ۲ |

تصحیح ۱.۲۷.۷۹ (sdt156 — بستن data-001 رجیستری ممیزی): ادعای پیشین این سند که «ترتیب لغوی دقیقاً همان ترتیب پروداکشن است» برای **0026 نادرست بود** — پروداکشن ابتدا حذف و سپس ساخت را اعمال کرده (جدول بالا)، ولی اجرای لغویِ نصب تازه «ساخت → حذف» است و `central_records` را باقی نمی‌گذارد. این تنها واگرایی جدولیِ ناشی از تکرار شماره‌هاست (راستی‌آزمایی: replay درون‌حافظهٔ هر ۱۲۸ فایل در برابر فهرست جدول‌های بکاپ پروداکشنِ restore-drill-2026-11-11) و با مایگریشن آشتی‌دهندهٔ انتهایی `0124_reconcile_central_records.sql` بسته شد — روی پروداکشن no-op و روی نصب تازه سازنده. جفت‌های 0046/0047 لغوی‌شان همان ترتیب پروداکشن است و 0101 دامنه‌های مستقل دارد (جدول `bug_reports` در برابر UPDATE بازی trail1 که seed آن پیش‌تر اجرا شده)؛ حذف 0065 نیز قربانی جدولی نداشته است (بخش رکورد میراث پایین). گیت `fresh-install-parity` (vitest) این هم‌ارزی را پین می‌کند و گیت `check-migrations-manifest` ویرایش بی‌صدای فایل‌های اعمال‌شده را می‌گیرد.

### ⛔ چرا تغییر نام فایل‌های مایگریشن ممنوع است (مطلقاً)

1. **wrangler مایگریشن اعمال‌شده را با نام دقیق فایل در جدول `d1_migrations` تطبیق می‌دهد.** اگر نام فایل تغییر کند، wrangler آن فایل را «اعمال‌نشده» فرض می‌کند و در اولین `d1 migrations apply` دوباره اجرایش می‌کند.
2. **اجرای دوباره = خطر تخریب داده.** فایل‌های مذکور روی پایگاه پروداکشنِ واقعی اجرا شده‌اند و محتوایشان (seed، UPDATE داده، بازسازی جدول با CHECK جدید) برای اجرای دوباره روی دادهٔ موجود طراحی نشده است.
3. **فایل‌های 0046/0047 عمداً «بازسازی‌شده از اسکیمای زندهٔ تولید»** هستند (سربرگ خودشان این را می‌گوید): نسخهٔ فایل فقط برای «محیط‌های تازه» نوشته شده و اجرای دوبارهٔ آن‌ها روی پروداکشن می‌تواند جدول‌ها را با CHECK/دادهٔ ناسازگار بازسازی کند.

### سوابق تکراری شماره‌ها و رکورد میراث 0045_m86

### رکورد میراث 0065 — پروتکل cogperf (وریفای ۲۰۲۶-۱۰-۲۸)

- `0065_rehab_cogperf_baseline.sql` با applied_at **2026-10-22 22:13:02** در پروداکشن هست ولی هیچ فایلی با این نام در مخزن نیست.
- تاریخچه: پروتکل عملکردی شناختی `ce-rehab-cogperf-v1` را با این مایگریشن ساخت و اعمال شد؛ (commit 94bc13a) کل پروتکل را بازنشست و فایل مایگریشن را هم از مخزن حذف کرد.
- وضعیت: مثل 0045 **بی‌ضرر و پایدار** است — جدول/seed آن پروتکل دیگر مصرف‌کننده‌ای در کد ندارد و طبق سیاست، رکورد از `d1_migrations` حذف یا فایل بازنسخته نمی‌شود.

- **0045 — پیش‌آمد ثبت‌شدهٔ تغییر نام (درس آموخته):** ردیف‌های فعلی `d1_migrations` پروداکشن شامل *هر دو* نام زیر است:
  - `0045_narrative_texts_m86.sql` — applied_at **2026-10-13 11:49:59** (نام قدیمی که فایل در گذشته با آن اعمال شده و دیگر وجود ندارد)
  - `0045_narrative_texts.sql` — applied_at **2026-10-20 03:18:23** (نام فعلی فایل در مخزن)

  پیش از دیپلوی کشف شد که رکورد جدول با نام `0045_..._m86` ثبت شده اما فایل مخزن `0045_narrative_texts.sql` است — یعنی wrangler در `apply` بعدی می‌توانست فایل 0045 را دوباره اجرا کند. پیش از اعمال 0054، یک ردیف هم‌نام فایل فعلی به جدول درج شد تا این خطر خنثی شود. اکنون رکورد `_m86` فقط یک «رکورد میراث» بی‌اثر است (فایلی با آن نام وجود ندارد) و به همین دلیل این سند **تغییر نام هر مایگریشن اعمال‌شده را ممنوع** می‌کند: هر تغییر نام مستلزم دستکاری دستی `d1_migrations` پروداکشن است — همان ریسکی که یک‌بار واقعاً رخ داد.
- **0026، 0046، 0047، 0101 — شمارهٔ تکرارشده در زمان ساخت:** این فایل‌ها در بازه‌های کاری جدا با شمارهٔ «بعدیِ موجود» ساخته شده بودند در حالی که شمارهٔ مشابهی قبلاً مصرف شده بود (دو کانال کاری موازی). شمارهٔ تکراری در wrangler مشکلی ایجاد نمی‌کند (ردیابی با نام کامل فایل است)؛ ترتیب اعمال لغوی است — برای 0026 با ترتیب پروداکشن فرق داشت که با مایگریشن آشتی‌دهندهٔ 0124 بسته شد (بخش بالا)؛ بنابراین **اصلاح فایل‌های موجود هیچ سودی ندارد و ریسک تخریب دارد — وضع موجود قطعی است.**

**جمع‌بندی قانونی:** هیچ فایل مایگریشن اعمال‌شده‌ای تغییر نام نمی‌گیرد، جابه‌جا نمی‌شود و ویرایش نمی‌شود. شماره‌های تکراری موجود فقط مستند می‌شوند و برای همیشه به همین شکل باقی می‌مانند.

## سیاست شماره‌گذاری (برای مایگریشن‌های آینده)

1. **شمارهٔ بعدی = `0139`.** جدیدترین شمارهٔ مصرف‌شده 0138 است (ستون‌های شناسنامهٔ تمرین بانک تمرین‌ها)؛ پیش از آن 0137 (شارژ بازنگری سبکی دستهٔ ۲۲ کتابخانه)؛ پس مایگریشن بعدی دقیقاً `0139_<اسلاگ>.sql` است. شماره را از «بعدیِ آزادِ دنباله‌دار» بگیرید، نه از شکاف‌ها. (پیش‌تر این سطر 0135، 0134، 0131، 0130، 0129، 0128، 0126، 0125 و 0123 را می‌گفت؛ ردیف جاماندهٔ 0123 نیز در 1.27.79 تکمیل شد.)
2. **هرگز شماره مصرف‌شده را دوباره استفاده نکنید** — حتی اگر فایل هم‌شماره قبلاً حذف یا به نظر بی‌اثر رسیده باشد (مثل 0031 که هرگز مصرف نشده؛ آن را هم پُر نکنید — 0032 را می‌گیرید، نه 0031 را).
3. **الگوی نام فایل (قرارداد موجود مخزن — الزامی):**
   ```
   NNNN_lowercase_snake_case_slug.sql
   ```
   - `NNNN`: چهار رقم با صفرِ پیشین (از `0001` تا `0106` — بدون استثنا)؛
   - اسلاگ: فقط حروف کوچک ASCII، ارقام و زیرخط `_` (نمونه‌ها: `0015_session_notes.sql`، `0047_identification_intervention_ot7.sql`، `0054_wechsler_w4_fields_retire_legacy.sql`)؛
   - بدون حروف بزرگ، بدون خط تیره، بدون فارسی در نام فایل.
4. **قراردادهای محتوایی ثابت پروژه** (از سربرگ مایگریشن‌های موجود): فقط-افزودنی (additive-only)، بدون CHECK در SQL (الگوی D7 — enum در `src/core/shared/constants.ts` + Zod)، حذف فقط نرم (`deleted_at`)، idempotency با `INSERT OR IGNORE`/`IF NOT EXISTS`.
5. **چرخهٔ رسمی اعمال:** `node scripts/update-remote.mjs` (بکاپ → `wrangler d1 migrations apply center-system-db --remote` → deploy → `/health`) — هرگز مایگریشن را دستی یا خارج از این چرخه اجرا نکنید.
6. پیش از ساخت فایل جدید، همین سند و `ls migrations/` را چک کنید تا اگر شمارهٔ بعدی هم‌زمان در شاخهٔ دیگری مصرف شده، تکرار 0026/0046/0047 تکرار نشود (اگر شد: نام فایل جدید را دست نزنید؛ فقط در همین سند ثبتش کنید).
