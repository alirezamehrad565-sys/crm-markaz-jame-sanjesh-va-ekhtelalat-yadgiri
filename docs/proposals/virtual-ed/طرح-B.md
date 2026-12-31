# طرح B — «مجازیِ قابل‌حسابرسی» (داده و گزارش‌محور)

مسابقه طراحی «آموزش مجازی» · رقیب B · ساب‌ایجنت طرح B · مخزن ۱.۳۰+

- **لنز:** حرف اول و آخر این طرح، *عددِ قابل دفاع* است. «تعداد جلسات آموزش مجازی خودم» باید از دیتابیس بیرون بیاید، نه از حافظه درمانگر؛ پس قبل از هر UI، قرارداد داده می‌بندیم: ستون مستقل `modality` روی نوبت، پیوند صریحِ «بسته ارسالی ↔ جلسه مجازی»، endpoint آمار اختصاصی درمانگر (`GET /api/my/virtual-stats`) که امروز مسیرش وجود ندارد (درمانگر روی `/api/reports` دقیقاً 403 می‌گیرد — `src/application/__tests__/e2e-auth.test.ts:254`)، و گزارش چاپی «پایان دوره» که هر ردیفش به یک کوئری شمارش‌شده وصل است.
- **اصل سبکی مهاجرت:** فقط-افزودنی (الگوی 0146/0162/0166)، بدون `REFERENCES` برای پیوندهای نرم، بدون CHECK در ALTER، بدون بک‌فیل اجباری — ردیف‌های کهن `in_person` می‌مانند و هیچ مسیر کهنه‌ای نمی‌شکند.
- **بدنه تغییر:** سه شماره مهاجرت جلوتر می‌رویم (0167)؛ نوبت، بسته تکلیف، آمار، تقویم، دک و گزارش مدیر. هیچ جدول موجودی rename یا بازنویسی نمی‌شود.
- **سکوت واژگانی:** واژه تازه در UI فقط «آموزش مجازی»، «حضوری»، «نحوه برگزاری»، «درسنامه» و «بسته تکلیف» (واژه موجود) است. «modality» فقط نام ستون/کلید API است و هرگز به فارسیِ رابط نمی‌آید.

---

## ۱) مدل داده دقیق

### ۱.۱ تصمیم کلیدی: ستون مستقل `modality`، نه توسعه `session_type`

`appointments.session_type` (مهاجرت 0046) معنای «نوع جلسه» دارد (`individual | group | family_ed | teacher_ed | mental_ot` — `src/core/shared/constants.ts:23`) و «آموزش مجازی» یک *نحوه برگزاری* است که روی هر نوعی می‌نشیند (آموزش خانواده مجازی، مداخله فردی مجازی…). قاطی‌کردن این دو محور، شمارش «تعداد جلسات مجازی خودم» را به سوئیچ رشته‌ای تبدیل می‌کند — مسیر کثیف. پس:

- محور جدید: `appointments.modality ∈ { in_person, virtual }`.
- هر دو محور مستقل می‌مانند؛ کارت مجازی می‌تواند همزمان چیپ نوع جلسه داشته باشد.

### ۱.۲ تصمیم دوم: پیوند ارسال↔جلسه با ستون، نه جدول کمکی

دو گزینه بررسی شد:

| گزینه | هزینه | جمع‌بندی |
|---|---|---|
| **ستون `exercise_batches.appointment_id`** (انتخاب‌شده) | یک ALTER + یک INDEX | «بسته تکلیف» واحد ارسال است و به‌طبع 1:1 به یک جلسه می‌چسبد؛ جدول از 0039 همین الگو را با `batch_id` روی `exercise_assignments` دارد؛ دقیقاً همان الگوی تازه 0166 روی `game_sessions.appointment_id`. بدون `REFERENCES` — حذف نوبت نباید صدور/سابقه ارسال را بشکند. |
| جدول کمکی `virtual_session_sends` | CREATE TABLE + قواعد یکتایی + دو مسیر درج (پنل/بات) | برای رابطه 1:N منصفانه است؛ اینجا رابطه 1:1 است و جدول سوم فقط join و نگهداری اضافه می‌سازد. رد شد. |

بسته‌های ساخته‌شده از خود ربات (`assigned_via='bot'`) بدون جلسه می‌مانند (`appointment_id IS NULL`) و در آمار ردیف «بسته بدون جلسه» می‌شوند — نه گم‌شدن، نه ساختگی‌سازی عدد.

### ۱.۳ مهاجرت 0167 — فایل کامل

فایل `migrations/0167_virtual_ed.sql`:

```sql
-- 0167 — آموزش مجازی: نحوه برگزاری نوبت + پیوند بسته تکلیف به جلسه (طرح B «داده و گزارش‌محور») — فقط-افزودنی
-- ستون modality نحوه برگزاری است و با session_type (نوع جلسه — 0046) قاطی نمی‌شود؛ ردیف‌های کهن حضوری می‌مانند.
-- پیوند exercise_batches.appointment_id ستونِ صفر-تخریبِ نرم است (بدون REFERENCES — الگوی ستون‌های افزودنی 0146/0162/0166):
-- حذف نوبت یا بازیابی دسته کپی نباید سابقه ارسال تکلیف را بشکند؛ بسته‌های بات هم بی‌جلسه می‌مانند.
ALTER TABLE appointments ADD COLUMN modality TEXT NOT NULL DEFAULT 'in_person';
CREATE INDEX IF NOT EXISTS idx_appointments_modality ON appointments(modality, staff_id, start_at);

ALTER TABLE exercise_batches ADD COLUMN appointment_id TEXT;
CREATE INDEX IF NOT EXISTS idx_exercise_batches_appt ON exercise_batches(appointment_id);
```

نکات اجرایی:
- `NOT NULL DEFAULT 'in_person'` در SQLite/D1 مجاز است (پیش‌فرض ثابت) و درست‌ترین معنای ردیف‌های کهن را دارد؛ هیچ `UPDATE` انبوه لازم نیست.
- ایندکس `idx_appointments_modality` پرس‌وپرخواست آمار (فیلتر staff + بازه + modality) را پوشش می‌دهد؛ ایندکس سوم لازم نیست چون queryهای آمار همیشه `staff_id` دارند.
- پس از ساخت فایل: SHA-256 آن باید به `docs/migrations-manifest.json` (گیت CI `check-migrations-manifest`) و یک ردیف به `docs/MIGRATIONS.md` (گیت CI `check-migrations-doc`) اضافه شود — بدون این دو، دیپلوی قرمز می‌شود.
- پوشه‌های تست parity (`fresh-install-parity.test.ts`) به‌طور خودکار مهاجرت تازه را می‌بلعند.

### ۱.۴ تغییرات لایه‌های کد (فایل‌به‌فایل)

| فایل | تغییر دقیق |
|---|---|
| `src/core/shared/constants.ts` | افزودن `APPOINTMENT_MODALITIES = ['in_person','virtual'] as const`، نوع `AppointmentModality` و `MODALITY_LABELS = { in_person: 'حضوری', virtual: 'آموزش مجازی' }` (برچسب‌ها فقط اینجا، یک منبع). |
| `src/core/shared/types.ts` | `Appointment.modality: AppointmentModality` (خواندنی، هرگز null نمی‌آید)؛ `NewAppointmentInput.modality?: AppointmentModality \| null`. |
| `src/core/shared/schemas.ts` | (الف) `NewAppointmentSchema` (خط 128): `modality: z.enum(APPOINTMENT_MODALITIES).nullish()` — بعد از `session_type`. (ب) اسکیمای جدید `AppointmentModalityPatchSchema = z.object({ modality: z.enum(APPOINTMENT_MODALITIES), version: z.number().int().positive() })`. (ج) `CreateExerciseBatchSchema` (خط 1135): `appointment_id: UuidSchema.nullable().optional()`. |
| `src/domain/appointment-core/repository.ts` | `APPOINTMENT_COLS` (خط 57) += `modality`؛ `AppointmentRow` += `modality: string \| null`؛ در `rowToAppointment`: `modality: row.modality === 'virtual' ? 'virtual' : 'in_person'` — گارد null برای هر کوئری خام بیرونی. |
| `src/domain/appointment-core/service.ts` | `INSERT` خط 258 ستون `modality` و مقدار `input.modality === 'virtual' ? 'virtual' : 'in_person'`؛ آبجکت `appointment` خروجی همان مقدار؛ `changes` آدیت اضافه می‌شود. تابع جدید `changeModality(id, modality, version, actor)` — همان نظم `move/resize`: bump نسخه + آدیت `appointment.modality_changed` + بازگشت نوبت. |
| `src/domain/appointment-core/week-copy.ts` | دو ردیف SQL دقیق: `SELECT` خط 50 (`session_type, ... modality`) و `INSERT` خط 123 (ستون و مقدار `item.row.modality`) — کپی هفته مجازی‌ها را با همان modality تکرار می‌کند. **همچنین** در `undoCopyWeek` شرطِ بلاک‌شدن حذف، فلاگ چهارم می‌گیرد: `EXISTS (SELECT 1 FROM exercise_batches eb WHERE eb.appointment_id = a.id) AS has_ved_send` — نوبت مجازی‌ای که تکلیف برایش رفته، از برگردانی دسته محفوظ است (وگرنه پیوند نرم یتیم می‌شد). |
| `src/domain/appointment-core/routes.ts` | POST خط 41: `modality: body.modality ?? null` در input؛ endpoint جدید `PATCH /api/appointments/:id/modality` (فقط-مالک/مدیر/منشی؛ درمانگرِ غیرمالک 403 همان‌الگوی GET). |
| `src/domain/exercise-bank/…` | `createBatch` input += `appointmentId`؛ داخل تراکنش خط 1526 ستون `appointment_id` با اعتبارسنجی: نوبت موجود، `status='scheduled'`، `modality='virtual'`، و محدوده نقش (درمانگر فقط نوبت خودش — همان `assertAppointmentScope`)؛ `INSERT` خط 1526؛ آدیت خط 1554 `appointmentId` را ضمیمه می‌کند. `sendBatch` (خط 1640): آدیت `exercise.batch.sent` `appointmentId` را می‌نویسد. `listBatches` (خط 1573): `LEFT JOIN appointments ap ON ap.id = b.appointment_id` برای `appointment_date` و `appointment_modality`. |
| `src/domain/exercise-bank/routes.ts` | مسیر POST خط 402: `appointmentId: body.appointment_id ?? null`؛ مسیرهای جدید link/unlink و sends-of-appointment (قرارداد §۲). |
| `src/application/reports/…` | `getAdvancedReport` بخش `virtual_ed` اضافه می‌کند (کوئری جمعی per-staff در بازه)؛ `AdvancedReport` type += `virtual_ed: VirtualEdStaffRow[]`. گزارش دوره (`getReport`) دست‌نخورده — سبکِ additive. |
| `public/assets/js/dock.js` | **خواسته ۵ کارفرما:** حذف دو ردیف `{ hash: '#/screening', … }` (خط 14) و `{ hash: '#/settings', … }` (خط 18) از `MORE_ITEMS` — بدون شرط نقش اضافه، چون دک فقط برای درمانگر نصب می‌شود (`installDock` خط 239). مسیرها برای سایر نقش‌ها به قوت خود باقی‌اند. تست رفتاری تازه این دو حذف را قفل می‌کند. |

### ۱.۵ فرمول‌های شمارش (قرارداد دفاع‌پذیر آمار — پای چاپ هم می‌آید)

| سنجه | تعریف دقیق (منبع SQL) |
|---|---|
| «جلسات مجازی» | `COUNT(*) FROM appointments WHERE modality='virtual' AND status='scheduled' AND staff_id=… AND start_at∈[from,to]` |
| «بسته ارسالی» | `COUNT(*) FROM exercise_batches WHERE appointment_id∈جلسات مجازی بالا` |
| «تکلیف» | آیتم‌های بسته‌ها که `exercises.format NOT IN ('instruction','family')` |
| «درسنامه» | آیتم‌هایی که `exercises.format IN ('instruction','family')` — درسنامه همان کارت آموزشیِ موجود است، موجودیت جدید نمی‌سازیم |
| «بازگشتی» | آیتم‌هایی با حداقل یک ردیف در `exercise_submissions` (از مسیر بات 0024) |
| «نرخ بازگشت» | `بازگشتی ÷ تکلیف` (صفر تقسیم → «—») |

هر چهار سنجه در فوتر گزارش چاپی با همین واژگان تعریف می‌شوند تا گزارش سر جلسه حضرت مدیر «قابل دفاع» باشد: هر عدد را می‌شود با یک SELECT بازجویی کرد.

---

## ۲) قرارداد API

### ۲.۱ `POST /api/appointments` — توسعه‌یافته

ورودی (فیلد تازه فقط `modality`؛ بقیه به قوت خود):

```json
{
  "staff_id": "c1…", "start_at": "2026-12-06T12:30:00.000Z", "end_at": "2026-12-06T13:15:00.000Z",
  "modality": "virtual",
  "session_type": "family_ed",
  "students": [{ "student_id": "s1…" }],
  "note": "روز تعطیلی حضوری — جلسه مجازی خانواده"
}
```

خروجی 201:

```json
{ "data": { "id": "a1…", "modality": "virtual", "sessionType": "family_ed", "version": 1, "…": "…" },
  "warnings": [] }
```

خطاها: 400 `VALIDATION` (`modality` خارج enum) — بدون `modality` = `in_person` (سازگاری با کلاینت‌های کش‌شده و اکسل‌ایمپورت).

### ۲.۲ `PATCH /api/appointments/:id/modality` — جدید

ورودی:

```json
{ "modality": "virtual", "version": 3 }
```

خروجی 200: `{ "data": { "…appointment با version:4, modality:'virtual'…" } }`
خطاها: 404 نوبت · 403 درمانگرِ غیرمالک · 409 نسخه (همان پیام انسانی مسیر move).

### ۲.۳ `POST /api/students/:id/exercises/batches` — توسعه‌یافته

ورودی: `{ "exercise_ids": ["e1","e2"], "note": "روزی ۱۰ دقیقه", "appointment_id": "a1…" }`
خروجی 201: `{ "data": { "id": "b1…", "appointmentId": "a1…", "appointmentDate": "1405-09-15", "…": "…" } }`

اعتبارسنجی سرور: نوبت موجود + مجازی + scope نقش. پیوند به نوبت حضوری → 400 با پیام «پیوند تکلیف فقط به جلسه مجازی مجاز است».

### ۲.۴ `POST /api/exercises/batches/:id/link` و `…/unlink` — جدید (جبرانِ بسته‌های بات)

```json
// POST /api/exercises/batches/b9…/link
{ "appointment_id": "a1…" }   // → 200 { "data": { "linked": true, "appointmentId": "a1…" } }
// POST /api/exercises/batches/b9…/unlink
{}                             // → 200 { "data": { "linked": false } }
```

همان اعتبارسنجی §۲.۳؛ فقط سازنده بسته یا مدیر.

### ۲.۵ `GET /api/my/virtual-stats?from=1405-07-01&to=1405-07-30` — جدید (قلب طرح)

دسترسی: `requireRole('therapist','manager','supervisor')` — درمانگر اجباراً `staff_id=خودش`؛ مدیر/ناظر می‌توانند `staff_id` بدهند (وگرنه تجمیع مرکز).

خروجی 200:

```json
{
  "data": {
    "range": { "from": "1405-07-01", "to": "1405-07-30", "staffId": "c1…", "staffName": "مریم احمدی" },
    "sessions": { "virtual": 6, "in_person": 22, "virtual_students": 9, "virtual_cancelled": 1 },
    "by_type": [
      { "session_type": "family_ed", "label": "آموزش خانواده‌محور", "count": 4 },
      { "session_type": "individual", "label": "مداخله فردی", "count": 2 }
    ],
    "sends": { "batches_linked": 5, "items": 17, "homeworks": 14, "lesson_notes": 3,
               "submissions": 11, "response_rate": 0.647, "batches_unlinked": 1 },
    "per_session": [
      { "appointment_id": "a1…", "date": "1405-07-12", "start": "16:00", "end": "16:45",
        "session_type": "family_ed", "students": 2,
        "batches": 1, "items": 3, "homeworks": 2, "lesson_notes": 1, "submissions": 2 }
    ]
  }
}
```

تضمین‌ها: درمانگرِ دیگر (staff_id خارج از خودش) → 403؛ بازه غلط → 400 `ReportQuerySchema` موجود؛ پاسخ همیشه «شمارش‌شده واقعی» است — هیچ عددی سمت کلاینت جمع زده نمی‌شود.

### ۲.۶ `GET /api/appointments/:id/sends` — جدید (برای شیت جزئیات)

خروجی 200:

```json
{ "data": { "appointment_id": "a1…", "modality": "virtual",
  "batches": [ { "id": "b1…", "title": "تمرین‌های انتخابی (۲ تمرین)", "items": 3,
                 "sent_at": "2026-12-06T13:02:00Z", "sent_count": 1, "submissions": 2 } ],
  "totals": { "items": 3, "submissions": 2 } } }
```

نوبت حضوری هم پاسخ می‌دهد (تا شیت جزئیات یک کد داشته باشد) ولی دکمه «ارسال تکلیف این جلسه» فقط برای مجازی رندر می‌شود.

### ۲.۷ `GET /api/reports/advanced` — توسعه‌یافته (ردیف مدیر)

در پاسخ فعلی، آرایه تازه:

```json
"virtual_ed": [
  { "staff_id": "c1…", "full_name": "مریم احمدی", "virtual_sessions": 6,
    "batches": 5, "items": 17, "submissions": 11, "response_rate": 0.647 },
  { "staff_id": "c2…", "full_name": "سعید کریمی", "virtual_sessions": 0,
    "batches": 0, "items": 0, "submissions": 0, "response_rate": null }
]
```

دسترسی همان `manager/secretary/supervisor` فعلی (`reports/routes.ts:16`) — درمانگر همچنان روی `/api/reports*` 403 می‌گیرد و آمارش فقط از `/api/my/virtual-stats` می‌آید (تست رگرسیون دارد).

---

## ۳) UI — کلاس‌ها، برچسب‌ها، چاپ

همه چیز با توکن‌های موجود (`--radius`, `--sp-*`, `--fs-*`, `--info`, `--warn`, `--surface-*`): بدون گرادیان، بدون glow، بدون backdrop-filter؛ transition فقط `color`/`border` با `var(--fast)`؛ هدف لمسی ≥44px؛ کنتراست AA با `--text-1` روی tint؛ RTL با ویژگی‌های منطقی.

### ۳.۱ مودال ساخت نوبت (`openCreateModal` — appointments.js ~1219)

- فیلد تازه بعد از «نوع جلسه»: `{ name: 'modality', label: 'نحوه برگزاری', type: 'select', options: [{value:'in_person',label:'حضوری'},{value:'virtual',label:'آموزش مجازی'}], hint: 'جلسه مجازی برای روزهایی است که آموزش حضوری تعطیل است — تکلیف و درسنامه با ربات بله ارسال می‌شود' }`.
- payload خط 1284: `modality: values.modality || 'in_person'`.
- رفتار: با انتخاب «آموزش مجازی» چیپ‌های مدت دست‌نخورده می‌مانند و hint سطر بعدیِ select است (بدون بازچینی).

### ۳.۲ کارت تقویم مجازی (`apptOnGrid` — خط 745)

- کلاس کارت: `grid-appt grid-appt--virtual ${hueClass(...)}` — رنگ همکار حفظ می‌شود تا نسبت کارت-به-همکار نشکند؛ تمایزِ مجازی روی *شکل و سطح* است نه جای رنگ همکار:

```css
.grid-appt--virtual {
  background: color-mix(in srgb, var(--info) 12%, var(--surface-1));
  border: 1px dashed color-mix(in srgb, var(--info) 62%, transparent);
  border-inline-start: 3px solid color-mix(in srgb, var(--info) 70%, transparent);
}
.grid-appt--virtual .grid-appt__time { color: var(--text-1); }
```

- چیپ: `mod-chip mod-chip--virtual` با برچسب «مجازی» و آیکون دوربین (اگر `video` در ICONS نبود، یک path اضافه می‌شود؛ fallback `monitor`) — فقط در کارت‌های بلند (`tall`)، دقیقاً جایگاه چیپ نوع جلسه؛ روی کارت کوتاه یک نقطه `mod-dot` کنار ساعت. چیپ `aria-label="آموزش مجازی"`.
- `titleLines` یک سطر می‌گیرد: `نحوه برگزاری: آموزش مجازی (ربات بله)` — tooltip و aria-label از همین آرایه ساخته می‌شوند، پس a11y رایگان است.
- کارت حضوری هیچ تغییری نمی‌بیند (پیش‌فرض `modality='in_person'` سمت سرور می‌آید).
- شیت جزئیات: ردیف `info-list` تازه «نحوه برگزاری» (برچسب `MODALITY_LABELS`) + خط آمار کوچک `ved-mini` («تکلیف: ۲ · بازگشتی: ۱») از `GET …/sends` + دکمه `btn btn--soft btn--sm` «ارسال تکلیف این جلسه» فقط برای مجازی — همان `openExerciseSendModal` با `{ student, appointmentId }`.

### ۳.۳ ویرایش نوبت (`openEditModal` — خط 1654)

فیلد «نحوه برگزاری» با مقدار فعلی؛ در onSubmit اگر عوض شده: `PATCH /api/appointments/:id/modality` با `version` جاری (پیام «نوبت به آموزش مجازی تبدیل شد»). سناریوی کرونایی واقعی: منشی نوبت‌های هفته را کپی می‌کند و از همین مودال یک‌به‌یک مجازی می‌کند.

### ۳.۴ کارت آمار درمانگر («آمار من»)

داخل `#/reports` یک تب چهارم فقط برای نقش درمانگر: `tab` با متن «آموزش مجازی» (`data-mode='virtual'`) — تب‌های «گزارش دوره/تحلیل پیشرفته» برای درمانگر از رندر خارج می‌شوند (امروز همان‌ها 403 می‌دهند و کاربر را به صفحه خطا می‌کشند). محتوا:

- چهار KPI با همان سازنده `kpi()` موجود: «جلسات مجازی»، «بسته ارسالی»، «تکلیف ارسال‌شده»، «نرخ بازگشت خانواده» — کلاس ردیف `ved-kpis`.
- جدول per_session با سازنده `dataTable` موجود: ستون‌ها «تاریخ / ساعت / نوع جلسه / دانش‌آموزان / تکلیف / درسنامه / بازگشتی» — کلاس `ved-table`.
- حالت خالی: `emptyState` با متن «در این بازه جلسه آموزش مجازی نداشتید — از تقویم نوبت مجازی ثبت کنید».
- اگر `batches_unlinked > 0`: نوار هشدار `ved-gap` («۱ بسته تکلیف از بات بدون جلسه است — از پرونده دانش‌آموز پیوند بزنید») — عددهای گزارش را نمی‌بافد، فقط شفاف می‌کند.
- دکمه چاپ: `btn btn--soft` «گزارش چاپی پایان دوره» با `icon('print',16)`.

### ۳.۵ گزارش چاپی «پایان دوره»

- رندر سمت کلاینت از همان JSON §۲.۵ (بدون endpoint دوم — داده واحد است)، داخل ظرف مخفی `ved-print` که فقط در `@media print` نمایان می‌شود (الگوی چاپ موجود repo؛ توکن‌های `front-print-tokens`).
- اسکلت: سربرگ مرکز (نام از settings) + عنوان «گزارش دوره آموزش مجازی» + درمانگر + بازه جلالی (`formatJalaliNumeric`) + شماره گزارش `VED-<YYYYMMDD>-<HHmm>` + جدول `ved-print__table` (همان ستون‌های §۳.۴) + جمع‌سطر + فوترِ تعریف سنجه‌ها (§۱.۵) + سطر امضا «امضای درمانگر — امضای مدیر». برچسب دقیق فوتر: «تعریف سنجه‌ها: جلسه مجازی = نوبت ثبت‌شده با نحوه برگزاری «آموزش مجازی»؛ بسته ارسالی = تعداد بسته‌های تکلیفِ پیوندخورده به جلسات؛ بازگشتی = تکلیفی که خانواده عکس/فایل پاسخ فرستاده است.»
- دکمه چاپ فقط `window.print()` می‌زند؛ هیچ PDF-سرویس جدیدی اضافه نمی‌شود (برچسب گزارش رسمی قطعی، همین گزارش چاپی قابل بایگانی است).

### ۳.۶ گزارش مدیر (`#/reports` → «تحلیل پیشرفته»)

بخش جدید با عنوان «آموزش مجازی همکاران» — جدول `ved-adm-table`: «همکار / جلسات مجازی / بسته ارسالی / تکلیف / بازگشتی / نرخ بازگشت». ردیف همکارِ صفر هم می‌آید (شایعه «فلانی اصلاً مجازی کار نکرده» با داده جواب داده می‌شود، نه حدس). بدون لینک به پرونده‌ها (نام دانش‌آموز در نمای مدیر نمی‌آید — حریم داده).

---

## ۴) جریان ربات و ثبت وضعیت

### ۴.۱ فلوی کامل (روز تعطیلی حضوری، مثلاً دوره کرونا)

1. **ثبت:** درمانگر در تقویم «نوبت جدید» → «نحوه برگزاری: آموزش مجازی» → ثبت. کارت با خط‌چینِ آبیِ info روی گرید می‌نشیند.
2. **ارسال درسنامه/تکلیف:** کلیک روی کارت → شیت جزئیات → «ارسال تکلیف این جلسه» → مودال موجود `openExerciseSendModal` (درسنامه = کارت `instruction`/`family` از بانک تمرین؛ تکلیف = بقیه) → POST batches (با `appointment_id`) → POST send → `sendBatch` پیام `homework_assigned` را با همان صف notify به چت ولیّ در بله می‌فرستد و `sent_at/sent_count` به‌روز می‌شود.
3. **بازگشت خانواده:** عکس/فایل در چت → مسیر موجود `exercise-submission-bot` → `exercise_submissions` + وضعیت آیتم‌ها (`done/corrected`) — هیچ کد باتِ جدیدی لازم نیست؛ فقط پیوند داده از قبل ثبت شده.
4. **گزارش:** درمانگر هر وقت خواست از «آمار من» → تب «آموزش مجازی» → چاپ گزارش پایان دوره؛ مدیر از «تحلیل پیشرفته» ردیف همکاران را می‌بیند.

### ۴.۲ ثبت وضعیت (Audit — «چه‌کسی/چه‌زمانی» حسابداری شود)

| رویداد آدیت | کجا | تغییر |
|---|---|---|
| `appointment.create` | service.ts خط 269 | `changes.modality` |
| `appointment.modality_changed` | تابع جدید `changeModality` | `{ from, to }` |
| `exercise.batch.assigned` | service.ts خط 1554 | `appointmentId` |
| `exercise.batch.linked / unlinked` | مسیر link/unlink | `{ batchId, appointmentId }` |
| `exercise.batch.sent` | service.ts خط ~1712 | `appointmentId` |

بسته‌های ساخته‌شده از خود ربات (`assigned_via='bot'`) بدون جلسه می‌مانند و فقط با «پیوند از پنل» (§۲.۴) وارد آمار جلسه‌محور می‌شوند — تاریخچه بات پاک نمی‌شود، فقط پیوند اضافه می‌شود.

---

## ۵) نقشه تست

### ۵.۱ قراردادی/سرویس (vitest، دیتابیس تست موجود)

| فایل | پوشش |
|---|---|
| `src/domain/virtual-ed/__tests__/virtual-stats.test.ts` | سه نوبت مجازی + دو بسته (یک با درسنامه) + یک submission → اعداد §۲.۵ دقیقاً؛ صفرها و `response_rate=null`؛ بازه جلالی↔تهران‌رانج. |
| `src/application/__tests__/e2e-virtual-ed.test.ts` | فلوی کامل §۴: POST نوبت مجازی → POST batches با `appointment_id` → send (با `sendFn` ماک) → submission seed → GET my-virtual-stats → PATCH modality (409 با نسخه غلط) → link/unlink → آمار بعد از unlink کم می‌شود. |
| `src/application/__tests__/e2e-virtual-ed-rbac.test.ts` | درمانگر: `/api/my/virtual-stats` 200 و `staff_id` دیگری → 403؛ `/api/reports` همچنان 403 (رگرسیون e2e-auth:254)؛ منشی می‌تواند modality عوض کند؛ درمانگرِ غیرمالک 403. |
| `e2e-advanced-report` (توسعه) | `virtual_ed` per-staff با دو همکار (صفر و غیرصفر). |
| `week-copy` گولدن تازه | کپی هفته `modality` را حفظ می‌کند؛ `undoCopyWeek` نوبت مجازیِ دارای بسته را با `reasons.ved_send` بلاک می‌کند. |

### ۵.۲ رفتاری فرانت (`src/__tests__/front-*.test.ts` — توابع خالص، مطابق سبک موجود)

| فایل | پوشش |
|---|---|
| `front-dock-virtual-ed.test.ts` | `MORE_ITEMS` دیگر `#/screening` و `#/settings` ندارد؛ بقیه آیتم‌ها سر جایشان؛ رفتار long-press دست‌نخورده. |
| `front-appointments-virtual.test.ts` | تابع سازنده کلاس کارت: مجازی → `grid-appt--virtual` + `mod-chip--virtual` + aria-label «آموزش مجازی»؛ payload ساخت شامل `modality`؛ تغییر modality در مودال ویرایش PATCH می‌زند. |
| `front-virtual-stats-view.test.ts` | رندر KPI از JSON (فارسی‌سازی `fa()`)، حالت خالی، نوار `ved-gap`، اسکلت گزارش چاپی شامل سربرگ/جدول/فوتر تعریف سنجه/سطر امضا. |
| رگرسیون‌های موجود | `front-print-tokens`، `fresh-install-parity`، `check-migrations-doc/manifest` (CI) — هر سه باید سبز بمانند. |

### ۵.۳ گیت‌های no-slop (چک‌لیست ارزیابی UI قبل از مرج)

- [ ] radius فقط توکن (`--radius`) — چیپ/کارت/جدول
- [ ] بدون گرادیان/glow/backdrop-filter در کلاس‌های `ved-*` و `grid-appt--virtual` (خط‌چین به‌جای گرادیانِ تمایز)
- [ ] transition فقط `color`/`border` با `--fast` (الگوی `grid-appt` موجود)
- [ ] همه دکمه‌های جدید ≥44px در موبایل (مودال ارسال، دکمه چاپ)
- [ ] کنتراست متن روی tint آبی info ≥ AA (متن با `--text-1`)
- [ ] RTL: ستون‌ها با ویژگی‌های منطقی (`border-inline-start`)، جدول چاپ `dir="rtl"`

---

## ۶) جدول ریسک و برگشت‌پذیری

| # | ریسک | احتمال | اثر | پادزهر در همین طرح |
|---|---|---|---|---|
| ۱ | کلاینت‌های کش‌شده (JS قدیمی) بدون `modality` می‌فرستند | بالا | کم | سرور `in_person` پیش‌فرض می‌کند؛ اسکیما nullish است |
| ۲ | حذف نوبت مجازی → پیوند نرم یتیم | متوسط | کم | ستون بدون REFERENCES (عمداً)؛ آمار با LEFT JOIN تاب می‌آورد؛ `undoCopyWeek` با فلاگ `has_ved_send` بلاک می‌شود؛ آدیت سابقه را نگه می‌دارد |
| ۳ | `sent_count` تجمیعی است (یادآوری‌ها دوباره می‌شمارند) | قطعی | کم | سنجه‌های گزارش به «تعداد بسته/آیتم/بازگشتی» وصل‌اند نه sent_count؛ sent_count فقط اطلاعات نمایشی |
| ۴ | درسنامه مبهم می‌ماند (چه چیزی «درسنامه» است؟) | متوسط | متوسط | تعریف بسته به `format∈{instruction,family}` بانک تمرین — موجودیت جدید نمی‌سازیم؛ تعریف در فوتر گزارش چاپ می‌شود تا دفاع‌پذیر بماند |
| ۵ | دوره‌ای که therapist از بات مستقیم تکلیف می‌فرستد از آمار جلسه‌ای می‌افتد | متوسط | متوسط | ردیف شفاف «بسته بدون جلسه» + مسیر link از پنل؛ آمار کل بسته‌ها جداگانه می‌آید |
| ۶ | SQLite DROP COLUMN برای برگشت | متوسط | کم | سیاست repo فقط-افزودنی است؛ برگشت نرم: توقف نوشتن + ستون باقی (بی‌ضرر)؛ سند زیر |
| ۷ | تداخل ریسک منشی/درمانگر روی PATCH modality همزمان با move | کم | کم | همان قفل خوش‌بینانه version=…؛ 409 با پیام انسانی موجود |
| ۸ | بار آمار روی D1 | کم | کم | دو ایندکس تازه؛ کوئری‌ها به بازه + staff مقیدند؛ LIMIT مشابه گزارش‌های موجود |

**مهاجرت‌های معکوس‌پذیر (سند برگشت):**
- `0167` فقط `ADD COLUMN` + `CREATE INDEX` است — rollback رسمی این است: انتشارِ نسخه قبلی کد (سرور قدیمی ستون‌ها را نادیده می‌گیرد)، سپس در صورت اصرار: `DROP INDEX …; ALTER TABLE … DROP COLUMN …` (SQLite ≥3.35 — قابل اجرا روی D1؛ چون ستون `modality` پیش‌فرض دارد و `appointment_id` nullable است، هیچ ردیفی خراب نمی‌شود). هیچ داده‌ای بازنویسی نمی‌شود، پس برگشت بدون ازدست‌دادن سابقه است.
- فایل مهاجرت هرگز rename نمی‌شود (قاعده «⛔ تغییر نام ممنوع» در MIGRATIONS.md).

---

## ۷) خودارزیابی

**چه گرفتیم (نقشه خواسته‌ها):**

| خواسته کارفرما | پوشش |
|---|---|
| ۱) ثبت «نوبت آموزش مجازی» در تقویم | فیلد «نحوه برگزاری» در ساخت + مودال ویرایش + PATCH؛ کپی هفته هم مجازی را تکرار می‌کند |
| ۲) ربات ارسال تکلیف و درسنامه | همان مودال/بات موجود + پیوند صریح بسته↔جلسه؛ درسنامه = کارت instruction/family |
| ۳) آمار «جلسات مجازی خودم» — قابل اعتماد و چاپ | `/api/my/virtual-stats` (اولین مسیر مجاز درمانگر در گزارش‌ها) + گزارش چاپی با فوتر تعریف سنجه‌ها |
| ۴) کارت متمایز تقویم | `grid-appt--virtual` خط‌چین + چیپ «مجازی» — تمایز شکل/سطح، حفظ رنگ همکار |
| ۵) هاید «تنظیمات» و «سنجش روزانه» از دک | حذف دو ردیف `MORE_ITEMS` + تست قفل‌کننده |

**قوت‌ها:** قرارداد داده کامل (هر عدد → یک SELECT)؛ مهاجرت سه‌خطی فقط-افزودنی با برگشت سند‌شده؛ هیچ موجودیت بات جدید؛ سازگاری رو به عقب (پیش‌فرض در_person، کش JS قدیمی هم امن)؛ ردیف مدیر برای شفافیت مرکز؛ a11y با خط‌چینِ مستقل از رنگ.

**ضعف‌ها/بدهی صادقانه:**
1. «درسنامه» را از `format` تمرین استنتاج می‌کنیم — اگر کارفرما بعداً درسنامه را مستندِ جدا بخواهد، ستون/برچسب تازه لازم می‌شود (مسیر additive باز است).
2. گزارش چاپی سمت کلاینت رندر می‌شود؛ اگر «شماره گزارش امضاشده سرور» خواسته شد، باید به الگوی `report-export` (snapshot + hash) مهاجرت داد — فاز ۲.
3. آمار حالت «نوبت مجازی بدون هیچ ارسالی» را نشان می‌دهیم ولی در فاز ۱ یادآور خودکار نمی‌زنیم (نوار `ved-gap` فقط بسته‌های بی‌جلسه را هشدار می‌دهد).
4. حذف دو آیتم دک، دسترسی درمانگر به «سنجش روزانه» را از دک می‌بندد؛ اگر روزی خواسته معکوس شد، بازگشتش دو خط در `MORE_ITEMS` است — تست مربوطه هم ویرایش می‌شود.

**برآورد پیاده‌سازی:** مهاجرت + بک‌اند (virtual-ed service/routes + وصله‌ها) ~۱.۵ روز؛ فرانت (کارت/مودال/تب آمار/چاپ/دک) ~۱ روز؛ تست‌ها ~۱ روز. مرج پیشنهادی در دو PR: (۱) مهاجرت+بک‌اند+تست قراردادی، (۲) فرانت+تست رفتاری.
