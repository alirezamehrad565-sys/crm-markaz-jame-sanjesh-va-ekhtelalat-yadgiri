# طرح A «مینیمال معتبر» — تبدیل گروهی نوبت‌های یک روز به مجازی + اطلاع‌رسانی خانواده‌ها

> دستور کارفرما: «تبدیل گروهی نوبت‌های یک روز به مجازی و اطلاع‌رسانی خودکار خانواده‌ها در روز تعطیلی» (روزهای مثل کرونا).
> شعار طرح: **صفر مهاجرت، یک اندپوینت، یک دکمه در نوار روز تقویم، اعلان با زیرساخت موجود.**
> بازگرداندن روز = همان اندپوینت با `mode=in_person`. بدون کرون تازه، بدون جدول «روز تعطیلی»، بدون موجودیت تازه.

## مدل داده

- **صفر مهاجرت.** ستون `appointments.delivery_mode` (مهاجرت ۰۱۶۷: `in_person|virtual`) تنها منبع حقیقت است؛ رجیستری «روز تعطیلی» ساخته نمی‌شود چون حالت روز از جمع نوبت‌های آن روز مشتق می‌شود.
- `docs/MIGRATIONS.md` و `migrations-manifest.json` دست‌نخورده می‌مانند (هیچ فایل ۰۱۶۸‌ای).
- تنها تغییر وضعیتی: `delivery_mode` ردیف‌های فعال یک روز + `version = version + 1` (الگوی `update()` فعلی) — کاری با attendance/note/session_type ندارد.

## اندپوینت(ها) و شِما

- **یک اندپوینت تازه:** `POST /api/appointments/day-delivery` — ثبت در `src/domain/appointment-core/routes.ts`؛ رجیستری ۴۵۲ → **۴۵۳** (لایه domain ۳۴۳ → ۳۴۴) و بازتولید `docs/route-registry.json`.
- **شِما** (`src/core/shared/schemas.ts`):
  ```ts
  export const DayDeliverySchema = z.object({
    date_ymd: TehranYmdSchema,
    mode: z.enum(DELIVERY_MODE_KEYS),
    staff_id: UuidSchema.optional()
  });
  ```
- **پاسخ ۲۰۰:** `data: { dateYmd, mode, total, converted, already, skippedCancelled }` — اعداد خالص از تابع §۶.
- **جریان سرویس** (`convertDay` در `service.ts`):
  1. `tehranDayRange(ymd)` برای بازهٔ UTC روز؛ گارد روز گذشته: `ymd < tehranTodayYmd(now)` → `ValidationError «روز گذشته قابل تبدیل نیست»`.
  2. خواندن ردیف‌های روز: `SELECT id, status, delivery_mode FROM appointments WHERE start_at >= ? AND start_at <= ? [AND staff_id = ?]` (هم‌الگوی `virtualStats`).
  3. `planDayDelivery(rows, mode)` → شناسه‌های نیازمند تغییر.
  4. در یک تراکنش: `UPDATE appointments SET delivery_mode = ?, version = version + 1, updated_at = datetime('now') WHERE id IN (چانک) AND status != 'cancelled' AND delivery_mode != ?` — شرط دوم رقابت هم‌زمان را می‌بندد و idempotent می‌کند؛ آودیت یک‌ردیفی `appointment.day_delivery` با `changes: { date_ymd, mode, converted, appointment_ids }` در همان تراکنش (`logInTransaction`).
  5. اگر `mode === 'virtual' && converted > 0`: فراخوانی ناطق تزریق‌شده (زیر)؛ شکست اعلان هرگز تبدیل را نمی‌شکند (try/catch + لاگ، الگوی `fireLifecycle`).
  6. سیم‌کشی با الگوی `todos.setNotifier`: متد تازه `setDayDeliveryNotifier(fn: (ymd: string, appointmentIds: string[]) => Promise<void>)` روی سرویس؛ در `composition.ts` به `notify.notifyDayConverted` وصل می‌شود (بدون دست‌زدن به `AppointmentLifecycleObserver` موجود).
- **دامنهٔ درمانگر:** `WHERE staff_id = actor.staffId` اجباری — هم در خواندن، هم در UPDATE.

## ماتریس دسترسی

| نقش | تبدیل کل روز | دامنه | اعلان |
|---|---|---|---|
| manager / secretary | بله، همه همکاران | `staff_id` اختیاری؛ تهی = کل مرکز | خودکار به خانواده‌ها |
| therapist | بله، فقط نوبت‌های خودش | قفل به `actor.staffId` (ارسال `staff_id` همکار = ۴۰۳، الگوی `/api/my/virtual-stats`) | خودکار برای خانوادهٔ دانش‌آموزانِ نوبت‌های خودش |
| supervisor | خیر (دکمه در فرانت پنهان؛ مسیر سرور هم با گارد رجیستری نقش‌ها بسته) | — | — |

- نوبت‌های `cancelled` همیشه اسکیپ می‌شوند (`skippedCancelled`) و به آنها و خانواده‌شان هیچ پیامی نمی‌رود.
- دانش‌آموزان با `attendance = 'cancelled'` از گیرندگان اعلان حذف می‌شوند (الگوی `planLifecycleNotifications`).

## قالب اعلان + کلید dedup

- **قالب تازه در رجیستری** (`NOTIFICATION_TEMPLATES` + `case` در `renderTemplate`): `appointment_day_virtual`.
  ```
  تبدیل روز به آموزش مجازی

  «نام دانش‌آموز» عزیز،
  برنامهٔ «تاریخ جلالی» مرکز به دلیل تعطیلی حضوری، به‌صورت مجازی برگزار می‌شود.
  ساعت جلسه‌ها بدون تغییر است؛ درسنامه و تکلیف هر جلسه با همین ربات برای شما ارسال می‌شود.

  — «نام مرکز»
  ```
  متغیرها: `studentName`، `dateYmd` (با `jalaliFullLabel`)، `clinicName` — بدون خط تازه‌سازی قالب.
- **گیرندگان:** برای هر دانش‌آموزِ نوبت‌های تبدیل‌شده، اجتماع چت‌های `bot_links (status='linked')` و `notification_prefs (channel='bale')` — دقیقاً الگوی `notifyReportIssued` در `senders.ts`؛ حلقهٔ دانش‌آموز → چت، `enqueue` با `channel = getChannel('bale') ? 'bale' : 'internal'`، سپس `dispatchPending(50)` و آودیت `notification.day_delivery`.
- **کلید dedup:** `day-conv:{ymd}:{studentId}:{chatId}` — پایدار و مستقل از ساعت اجرا؛ اجرای دوبارهٔ اندپوینت با `converted=0` اصلاً وارد حلقهٔ اعلان نمی‌شود، و اگر روزی میان دو اجرا نوبت تازه‌ای اضافه شود، فقط چت همان نوبت پیام می‌گیرد و پیام‌های قبلی با همان کلید duplicate تشخیص داده می‌شوند.
- **بازگشت به حضوری (`mode=in_person`) اعلان نمی‌فرستد** — تصمیم صریحِ مینیمال؛ در صورت نیاز، اطلاع‌رسانی برگشت با «پیام آزاد» موجود انجام می‌شود (ریسک §۸).

## جریان UI (مودال تأیید)

- **جای دکمه:** نوار روز تقویم (`isDay ? [...]` در `appointments.js`)، پس از «روز بعد» و پیش از `spacer` — `btn btn--soft btn--sm` با آیکون `bot`، برچسب «روز مجازی/حضوری». پنهان برای `isSupervisor` (الگوی `newBtn`)؛ برای درمانگر همان دکمه هست چون سمت سرور قفل می‌شود.
- **مودال** (`openModal` موجود، بدون CSS تازه):
  - سرصفحه: «تبدیل روز تعطیلی به مجازی» + خط جلالی روز (`formatJalaliFull(state.dayYmd)`).
  - رادیوکارت دوگانه با الگوی آمادهٔ `path-choice` (radiogroup/radio + `aria-checked` + roving tabindex فلش‌ها/Home/End — a11y رایگان): «مجازی» (پیش‌فرض) و «حضوری».
  - خط خلاصهٔ زنده از تابع خالص فرانت `dayModeSummary(appts)`: «۱۲ نوبت فعال — ۹ حضوری، ۲ مجازی، ۱ لغوشده (اسکیپ)».
  - متن هشدار: «با تأیید، اعلان بله برای خانوادهٔ نوبت‌های تبدیل‌شده به‌صورت خودکار صف می‌شود.»
  - دکمهٔ تأیید «انجام تبدیل» (`.btn--primary`، ≥۴۴px روی `pointer:coarse`) + انصراف.
- **پس از موفقیت:** toast «n نوبت تبدیل شد؛ اعلان خانواده‌ها صف شد» + `refreshGrid()` (کارت‌های `grid-appt--virtual` خودشان به‌روز می‌شوند). خطا با `toastError` و بدون بستن مودال.
- بدون گرادیان/glow/backdrop-filter؛ هیچ قاعدهٔ CSS تازه‌ای لازم نیست — همه از کلاس‌های موجود.

## تابع خالص

فایل تازه `src/domain/appointment-core/day-delivery.ts` (بدون db، الگوی `family-feed/pure.ts`):

```ts
export interface DayDeliveryRow { id: string; status: string; deliveryMode: string | null }
export interface DayDeliveryPlan { toConvert: string[]; already: string[]; skippedCancelled: string[] }
export function planDayDelivery(rows: DayDeliveryRow[], mode: DeliveryModeKey): DayDeliveryPlan;
export function dayDeliveryDedupKey(ymd: string, studentId: string, chatId: string): string;
export function isPastYmd(ymd: string, todayYmd: string): boolean;
```

- `planDayDelivery`: فعال‌ها با مود مخالف → `toConvert`؛ مود برابر → `already`؛ `cancelled` → `skippedCancelled`.
- سمت فرانت: `dayModeSummary(appts)` در `appointments.js` (خالص، فقط شمارش) — هم‌الگوی `sessionRowModel`.

## پلن آزمون (فایل‌های e2e/front و شمارنده‌های قرارداد)

- **e2e تازه:** `src/application/__tests__/e2e-virtual-day.test.ts` (هارنس موجود، seed `bot_links` الگوی `e2e-virtual-ed`):
  1. مدیر روزی با ۳ فعال + ۱ لغوشده + ۱ ازقبل‌مجازی تبدیل می‌کند → `converted=2, already=1, skippedCancelled=1`؛ ردیف لغوشده `in_person` می‌ماند.
  2. اعلان: برای هر دانش‌آموز چت متصل، ردیف notification با template/dedup_key درست؛ **اجرای دوباره** → `converted=0` و هیچ ردیف تازهٔ notification (idempotency سه‌مرحله‌ای الگوی `e2e-family-feed`).
  3. بازگشت با `mode=in_person` → ردیف‌ها حضوری، صفر notification تازه.
  4. درمانگر: نوبت همکار (`MARYAM_ID`) تبدیل نمی‌شود؛ `staff_id` بیگانه = ۴۰۳.
  5. روز گذشته = ۴۰۰؛ تاریخ نامعتبر = ۴۰۰ (`TehranYmdSchema`).
  6. version نوبت‌های تبدیل‌شده +۱ و PATCH تک‌نوبتی با version کهنه = 409 (گاردهای concurrent سالم).
- **قرارداد فرانت:** `src/__tests__/front-virtual-day.test.ts` — دکمه فقط در نوار روز و برای supervisor پنهان؛ مودال `path-choice` با aria؛ payload دقیق `{date_ymd, mode}`؛ خلاصهٔ شمارش از `dayModeSummary`؛ قالب `appointment_day_virtual` در `NOTIFICATION_TEMPLATES` + `renderTemplate`؛ کلید `day-conv:` در `senders.ts`؛ گیت no-slop (بدون gradient، ترنزیشن فقط رنگ/مرز، radius با توکن).
- **شمارنده‌های قرارداد:** `src/__tests__/route-registry.test.ts` → `453 / {domain: 344, application: 94, other: 15}` و ماژول‌ها ۵۵؛ بازتولید `docs/route-registry.json` با `scripts/check-route-registry.mjs`. آزمون‌های کهنهٔ virtual-ed و family-feed باید بی‌تغییر سبز بمانند (صفر تغییر در مسیرهای موجود).

## ریسک‌ها

| ریسک | سانگی | پاسخ طرح |
|---|---|---|
| برخورد PATCH تک‌نوبتی هم‌زمان با تبدیل گروهی (version می‌پرد) | کم | UPDATE اتمی + شرط `status/delivery_mode`؛ PATCH کهنه = 409 با پیام موجود «تغییر کرد» و رفرش |
| نوبت‌های امروز که ساعت‌شان گذشته (جلسهٔ برگزارشده) هم تبدیل می‌شوند | متوسط | پذیرش صریح مینیمال: فقط `delivery_mode` می‌شود و تاریخ/حضور نمی‌شکند؛ آمار مجازی تحت‌تأثیر قرار می‌گیرد — اگر ناخواسته بود، درمانگر با PATCH تک‌نوبتی برمی‌گرداند؛ گارد «روز گذشته» روزهای قبل را می‌بندد |
| بازگشت به حضوری بی‌سروصدا است | کم | تصمیم مستند؛ پیام برگشت از مسیر «پیام آزاد» موجود؛ در فاز ۲ در صورت درخواست کارفرما قالب `appointment_day_in_person` اضافه می‌شود |
| اسپم اعلان در تبدیل‌های تکراری | کم | dedup پایدار `day-conv:{ymd}:{student}:{chat}` + گارد `converted>0` |
| خانوادهٔ بدون چت متصل پیامی نمی‌گیرد | متوسط | شمار `notified` در لاگ/آودیت ثبت می‌شود؛ مسیر جایگزین همان «پیام آزاد»؛ در فاز ۲ می‌تواند ستون هشدار در پاسخ اندپوینت بیاید (خارج از مینیمال) |
| رشد رجیستری و گیت‌های شمارشی | کم | فقط یک مسیر، فقط دو عدد ثابت آزمون + بازتولید JSON؛ صفر تغییر مهاجرتی/manifest |
