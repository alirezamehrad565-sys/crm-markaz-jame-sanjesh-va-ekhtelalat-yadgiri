# طرح B — «داده و گزارش‌محور»: روز تعطیلی حضوری به‌مثابهٔ دادهٔ درجه‌یک

خواستهٔ کارفرما: «تبدیل گروهی نوبت‌های یک روز به مجازی و اطلاع‌رسانی خودکار خانواده‌ها در روز تعطیلی» (مثل روزهای کرونا). ستون این طرح جدول کوچک `closure_days` است: روز تعطیلی ردیفی حقیقی می‌شود که قابل به‌خاطرسپاری، گزارش‌پذیری و بازگشایی است. سرویس تبدیل از فلگ می‌خواند، آمار مجازی با اعداد روز تعطیلی گسترش می‌یابد و اعلان‌ها از رجیستری قالب موجود با dedup پایدار می‌روند. بدون اسلات کرون تازه — اعلان درون‌درخواستی (enqueue + dispatchPending، الگوی enqueueToMany).

## ۱. مدل داده — مهاجرت ۰۱۶۸ (فقط-افزودنی، بدون CHECK — enum در constants + Zod)

```sql
CREATE TABLE IF NOT EXISTS closure_days (
  id TEXT PRIMARY KEY,
  day_ymd TEXT NOT NULL,                  -- روز تقویم تهران yyyy-mm-dd
  scope TEXT NOT NULL DEFAULT 'clinic',   -- clinic | staff
  staff_id TEXT NOT NULL DEFAULT '',      -- '' = کل مرکز (ایندکس یکتا بدون NULL)
  reason TEXT NOT NULL,                   -- دلیل فارسی (۲..۳۰۰ نویسه)
  status TEXT NOT NULL DEFAULT 'closed',  -- closed | reopened
  converted_count INTEGER NOT NULL DEFAULT 0,
  notified_chats INTEGER NOT NULL DEFAULT 0,
  created_by TEXT NOT NULL,
  created_at TEXT NOT NULL,
  reopened_by TEXT,
  reopened_at TEXT
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_closure_days_open
  ON closure_days(day_ymd, scope, staff_id) WHERE status = 'closed';
CREATE INDEX IF NOT EXISTS idx_closure_days_range ON closure_days(status, day_ymd);
ALTER TABLE appointments ADD COLUMN closure_id TEXT;   -- پیوند نرم (الگوی 0166)؛ تبدیلِ دستیِ تک‌نوبت = NULL
CREATE INDEX IF NOT EXISTS idx_appointments_closure ON appointments(closure_id);
```

- `closure_id` روی نوبت «منشأ تبدیل» را صادقانه نگه می‌دارد: آمار می‌تواند تبدیلِ ناشی از تعطیلی را از تبدیل دستی تک‌نوبت (۱.۳۰.۲۱) جدا کند؛ بازگشایی فلگ را پاک نمی‌کند — تاریخچه می‌ماند.
- ثابت‌های تازه در `constants.ts`: `CLOSURE_SCOPES = ['clinic','staff']`، `CLOSURE_STATUSES = ['closed','reopened']` + نوع `ClosureScope`/`ClosureStatus`.
- شمارهٔ بعدی طبق MIGRATIONS.md دقیقاً `0168_closure_day.sql` است؛ چرخهٔ رسمی همان `node scripts/update-remote.mjs` (بکاپ → migrate → deploy → /health).

## ۲. اندپوینت‌ها و شِما (رجیستری: ۴۵۲ → ۴۵۵)

| متد و مسیر | بدنه/پارامتر | پاسخ |
|---|---|---|
| `POST /api/appointments/closure-day` | `{ day_ymd, reason }` — `ConvertClosureDaySchema` | `{ closure, converted, skipped: {id, why}[], notifications: {chats, enqueued} }` |
| `GET /api/appointments/closure-day?day_ymd=` | فلگ روز + خلاصه | `{ closure \| null, summary: { total, cancelled, virtualTotal, convertedByClosure, inPersonOpen } }` |
| `POST /api/appointments/closure-day/:id/reopen` | — | `{ closure }` (status=reopened؛ بدون برگشت خودکار نوبت‌ها) |

- `ConvertClosureDaySchema = z.object({ day_ymd: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), reason: z.string().trim().min(2).max(300) })`.
- روز گذشته (`day_ymd < tehranTodayYmd`) → ValidationError؛ روزِ بسته‌شدهٔ باز → ConflictError 409 (ایندکس یکتا هم پشتیبان است).
- جریان سرویس: در یک تراکنش — خواندن نوبت‌های روز با `tehranDayRange` → پلن خالص `planClosureDay` → `UPDATE appointments SET delivery_mode='virtual', closure_id=?, version=version+1 WHERE id IN (...) AND status='scheduled' AND start_at > ?` (شرط دفاعی، اجرای دوباره بی‌خطر) → audit هر نوبت (`appointment.convert_virtual`) + یک audit ردیف (`closure.day.create`). پس از commit: اعلان‌ها در try/catch جدا (شکست اعلان هرگز تبدیل را نمی‌شکند — الگوی onSnapshotCreated) و شمارش `notified_chats` به‌روز می‌شود.
- فقط نوبت‌های تبدیل‌شده اعلان می‌گیرند (از-قبل-مجازی و لغوشده پیام بی‌مورد نمی‌گیرند؛ شمارشان در `skipped` می‌آید).

## ۳. ماتریس دسترسی

| عمل | مدیر/منشی | درمانگر | ناظر |
|---|---|---|---|
| POST closure-day | `scope=clinic` — همهٔ نوبت‌های روز (همهٔ همکاران) | `scope=staff` — فقط نوبت‌های خودش؛ نوبت همکار دست‌نخورده | ۴۰۳ |
| GET closure-day | فلگ مرکز + خلاصهٔ کل روز | فلگ مرکز + خلاصهٔ فقط نوبت‌های خودش | ۴۰۳ |
| POST reopen | بله | ۴۰۳ | ۴۰۳ |
| نوبت‌های لغوشده | رد می‌شوند (`why=cancelled`)، هرگز تبدیل و اعلان نمی‌گیرند | همان | — |

همهٔ سه مسیر با `requireRole('manager','secretary','therapist')`؛ scope و staff_id هرگز از بدنهٔ کلاینت گرفته نمی‌شود، فقط از `getAuthContext` (هم‌الگوی گارد virtual-stats).

## ۴. قالب اعلان + کلید dedup

دو شناسه به `NOTIFICATION_TEMPLATES` و `renderTemplate` اضافه می‌شود (ریجیستری قالب، نه رشتهٔ خام):

- `closure_day_virtual` — متغیرها: studentName، dateLabel (جلالی کامل)، timeLabel، staffName، reason، clinicName:
  «تعطیلی حضوری — جلسهٔ مجازی / {studentName} عزیز، به دلیل {reason}، جلسهٔ {dateLabel} ساعت {timeLabel} در {clinic} به‌جای حضور در مرکز به‌صورت مجازی برگزار می‌شود. درسنامه و تکلیف این جلسه از همین ربات ارسال می‌شود؛ برای پیوند جلسهٔ آنلاین با دفتر هماهنگ کنید. — {clinic}»
- `closure_day_staff` — برای درمانگرِ تأثیرگرفته: «اعلام تعطیلی حضوری {dateLabel} — {count} نوبت شما به مجازی تبدیل شد؛ درسنامه و تکلیف را از تب جلسات ارسال کنید. — {clinic}»

کلیدهای dedup (خالص، در pure.ts — الگوی `ffd:`):
- خانواده: `cdf:{closureId}:{chatId}:{studentId}` — اجرای دوبارهٔ همان بستن هیچ پیام تکراری نمی‌سازد؛ بستنِ دوباره پس از بازگشایی = closureId تازه = اعلان تازه (عمداً).
- همکار: `cdf-staff:{closureId}:{staffId}`.
- کانال: `bale` در دسترس باشد وگرنه `internal`؛ گیرندهٔ خانواده از `bot_links`/`notification_prefs` هر دانش‌آموز (معکوس studentIdsForChat فید خانواده).

## ۵. جریان UI (فقط نمای روز)

- هنگام رندر نمای روز و هر refreshGrid: یک `GET closure-day?day_ymd=state.dayYmd`.
- روز باز و آینده و نقش مجاز: دکمهٔ «تبدیل روز به مجازی» در نوار روز (`btn--soft btn--sm`) → مودال کوچک با textarea «دلیل تعطیلی» (الزامی) → POST → toast «{converted} نوبت مجازی شد — {chats} پیام به خانواده‌ها رفت» → refreshGrid.
- روز بسته: بنر بالای گرید `role=status`: «این روز تعطیلی حضوری است — {reason} — {convertedByClosure} نوبت به مجازی تبدیل شد»؛ مدیر/منشی: دکمهٔ «بازگشایی روز» → confirmModal → reopen → refreshGrid. بازگشت گروهی به حضوری عمداً خودکار نیست (خانواده پیام «مجازی» گرفته؛ برگشت فقط تک‌نوبت با PATCH موجود و تصمیم آگاهانه).
- مسیر تک‌نوبت موجود («تبدیل به مجازی» در شیت جزئیات، کارت `grid-appt--virtual`) دست‌نخورده می‌ماند؛ تبدیلِ آن‌ها closure_id نمی‌گیرد.
- no-slop/a11y: بنر پس‌زمینهٔ `var(--surface-2)` + مرز ۱px `var(--border)` + radius توکن؛ بدون گرادیان/glow/backdrop-filter؛ متن `var(--text-1)` (AA)؛ ترنزیشن فقط color/border در ۱۵۰ms؛ دکمه‌ها روی `pointer:coarse` حداقل ۴۴px؛ aria-label فارسی؛ RTL صفحهٔ موجود.

## ۶. گزارش/آمار تازه (افزودنی بر virtualStats)

- پاسخ `GET /api/my/virtual-stats` همهٔ فیلدهای کهن را حفظ می‌کند و دو عضو تازه می‌گیرد:
  - `totals.closureSessions` — جلسات مجازی‌شده با `closure_id IS NOT NULL` در بازه (تفکیک تبدیل تعطیلی از تبدیل دستی).
  - `closures: { dayYmd, reason, scope, sessions }[]` — روزهای تعطیلی داخل بازه؛ مدیر/منشی کل مرکز، درمانگر فقط ردیف‌های scope خودش.
- همین داده کارت «آموزش مجازی شما» (my-stats.js) را بدون اندپوینت تازه غنی می‌کند: «جلسات روزهای تعطیلی: n».
- خلاصهٔ روز درمانگر/مدیر همان GET closure-day است — یک منبع حقیقت برای بنر و آمار.

## ۷. تابع خالص — `src/application/closure-day/pure.ts`

```ts
export function scopeOfRole(role: 'manager' | 'secretary' | 'therapist'): 'clinic' | 'staff';
export interface PlanAppt { id: string; status: string; startAt: string; deliveryMode: string | null }
export function planClosureDay(rows: PlanAppt[], nowIso: string): {
  convertIds: string[];
  skipped: { id: string; why: 'cancelled' | 'past' | 'alreadyVirtual' }[];
};
export function closureFamilyDedupKey(closureId: string, chatId: string, studentId: string): string;
export function closureStaffDedupKey(closureId: string, staffId: string): string;
export function closureBannerText(closure: { reason: string; converted: number } | null): string;
```

قواعد planClosureDay: status=cancelled → skip؛ startAt ≤ nowIso → skip past؛ deliveryMode=virtual → skip alreadyVirtual؛ جز این‌ها convert. سرویس فقط اجراکنندهٔ پلن و SQL است — بیزنس در تابع خالص قابل آزمون بدون هارنس است.

## ۸. پلن آزمون

- `pure.test.ts`: پلن‌بندی (لغو/گذشته/ازقبل-مجازی/عادی/روز خالی)، scopeOfRole، قالب دو کلید dedup، متن بنر (با و بدون فلگ).
- `e2e-closure-day.test.ts` (هارنس D1 واقعی):
  ۱) مدیر روز آینده با سه نوبت (یکی لغو، یکی مجازی) → converted=1؛ خواندن دوباره deliveryMode=virtual و closure_id و version+۱.
  ۲) POST دوبارهٔ همان روز → 409؛ صفر تبدیل تازه؛ صفر ردیف اعلان تازه (dedup).
  ۳) اعلان: seed bot_links → ردیف اعلان با template=closure_day_virtual و dedupKey=`cdf:<id>:<chat>:<student>`؛ اجرای دوباره بدون رشد.
  ۴) درمانگر فقط نوبت‌های خودش تبدیل می‌کند؛ نوبت همکار دست‌نخورده؛ ردیف scope=staff.
  ۵) 403ها: reopen توسط درمانگر، هر سه مسیر توسط ناظر.
  ۶) بازگشایی: status=reopened، نوبت‌ها مجازی می‌مانند، بستن دوباره closureId تازه و اعلان تازه.
  ۷) روز گذشته → 400؛ دلیل کوتاه‌تر از ۲ نویسه → 400.
  ۸) virtualStats: closureSessions و closures درست؛ فیلدهای کهن سر جایشان.
  ۹) audit: وجود closure.day.create / appointment.convert_virtual / closure.day.reopen.
- `front-closure-day.test.ts`: قرارداد UI — دکمه فقط در نمای روز، بنر بدون گرادیان و با توکن radius، ترنزیشن فقط color/border، لمس ۴۴px، aria فارسی، عدم دست‌زدن به مسیر تک‌نوبت.
- شمارش رجیستری مسیرها ۴۵۲→۴۵۵ در آزمون قراردادی به‌روز می‌شود.

## ۹. ریسک‌ها — و چرا ارزش مهاجرت دارد

- مهاجرت فقط-افزودنی است (CREATE TABLE + ALTER ستونی NULLable + دو ایندکس): صفر بک‌فل، ردیف‌های کهن closure_id تهی می‌مانند و رفتار کهن عیناً حفظ می‌شود. قفل‌گام رسمی بکاپ→migrate→deploy موجود است؛ اگر deploy پیش از migrate بخزد فقط سه مسیر تازه «no such table» می‌گیرند و هیچ مسیر موجود نمی‌شکند؛ برگشت کد هم بی‌خطر است (جدول یتیم بی‌اثر می‌ماند).
- رقابت دو منشی: ایندکس یکتای جزئی + بررسی داخل تراکنش → دومی 409 می‌گیرد؛ اجرای دوباره در هر نقطه idempotent است.
- اسپم/شکست بات: dedup پایدار + اعلان فقط برای تبدیل‌شدگان + try/catch جدا از تراکنش؛ بامپ گروهی version می‌تواند ادیتورهای باز را Conflict دهد — همان قرارداد PATCH موجود؛ UI گرید را رفرش می‌کند.
- چرا جدول، نه استنتاج: بدون ردیف فلگ، «روز تعطیلی» بازگفتنی نیست — آمار «چند روز تعطیلی داشتیم، چرا، چند جلسه مجازی شد»، بازگشایی رسمی، و هویت پایدار برای کلید dedup (مستقل از تاریخ و scope) همگی به این ردیف تکیه دارند؛ استنتاج از delivery_mode روز، تبدیل‌های دستی را با تعطیلی قاطی می‌کند و بازگشایی را بی‌معنا می‌سازد. هزینهٔ مهاجرت (یک فایل فقط-افزودنی) در برابر این ارزش حداقلی است.
