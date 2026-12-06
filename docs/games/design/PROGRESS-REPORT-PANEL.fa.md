# مستند طراحی — پنل «گزارش پیشرفت» پرونده (progressBox)

موج ۱۹ · عامل طراحی: ۱-b (این مستند) → مجری: A3 · پایهٔ نسخه: ۱.۲۷.۱۴۱
مخزن: `/home/z/my-project/repo` · قرارداد موج: `agent-ctx/wave-19-spec.md` §۴ و §۵

**مرز مالکیت:** این مستند فقط «گزارش پیشرفت» (progressBox) را طراحی می‌کند. کارت «توصیه‌گر» (recBox) طرح خودش را در مستند عامل ۱-c دارد؛ اینجا فقط «قاب و قرارداد» بلوک «پیشنهاد برای جلسهٔ بعد» داخل پنل (§۵ این سند) تثبیت می‌شود تا A3 بدون اتخاذ تصمیم جدید کد بزند. این عامل هیچ کدی نمی‌نویسد.

**پرسش‌هایی که پنل باید در زیر ۳۰ ثانیه جواب بدهد** (مخاطب: درمانگرِ کودک اختلال یادگیری):
۱) آیا پیشرفت کرده؟ ۲) کدام حوزه؟ ۳) آیا هفته‌ها بی‌تمرین مانده؟ ۴) آیا ناتمام‌گذاشتن الگو دارد؟
و برای والدین/جلسهٔ کمیسیون چاپ‌شدنی باشد.

---

## ۱. جایگیری و آناتومی پنل

### ۱.۱ جایگیری در `renderSessionsSegment` (student-profile.js L513-533)

قرارداد §۵ موج: «دو کارت تازه بین arcadeBox و gamesBox». ترتیب دقیق فرزندانِ `card__body` کارت بزرگ «تمرین‌ها و بازی‌ها»:

```js
function renderSessionsSegment(box) {
  const sessBox = el('div', {});
  const exBox = el('div', {});
  const arcadeBox = el('div', {});
  const recBox = el('div', {});      // تازه — کارت توصیه‌گر (پرشدن از طرح ۱-c؛ renderRecBlock)
  const progressBox = el('div', {}); // تازه — کارت گزارش پیشرفت (renderProgressPanel)
  const gamesBox = el('div', {});
  box.replaceChildren(el('div', { style: { display: 'flex', flexDirection: 'column', gap: 'var(--sp-4)' } },
    sessBox,
    el('div', { class: 'card' },
      el('div', { class: 'card__head' }, el('div', { class: 'card__title' }, 'تمرین‌ها و بازی‌ها')),
      el('div', { class: 'card__body' },
        exBox,
        el('div', { class: 'rx-games-sep' }, icon('gamepad', 15), 'فعالیت‌های مستقل'),
        arcadeBox,
        recBox,                                    // ← کارت ۱ (توصیه‌گر)
        progressBox,                               // ← کارت ۲ (گزارش پیشرفت)
        el('div', { class: 'rx-games-sep' }, icon('gamepad', 15), 'بازی‌های درمانی این پرونده'),
        gamesBox)
      )));
  renderSessionsTab(sessBox);
  renderExercisesTabContent(exBox);
  renderArcadeTabContent(arcadeBox);
  renderProgressPanel(progressBox, id, { childName: `${student.firstName} ${student.lastName}`.trim() });
  renderGamesTabContent(gamesBox);
}
```

- ایمپورت تازه در سربرگ student-profile.js: `import { renderProgressPanel } from '../progress-panel.js';`
- امضای فراخوانی طبق قرارداد §۵: `renderProgressPanel(box, childId)` — آرگومان سوم `{ childName }` اختیاری است و فقط برای سرصفحهٔ نسخهٔ چاپی استفاده می‌شود؛ اگر داده نشد، خط نام در چاپ حذف می‌شود.
- هر دو تابع render خودشان داخل div، عنصر `section.card` می‌سازند؛ بنابراین در DOM دو کارت مستقل بین فهرست نتایج مستقل و جداکنندهٔ «بازی‌های درمانی» می‌نشینند: نتایج خام → تحلیل (توصیه + پیشرفت) → بازی‌های درمانی.

### ۱.۲ درخت DOM کامل پنل (کلاس‌های تازه همه با پیشوند `gmk-pr*`)

```html
<section class="card gmk-pr" role="region" aria-label="گزارش پیشرفت تمرین‌ها">
  <div class="card__head">
    <div class="card__title">گزارش پیشرفت</div>
    <span class="gmk-fact">۱۲ هفتهٔ اخیر</span>
    <button class="btn btn--soft btn--sm gmk-pr__print" type="button" aria-label="چاپ گزارش پیشرفت">
      icon('printer', 14) چاپ
    </button>
  </div>
  <div class="card__body gmk-pr__body">
    <p class="cell-sub gmk-pr__meta">تا ۱۴۰۴/۰۷/۱۲ · ۱۸ اجرا در ۳ بازی</p>

    <!-- بلوک ۱: جمله‌های روند -->
    <div class="gmk-pr__trend" aria-live="polite">
      <p class="gmk-pr__trend-line">در حافظهٔ مکان روند بهبود دیده می‌شود: دقت از ۶۲٪ به ۷۸٪ رسیده است. (بر پایهٔ دو اجرا)</p>
      <p class="gmk-pr__trend-line">در چراغ واکنش روند بهبود دیده می‌شود: میانگین واکنش از ۹۸۰ به ۸۲۰ میلی‌ثانیه کاهش یافته است.</p>
    </div>

    <!-- بلوک ۲: دوز -->
    <p class="gmk-pr__dose">دوز: ۴۲ دقیقهٔ تمرین در ۱۲ هفتهٔ اخیر · میانگین ۱٫۵ اجرا در هفته · آخرین اجرا ۱۴۰۴/۰۶/۲۱</p>

    <!-- بلوک ۳: پرچم‌ها -->
    <div class="gmk-pr__flags" role="list" aria-label="پرچم‌های هشدار پیشرفت">
      <span class="gmk-pr-flag gmk-pr-flag--warning" role="listitem">icon('clock', 13) ۲ هفته از آخرین تمرین گذشته است</span>
      <span class="gmk-pr-flag gmk-pr-flag--error" role="listitem">icon('alert', 13) دو اجرای آخر ناتمام مانده‌اند</span>
    </div>

    <!-- بلوک ۴: کارت هر بازی -->
    <div class="gmk-pr__games">
      <article class="gmk-pr-game">
        <header class="gmk-pr-game__head">
          <h3 class="gmk-pr-game__title">چراغ واکنش</h3>
          <span class="gmk-pr-game__count">۵ اجرا · ۴ کامل</span>
          <span class="gmk-pr-game__dir">کمتر بهتر</span>
          <span class="gmk-pr-delta gmk-pr-delta--up">بهبود ۱۶۰ میلی‌ثانیه</span>
        </header>
        <svg class="gmk-pr-game__spark" viewBox="0 0 120 28" preserveAspectRatio="none" role="img"
             aria-label="روند چراغ واکنش از ۱۴۰۴/۰۵/۱۰ تا ۱۴۰۴/۰۶/۲۱ — میانگین واکنش: ۹۸۰ به ۸۲۰ میلی‌ثانیه؛ بهبود ۱۶۰ میلی‌ثانیه" aria-hidden="false">
          <polyline aria-hidden="true" fill="none" stroke="var(--primary)" stroke-width="2"
                    stroke-linecap="round" stroke-linejoin="round" points="118,5 69.9,8.4 21.8,25"/>
          <circle aria-hidden="true" cx="21.8" cy="25" r="2.5" fill="var(--primary)"/>
        </svg>
        <table class="gmk-pr-game__table" aria-label="چراغ واکنش — اجراهای اخیر">
          <thead>
            <tr><th scope="col">تاریخ</th><th scope="col">مقدار اصلی</th><th scope="col">مدت</th><th scope="col">وضعیت</th></tr>
          </thead>
          <tbody>
            <tr><td>۱۴۰۴/۰۶/۲۱</td><td>۸۲۰ میلی‌ثانیه</td><td>۴ دقیقه</td><td><span class="badge badge--success">کامل</span></td></tr>
            <tr><td>۱۴۰۴/۰۶/۱۴</td><td>—</td><td>۱ دقیقه</td><td><span class="badge badge--warning">ناتمام</span></td></tr>
          </tbody>
        </table>
      </article>
      <!-- article.gmk-pr-game بعدی … -->
    </div>

    <!-- بلوک ۵: قاب «پیشنهاد برای جلسهٔ بعد» (§۵ این سند) -->
    <div class="gmk-pr__rec" data-slot="recommender"></div>
  </div>
</section>
```

قواعد ساخت:
- همهٔ اعداد و تاریخ‌ها با `fa()` و `formatJalaliNumeric` فارسی می‌شوند؛ **صفر کاراکتر رقم لاتین** در رندر نهایی.
- `<svg>` از `direction: ltr` CSS استفاده می‌کند (تنها برای جلوگیری از اثر جهت روی موقعیت‌یابی؛ مختصات‌ها صریح‌اند).
- چیدمان RTL: هیچ `direction` دستی روی متن‌ها نمی‌آید؛ جهت از سند می‌آید. مقدارهای عددی با واحد فارسی در متن RTL درست می‌نشینند.
- اسکلتون اولیه: `box.replaceChildren(skeletonState('list', 3))` سپس پس از واکشی رنگ نهایی.
- خطا در endpoint پیشرفت: `errorState(err, () => renderProgressPanel(box, childId, opts))` — الگوی games.js L722.

### ۱.۳ چینش افقی سرکارت بازی (RTL)

`gmk-pr-game__head` با flex-wrap: عنوان (راست) ← شمارش اجراها ← راهنمای جهت ← چیپ روند (با `margin-inline-start: auto` تا انتهای خط = سمت چپ در RTL). زیر 640px چیپ روند به خط بعد می‌رود (`margin-inline-start: 0`).

---

## ۲. پنج بلوک (ترتیب قرارداد §۵ موج)

ترتیب رندر ثابت است: **جمله‌های روند → دوز → پرچم‌ها → کارت هر بازی → پیشنهاد برای جلسهٔ بعد + سلب مسئولیت.**

### ۲.۱ بلوک ۱ — «روند کلی» (جمله‌های روند)

منطق: برای هر بازی که **دو اجرا یا بیشترِ «کامل با سنجهٔ اصلی معتبر»** دارد، `trendVerdict(series, primary)` یک حکم می‌سازد و یک جملهٔ فارسی چاپ می‌شود.

**نام‌گذاری دامنهٔ جمله:** اگر در یک گروه REHACOM فقط یک بازی دادهٔ روند دارد → عنوان گروه («حافظه»)؛ اگر دو بازی یا بیشتر در یک گروه روند دارند → عنوان بازی («حافظهٔ مکان»). عنوان گروه از `REHACOM_GROUP_BY_ID[gid].title` (rehacom.js) و عنوان بازی از `LEGACY_ARCADE_TITLES[slug]` سپس `ARCADE_GAMES[].titleFa` می‌آید.

**الگوهای جمله (دقیق، با placeholder):**

| # | جهت سنجه | حکم | الگوی جمله |
|---|---|---|---|
| ج۱ | `higher` | بهبود | `در {دامنه} روند بهبود دیده می‌شود: {سنجه} از {مقدار اول} به {مقدار آخر} رسیده است.` |
| ج۲ | `lower` | بهبود | `در {دامنه} روند بهبود دیده می‌شود: {سنجه} از {مقدار اول} به {مقدار آخر} کاهش یافته است.` |
| ج۳ | `higher` | افت | `در {دامنه} افت دیده می‌شود: {سنجه} از {مقدار اول} به {مقدار آخر} رسیده است.` |
| ج۴ | `lower` | افت | `در {دامنه} افت دیده می‌شود: {سنجه} از {مقدار اول} به {مقدار آخر} افزایش یافته است.` |
| ج۵ | هر | ثباتِ همهٔ بازی‌ها (وقتی هیچ ج۱ تا ج۴ تولید نشد) | `تغییر معناداری در سنجه‌های این بازه دیده نمی‌شود.` |

- پسوند اجباری وقتی جمله از دقیقاً دو اجرا ساخته شده: ` (بر پایهٔ دو اجرا)` — پیش از نقطهٔ پایانی نمی‌نشیند؛ بعد از جملهٔ کامل با فاصله: «… رسیده است. (بر پایهٔ دو اجرا)».
- قالب `{مقدار اول/آخر}`: برای سنجهٔ درصدی `۶۲٪`، برای میلی‌ثانیه فقط عدد `۹۸۰` (کلمهٔ واحد یک‌بار بعد از مقدار دوم می‌آید: «از ۹۸۰ به ۸۲۰ میلی‌ثانیه»)، برای تعداد/امتیاز فقط عدد.
- ترتیب جمله‌ها: همهٔ «بهبود»ها (نزولی بر اندازهٔ دلتای نسبی)، سپس همهٔ «افت»ها (نزولی)، سپس در صورت خالی‌بودن هر دو، جملهٔ ج۵. **سقف ۳ جمله**؛ مازاد حذف می‌شود (خوانش <۳۰ ثانیه).
- هر جمله یک `<p class="gmk-pr__trend-line">` مستقل.

مثال‌های کامل خروجی:
- «در حافظهٔ مکان روند بهبود دیده می‌شود: دقت از ۶۲٪ به ۷۸٪ رسیده است.»
- «در چراغ واکنش روند بهبود دیده می‌شود: میانگین واکنش از ۹۸۰ به ۸۲۰ میلی‌ثانیه کاهش یافته است. (بر پایهٔ دو اجرا)»
- «در مسیر پیوند افت دیده می‌شود: لمس نادرست از ۳ به ۷ افزایش یافته است.»
- «تغییر معناداری در سنجه‌های این بازه دیده نمی‌شود.»

### ۲.۲ بلوک ۲ — «دوز» (یک خط، دقیق)

خروجی `doseLineFa(report)` — قالب ثابت:

```
دوز: {M} دقیقهٔ تمرین در {W} هفتهٔ اخیر · میانگین {A} اجرا در هفته · آخرین اجرا {D}
```

- `{M}` = `fa(totals.minutes_total)`؛ اگر صفر بود، پارهٔ اول حذف و جمله با «دوز: {R} اجرا در …» آغاز می‌شود (`R = fa(totals.runs)`).
- `{W}` = `fa(report.weeks)` (پیش‌فرض ۱۲).
- `{A}` = میانگین هفتگی؛ اگر عدد صحیح `fa(n)`، وگرنه یک رقم اعشار با ممیز فارسی: الگوی `weeklyHoursLabel` در format.js — `text.replace('.', '٫')` سپس `fa()` → «۱٫۵ اجرا در هفته».
- `{D}` = `formatJalaliNumeric(tehranYmdOfIso(totals.last_run_at))` → «۱۴۰۴/۰۶/۲۱». (فاصلهٔ بلند از پرچم `long_gap` گزارش می‌آید؛ در خط دوز تکرار نمی‌شود.)
- این بلوک وقتی رندر می‌شود که `totals.runs > 0`؛ در حالت خالی (§۴) کل پنل یک جمله است.

### ۲.۳ بلوک ۳ — پرچم‌ها (چیپ‌ها با آیکن)

منبع رشته: **`flag.message_fa` از endpoint عیناً رندر می‌شود** (تک‌منبع؛ کلاینت متن نمی‌سازد). متن‌های ممکن §۴ موج: «۲ هفته از آخرین تمرین گذشته است» · «دو اجرای آخر ناتمام مانده‌اند» · «هنوز نتیجه‌ای برای این پرونده ثبت نشده است».

| kind | آیکن | کلاس رنگ | معنی برای درمانگر |
|---|---|---|---|
| `long_gap` | `clock` | `gmk-pr-flag--warning` | هفته‌ها بی‌تمرین |
| `abandoned_streak` | `alert` | `gmk-pr-flag--error` | الگوی ناتمام‌گذاشتن |
| `no_history` | `gamepad` | `gmk-pr-flag--neutral` | پروندهٔ بی‌سابقه (در عمل با حالت خالی §۴ هم‌پوشان است؛ کلاینت هرچه آمد رندر می‌کند) |
| نامعلوم | `bell` | `gmk-pr-flag--neutral` | دفاعی — آینده‌پذیر |

- چیپ‌ها با `role="list"` روی ظرف و `role="listitem"` روی هر چیپ؛ کلاینت تعداد پرچم را محدود نمی‌کند (سرویس حداکثر ۳ نوع دارد).
- پرچم `no_history` فقط وقتی رندر می‌شود که حالت خالیِ §۴ فعال نباشد (اگر `runs === 0` باشد کل پنل جملهٔ خالی است و پرچم‌ها رندر نمی‌شوند — از تکرار دو جملهٔ هم‌معنا پرهیز می‌شود).

### ۲.۴ بلوک ۴ — کارت هر بازی

فقط بازی‌هایی از `report.games[]` که `runs > 0` دارند؛ مرتب‌سازی بر `last_played_at` نزولی (null در انتها). عنوان‌های بازی‌های حذف‌شده با نقشهٔ میراث می‌آیند (`LEGACY_ARCADE_TITLES` سپس `ARCADE_GAMES` — قرارداد §۶ موج).

**آناتومی سرکارت:** `h3 عنوان` + `شمارش` («۵ اجرا · ۴ کامل» = `fa(runs) · fa(completed)`) + `راهنمای جهت` (`primary.direction`: lower → «کمتر بهتر»، higher → «بیشتر بهتر»؛ کلاس `gmk-pr-game__dir`، متن خفیف کوچک) + `چیپ روند`.

**چیپ روند (دلتا) — واژه‌ها و آستانه‌ها:**

- محاسبه روی «اجرای کامل دارای مقدار» با `trendVerdict(series, primary)`؛ حکم `up` همیشه یعنی **بهبود** فارغ از جهت سنجه (در سنجهٔ lower، کاهش = up).
- آستانه‌های معناداری (قرارداد ثابت §۵ موج — `TREND_THRESHOLDS`):
  - سنجهٔ نوع «میلی‌ثانیه» → اختلاف مطلق ≥ `25`
  - سنجهٔ نوع «درصد/نرخ» → اختلاف نسبی ≥ `0.05` یعنی `|آخر−اول| ÷ max(|اول|, 0.01) ≥ 0.05`؛ اگر `|اول| < 0.01` باشد معیار مطلق `≥ 0.05` جایگزین می‌شود (محافظ تقسیم بر صفر)
  - سنجهٔ نوع «تعداد/امتیاز» → اختلاف مطلق ≥ `0.5` (عملاً هر تغییر عدد صحیح ≥۱ معنادار است)
- متن چیپ: `up` → «بهبود {deltaFa}» · `down` → «افت {deltaFa}» · `flat` → «ثبات» (بدون دلتا).
- `{deltaFa}`: درصد → «۱۶ واحد درصد» · میلی‌ثانیه → «۱۶۰ میلی‌ثانیه» · تعداد → «۳ لمس» (واژهٔ واحد نقشهٔ `METRIC_UNIT_WORDS`) · امتیاز → «۴ امتیاز». قدرمطلق، ارقام فارسی.
- کلاس رنگ: `--up` = `success`، `--down` = `error`، `--flat` = خنثی (`surface-2`).
- دو اجرای معتبر یا کمتر → بدون چیپ؛ یک اجرا → بدون چیپ و بدون اسپارک‌لاین (نقطهٔ تکی، §۲.۴.۲).

**۲.۴.۱ جدول کوچک (۵ اجرای آخر):**

- ردیف‌ها: ۵ اجرای آخر `series` (تمام اجراها شامل ناتمام)، **تازه‌ترین در ردیف اول**.
- سرستون‌ها دقیقاً: `تاریخ` · `مقدار اصلی` · `مدت` · `وضعیت`
- رندر سلول‌ها:
  - **تاریخ** = `formatJalaliNumeric(tehranYmdOfIso(run.at))`
  - **مقدار اصلی** = `formatPrimaryFa(primary.key, run.metrics[key])` (جدول §۳)؛ اجرای ناتمام یا مقدار غایب/غیرعددی → «—»
  - **مدت** = `fa(max(1, Math.round(duration_ms / 60000))) + ' دقیقه'`؛ `duration_ms` غایب → «—»
  - **وضعیت** = `run.end_state === 'completed'` → `<span class="badge badge--success">کامل</span>`، `'abandoned'` → `<span class="badge badge--warning">ناتمام</span>`، دیگر مقادیر → همان واژهٔ خام با `badge--neutral`
- جدول با `aria-label="{عنوان بازی} — اجراهای اخیر"` و `th scope="col"`.

**۲.۴.۲ اسپارک‌لاین SVG (مشخصهٔ دقیق):**

| ویژگی | مقدار قطعی |
|---|---|
| viewBox | `0 0 120 28` |
| preserveAspectRatio | `none` (کشیدگی افقی با عرض کارت) |
| اندازهٔ CSS | `width:100%; height:28px` (موبایل 22px) |
| نقاط | خروجی `sparkPoints(series, primary)` نرمال ۰..۱۰۰ (زمان و مقدار)؛ فقط اجرای کامل دارای مقدار |
| نگاشت x | `x_svg = 118 − (x/100)×116` → **زمان راست‌به‌چپ: قدیمی‌ترین نقطه در راست، تازه‌ترین در چپ** — هم‌جهت با نوار میله‌ای روند فصل‌ها در chapterHeader پروفایل |
| نگاشت y | `y_svg = 25 − (y/100)×20` (حاشیهٔ ۳ تا ۵ پیکسلی بالا/پایین) |
| یکسان‌بودن مقادیر (min==max) | همهٔ نقاط `y = 50` → خط افقی وسط |
| خط | `<polyline fill="none" stroke="var(--primary)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">` |
| نقطهٔ پایان | `<circle r="2.5" fill="var(--primary)">` روی آخرین (چپ‌ترین) نقطه؛ نقطه‌های میانی ترسیم نمی‌شوند |
| یک اجرای معتبر | فقط یک `circle` در مرکز (`x_svg=118, y_svg=15`) بدون polyline |
| صفر اجرای معتبر | svg اصلاً رندر نمی‌شود |
| aria | `role="img"` + قالب aria-label دقیق: `روند {عنوان بازی} از {تاریخ اول} تا {تاریخ آخر} — {سنجه}: {مقدار اول} به {مقدار آخر}؛ {حکم}` — مثال: «روند چراغ واکنش از ۱۴۰۴/۰۵/۱۰ تا ۱۴۰۴/۰۶/۲۱ — میانگین واکنش: ۹۸۰ به ۸۲۰ میلی‌ثانیه؛ بهبود ۱۶۰ میلی‌ثانیه». `{حکم}` = خروجی `verdictFaOf` («بهبود ۱۶۰ میلی‌ثانیه» / «ثبات» / «افت ۳ لمس»). تک‌نقطه: «تنها اجرای {عنوان}: {مقدار} در {تاریخ}». فرزندان svg با `aria-hidden="true"`. |

**۲.۴.۳ بازی‌های بدون نقشهٔ سنجه (دفاعی):** نتایج قدیمیِ ۴ بازی حذف‌شده ممکن است در `games[]` بیایند ولی در نقشهٔ §۴ موج `primary` ندارند. چنین کارتی رندر می‌شود ولی: بدون راهنمای جهت، بدون چیپ روند، بدون اسپارک‌لاین، مقدار ستون «مقدار اصلی» همیشه «—» و جمله‌ای در «روند کلی» نمی‌سازد. عنوان از نقشهٔ میراث می‌آید.

---

## ۳. نمایش سنجهٔ اصلی هر بازی (نقشهٔ واحد فارسی)

قالب رندر ستون «مقدار اصلی» و مقدارهای داخل جمله‌ها از همین جدول می‌آید (`formatPrimaryFa`). گرد کردن: میلی‌ثانیه و امتیاز/تعداد عدد صحیح؛ نرخ‌ها `Math.round(v×100)`.

| اسلاگ | کلید سنجه | جهت | واحد فارسی | قالب رندر | مثال ورودی → رشتهٔ نهایی |
|---|---|---|---|---|---|
| `alertness-fa` (چراغ واکنش) | `srt_median_ms` | lower | میلی‌ثانیه | `{fa(v)} میلی‌ثانیه` | `1240` → «۱۲۴۰ میلی‌ثانیه» |
| `vigilance-fa` (نگهبان توجه) | `vg_inhib_rate` | higher | درصد | `{fa(round(v×100))}٪` | `0.83` → «۸۳٪» |
| `stop-signal-fa` (ترمز) | `ssrt_ms` | lower | میلی‌ثانیه | `{fa(round(v))} میلی‌ثانیه` | `340.6` → «۳۴۱ میلی‌ثانیه» (نامعتبر/null → «—») |
| `spatial-nback-fa` (حافظهٔ مکان) | `nb_accuracy` | higher | درصد | `{fa(round(v×100))}٪` | `0.62` → «۶۲٪» |
| `trail-fa` (مسیر پیوند) | `tr_wrong_taps` | lower | تعداد | `{fa(v)} لمس نادرست` | `5` → «۵ لمس نادرست» |
| `pursuit-rotor-fa` (دنبال‌رو) | `pr_on_target_mean` | higher | درصد | `{fa(round(v×100))}٪` | `0.71` → «۷۱٪» |
| `sd-*-fa` (۴۰ تمرین باشگاه) | `score_raw` | higher | امتیاز | `امتیاز {fa(v)}` | `1240` → «امتیاز ۱۲۴۰» |

- **واژه‌گذاری سنجه در جمله‌ها و aria** (هم‌واژه با arcade-lines.js — تک‌منبع لغت): `srt_median_ms` → «میانگین واکنش» · `vg_inhib_rate` → «مهار» · `ssrt_ms` → «زمان ایست» · `nb_accuracy` → «دقت» · `tr_wrong_taps` → «لمس نادرست» · `pr_on_target_mean` → «همراهی هدف» · `score_raw` → «امتیاز».
- **راهنمای جهت** («کمتر بهتر» / «بیشتر بهتر») یک برچسب خفیف کوچک (`gmk-pr-game__dir`) کنار شمارش اجراهاست — تا درمانگر بداند افتِ عدد در «میانگین واکنش» یعنی بهبود.
- تشخیص نوع واحد در کد با قاعدهٔ پسوند (بدون جدول ۴۶تایی): `/(_ms)$/ → 'ms'`؛ `/_rate$/ | /(^|_)accuracy$/ | /_on_target_mean$/ → 'pct'`؛ بقیه → `'count'`. این قاعده روی کلیدهای شناخته‌شدهٔ §۳ بسته است و کلید ناشناخته به‌صورت count با رندر `fa(v)` می‌افتد.

---

## ۴. حالت‌های خالی و کم‌داده (دقیقاً یک جمله برای هر حالت)

| حالت | شرط | جملهٔ قطعی |
|---|---|---|
| بی‌سابقه | `totals.runs === 0` | «هنوز نتیجه‌ای ثبت نشده است؛ اولین جلسه را از «حالت جلسه» اجرا کنید.» |
| تک‌اجرا | `runs ≥ 1` و هیچ بازی‌ای دو اجرای کامل معتبر ندارد و `completed ≥ 1` | «تنها یک اجرا ثبت شده است؛ پس از دومین اجرا، روند اینجا نشان داده می‌شود.» |
| دوارتر — دو اجرا | هر بازی دقیقاً دو اجرای معتبر | جملهٔ عادی §۲.۱ + پسوند « (بر پایهٔ دو اجرا)» — خط دوز و پرچم‌ها عادی رندر می‌شوند |
| فقط-ناتمام | `runs > 0` و `totals.completed === 0` | «تمام {fa(runs)} اجرای ثبت‌شده ناتمام مانده‌اند؛ ستون «وضعیت» جزئیات هر اجرا را نشان می‌دهد.» |
| همه‌ثبات | اجراهای کافی هست ولی هیچ ج۱ تا ج۴ تولید نشد | «تغییر معناداری در سنجه‌های این بازه دیده نمی‌شود.» |

قواعد حالت:
- در حالت «بی‌سابقه» پنل فقط سرکارت (عنوان، بدون چیپ هفته‌ها و بدون دکمهٔ چاپ) + یک `<p class="gmk-pr__trend-line">` با جملهٔ خالی رندر می‌کند؛ بلوک‌های دوز/پرچم/بازی‌ها و اسپارک رندر نمی‌شوند. قاب «پیشنهاد برای جلسهٔ بعد» (§۵) همچنان فعال می‌ماند — توصیه‌گر برای پروندهٔ بی‌سابقه دستور باندی می‌دهد (قرارداد §۴ موج).
- حالت «تک‌اجرا» بلوک دوز و کارت بازی (بدون چیپ روند، نقطهٔ تکی اسپارک، جدول با یک ردیف) دارد؛ فقط جملهٔ روندِ بهبودی ندارد و جملهٔ تک‌اجرا جای آن می‌نشیند.
- «فقط-ناتمام»: کارت‌های بازی با جدول رندر می‌شوند (ستون وضعیت، حکایتگر الگو)؛ هیچ چیپ روند و اسپارکی نیست و پرچم `abandoned_streak` اگر سرویس داده باشد بالای کارت‌ها دیده می‌شود.

---

## ۵. بلوک «پیشنهاد برای جلسهٔ بعد» — قاب و قرارداد (محتوای تعاملی: طرح ۱-c)

**جایگاه:** آخرین بلوک پنل پیشرفت، بعد از کارت بازی‌ها؛ جدا با خط چین (`border-top: 1px dashed var(--border)` روی `.gmk-pr__rec` — هم‌ریتم `gmk-card__actions`).

**قاب (این مستند تثبیت می‌کند):**

```html
<div class="gmk-pr__rec" data-slot="recommender">
  <div class="gmk-pr-rec__head">icon('target', 15) <b>پیشنهاد برای جلسهٔ بعد</b></div>
  <ul class="gmk-pr-rec__list">
    <li class="gmk-pr-rec__item"><span class="gmk-pr-rec__slot">گرم‌کردن</span> چراغ واکنش — <span class="cell-sub">{reason_fa}</span></li>
    <!-- ۱ تا ۴ آیتم session_recipe -->
  </ul>
  <button class="btn btn--primary btn--sm gmk-pr-rec__add" type="button">icon('send', 14) افزودن به جلسه</button>
  <p class="cell-sub gmk-pr-rec__disclaimer">{rec.disclaimer_fa}</p>
</div>
```

**قرارداد قطعی برای پیاده‌سازی (تکمیلیِ مستند ۱-c):**
- داده از endpoint دوم `GET /api/games/children/:childId/recommendations` می‌آید؛ `renderProgressPanel` **دو endpoint را موازی** می‌گیرد (`Promise.allSettled`) طبق §۵ موج و payload توصیه را به نقاش بلوک می‌دهد.
- امضای تابع بلوک در progress-panel.js: `renderRecBlock(slot, rec, ctx)` — `slot` همان `div.gmk-pr__rec`، `ctx = { childId, gameTitleOf }`. نقاشِ بلوک **fetch نمی‌کند**.
- برچسب اسلات‌ها: `warmup` → «گرم‌کردن» · `main` → «اصلی» · `closing` → «خاتمه»؛ `reason_fa` و `disclaimer_fa` عیناً از endpoint («پیشنهاد سامانه است؛ انتخاب نهایی با درمانگر.»).
- دکمهٔ «افزودن به جلسه»: الگوی games.js L233-236 — `sessionStorage.setItem('gmk_session_draft', JSON.stringify(rec.session_recipe.map(({slot, type, ref}) => ({ slot, type, ref }))))` و سپس `location.hash = '#/games?session=1'`. (سازگار با `takeDraft/prefillDraft` در session-mode.js L427-457.)
- شکست endpoint توصیه: داخل همان قاب فقط `<p class="cell-sub">پیشنهاد برای جلسهٔ بعد این بار در دسترس نیست.</p>` — بقیهٔ پنل سالم می‌ماند. `session_recipe` خالی → قاب کاملاً حذف (بدون سربرگ خالی).
- دکمه‌ها و تعاملات بیشترِ این بلوک (بازکردن جزئیات، تغییر آیتم) در حیطهٔ طرح ۱-c است؛ کلاس‌ها از پیشوند `gmk-pr-rec*` استفاده کنند.

---

## ۶. پشتیبانی چاپ

### ۶.۱ مسیر چاپ (تنها مسیر مجاز)

الگوی موجود پروفایل (`printSnapshot` در student-profile.js L779-797) عیناً بازمی‌شود: قاعدهٔ سراسری views.css L4501-4504 هنگام چاپ همه‌چیز را جز `#print-root` می‌پوشاند، پس نسخهٔ چاپی داخل `#print-root` ساخته می‌شود — تلاش برای «نگه‌داشتن پنل با Ctrl+P مستقیم» یعنی نقض قاعدهٔ سراسری با specificity بالا و شکنندگی؛ رد شد (تصمیم §۱۰).

```js
function printProgressPanel(sourceBody, meta) {
  let root = document.getElementById('print-root');
  if (!root) { root = el('div', { id: 'print-root' }); document.body.appendChild(root); }
  const clone = sourceBody.cloneNode(true);
  clone.querySelectorAll('.gmk-pr__print, .gmk-pr-rec__add').forEach((n) => n.remove());
  root.replaceChildren(
    el('div', { class: 'print-doc' },
      el('div', { class: 'print-doc__head' },
        el('div', { class: 'print-doc__title' }, 'گزارش پیشرفت'),
        el('div', {}, `${meta.childName ? meta.childName + ' — ' : ''}بازهٔ ${fa(meta.weeks)} هفتهٔ اخیر — تا ${formatJalaliNumeric(tehranYmdOfIso(meta.generatedAt))}`)),
      clone));
  document.body.classList.add('gmk-pr-print');
  const cleanup = () => { root.replaceChildren(); document.body.classList.remove('gmk-pr-print'); window.removeEventListener('afterprint', cleanup); };
  window.addEventListener('afterprint', cleanup);
  window.print();
}
```

### ۶.۲ قواعد CSS چاپ — دقیقاً این انتخابگرها، در انتهای views.css زیر بلوک `gmk-pr*`

```css
/* ---- چاپ گزارش پیشرفت (موج ۱۹) — محتوا در #print-root ساخته می‌شود (الگوی printSnapshot)؛
   قاعدهٔ سراسری «body > *:not(#print-root)» ناوبری/داک/سایدبار را می‌پوشاند. ---- */
@media print {
  .gmk-pr__print, .gmk-pr-rec__add { display: none !important; }
  .gmk-pr-print .dock, .gmk-pr-print .sidebar, .gmk-pr-print .sidebar-backdrop,
  .gmk-pr-print .topbar, .gmk-pr-print #menu-btn { display: none !important; }
  #print-root .gmk-pr-game { break-inside: avoid; border: 1px solid #D0CABB; background: none; }
  #print-root .gmk-pr-game__spark { width: 55%; height: 22px; }
  #print-root .gmk-pr__trend-line { font-size: 11pt; color: #171B20; }
  #print-root .gmk-pr__dose { background: none; border: 1px solid #D0CABB; color: #171B20; }
  #print-root .gmk-pr-flag, #print-root .gmk-pr-delta,
  #print-root .badge { background: none !important; color: #171B20 !important; border: 1px solid #968B76; }
  #print-root .gmk-pr-game__table { width: 100%; font-size: 10.5pt; border-collapse: collapse; }
  #print-root .gmk-pr-game__table th, #print-root .gmk-pr-game__table td { border: 1px solid #D0CABB; padding: 4px 6px; text-align: start; color: #171B20; }
}
```

- سلکتورهای `.gmk-pr-print .dock/.sidebar/.topbar` دفاعی‌اند (قاعدهٔ سراسری همان‌ها را می‌پوشاند) و کلاس بدنهٔ `gmk-pr-print` فقط در طول `window.print()` مسیر دکمه روی body است.
- اسپارک‌لاین در چاپ کوچک‌تر می‌شود تا عرض جدول حفظ شود؛ رنگ‌های soft روی کاغذ حذف و به قاب خاکستری `print-doc` تبدیل می‌شوند.

---

## ۷. ماژول خالص `public/assets/js/progress-lines.js` — API کامل

خالص: بدون DOM، بدون fetch، بدون ایمپورت rehacom (نام‌گذاری دامنه با پارامتر ctx می‌آید). الگوی گارد Node عین arcade-lines.js.

```js
/*
  progress-lines.js — متن‌ساز خالص «گزارش پیشرفت» (موج ۱۹)
  مصرف‌کننده: views/progress-panel.js. آستانه‌های روند قرارداد §۵ موج ۱۹ هستند — تغییر نکنید.
  قرارداد حکم: 'up' همیشه «بهبود» است (در سنجهٔ lower، کاهش عدد یعنی up) — جهت در خودِ تابع حل می‌شود.
*/
import { fa, formatJalaliNumeric, tehranYmdOfIso } from './format.js';

export const TREND_THRESHOLDS = { relPct: 0.05, msAbs: 25, numericAbs: 0.5 };

export const METRIC_LABELS = {
  srt_median_ms: 'میانگین واکنش', vg_inhib_rate: 'مهار', ssrt_ms: 'زمان ایست',
  nb_accuracy: 'دقت', tr_wrong_taps: 'لمس نادرست', pr_on_target_mean: 'همراهی هدف', score_raw: 'امتیاز'
};
const METRIC_UNIT_WORDS = { tr_wrong_taps: 'لمس', score_raw: 'امتیاز' };

/* نوع واحد از پسوند کلید — قاعدهٔ بسته روی کلیدهای §۴ موج */
export function metricUnitOf(key) {
  const k = String(key ?? '');
  if (/_ms$/.test(k)) return 'ms';
  if (/_rate$/.test(k) || /(^|_)accuracy$/.test(k) || /_on_target_mean$/.test(k)) return 'pct';
  return 'count';
}

export function metricLabelFa(key) { return METRIC_LABELS[key] ?? String(key ?? '—'); }

const faInt = (n) => fa(Math.round(n));

/* رندر مقدار اصلی با واحد فارسی — جدول §۳ سند طراحی؛ مقدار نامعتبر → '—' */
export function formatPrimaryFa(key, value) {
  if (typeof value !== 'number' || !Number.isFinite(value)) return '—';
  const unit = metricUnitOf(key);
  if (unit === 'ms') return `${faInt(value)} میلی‌ثانیه`;
  if (unit === 'pct') return `${faInt(value * 100)}٪`;
  const word = METRIC_UNIT_WORDS[key];
  if (key === 'tr_wrong_taps') return `${faInt(value)} لمس نادرست`;
  if (key === 'score_raw') return `امتیاز ${faInt(value)}`;
  return word ? `${faInt(value)} ${word}` : faInt(value);
}

/* مقدار سنجهٔ یک اجرا — فقط عدد متناهی معتبر؛ metrics می‌تواند شیء باشد */
export function primaryValueOf(run, key) {
  const v = run?.metrics?.[key];
  return (typeof v === 'number' && Number.isFinite(v)) ? v : null;
}

function validRunsOf(series, key) {
  return (Array.isArray(series) ? series : [])
    .filter((r) => r?.end_state === 'completed' && primaryValueOf(r, key) !== null)
    .sort((a, b) => String(a.at).localeCompare(String(b.at)));
}

/* حکم روند — خروجی {kind:'up'|'down'|'flat'|null, deltaFa}؛ <۲ نقطهٔ معتبر → kind:null */
export function trendVerdict(series, primary) {
  const key = primary?.key;
  const runs = validRunsOf(series, key);
  if (runs.length < 2) return { kind: null, deltaFa: null };
  const first = primaryValueOf(runs[0], key);
  const last = primaryValueOf(runs[runs.length - 1], key);
  const diff = last - first;
  const unit = metricUnitOf(key);
  let significant;
  if (unit === 'ms') significant = Math.abs(diff) >= TREND_THRESHOLDS.msAbs;
  else if (unit === 'pct') significant = Math.abs(first) < 0.01
    ? Math.abs(diff) >= TREND_THRESHOLDS.relPct
    : Math.abs(diff) / Math.abs(first) >= TREND_THRESHOLDS.relPct;
  else significant = Math.abs(diff) >= TREND_THRESHOLDS.numericAbs;
  if (!significant) return { kind: 'flat', deltaFa: 'ثبات' };
  const improved = primary?.direction === 'lower' ? diff < 0 : diff > 0;
  return { kind: improved ? 'up' : 'down', deltaFa: deltaFaOf(key, diff) };
}

function deltaFaOf(key, diff) {
  const abs = Math.abs(diff);
  const unit = metricUnitOf(key);
  if (unit === 'ms') return `${faInt(abs)} میلی‌ثانیه`;
  if (unit === 'pct') return `${faInt(abs * 100)} واحد درصد`;
  const word = METRIC_UNIT_WORDS[key];
  return word ? `${faInt(abs)} ${word}` : faInt(abs);
}

/* حکم به‌صورت عبارت فارسی — برای چیپ و aria-label */
export function verdictFaOf(verdict) {
  if (!verdict?.kind || verdict.kind === 'flat') return 'ثبات';
  return `${verdict.kind === 'up' ? 'بهبود' : 'افت'} ${verdict.deltaFa}`;
}

/* نقاط نرمال ۰..۱۰۰ برای SVG — فقط اجرای کامل دارای مقدار؛ قدیمی‌ترین x=0؛ یکسان‌بودن → y=50 */
export function sparkPoints(series, primary) {
  const runs = validRunsOf(series, primary?.key);
  const values = runs.map((r) => primaryValueOf(r, primary.key));
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min;
  return runs.map((r, i) => ({
    x: runs.length === 1 ? 0 : Math.round((i / (runs.length - 1)) * 100),
    y: span === 0 ? 50 : Math.round(((values[i] - min) / span) * 100)
  }));
}

/* خط دوز — §۲.۲ سند طراحی؛ runs===0 → null.
   ایمپورت سربرگ فایل: import { fa, formatJalaliNumeric, tehranYmdOfIso } from './format.js'; */
export function doseLineFa(report) {
  const t = report?.totals;
  if (!t || !(t.runs > 0)) return null;
  const weeks = report.weeks ?? 12;
  const avgRaw = t.runs_per_week_avg ?? 0;
  const avgText = Number.isInteger(avgRaw) ? fa(avgRaw) : fa(avgRaw.toFixed(1).replace('.', '٫'));
  const head = t.minutes_total > 0
    ? `دوز: ${fa(t.minutes_total)} دقیقهٔ تمرین در ${fa(weeks)} هفتهٔ اخیر`
    : `دوز: ${fa(t.runs)} اجرا در ${fa(weeks)} هفتهٔ اخیر`;
  const last = t.last_run_at ? formatJalaliNumeric(tehranYmdOfIso(t.last_run_at)) : '—';
  return `${head} · میانگین ${avgText} اجرا در هفته · آخرین اجرا ${last}`;
}

/* جمله‌های روند — §۲.۱ سند طراحی؛ خروجی حداکثر ۳ جمله + حالت‌های §۴ */
export function progressSummaryFa(report, ctx = {}) {
  /* ctx.scopeTitleOf(game) → نام دامنهٔ جمله (گروه یا عنوان بازی) — پیش‌فرض عنوان بازی.
     این تابع: (۱) بازی‌های دارای ≥۲ اجرای معتبر را با trendVerdict حکم می‌گیرد؛
     (۲) جملهٔ ج۱..ج۴ را با metricLabelFa و مقادیر قالب‌بندی‌شده می‌سازد؛
     (۳) دو اجرا → پسوند « (بر پایهٔ دو اجرا)»؛ (۴) مرتب‌سازی بهبودها (نزولی دلتای نسبی) سپس افت‌ها؛
     (۵) خالی → جملهٔ ثبات ج۵؛ (۶) سقف ۳ جمله؛ (۷) حالت‌های §۴ مقدم بر همه‌اند:
         runs===0 → جملهٔ خالی؛ تک‌اجرا → جملهٔ تک‌اجرا؛ completed===0 → جملهٔ فقط-ناتمام. */
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { TREND_THRESHOLDS, METRIC_LABELS, metricUnitOf, metricLabelFa, formatPrimaryFa,
    primaryValueOf, trendVerdict, verdictFaOf, sparkPoints, doseLineFa, progressSummaryFa };
}
```

**ماژول DOM — `public/assets/js/progress-panel.js`:**

```js
import { api } from '../api.js';
import { el, icon, skeletonState, errorState } from '../ui.js';
import { fa, formatJalaliNumeric, tehranYmdOfIso } from '../format.js';
import { trendVerdict, sparkPoints, doseLineFa, progressSummaryFa, formatPrimaryFa,
         verdictFaOf, metricLabelFa, metricUnitOf } from './progress-lines.js';

const PROGRESS_WEEKS = 12;

/* واکشی موازی دو endpoint (قرارداد §۵ موج) + رنگ‌آمیزی بلوک‌ها به ترتیب §۲ */
export async function renderProgressPanel(box, childId, opts = {}) { /* … */ }

/* قاب و نقاش «پیشنهاد برای جلسهٔ بعد» — پیاده‌سازی محتوای تعاملی با طرح ۱-c؛ fetch نمی‌کند */
export function renderRecBlock(slot, rec, ctx) { /* … */ }
```

جریان `renderProgressPanel`:
1. `box.replaceChildren(skeletonState('list', 3))`
2. `const [cat, prog, rec] = await Promise.allSettled([import('../rehacom.js'), api.get(`/api/games/children/${encodeURIComponent(childId)}/progress?weeks=12`), api.get(`/api/games/children/${encodeURIComponent(childId)}/recommendations`)])`
3. `prog` رد شده → `errorState(err, retry)` و خروج. `rec` رد شده → قاب §۵ با جملهٔ خطا. `cat` رد شده → عنوان = slug خام.
4. رنگ بلوک‌ها به ترتیب §۲؛ در پایان `renderRecBlock(slot, rec.value?.data ?? rec.value, { childId, gameTitleOf })`.

---

## ۸. فهرست پین‌های تست (رشته‌ها دقیق)

### ۸.۱ فایل تازهٔ `src/__tests__/front-progress-lines.test.ts` (الگوی قرائت ESM مثل تست‌های arcade-lines)

**ثابت‌ها و نوع واحد:**
- `TREND_THRESHOLDS` تساوی کامل `{ relPct: 0.05, msAbs: 25, numericAbs: 0.5 }`
- `metricUnitOf('srt_median_ms') === 'ms'` · `('ssrt_ms') === 'ms'` · `('vg_inhib_rate') === 'pct'` · `('nb_accuracy') === 'pct'` · `('pr_on_target_mean') === 'pct'` · `('tr_wrong_taps') === 'count'` · `('score_raw') === 'count'`

**رندر مقدار اصلی (§۳):**
- `formatPrimaryFa('srt_median_ms', 1240) === '۱۲۴۰ میلی‌ثانیه'`
- `formatPrimaryFa('vg_inhib_rate', 0.83) === '۸۳٪'`
- `formatPrimaryFa('ssrt_ms', 340.6) === '۳۴۱ میلی‌ثانیه'`
- `formatPrimaryFa('nb_accuracy', 0.624) === '۶۲٪'`
- `formatPrimaryFa('tr_wrong_taps', 5) === '۵ لمس نادرست'`
- `formatPrimaryFa('pr_on_target_mean', 0.712) === '۷۱٪'`
- `formatPrimaryFa('score_raw', 1240) === 'امتیاز ۱۲۴۰'`
- `formatPrimaryFa('srt_median_ms', null) === '—'` · `formatPrimaryFa('score_raw', NaN) === '—'`

**حکم روند و آستانه‌ها:**
- higher/درصد: سری `[{metrics:{nb_accuracy:0.62}},{metrics:{nb_accuracy:0.78}}]` → `{kind:'up', deltaFa:'۱۶ واحد درصد'}`
- lower/میلی‌ثانیه: `srt_median_ms: 980 → 820` → `{kind:'up', deltaFa:'۱۶۰ میلی‌ثانیه'}`
- مرز ms: `800 → 824.9` → flat؛ `800 → 825` → up
- مرز نسبی: `0.60 → 0.63` (دقیقاً ۵٪ نسبی) → up؛ `0.83 → 0.84` → flat با `verdictFaOf === 'ثبات'`
- count/lower: `tr_wrong_taps: 2 → 5` → `{kind:'down', deltaFa:'۳'}`؛ `5 → 2` → `{kind:'up', deltaFa:'۳'}`
- امتیاز: `score_raw: 1240 → 1244` → `{kind:'up', deltaFa:'۴ امتیاز'}`؛ `1240 → 1240` → flat
- ردیف `end_state:'abandoned'` و مقدار null در میانهٔ سری → در حکم و اسپارک نادیده گرفته می‌شوند
- یک نقطهٔ معتبر → `{kind:null, deltaFa:null}`؛ سری خالی/نامعبر → همان
- `verdictFaOf({kind:'up', deltaFa:'۱۶۰ میلی‌ثانیه'}) === 'بهبود ۱۶۰ میلی‌ثانیه'` · `verdictFaOf({kind:'down', deltaFa:'۳ لمس'}) === 'افت ۳ لمس'`

**اسپارک:**
- `sparkPoints` فقط نقاط کامل معتبر، `x` صعودی از ۰، `y` در ۰..۱۰۰؛ min==max → همه `y===50`؛ تک‌نقطه → `[{x:0, y:50}]`

**دوز:**
- fixture با `minutes_total:42, weeks:12, runs_per_week_avg:1.5, last_run_at:'2025-09-12T10:30:00.000Z'` → `'دوز: ۴۲ دقیقهٔ تمرین در ۱۲ هفتهٔ اخیر · میانگین ۱٫۵ اجرا در هفته · آخرین اجرا ۱۴۰۴/۰۶/۲۱'`
- `runs_per_week_avg: 2` → «میانگین ۲ اجرا در هفته» · `minutes_total: 0, runs: 9` → شروع با «دوز: ۹ اجرا در ۱۲ هفتهٔ اخیر» · `totals.runs === 0` → `null`

**جمله‌ها (§۲.۱ و §۴):**
- `runs === 0` → آرایه‌تکی `['هنوز نتیجه‌ای ثبت نشده است؛ اولین جلسه را از «حالت جلسه» اجرا کنید.']`
- تک‌اجرا → `['تنها یک اجرا ثبت شده است؛ پس از دومین اجرا، روند اینجا نشان داده می‌شود.']`
- دو اجرا → جملهٔ روند به‌پایان با `' (بر پایهٔ دو اجرا)'`
- فقط-ناتمام با `runs: 3` → `'تمام ۳ اجرای ثبت‌شده ناتمام مانده‌اند؛ ستون «وضعیت» جزئیات هر اجرا را نشان می‌دهد.'`
- همه‌ثبات → `'تغییر معناداری در سنجه‌های این بازه دیده نمی‌شود.'`
- scope: یک بازی رونددار در گروه «حافظه» → جمله با «در حافظه …»؛ دو بازی رونددار هم‌گروه → «در حافظهٔ مکان …» و «در دنبال‌رو …»
- سقف: چهار بازی رونددار → طول خروجی ≤ ۳

### ۸.۲ فایل تازهٔ `src/__tests__/front-progress-panel.test.ts` (افزونه‌های student-profile همین‌جا پین می‌شوند)

- `renderSessionsSegment`: وجود دو کارت تازه پس از arcadeBox و پیش از جداکنندهٔ «بازی‌های درمانی این پرونده»؛ کارت پیشرفت `section.card.gmk-pr` با `aria-label="گزارش پیشرفت تمرین‌ها"`؛ سرکارت شامل «گزارش پیشرفت» و چیپ `۱۲ هفتهٔ اخیر` و دکمهٔ «چاپ».
- سرستون‌های جدول دقیقاً `['تاریخ','مقدار اصلی','مدت','وضعیت']`؛ سلول وضعیت فقط `کامل` (badge--success) یا `ناتمام` (badge--warning)؛ سلول مقدار با fixture: `۸۲۰ میلی‌ثانیه` / `۸۳٪` / `امتیاز ۱۲۴۰`؛ ناتمام → مقدار «—».
- راهنمای جهت فقط دو رشته: `کمتر بهتر` / `بیشتر بهتر`.
- چیپ روند فقط سه شکل: «بهبود …» / «ثبات» / «افت …»؛ کلاس‌های `gmk-pr-delta--up|down|flat`.
- aria-label اسپارک با قالب §۲.۴.۲ (یک مثال کامل پین شود) + `role="img"`.
- پرچم‌ها: متن چیپ = عین `message_fa` fixture؛ آیکن‌های clock/alert/gamepad؛ کلاس‌های warning/error/neutral؛ `role="list"` و `listitem`.
- خط دوز با رشتهٔ دقیق §۸.۱ در DOM.
- حالت خالی (fixture بدون اجرا): پنل فقط جملهٔ خالی؛ بدون `.gmk-pr-flag` و `.gmk-pr-game` و بدون دکمهٔ چاپ؛ قاب توصیه‌گر باقی است.
- واکشی موازی: هر دو فراخوانی api.get قبل از رنگ‌آمیزی؛ weeks=12 در URL progress.
- چاپ: کلیک «چاپ» → `#print-root` حاوی `.print-doc` با عنوان «گزارش پیشرفت»؛ گره‌های `.gmk-pr__print` و `.gmk-pr-rec__add` در کلون نیستند؛ پس از رویداد `afterprint` ریشه خالی و کلاس `gmk-pr-print` از body برداشته می‌شود.
- افزودن به جلسه (قرارداد §۵): کلیک دکمهٔ «افزودن به جلسه» → `sessionStorage['gmk_session_draft']` آرایهٔ `{slot,type,ref}` و `location.hash === '#/games?session=1'`.
- شکست endpoint توصیه → جملهٔ «پیشنهاد برای جلسهٔ بعد این بار در دسترس نیست.» و بقیهٔ پنل سالم.

---

## ۹. دسترسی‌پذیری

- **لندمارک:** `section` با `role="region"` و `aria-label="گزارش پیشرفت تمرین‌ها"` — پرش سریع SR به پنل.
- **aria-live:** فقط ظرف `.gmk-pr__trend` با `aria-live="polite"` — پس از واکشی، جمله‌های روند یک‌بار اعلام می‌شوند (مهم‌ترین پاسخ «آیا پیشرفت کرده؟»). پرچم‌ها **عمداً بدون aria-live** می‌مانند: دو ناحیهٔ زنده، اعلام دوبله می‌سازد؛ پرچم‌ها با `role="list"` قابل مرورند و محتوایشان در اولین بار توسط خوانندهٔ صفحه در ترتیب DOM شنیده می‌شود. پنل هیچ polling یا رندر تکراری ندارد؛ ریسک اعلام اضافی صفر است.
- **اسپارک‌لاین:** `role="img"` + aria-label گویا با مقدار اول/آخر و حکم (قالب §۲.۴.۲) — تصویر روند برای SR قابل جایگزینی با جمله است. فرزندان svg با `aria-hidden="true"`.
- **جدول‌ها:** `th scope="col"` + `aria-label` روی هر جدول؛ ترتیب ستون‌ها در DOM = ترتیب خوانش.
- **معناداری رنگ:** چیپ روند و پرچم هر دو متن صریح دارند (بهبود/افت/ثبات؛ متن پیام پرچم) — رنگ فقط تقویت است. توکن‌های soft/strong اپ (--success/--error/--warn روی soft پس‌زمینه) همان ترکیب آزمودهٔ `gmk-sd-tier` هستند.
- **ترتیب فوکوس:** فقط دکمهٔ «چاپ» و دکمهٔ «افزودن به جلسه» (قاب §۵) قابل فوکوس‌اند؛ ترتیب DOM = ترتیب بصری (RTL طبیعی). حلقهٔ فوکوس از `:focus-visible` سراسری اپ می‌آید.
- **حرکت:** بدون انیمیشن و بدون transition تازه — با `prefers-reduced-motion` سازگار به‌صورت پیش‌فرض.
- **چاپ:** متن چاپی به `#171B20` قفل می‌شود (خوانایی کاغذی، §۶).
- هدف لمسی دکمه‌ها از کلاس‌های `btn--sm` اپ (min-height 44px) می‌آید.

---

## ۱۰. تصمیم‌های صریح و ردشده‌ها (برای جلوگیری از اتخاذ تصمیم مجدد توسط A3)

1. **weeks ثابت ۱۲** — انتخابگر بازهٔ زمانی به این موج نمی‌آید (قرارداد payload ثابت است؛ URL با `?weeks=12`). اگر موج بعد خواست، فقط `PROGRESS_WEEKS` و چیپ سرکارت تغییر می‌کند.
2. **`by_domain` رندر نمی‌شود** — این بلوک ورودی توصیه‌گر است؛ نمایشش پنل را شلوغ می‌کند و سنجهٔ اصلیِ درون‌گروهیِ واحد ناهم‌واحد است. روند فقط در سطح بازی گفته می‌شود.
3. **`primary.value_best` نمایش داده نمی‌شود** — جدول ۵ اجرای آخر + روند کافی است؛ «بهترین» با «آخرین» قاطی شدنش خطر گمراهی درمانگر است.
4. **جهت زمان اسپارک = راست‌به‌چپ** (قدیمی‌ترین راست) — هم‌سو با نوار میله‌ای روند فصل‌ها در همین پروفایل؛ در aria-label «از {اول} تا {آخر}» ترتیب خوانشی صعودی حفظ شده تا ابهامی برای SR نماند.
5. **چاپ فقط با دکمهٔ «چاپ»** — Ctrl+P مستقیم در کل اپ امروز به‌حکم قاعدهٔ سراسری views.css خروجی خالی می‌دهد؛ تغییر این قرارداد بیرون از مالکیت این موج است.
6. **متن پرچم‌ها از endpoint عیناً** — هیچ قالب متنی پرچم در کلاینت تکرار نمی‌شود؛ فقط آیکن/رنگ کلاینت‌ساید است.
7. **سقف ۳ جملهٔ روند** — پاسخ «<۳۰ ثانیه»؛ جزئیات در کارت هر بازی هست.
8. **`aria-live` فقط روی بلوک روند** — دلایل در §۹.
9. **بازی‌های بدون نقشهٔ سنجه (۴ بازی بازنشسته)** — کارت دفاعی بدون روند (§۲.۴.۳)؛ دادهٔ آن‌ها حذف نمی‌شود (مایگریشن صفر).
10. **`childName` با آرگومان سوم اختیاری** — امضای قراردادی §۵ موج (`(box, childId)`) دست‌نخورده می‌ماند.
