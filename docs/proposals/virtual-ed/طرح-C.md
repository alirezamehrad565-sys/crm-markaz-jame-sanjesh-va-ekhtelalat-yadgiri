# طرح C — «آموزش مجازی» رقیب C: روز تعطیلی / عملیاتی

> **زاویه رقابتی:** دیگران «نوبت مجازی» را به‌عنوان یک نوع نوبت طراحی می‌کنند؛ ما «صبحِ بحران» را طراحی می‌کنیم. سناریوی مرجع کارفرما همان روزهای کروناست: درمانگر باید بتواند در چند دقیقه برنامهٔ یک روز/هفته را مجازی کند، خانواده‌ها را از طریق ربات بله مطلع و مسلح کند، و در پایان دوره عدد جلسات مجازی خودش را تحویل دهد. هر ویژگی این طرح فقط وقتی می‌ماند که در آن صبح معنا داشته باشد.

**وضعیت مخزن:** تمام ارجاعات زیر در مخزن فعلی تأیید شده‌اند (خواندنی، بدون تغییر کد):

| ادعا | محل تأیید |
| --- | --- |
| دک فقط برای درمانگر رندر می‌شود | `public/assets/js/dock.js:239` — `if (session.user?.role !== 'therapist') return;` |
| آیتم‌های «سنجش روزانه» و «تنظیمات» بدون فیلتر نقش | `dock.js:12-20` — `MORE_ITEMS`، ردیف‌های `#/screening` (۱۴) و `#/settings` (۱۸) |
| کارت نوبت روی گرید | `public/assets/js/views/appointments.js:745-815` — `apptOnGrid`، کلاس `grid-appt` + `hueClass`؛ چیپ نوع جلسه در کارت‌های بلند (۷۹۴) |
| فرم نوبت جدید و payload | `appointments.js:1219` `openCreateModal`؛ select نوع جلسه در ۱۲۶۳؛ payload در ۱۲۸۰-۱۲۸۷ (`session_type: values.session_type || null`) |
| شیت جزئیات و مسیر «ارسال تکلیف» | `appointments.js:1345` `openDetailModal`؛ دکمه «تکلیف» در کارت ارتباط (۶۲۳-۶۳۶)  `openExerciseSendModal` از `exercise-send.js` (۶۲۹-۶۳۰) |
| کپی هفته سمت سرور | `src/domain/appointment-core/week-copy.ts` — `copyWeek` با `dryRun`، `batch_id`، `undoCopyWeek` با گاردها (تاریخچه/رویداد/انتظار/ویرایش) |
| اسکیمای نوبت جدید | `src/core/shared/schemas.ts:128-149` — `NewAppointmentSchema` (`session_type` از `SESSION_TYPE_KEYS`) |
| انواع جلسه موجود | `src/core/shared/constants.ts:23` — `['individual','group','family_ed','teacher_ed','mental_ot']` — دو نوع «آموزش» هم‌اکنون وجود دارد |
| پیش‌گام مهاجرت ستون نوع جلسه | `migrations/0046_session_types_pathways.sql:1` — `ALTER TABLE appointments ADD COLUMN session_type TEXT;` |
| روت‌های نوبت | `src/domain/appointment-core/routes.ts:41-54` (POST)، `82-99` (patch/resize با version) |
| ارسال تکلیف با بات بله | `src/domain/exercise-bank/routes.ts:402` (POST batches) و `:431` (POST send)  `sendBaleDocument` در `:439` به `tapi.bale.ai` |
| محدودیت گزارش برای درمانگر | `src/application/reports/routes.ts:7` — `requireRole('manager','secretary','supervisor')`؛ ۴۰۳ درمانگر در `e2e-advanced-report.test.ts:26` |
| الگوی قالب پیام ربات | `src/core/notify/templates.ts:32+` — `STATIC_TEMPLATES` با شناسه‌های `bot_*`؛ `renderTemplate` در `:194`؛ فهرست شناسه‌ها در `src/core/shared/constants.ts:76` (`NOTIFICATION_TEMPLATES`)؛ `TemplateVars` در `src/core/shared/types.ts:138-150` |
| ارسال گروهی اعلان | `src/application/notify/enqueue-to-many.ts:15` — `enqueueToMany` (بازاستفاده برای پیام‌های روز مجازی) |
| توکن‌های CSS موجود | `public/assets/css/base.css` — `--radius:10px` (۱۰۱)، `--fast:140ms` (۱۱۰)، `--success:#267A54` / `--success-soft` (۶۹-۷۰)، `--warn` (۸۱)؛ کارت سنجش با tint در `views.css:277` |

---

## ۱. داستان روز تعطیلی (کرونا) — از اعلان تا گزارش پایان دوره

**شخصیت:** خانم رحیمی، کاردرمانگر، ۱۴ نوبتscheduled برای این هفته.
**محرک:** ساعت ۷:۳۰ صبح، مدیر در گروه همکاران اعلان می‌کند: «مرکز امروز به دلیل … تعطیل حضوری است؛ آموزش‌ها مجازی برگزار شود.» (همان اتفاق کرونا، در هر مقیاس: برف، آلودگی هوا، قرنطینه، تعمیرات اضطراری.)

### تایم‌لاین عملیاتی — همان صبح

| زمان | فعل قهرمان | ویژگی پشتیبان | سطح سیستم |
| --- | --- | --- | --- |
| ۰۷:۳۲ | پنل را باز می‌کند؛ تقویم هفته جاری | وضع موجود (`appointments.js`) | — |
| ۰۷:۳۴ | دکمه تولبار «تبدیل روز به مجازی» را می‌زند | جریان تبدیل گروهی (§۳.۴) | `POST /api/virtual-ed/convert` با `dry_run:true` |
| ۰۷:۳۵ | گام دوم: خلاصهٔ پیش‌نمایش — «۹ نوبت، ۱۱ دانش‌آموز، ۲ خانواده بدون اتصال ربات» را می‌بیند و «تأیید و تبدیل» می‌زند | تأیید دو مرحله‌ای (§۳.۴-ب) | همان endpoint با `dry_run:false` |
| ۰۷:۳۶ | تقویم: کارت‌های آن روز با حاشیهٔ نقطه‌چین و بج «مجازی»؛ سرستون روز نشانگر «روز مجازی» | کارت مجازی + نشانگر روز (§۳.۲، §۳.۳) | — |
| ۰۷:۳۸ | از شیت هر نوبت «ارسال درسنامه» می‌زند؛ از بانک تمرین بستهٔ درسنامه/تکلیف می‌سازد | مسیر موجود `exercise-send.js` + قالب جدید ربات (§۴) | `POST /api/students/:id/exercises/batches`  `POST /api/exercises/batches/:id/send` |
| ۰۷:۴۰ | خانواده‌ها در بله پیام اعلان و درسنامه را می‌گیرند؛ خانواده‌های بدون اتصال ربات در همان پیش‌نمایش دیده شده‌اند  تماس تلفنی | قالب `virtual_day_notice` (§۴.۲) | `enqueueToMany` |
| طول روز | جلسات مجازی برگزار و تکالیف ارسال می‌شود؛ در صورت اشتباه، «برگرداندن تبدیل» فقط نوبت‌های بستهٔ همان عملیات را برمی‌گرداند | undo بستهٔ تبدیل (§۳.۴-ج) | `POST /api/virtual-ed/convert/:batchId/undo` |
| پایان دوره | کارت «آمار آموزش مجازی»: تعداد جلسات مجازی خودش، دانش‌آموزان، درسنامه‌های ارسالی  چاپ برای گزارش اداری | آمار پایان دوره (§۵) | `GET /api/virtual-ed/stats` |

### قواعد داستان (هر ویژگی یک داستان روشن)

1. «من صبح بحران وقت ندارم»  تبدیل گروهی با پیش‌نمایش و تأیید دو مرحله‌ای، نه ویرایش تک‌تک.
2. «خانواده باید بداند چه بخواند»  درسنامه/تکلیف از ربات بله با متن آماده و ساختار ثابت.
3. «من نباید بلافاصله شلوغیِ رنگ و نشانگر گم کنم»  کارت مجازی فقط یک تفاوت: نقطه‌چین + یک بج؛ نشانگر روز فقط وقتی کل روز مجازی شده باشد.
4. «مدیر از من عدد می‌خواهد»  آمار شخصیِ جلسات مجازی با چاپ.

**پرهیز عمدی:** چت زندهٔ ویدئویی، حاضر/غایب مجازیِ جدید، سامانهٔ LMS — هیچ‌کدام در صبح بحران باید انجام‌نشده بمانند. حضور همان ستون‌های موجود `attendance` است و درسنامه همان بانک تمرین فعلی.

---

## ۲. مدل داده

### ۲.۱ مهاجرت `0167_virtual_delivery_mode.sql`

```sql
-- 0167_virtual_delivery_mode.sql
-- آموزش مجازی: نحوهٔ برگزاری مستقل از نوع جلسه + نشانهٔ دستهٔ تبدیل گروهی

ALTER TABLE appointments ADD COLUMN delivery_mode TEXT NOT NULL DEFAULT 'in_person';
ALTER TABLE appointments ADD COLUMN virtual_batch_id TEXT;

ALTER TABLE exercise_batches ADD COLUMN appointment_id TEXT;

CREATE INDEX IF NOT EXISTS idx_appointments_delivery
  ON appointments (delivery_mode, start_at);
CREATE INDEX IF NOT EXISTS idx_appointments_virtual_batch
  ON appointments (virtual_batch_id) WHERE virtual_batch_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_exercise_batches_appt
  ON exercise_batches (appointment_id) WHERE appointment_id IS NOT NULL;
```

**تصمیم‌های صریح (و دلیلشان):**

1. **ستون جدا از `session_type`** — «نوع جلسه» محتوای بالینی است (فردی/گروهی/آموزش خانواده/آموزش معلم) و «نحوهٔ برگزاری» بستر اجراست. ترکیب این دو در یک ستون، آمار پایان دوره را خراب می‌کند (منشی نمی‌تواند بین «آموزش خانوادهٔ حضوری» و «آموزش خانوادهٔ مجازی» تمایز بگذارد). پیش‌گامِ الگو همان `0046` است: ستون TEXT ساده + اعتبارسنجی در لایهٔ zod، بدون CHECK سخت در SQLite.
2. **`virtual_batch_id` جدا از `batch_id`** — `batch_id` مالِ کپی هفته است و `undoCopyWeek` روی آن گارد «نسخه=۱ و بدون تاریخچه» دارد؛ مخلوط‌کردن دو عملیاتِ برگردان‌پذیر، دو منبع خطا می‌سازد. هر تبدیل گروهی یک `virtual_batch_id` جدید (UUID) می‌گیرد و برگرداندن فقط همان دسته را لمس می‌کند.
3. **`exercise_batches.appointment_id`** — حلقهٔ «این درسنامه مالِ کدام جلسهٔ آموزشی است» را می‌بندد تا آمار پایان دوره بتواند «درسنامه‌های ارسالی» را گزارش کند؛ nullable است تا مسیر فعلی ارسال تکلیفِ مستقل از نوبت (دکمهٔ «تکلیف» در کارت ارتباط، `appointments.js:623-636`) بی‌تغییر بماند.
4. **مقدار پیش‌فرض `'in_person'`** — همهٔ رکوردهای موجود و مسیرهای فعلی (کپی هفته، درگ‌ اند دراپ، move/resize) بدون تغییر معنایی می‌مانند.

### ۲.۲ تغییرات zod (`src/core/shared/`)

```ts
// constants.ts
export const DELIVERY_MODES = ['in_person', 'virtual'] as const;

// schemas.ts — NewAppointmentSchema (:128)
delivery_mode: z.enum(DELIVERY_MODES).default('in_person')
// + refine جدید: جلسهٔ مجازی حداقل یک دانش‌آموز باید داشته باشد
//   (پیام مجازی بدون مخاطب بی‌معناست؛ همان قاعدهٔ فعلی «حداقل یک دانش‌آموز» سمت UI)
```

`UpdateAppointmentSchema`، `Move` و `Resize` دست‌نخورده می‌مانند — تبدیل نحوهٔ برگزاری زمان را لمس نمی‌کند و با version تداخل رقابتی ندارد؛ تغییر حالت از endpoint اختصاصی می‌گذرد و در audit ثبت می‌شود (`action: 'appointment.delivery_convert'`، `resourceType: 'appointment_batch'` — هم‌الگوی `appointment.copy_week` در `week-copy.ts:140-151`).

### ۲.۳ هم‌نشینی با کپی هفته (`week-copy.ts`)

دو وصلهٔ کوچک، هر دو ضروری برای سناریوی گروهی:

- **SELECT** (`week-copy.ts:50`): افزودن `delivery_mode` به فهرست ستون‌ها.
- **INSERT** (`week-copy.ts:123`): کپی همان `delivery_mode`؛ اما `virtual_batch_id` در نسخهٔ جدید **NULL** می‌شود — نشانهٔ دسته متعلق به عملیاتِ تبدیلِ منبع است نه نسخهٔ کپی.

نتیجه: اگر درمانگر هفتهٔ مجازی‌شده را به هفتهٔ بعد کپی کند، ماهیت مجازی نوبت‌ها حفظ می‌شود ولی «برگرداندن تبدیل» تصادفی هفتهٔ کپی‌شده را خراب نمی‌کند.

### ۲.۴ دامنهٔ جدید `src/domain/virtual-ed/`

سه فایل هم‌الگوی `appointment-core`:

| فایل | محتوا |
| --- | --- |
| `repository.ts` | کوئری‌های تبدیل/برگردان/آمار (`tehranDayRange` از `@core/shared` — همان الگوی `week-copy.ts:38`) |
| `service.ts` | `convertDay(input)` با `dryRun`، `undoConvert(batchId)`، `stats(from,to,staffId)` |
| `routes.ts` | روت‌های §۳.۴ و §۵.۱؛ ثبت در `src/application/api-routing/composition.ts` |

---

## ۳. UI — کلاس‌ها و برچسب‌های دقیق

همهٔ برچسب‌ها فارسی RTL؛ همهٔ اندازه‌ها از توکن‌های موجود (`--sp-*`، `--fs-*`، `--radius`)؛ هیچ گرادیان/glow/backdrop-filter؛ transition فقط روی `color`/`border-color` با `var(--fast)` (۱۴۰ms).

### ۳.۱ فیلد نحوهٔ برگزاری در «نوبت جدید»

در `openCreateModal` (`appointments.js:1259-1266`) بعد از فیلد `session_type`:

```js
{ name: 'delivery_mode', label: 'نحوهٔ برگزاری', type: 'select',
  options: [
    { value: 'in_person', label: 'حضوری' },
    { value: 'virtual',   label: 'مجازی (ربات بله)' }
  ],
  value: preset.deliveryMode ?? 'in_person',
  hint: 'جلسهٔ مجازی: درسنامه و تکلیف از طریق ربات بله برای خانواده ارسال می‌شود' },
```

و در payload (`:1280-1287`): `delivery_mode: values.delivery_mode || 'in_person'`. در `openEditModal` (`:1654`) فیلد اضافه نمی‌شود (ویرایش زمان است، نه ماهیت)؛ تغییر نحوهٔ برگزاریِ تکی از شیت جزئیات با یک سوییچ ساده انجام می‌شود (§۳.۵).

### ۳.۲ کارت مجازی روی گرید

در `apptOnGrid` (`appointments.js:780`) کلاس شرطی اضافه می‌شود: `a.deliveryMode === 'virtual' ? ' grid-appt--virtual' : ''`، و در کارت‌های بلند بعد از چیپ نوع جلسه (۷۹۴):

```js
tall && a.deliveryMode === 'virtual'
  ? el('span', { class: 'grid-appt__mode' }, 'مجازی')
  : null
```

CSS جدید در `public/assets/css/views.css` (کنار `.grid-appt--assess` در ۲۷۷):

```css
/* نوبت مجازی — تمایز فقط با خط‌چین + tint سبزِ موجود؛ نه glow نه گرادیان */
.grid-appt--virtual {
  background: color-mix(in srgb, var(--success) 12%, var(--surface-1));
  border: 1px dashed color-mix(in srgb, var(--success) 60%, transparent);
}
.grid-appt--virtual:hover {
  border-color: color-mix(in srgb, var(--success) 80%, transparent);
}
.grid-appt__mode {
  font-size: var(--fs-xs);
  color: var(--success);
  border: 1px solid color-mix(in srgb, var(--success) 45%, transparent);
  border-radius: var(--radius);
  padding: 0 var(--sp-1);
  align-self: flex-start;
}
```

نقطه‌چین از دور برندهٔ خوانایی است: در یک صفحهٔ شلوغِ رنگ‌بندی‌شده با `hueClass` درمانگرها، شکلِ حاشیه (نه رنگِ جدید) است که در نگاه اول «این یکی فرق دارد» را می‌رساند؛ tint سبز هم با زبان موجود سیستم (موفق/آماده) هم‌خوان است و با tint کهربایی «سنجش» تلاقی ندارد.

### ۳.۳ نشانگر «روز مجازی» در سرستون روز

در `buildDayColumn` (`appointments.js:654`)، وقتی همهٔ نوبت‌های scheduled آن `ymd` مجازی باشند (محاسبهٔ سمت کلاینت از دادهٔ موجود گرید):

```js
const scheduled = items.filter((a) => a.status !== 'cancelled');
const allVirtual = scheduled.length > 0 && scheduled.every((a) => a.deliveryMode === 'virtual');
allVirtual ? el('span', { class: 'grid-day__mode-badge', title: 'همهٔ نوبت‌های این روز مجازی است' }, 'روز مجازی') : null
```

```css
.grid-day__mode-badge {
  font-size: var(--fs-xs);
  color: var(--success);
  border-bottom: 1px dashed color-mix(in srgb, var(--success) 55%, transparent);
  padding-bottom: 2px;
}
```

یک نشانگر، یک شرط، صفر حالت میانی — اگر فقط بخشی از روز مجازی شده باشد، کارت‌های نقطه‌چین خودشان حرف می‌زنند و روز برچسب نمی‌گیرد.

### ۳.۴ جریان تبدیل گروهی — تأیید دو مرحله‌ای

دکمهٔ تولبار کنار «کپی از هفته قبل» (`appointments.js:383`):

```js
el('button', { class: 'btn btn--ghost btn--sm', onclick: openVirtualConvertModal },
  icon('send', 16), 'تبدیل روز به مجازی')
```

**گام ۱ — انتخاب روز:**
مودال «تبدیل نوبت‌ها به آموزش مجازی» با چک‌باکسِ روزهای هفتهٔ جاری (فقط روزهای امروز به بعد، با شمارِ نوبت‌های حضوریِ scheduled: «شنبه ۱۵ دی — ۹ نوبت») + اختیارِ «کل هفته».

**گام ۲ — تأیید:**
پاسخ `dry_run:true` خلاصه را می‌سازد:

```
۹ نوبت به آموزش مجازی تبدیل می‌شود.
۱۱ دانش‌آموز در این نوبت‌ها هستند.
۲ خانواده بدون اتصال به ربات بله‌اند — برای آن‌ها تماس تلفنی لازم است.
نوبت‌های گذشته و لغوشده تغییر نمی‌کنند.
```

دکمهٔ تأیید فقط بعد از نمایش این خلاصه فعال می‌شود: **«تأیید و تبدیل»**. برچسب دومرحله‌ای عمدی است؛ گام ۱ تصمیم‌گیری است، گام ۲ پذیرشِ پیامد با عددهای واقعی.

**ج — برگرداندن:**
همان الگوی «برگردان آخرین کپی» (`appointments.js:381`): چیپ «برگرداندن تبدیل» بعد از عملیات ظاهر می‌شود  `POST /api/virtual-ed/convert/:batchId/undo`. سرور فقط نوبت‌های `virtual_batch_id=X` که هنوز `status='scheduled'` و `delivery_mode='virtual'` و بدون تاریخچهٔ حضورند را برمی‌گرداند؛ بقیه در پاسخ با شمارش `blocked` گزارش می‌شوند (هم‌الگوی `undoCopyWeek`).

### ۳.۵ شیت جزئیات نوبت مجازی

در `openDetailModal` (`appointments.js:1345`) یک ردیف `row('نحوهٔ برگزاری', …)` با مقدار «مجازی — درسنامه از طریق ربات بله» و یک دکمهٔ **«ارسال درسنامه»** که همان `openExerciseSendModal` را برای همهٔ دانش‌آموزان نوبت باز می‌کند (`appointments.js:629` را بازاستفاده می‌کند) و `appointment_id` را به `POST /api/students/:id/exercises/batches` اضافه می‌کند تا حلقهٔ آمار بسته شود.

### ۳.۶ دک درمانگر — هاید دو آیکون

در `dock.js` از `MORE_ITEMS` (۱۲-۲۰) دو آیتم حذف می‌شوند:

```js
// حذف‌شده: { hash: '#/screening', label: 'سنجش روزانه', icon: 'checklist' }  (ردیف ۱۴)
// حذف‌شده: { hash: '#/settings',  label: 'تنظیمات',     icon: 'settings'  }  (ردیف ۱۸)
```

چون `installDock` فقط برای therapist اجرا می‌شود (`dock.js:239`)، همین حذفِ دو خط، «هاید در دک درمانگر» را کامل می‌کند؛ روت‌های `#/screening` و `#/settings` برای مدیر/منشی/ناظر (ناوبری بالای صفحه، بدون دک) دست‌نخورده می‌مانند و آدرس‌های مستقیم هم همچنان معتبرند.

### ۳.۷ گیت‌های no-slop — چک‌لیست این طرح

| گیت | وضعیت |
| --- | --- |
| radius توکن‌دار | بج و نشانگر همه با `var(--radius)` |
| بدون گرادیان/glow/backdrop-filter | فقط `color-mix` tint + `border-style: dashed` |
| transition فقط color/border، ۱۰۰-۲۰۰ms | `var(--fast)` = ۱۴۰ms روی `border-color` کارت |
| لمس ≥44px | هیچ کنترل جدیدی زیر ۴۴px نیست؛ دکمه‌ها `btn--sm` موجود روی ردیف‌های بلندتر |
| WCAG 2.2 AA | متن بج/نشانگر `--success` روی `--surface-1` (کنتراست ≥3:1 برای متن کوچک — قبل از ادغام با ابزار سنجیده می‌شود)؛ aria-label کارت مجازی: «نوبت مجازی — {زمان} — {درمانگر}» |
| RTL کامل | همهٔ رشته‌های جدید فارسی؛ بدون هیچ `dir` دستی؛ مقادیر عددی با `faDigits` موجود |

---

## ۴. جریان ربات — درسنامه و تکلیف از بله

### ۴.۱ دو قالب جدید در `src/core/notify/templates.ts`

شناسه‌ها به `NOTIFICATION_TEMPLATES` (`constants.ts:76`) و متن‌ها به `STATIC_TEMPLATES` با جای‌گذاری داینامیک هم‌الگوی `appointment_reminder` (`templates.ts:199`) اضافه می‌شوند. `TemplateVars` (`types.ts:138`) با پنج فیلد اختیاری گسترش می‌یابد: `guardianName`, `lessonBody`, `taskBody`, `deadlineLabel`, `modeLabel`.

### ۴.۲ متن کامل پیام‌ها (فارسی، نهایی)

**قالب ۱ — `virtual_day_notice` (اعلان تبدیل روز، ارسال گروهی هنگام تأیید تبدیل):**

```
 اطلاع‌رسانی جلسه

سلام {guardianName}،

جلسهٔ {studentName} در تاریخ {dateLabel} ساعت {timeLabel} به دلیل تعطیلی حضوری مرکز، به‌صورت مجازی برگزار می‌شود.

درسنامه و تکلیف این جلسه از طریق همین ربات برای شما ارسال می‌شود. برای دریافت درست پیام‌ها، همین گفتگو را قطع نکنید.

{clinicName}
```

**قالب ۲ — `virtual_lesson_sent` (درسنامه/تکلیف، هنگام ارسال بستهٔ تمرین از شیت نوبت):**

```
 درسنامه و تکلیف جلسهٔ مجازی

{studentName} — {dateLabel} ساعت {timeLabel}
درمانگر: {staffName}

 درسنامه:
{lessonBody}

 تکلیف این جلسه:
{taskBody}

 مهلت ارسال پاسخ: {deadlineLabel}

پاسخ تکلیف (متن، عکس یا فایل) را در همین گفتگو بفرستید تا درمانگر بررسی کند. اگر فایل ارسال نشد، چند بار تلاش کنید؛ در صورت تکرار با دفتر مرکز تماس بگیرید.

{clinicName}
```

### ۴.۳ مسیر ارسال — بدون endpoint جدید برای خودِ پیام

- درسنامه: مسیر موجود `openExerciseSendModal`  `POST /api/students/:id/exercises/batches` (`exercise-bank/routes.ts:402`)  `POST /api/exercises/batches/:id/send` (`:431`)  `sendBatch`  `sendBaleDocument` به بات بله. تنها افزودنی: `appointment_id` اختیاری در body ساخت بسته + جانمایی caption از قالب `virtual_lesson_sent`.
- اعلان روز مجازی: هنگام تأیید تبدیل، سرویس با `enqueueToMany` (`notify/enqueue-to-many.ts:15`) برای همهٔ خانواده‌های دارای `bot_links` معتبر صف می‌کند؛ خانواده‌های بدون اتصال در پاسخ تبدیل به‌عنوان `unlinked_guardians` برمی‌گردند و در گام ۲ دیده شده‌اند.
- تستِ قبل از انفجار: `POST /api/notify/test` الگوی موجود (`service.ts:303` — `renderTemplate('generic', …)`) برای پیش‌نمایش قالب‌های جدید بازاستفاده می‌شود.

---

## ۵. آمار پایان دوره

### ۵.۱ endpoint اختصاصی — نه `/api/reports`

`/api/reports` برای درمانگر ۴۰۳ است (`reports/routes.ts:7`، تست `e2e-advanced-report.test.ts:26`). پس آمار مجازی endpoint خودش را می‌گیرد:

```
GET /api/virtual-ed/stats?from=YYYY-MM-DD&to=YYYY-MM-DD[&staff_id=UUID]
```

- **therapist:** `staff_id` اجباری به خودش force می‌شود (الگوی `appointment-core/routes.ts:67-73`)؛ ۲۰۰ برای خودش، ۴۰۳ برای بقیه.
- **manager/supervisor:** هر `staff_id`؛ بدون پارامتر، تجمیع مرکز.

**پاسخ:**

```json
{
  "data": {
    "virtual_sessions": 14,
    "held_sessions": 11,
    "students_reached": 9,
    "lessons_sent": 11,
    "days_converted": 3,
    "by_session_type": [
      { "session_type": "family_ed", "count": 9 },
      { "session_type": "teacher_ed", "count": 5 }
    ],
    "staff_name": "خانم رحیمی",
    "range": { "from": "2025-12-21", "to": "2026-01-19" }
  }
}
```

معنای شمارنده‌ها: `virtual_sessions` = نوبت‌های `delivery_mode='virtual'` در بازه؛ `held_sessions` = همان‌ها با حداقل یک `attendance` از ('present','late')؛ `lessons_sent` = `exercise_batches` با `appointment_id` متصل در بازه؛ `days_converted` = تعداد `virtual_batch_id` متمایز.

### ۵.۲ کارت آمار و چاپ

کارت «آمار آموزش مجازی» (آیکون `trendingUp` هم‌خانوادهٔ «آمار من») با چهار KPI (`virtual_sessions`, `held_sessions`, `students_reached`, `lessons_sent`)، جدول `by_session_type`، و دکمهٔ **«چاپ»** (`window.print()` با ردیف `.print-only` و `@media print { … }` که فقط این کارت و سرصفحهٔ مرکز را چاپ می‌کند). محل: انتهای view تقویم در حالت لیست/گزارش هفته — نه یک مسیر جدید؛ صبح بحران و پایان دوره هر دو از همان صفحهٔ تقویم خدمت می‌گیرند.

---

## ۶. نقشه تست + جدول ریسک صادقانه

### ۶.۱ نقشه تست

| # | تست | فایل/محل | پوشش |
| --- | --- | --- | --- |
| T1 | واحد: اسکیما `delivery_mode` را می‌پذیرد؛ مقدار نامعتبر رد می‌شود؛ مجازیِ بدون دانش‌آموز خطا | تست کنار `schemas.ts` | §۲.۲ |
| T2 | واحد: `copyWeek` حالت مجازی را حفظ و `virtual_batch_id` را NULL می‌کند | تست کنار `week-copy.ts` | §۲.۳ |
| T3 | واحد: `convertDay` با `dry_run:true` هیچ ردیفی نمی‌نویسد؛ گذشته/لغوشده را حذف می‌کند؛ `virtual_batch_id` می‌گذارد | تست کنار `virtual-ed/service.ts` | §۳.۴ |
| T4 | واحد: `undoConvert` فقط دستهٔ خودش را برمی‌گرداند؛ نوبت دارای تاریخچه `blocked` می‌شود | همان | §۳.۴-ج |
| T5 | واحد: دو قالب `virtual_*` فارسی را با `faDigits` و جای‌گذاری کامل رندر می‌کنند؛ شناسهٔ ناشناس fallback | `notify/__tests__/templates.test.ts` الگو | §۴.۲ |
| T6 | e2e نقش‌ها: therapist روی stats خودش ۲۰۰، `staff_id` دیگران ۴۰۳؛ manager ۲۰۰ | الگوی `e2e-advanced-report.test.ts` | §۵.۱ |
| T7 | e2e: تبدیل روز  ردیف‌ها مجازی  پیام در صف notify برای خانوادهٔ متصل  undo همه را حضوری می‌کند | الگوی e2e موجود | §۳.۴، §۴.۳ |
| T8 | فرانت: کارت مجازی کلاس `grid-appt--virtual` و بج «مجازی»؛ نشانگر روز فقط با تبدیل کامل | تست ابزار DOM موجود `public/assets/js` | §۳.۲-۳.۳ |
| T9 | فرانت: دک درمانگر بدون «سنجش روزانه»/«تنظیمات»؛ ۵+۱ آیتم باقی | تست dock | §۳.۶ |
| T10 | e2e مرورگر (Playwright): مودال دو مرحله‌ای — دکمهٔ تأیید بدون پیش‌نمایش غیرفعال است | `e2e/` | §۳.۴ |

### ۶.۲ جدول ریسک — بدون تصفیه

| # | ریسک | احتمال | اثر | پالایش صادقانه |
| --- | --- | --- | --- | --- |
| R1 | خانوادهٔ بدون اتصال ربات پیام را نمی‌گیرد؛ صبح بحران فرض «همه متصل‌اند» غلط است | **بالا** | بالا | پیش‌نمایشِ گام ۲ شمار `unlinked_guardians` را اجباری نشان می‌دهد؛ ولی خودِ تماس تلفنی خارج از سیستم است — پوشش ۱۰۰٪ ادعا نمی‌کنیم |
| R2 | درمانگر روزانه از «سنجش روزانه»/«تنظیمات» دک استفاده می‌کند و حذف آیکون تجربه را خراب می‌کند | متوسط | متوسط | دو خط حذف قابل‌برگشت است؛ مسیرها برای نقش‌های دیگر باز می‌ماند؛ قبل از انتشار با یک درمانگر واقعی چک شود |
| R3 | تبدیل گروهی نیمه‌تمام بماند (خطای وسط تراکنش) | کم | بالا | کل تبدیل داخل یک `db.transaction` (الگوی `week-copy.ts:119`)؛ audit داخل همان تراکنش |
| R4 | `move/resize` موازی با تبدیل: تبدیل version را لمس نمی‌کند و می‌تواند روی نسخهٔ کهنه بنویسد | متوسط | کم | تبدیل فقط `delivery_mode`/`virtual_batch_id` را UPDATE می‌کند؛ ستون‌های زمان را نمی‌زند — تداخل معنایی ندارد؛ audit هر دو عملیات را جدا ثبت می‌کند |
| R5 | ارسال انبوه پیام به بله  rate limit بله / صف طولانی | متوسط | متوسط | `enqueueToMany` موجود صف و تلاش مجدد دارد؛ برای >۵۰ خانواده ارسال به‌تدریج؛ در پیاده‌سازی سقف آزمایشی بله سنجیده شود |
| R6 | معنای «حضور» در جلسهٔ مجازی مبهم می‌ماند (حاضر = ارسال تکلیف؟) | بالا | متوسط | در این عمداً **تعریف جدید نمی‌سازیم**: همان attendance دستی موجود؛ ریسک گزارشِ `held_sessions` کم‌ارزش‌تر شدن — در متن کارت شفاف نوشته می‌شود «بر پایهٔ ثبت حضور درمانگر» |
| R7 | stats روی بازهٔ بزرگ کند (کوئری روی appointments بدون ایندکس delivery) | کم | کم | ایندکس `idx_appointments_delivery` در ۰۱۶۷؛ بازهٔ پیش‌فرض UI «این ماه» |
| R8 | کپی هفتهٔ مجازی  هفتهٔ بعد هم بی‌سروصدا مجازی می‌شود و کاربر تعجب می‌کند | متوسط | کم | رفتار مستند (§۲.۳)؛ چیپ «مجازی» روی کارت‌ها خودش را نشان می‌دهد؛ در toast کپی هفته اگر مبدأ مجازی بوده جملهٔ «نوبت‌های مجازی با همان حالت کپی شدند» اضافه می‌شود |
| R9 | گستردگی دامنه: یک دامنهٔ جدید (`virtual-ed`) + مهاجرت + قالب ربات + UI — حجم واقعی بالاتر از «یک ویژگی» است | بالا | متوسط | برش صادقانهٔ MVP: §۳.۱-۳.۴ + §۴.۲ + §۵.۱؛ چاپ و نشانگر روز می‌توانند یک iteration عقب بیفتند بدون شکستن داستان |
| R10 | بج/نشانگر سبزِ `--success` با معنای «موفق/تکمیل» تداخل ذهنی دارد | متوسط | کم | اگر در بازبینی بصری تداخل تأیید شد، جایگزین آماده: tint `--accent` با خط‌چین — یک متغیر CSS تغییر می‌کند، نه ساختار |

---

## ۷. خودارزیابی

**پوشش خواستهٔ کارفرما (۴ بند):**

| خواسته | پوشش | جایی که اذعان می‌کنم ناقص است |
| --- | --- | --- |
| ۱) نوبت آموزش مجازی در تقویم با کارت متمایز | کامل — فیلد create + کارت نقطه‌چین + بج (§۳.۱-۳.۲) | ویرایشِ نحوهٔ برگزاری فقط از شیت جزئیات است، نه مودال edit (عمدی) |
| ۲) ربات ارسال تکلیف و درسنامه | کامل — بازاستفادهٔ مسیر تمرین + دو قالب با متن نهایی (§۴) | اتصالِ `appointment_id` به بسته، در مسیر «تکلیفِ مستقل» (کارت ارتباط) ثبت نمی‌شود و در آمار نمی‌آید |
| ۳) آمار جلسات مجازی همکار در پایان دوره | کامل — endpoint نقش‌دار + کارت + چاپ (§۵) | «پایان دوره» شیء داده‌ای ندارد؛ بازهٔ زمانی جایگزین دوره است — اگر کارفرما «دوره» را موجودیت می‌خواهد، فاز ۲ است |
| ۴) هاید دو آیکون دک درمانگر | کامل و کمینه — حذف دو ردیف `MORE_ITEMS` (§۳.۶) | — |

**امتیاز خودم (۱-۵):** پوشش سناریو ۵ · کم‌هزینه بودن ۴ (دامنهٔ جدید واقعاً چند فایل است) · صراحت مدل داده ۴ (R6 حضور مجازی حل‌نشده باقی می‌ماند) · ریسک UX شلوغی ۵ (هر نمایشگر یک شرط دارد) · صداقت ریسک ۵.

**اگر فقط یک چیز بتوانم ببرم:** تبدیل گروهی دو مرحله‌ای + کارت مجازی — این دو، صبح بحران را می‌خرند؛ بقیه صبر می‌کنند.
