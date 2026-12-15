# تحلیل ریپو برای تفکیک بخش درمانگر — شواهد کد

شاخهٔ `therapist-app` · مبنای کار: `main` @ v1.۲۹.۲ (کامیت d37e95b) · تاریخ: ۱۴۰۴/۰۹/۲۴ · روش: پویش برنامه‌ای کل مخزن
این سند فقط شواهد است؛ تصمیم‌ها در `PLAN.fa.md` و مسابقهٔ طراحی در `COMPETITION-BRIEF.fa.md`.

## ۱ — هویت و استک

- `package.json`: «center-system» v1.۲۹.۲ — سامانهٔ مدیریت مرکز جامع سنجش و اختلالات یادگیری (CRM، نوبت‌دهی، پروندهٔ بالینی)
- بک‌اند: Hono `4.6` روی Cloudflare Workers/D1 (+R2)؛ استقرار خودمیزبان با `@hono/node-server` + docker-compose هم موجود است (`server/node-main.ts`) — یعنی وابستگی دائمی به کلادفلر نیست
- فرانت: SPA وانیلا TS با هش‌روتر (`public/assets/js/app.js`، رجیستری مسیرها حدود خط ۴۶۰)؛ فونت Vazirmatn، RTL، PWA
- تست: vitest (+fast-check) و Playwright؛ CI در `.github/workflows/`: `ci.yml` (typecheck + شارد vitest + گیت‌ها)، `cf-deploy.yml`، `desktop-build.yml` (Tauri دسکتاپ)، `docker-publish.yml`

## ۲ — نقش درمانگر (الزامش سمت سرور است)

- تعریف: `src/core/shared/constants.ts:14` → `STAFF_ROLES = ['manager','therapist','secretary','supervisor']`؛ برچسب فارسی در `app.js:240` («درمانگر»)
- الزام نقش روی هر اندپوینت: `requireRole(...)` در `src/core/auth/middleware.ts:137`؛ گیت فقط-مشاهدهٔ ناظر خط ۱۵۱
- مالکیت پرونده: `Student.ownerStaffId` + `src/core/shared/student-scope.ts:21` — درمانگر فقط پروندهٔ خودش را می‌بیند/دست می‌زند
- رفتارمرجع: `src/application/__tests__/e2e-therapist-permissions.test.ts` (صف و حضور فقط خودِ درمانگر، ثبت دانش‌آموز جدید با مالکیت خودکار، ویت‌لیست فقط-افزودن)

## ۳ — دانش‌آموز

- مدل: `src/domain/student-profile/types.ts` — nationalId، نام، تولد، جنسیت، پایه، مدرسه/کلاس، سرپرست+رابطه+تلفن، ownerStaffId، waitStatus، caseStatus، pathway ('learning'|'rehab')، specialNeedType، tags
- ذخیره: D1 SQLite (`migrations/0001_initial.sql` + توسعه‌های ۰۰۰۹/۰۰۱۹/۰۰۲۰/۰۰۳۵) — هیچ‌کدام در localStorage نیست
- تاکسونومی پروتکل: `STUDENT_PROTOCOLS` و `NEED_PROTOCOL_SUGGESTIONS` (دیسگرافیا/ADHD/اوتیزم → پروتکل) در constants.ts

## ۴ — نوبت‌دهی (پُرترین بخش، آمادهٔ پورت)

- هسته: `src/domain/appointment-core/` (service / repository / types / week-copy / routes / README) — ساخت، جابجایی، تغییر اندازه، لغو، بازیابی، کپی هفته با undo، هوک‌های چرخهٔ عمر برای اعلان
- پشتیبان: `conflict-engine`، `working-hours`، `working-day`، `attendance`، `waitlist`
- ثابت‌ها در constants.ts: `SLOT_MINUTES = 15`، سقف جلسه ۱۵ تا ۲۴۰ دقیقه، `SESSION_TYPES` (فردی ۴۵د «جلسهٔ یک‌به‌یک درمانگر با دانش‌آموز»، گروهی ۶۰د، family_ed، teacher_ed، mental_ot)، `TEHRAN_OFFSET_MINUTES = 210`
- یادآور: `src/application/notify/reminders.ts` — `ReminderPlan {appointmentId, studentId, staffId, channel, recipient, dedupKey, sendAt}` + `DEFAULT_REMINDER_HOURS_BEFORE`؛ اجرا با کرون
- UI مرجع: `views/appointments.js` (تقویم)، `views/working-day.js`، `public/assets/js/jalali-picker.js`

## ۵ — بانک تمرین

- هسته: `src/domain/exercise-bank/`؛ رکورد `ExerciseRecord` (types.ts): title، description، format (worksheet|homework|game|instruction|family)، published، externalUrl، audience (child|therapist|family|teacher)، durationMinutes، method، materials، easier، harder، executionNote، tags، focus، file/files، createdBy/coCreatedBy
- جدول‌ها: مایگریشن‌های `0023_exercise_bank.sql`، `0024_exercise_submissions.sql`، `0036_exercise_attachments.sql`، `0039_exercise_packages.sql`، `0040_exercise_external_url.sql`؛ پیوست فایل با R2/chunked-D1 (`src/core/storage/`)
- توزیع به خانواده همین حالا با بازوی بله انجام می‌شود: `exercise-bank-bot.ts` و `exercise-submission-bot.ts`؛ UI: `views/exercises.js`، `exercise-pick.js`، `exercise-send.js`
- بانک‌های بالینی JSON: `src/domain/clinical-engine/battery-{screening,clinical,specific}.json` — دادهٔ خالص با نوارهای نمره‌دهی

## ۶ — اعلان‌ها و بله (یکپارچهٔ موجود — از اینجا الگو می‌گیریم)

- کلاینت: `src/core/notify/bale/client.ts` → `https://tapi.bale.ai/bot{token}/sendMessage` (سازگار با Telegram Bot API)؛ وب‌هوک با هدر `x-telegram-bot-api-secret-token` (`src/application/notify/routes.ts:184`)
- کانال‌ها: `NOTIFICATION_CHANNELS = ['bale','internal']`؛ وضعیت‌ها pending/sent/failed/skipped؛ صندوق اعلان‌های درون‌برنامه‌ای `views/outbox.js` (منشی/مدیر)
- قالب‌های فارسی: `src/core/notify/templates.ts` (appointment_reminder/_created/_changed/_cancelled + منوهای بازو برای family/teacher)
- موتور دستورات بازو: `bot-commands.ts`، کد لینک‌سازی `bot-links.ts`، صفحهٔ وب خارج از SPA: `/fam-session` و `/m/:token` (`src/core/shared/csp.ts:7-8`)
- کرون‌ها: `BATCH_CRON`/`DIGEST_CRON` در `src/index.ts` و `server/crons.ts`

## ۷ — احراز و داده

- دو مسیر ورود: Cloudflare Access JWT (JWKS) + کاربر/رمز پرسنل (جدول staff، password_hash — migration 0011)؛ سشن = JWT کوکی امضاشده (`session-jwt.ts`، `AUTH_SECRET`)؛ کلید API برای ماشین‌ها (migration 0005)
- نقش فقط سمت سرور از ردیف staff تعیین می‌شود؛ کلاینت (`api.js`) فقط توکن را در localStorage نگه می‌دارد

## ۸ — دسکتاپ و نکتهٔ مسیر اندروید

- دسکتاپ موجود: Tauri 2 (`desktop/src-tauri/`، شناسه `ir.sdt144.center.desktop`، هدف nsis — فقط ویندوز)؛ یعنی زیرساخت شل موبایل از قبل در مخزن هست — ولی هدف اعلام‌شدهٔ کارفرما UI نیتیو است (بحث در PLAN بخش ۳)

## ۹ — جداپذیری برای اپ مستقل

- **خالص و قابل‌پورت مستقیم:** `wechsler-engine/engine.js` (۱۷۸۸ خط، صفر وابستگی DOM/DB)، `battery-*.json`، `exercise-bank/types.ts` + `pure.ts`، منطق `conflict-engine` و `working-hours`، `constants.ts` و همهٔ `types.ts`ها — واژگان کامل دامنه
- **جفت‌شده با وب/سرور (نیاز به آداپتر یا بازنویسی):** همهٔ `routes.ts`ها (Hono+requireRole)، `src/core/db` (SQL مخصوص D1)، `src/core/auth`، `src/core/storage` (R2)، notify (توکن+کرون)؛ `appointment-core/service.ts` منطق‌بساست ولی تایپ‌شده روی `DbClient`
- **پیش‌فرض‌های سفت برای برنامه‌ریزی:** تک‌مرکزی (env `CLINIC_NAME`)، هیچ حالت آفلاینی نیست (کلاینت همیشه به API)، تایم‌زون ثابت تهران ۲۱۰، جلالی سراسری (`jalali-picker.js`، `parseJalaliLoose` در موتور)
