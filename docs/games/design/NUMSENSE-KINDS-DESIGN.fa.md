# قرارداد پیاده‌سازی دو نوع‌بازی تازهٔ «حس عدد» — `numcompare` و `mathfacts`

> سند طراحی (موج «شش‌مرحله‌ای شدن + حس‌عدد کامل») · سامانهٔ بازی‌های شناختی مرکز
>
> دامنهٔ این سند فقط «قرارداد» است: هیچ کد، تست یا مایگریشنی در این موجِ طراحی نوشته نشده است. همهٔ ارجاع‌ها به سطرِ فایل در مخزن (وضعیت امروز) تنظیم شده و هر ادعای توانمندی موتور با سطر دقیق اثبات شده است.
>
> پیش‌نیازها: `RULES.md` (قانون‌نامهٔ QA)، `docs/research/cognitive-games-roadmap.md` §۳ (خط تولید نُه‌گامی)، `docs/MIGRATIONS.md` (دفتر شماره‌گذاری)، الگوی بانک `scripts/make-schulte-seed-sql.mjs` و `migrations/0144_schulte_bank.sql`.

---

## ۰) جای سند در نقشهٔ راه و هم‌زمانی موج‌ها

- سند محتوا (بند §۲ نقشهٔ راه، ردیف ۶): «مقایسهٔ گله‌ها» نوع `numcompare` — تقدم عددی تقریبی (ANS/Panamath)، برنچ `timedchoice` دوگزینه‌ای، اهرم = نسبت تعداد؛ مرجع مکانیک: rechenkiste (MIT، فقط مکانیک). ردیف `math_facts` («بازیابی واقعیت‌های حسابی») از رجیستری پایهٔ ۰۰۸۷ می‌آید و در رودمپ §۴ ستون «حس عددی» تکمیل‌کنندهٔ `numline` است.
- ردیف‌های معلق امروز: `migrations/0087_games_registry_m251.sql` سطر ۶۳ تا ۶۵ — هدف‌های `numline`، `numcompare` («مقایسهٔ کمیتی») و `math_facts` («بازیابی واقعیت‌های حسابی») با `package_id='numsense'` ثبت شده‌اند؛ هیچ بسته‌ای با شناسهٔ `numsense` در هیچ مایگریشن وجود ندارد (rg روی `migrations/*.sql` خالی). پس دو ردیف دوم و سوم «آویزان»‌اند و تجویز روی آن‌ها امروز ناممکن است (اثبات در §۷).
- سنجه‌ها از روز اول ثبت‌اند: `accuracy_numcompare` (۰۰۸۷ سطر ۴۹) و `accuracy_facts_math` (۰۰۸۷ سطر ۵۰)، هر دو `'auto','accuracy'`. **سطر تازهٔ `game_metrics` لازم نیست.**
- هم‌زمانی موج: موج s6 شماره‌های ۰۱۴۸/۰۱۴۹ را مصرف می‌کند؛ این موج طبق دستور هماهنگ، **۰۱۵۰ و ۰۱۵۱** را می‌گیرد. قاعدهٔ دفتر: «بعدیِ آزادِ دنباله‌دار، نه شکاف‌ها» (`docs/MIGRATIONS.md` بخش قواعد، بند ۱) و شکاف `0139..0143` رزروشده و ممنوع. سطرهای ۰۱۵۰/۰۱۵۱ باید در همان موج پیاده‌سازی به دفتر اضافه شوند.
- فرض سنی: هر دو بازی برای `age 6..8` هدف‌گذاری شده‌اند (۰۰۸۷)؛ باند پروتکل: ۶ سال → `4-6`، ۷ و ۸ سال → `7-12` (`bandForAge`).

---

## ۱) هویت نوع‌بازی‌ها

| فیلد | numcompare | mathfacts |
|---|---|---|
| kind id | `numcompare` | `mathfacts` |
| نام نمایشی کودک | «مقایسهٔ گله‌ها» | «قطار حساب» |
| package id @ نسخه | `numcompare1@1.0.0` | `mathfacts1@1.0.0` |
| title_fa بسته | «حس عدد — مقایسهٔ گله‌ها» | «حس عدد — قطار حساب» |
| goal id (ردیف ۰۰۸۷، بدون تغییر id و title_fa) | `numcompare` — «مقایسهٔ کمیتی» | `math_facts` — «بازیابی واقعیت‌های حسابی» |
| metric id مأموریت (ثبت‌شده در ۰۰۸۷) | `accuracy_numcompare` | `accuracy_facts_math` |
| evidence_level | `B` | `B` |
| دوز (عین `numline1` — `e2e-games-numline.test.ts:29`) | `{days_per_week: 3, minutes: 10, max_missions_per_day: 2, min_weeks: 4}` | همان |
| mastery | `{threshold: 78, sessions: 2}` (الگوی schulte `0144`) | همان |
| tone_rules | چهارگانهٔ `no_timer, no_rank, no_streak, no_fail_message` | همان |
| ساحت شناختی | حس عدد تقریبی (ANS) — تقدم عددی بدون شمارش نمادی | بازیابی واقعیت‌های حسابی (+ − × کوچک) |
| `timed_choice` | `true` | `true` |
| `rt_floor_ms` | `200` | `200` |
| item type بانک | `choice` | `choice` |
| گزینه‌ها | دقیقاً ۲ | دقیقاً ۳ |

دلیل انتخاب `mathfacts` (بدون زیرخط): نام kind به `kinds/<kind>.js` وارد می‌شود (`play.js:286`) و کلاس پوسته فقط با الگوی `^[a-z][a-z0-9]*$` روی ریشه می‌نشیند (`session.js:112-113`) — زیرخط در الگو مجاز نیست، پس `math_facts` به‌عنوان kind ناممکن است؛ زیرخط فقط در id هدفِ دیتابیس می‌ماند. نقشهٔ گروه‌بندی کنسول بازی‌ها (`public/assets/js/rehacom.js:137-153`) از امروز `numcompare` (سطر ۱۴۸) و `math_facts` (سطر ۱۴۹، نام هدف) را در گروه `numeric` دارد؛ فقط یک سطر `mathfacts` باید اضافه شود (§۵ چک‌لیست).

`timed_choice=true` صرفاً نمایشی نیست: موتور شواهد با همین پرچم «نرخ بی‌پاسخ در پنجره» را فعال می‌کند (`src/domain/games/evidence.ts:56-57` — `if (!GAME_KINDS[kind].timed_choice) return null`). با true بودن، شواهد پنجره برای هر دو بازی ثبت می‌شود.

کف واکنش: DEFAULT_RT_FLOOR_MS برای نوع `choice` از پیش `200` است (`src/domain/games/pure.ts:32`) — هم‌قد استروپ/فلانکر (`registry.ts:649,669`). مأموریت `rt_floor_ms` نمی‌گذارد و مقدار پیش‌فرض جریان می‌یابد (`pure.ts:74-76`).

---

## ۲) سازگاری موتور جلسه — ارزیابی برنچ‌ها (اثبات سطربهرسطر)

سه مسیر پاسخ چندگزینه‌ای در `public/assets/play/engine/session.js` وجود دارد:

1. **برنچ timedchoice** (سطر ۱۲۰۹ تا ۱۳۴۵): گسستش فقط برای `item.type ∈ {stroop, flanker, nback}` است — سطر ۱۲۰۹:
   `if ((item.type === 'stroop' || item.type === 'flanker' || item.type === 'nback') && (typeof kind.markupFor?.[item.type] === 'function' || (Array.isArray(item.options) && item.options.length > 0)))`
   - از نظر «تعداد گزینه» کاملاً عام است: fallback سطر ۱۲۲۶ تا ۱۲۲۹ همهٔ `item.options` را به‌صورت دکمهٔ `.play-option[data-option=i]` می‌سازد؛ و اگر `kind.markupFor[type]` تابع باشد رندر سفارشی می‌گیرد (سطر ۱۲۲۴ تا ۱۲۲۵).
   - پنجرهٔ پاسخ: `P.response_window_ms` با clamp ۸۰۰..۸۰۰۰ms یا `stim.window_ms` یا ۳۰۰۰ پیش‌فرض (سطر ۱۲۳۶) — پنجرهٔ تند؛ برای مقایسهٔ آرام کودک ۶..۸ مناسب نیست.
   - سطر گسستش با گیت ثابت قفل است: `src/__tests__/front-play-skins.test.ts:63-65` همین رشته را پین کرده. **دست‌زدن به این سطر ممنوع.**
   - مسیر ردشده (ثبت برای شفافیت): سوار کردن آیتم‌های numcompare روی type `stroop` تا از همین برنچ عبور کنند — رد شد؛ نمره‌دهی استروپ پرچم `congruent` می‌سازد و `interference_ms` بی‌معنا می‌شد و صادق‌نبودن داده را می‌خرید.
2. **برنچ عام `choice`** (سطر ۱۳۴۹ تا ۱۴۴۴): `if (item.type === 'choice' && Array.isArray(item.options) && item.options.length > 0)` — بدون هیچ تابع kind:
   - هر تعداد گزینه (سطر ۱۳۵۶ تا ۱۳۵۹ همهٔ `item.options` را رندر می‌کند؛ ۲ و ۳ و ۴ هر سه کار می‌کنند).
   - پنجرهٔ آرام: `winC = min(60000, max(5000, P.response_window_extended_ms))` (سطر ۱۳۶۷) و پیش‌فرض اسنپ‌شات موتور ۳۰۰۰۰ms (`session.js:85`). بی‌پاسخ = اُمیشن با `timed_out` صادقانه (سطر ۱۴۰۷).
   - بار attempt: `{item_id, response:{option, timed_out, presented_at, frame_drops, max_frame_delta, touch_count, premature_count, multiple_count, out_of_surface_count, window_ms}, rt_ms, idem_key}` (سطر ۱۴۱۳ تا ۱۴۲۷) — هیچ کلید پاسخی در بار نیست.
   - نمره‌دهی سمت سرور از پیش کامل است: `pure.ts:108-110` (`res.option === item.correct`)، بازخورد آموزشی از `feedbackOf` (`service.ts:1395-1419`؛ پاسخ نادرست آموزشی `answer_display` = برچسب گزینهٔ درست از `answerDisplayOf` — `stimuli.ts:51-53`) و پروب بی‌بازخورد (`service.ts:1396-1398`).
   - این برنچ با گیت‌های ثابت `src/__tests__/front-play-gates.test.ts:254-265` پین شده (ساعت مکث‌پذیر، `sleeper.sleep/cancel`، `timedOut`، `window_ms: winC`).
3. **برنچ‌های اختصاصی هر kind** (الگوی `numline` سطر ۳۱۰؛ `scan` ۴۳۴؛ `corsi` ۵۸۳؛ `schulte` ۷۳۲؛ `simon` ۸۹۴؛ `span` ۱۰۴۲) — پیش از fallback سطر ۱۴۴۶ (`unsupported_kind`).

**حکم نهایی (دو پاره):**

- **`mathfacts` — صفر تغییر موتور.** آیتم‌ها `type:'choice'` با ۳ گزینهٔ متنی؛ برنچ عام سطر ۱۳۴۹ بدون هیچ ویرایشی سه دکمه می‌سازد، پنجرهٔ آرام ۵..۶۰ثانیه می‌دهد و بار/بازخورد کامل است. فراخوانی «اگر timedchoice گزینهٔ ۳ تا ۴ را پشتیبانی نمی‌کند فریاد بزن» پاسخ دارد: هر دو برنچ timedchoice و choice از نظر تعداد گزینه عام‌اند (N دلخواه)؛ مانع، گسستش سطر ۱۲۰۹ است نه تعداد گزینه — و برای mathfacts اصلاً به آن برنچ نیاز نیست. طراحی با ۳ گزینه نهایی شد (شانس حدس ۳۳٪ با آستانهٔ گذار ۶۵٪ فاصلهٔ امن دارد؛ ۴ گزینه هم پشتیبانی می‌شود ولی رندر سه‌دکمه‌ای روی تبلت ۶..۸ سال خواناتر است).
- **`numcompare` — یک برنچ گارددار تازه، همان الگوی قانون ۹.** حس‌عدد تقریبی بدون نمایش نماد معنا ندارد؛ برنچ عام `choice` فقط متنِ `esc(o.label)` را رندر می‌کند (سطر ۱۳۵۸) و هیچ نقطهٔ ورودی برای SVG گله ندارد (`media` هم در این برنچ خوانده نمی‌شود). پس طبق قانون ۹ RULES.md («شاخهٔ engine/session.js قبل از fallback») یک برنچ گارددار پیش از سطر ۱۳۴۹ اضافه می‌شود — گارد سه‌شرطی طوری که هیچ بانک موجودی را لمس نکند:
  `item.type === 'choice' && item.stim && Array.isArray(item.stim.herd) && typeof kind.markupFor?.numcompare === 'function'`
  - رندر از `kind.markupFor.numcompare(item)`، آشکارسازی پاسخ آموزشی از `kind.revealFor.numcompare(item, stage, fb.answer_display)` و نقطهٔ انفجار ستاره از `kind.pointFor.numcompare(stage)` — هر سه بدون هیچ ویرایشی در `play.js/preview.js` جمع می‌شوند، چون اسکن پسوندی `collectKindHooks` (`play.js:271-281`) هر export منتهی به `Markup` / `RevealTruth` / `ResponsePoint` را خودکار به همین کلیدها می‌برد و با `...hooks` عبور می‌دهد (`play.js:291`، `preview.js:67`).
  - انضباط برنچ = همان قرارداد numline/choice: ساعت مکث‌پذیر خودش (نام `clockH` — گیت `front-play-gates.test.ts:244-252` حداقل ۵ ساعت را می‌شمارد)، `createTouchLedger` + `attachTouchEvidence` + `observeDisplayFrames` بدون هیچ عدد شواهد هاردکد (گیت `:233-242`)، پنجرهٔ `winH = min(60000, max(5000, P.response_window_extended_ms))` با `window_ms: winH` در رکورد و بار (گیت `:254-265` فقط numline/choice را می‌بندد اما الگو باید حفظ شود)، و مطلقاً هیچ رشتهٔ `correct` در موتور (گیت `:294-299`).
  - touch targets: خود برنچ timedchoice روی `.play-option[data-option]` گوش می‌دهد (سطر ۱۲۳۸، ۱۲۵۴)؛ رندر گله همین کلاس‌ها را روی دو کارت بزرگ می‌گذارد تا ماشین‌آلات لمس/کیبورد (سطر ۱۲۶۰ تا ۱۲۶۱) بی‌تغییر کار کند.
- اگر ماژول kind نباشد (مثلاً پیش‌نمایش GENERIC)، گارد سومی رد می‌شود و آیتم به برنچ عام `choice` می‌افتد — بازی هرگز `unsupported_kind` نمی‌شود.

**نتیجهٔ گسستش برنچ برای هر دو بازی:** مأموریت `game` = `numcompare`/`mathfacts`؛ `gameKindOf` بعد از افزودن به `GAME_KIND_IDS` همان را برمی‌گرداند (`registry.ts:9-11`)؛ `data-kind` صفحه (`page.ts:159`) موتور و پوسته و قهرمان را از همین id می‌گیرد (`session.js:112-113`، `page.ts:18-23`).

---

## ۳) شمای آیتم بانک (authored، فاز train/probe)

هر دو بازی از `MissionItem.type='choice'` موجود استفاده می‌کنند — `src/domain/games/types.ts:55` از پیش `'choice'` را در اتحاد دارد؛ **هیچ تغییری در types.ts لازم نیست.**

### ۳-۱) numcompare — دو گلهٔ نقطه‌ای

```json
{
  "id": "nc1-train-a01", "phase": "train", "type": "choice",
  "prompt": "کدام گله بزرگ‌تر است؟",
  "options": [{"label": "گلهٔ اول"}, {"label": "گلهٔ دوم"}],
  "correct": 0,
  "stim": {
    "band": "a",
    "ratio": 3.4,
    "herd": [
      {"count": 5, "dot_mm": 15, "pts": [[18, 30], [42, 22], [61, 38], [33, 48], [72, 55]]},
      {"count": 17, "dot_mm": 9, "pts": ["...همهٔ ۱۷ نقطه، صریح..."]}
    ]
  }
}
```

- `correct`: عدد `0` (گلهٔ اول) یا `1` (گلهٔ دوم) — نمره‌دهی `choice` عدد می‌خواهد (`pure.ts:109`). رشتهٔ `'left'|'right'` ممنوع (نمره‌دهی می‌شکند).
- `stim.herd[0]` = گلهٔ اول، `stim.herd[1]` = گلهٔ دوم؛ رندر در ظرف `dir="ltr"` (الگوی جادهٔ numline — `kinds/numline.js:43`) تا گلهٔ اول همیشه سمت چپ تصویر باشد و ابهام RTL نباشد. برچسب‌های گزینه عمداً بی‌طرف‌اند («گلهٔ اول/دوم»، نه چپ/راست) و aria-label هم عدد نمی‌گوید (شمارش با صفحه‌خوان، هدف تکلیف را می‌شکند).
- `pts` صریح و authored است (قرارداد placement قطعی شولته — `0144` سطر ۱۲۰ تا ۱۲۶): رندر تابع خالصِ stim است؛ هیچ RNG سمت کلاینت، هیچ جابه‌جایی لحظهٔ رندر. مختصات در شبکهٔ viewBox ثابت `100×70` با حداقل فاصلهٔ مرکز تا مرکز ≥ `dot_mm + 6`.
- قاعدهٔ هم‌وسعت (anti-confound پانامات): باند a/b اندازهٔ نقطه میان دو گله آزاد است (هم‌بستگی وسعت با تعداد — سهمیهٔ آسان)؛ در باندهای c/d مجموع مساحت جوهر دو گله در ±۱۲٪ برابر می‌شود (انتخاب زوج `dot_mm` هنگام تألیف؛ گیت طلایی `Σ π(d/2)²` را می‌سنجد). دامنهٔ `dot_mm`: ۹..۱۷.
- دامنهٔ تعداد: کمینه ۲، بیشینه ۲۴ نقطه در هر گله (خوانا روی تبلت).
- لِوری نسب وبر: `ratio = max(count)/min(count)` با یک رقم اعشار در stim ثبت می‌شود؛ باندها: `a: 3.2..4.6` · `b: 2.2..3.2` · `c: 1.6..2.2` · `d: 1.3..1.6` · پروب: پراکندگی ۱٫۴..۳٫۰ با نیمی هم‌وسعت. کف ۱٫۳ در s5 تلاقی با تیزی ANS سن ۶..۸ (w≈۱٫۲۵) دارد — سقف سختی بی‌جان‌کننده.
- ایمنی کلید: هیچ کلیدی در stim با الگوی `correct`/`answer`/`match`/`rot_start` هم‌نام نیست و `stripAnswerKeys` هر کلید دربردارندهٔ `correct` را هم می‌برد (`stimuli.ts:168-181`)؛ `toItemView` فقط `id/phase/type/prompt/options/range/stim/media` را عبور می‌دهد (`types.ts:211-219`). تعدادِ نقاط به کلاینت می‌رسد چون کودک باید ببیند؛ «کدام سمت» هرگز نمی‌رسد.

### ۳-۲) mathfacts — کارت معادله + سه گزینه

```json
{
  "id": "mf1-train-c04", "phase": "train", "type": "choice",
  "prompt": "۷ + ۸ = ؟",
  "options": [{"label": "۱۵"}, {"label": "۱۴"}, {"label": "۲۵"}],
  "correct": 0,
  "stim": {"band": "c", "op": "+", "a": 7, "b": 8}
}
```

- `op ∈ {'+','-','×'}`؛ در تفریق همیشه `a > b` (نتیجهٔ منفی ممنوع در ۶..۸)؛ در ضرب فقط `a,b ∈ 2..5` و حاصل ≤ ۲۵.
- باندها (لِوری authored): `a` جمع/تفریق تا ۱۰ · `b` تا ۱۸ بدون ذهنی‌سازی سنگین · `c` تا ۲۰ با گذر از مرز ده · `d` تا ۲۰ + جدول ۲ تا ۵.
- قواعد پریشان‌ساز (دقیقاً دوتا، متمایز، غیرمنفی، نابرابر با جواب):
  - `off_by_one` — جواب ±۱ (همهٔ باندها؛ در باند a هر دو گزینه از همین خانواده).
  - `operand_swap` — تفریق: جوابِ `a+b` (جابه‌جایی عملگر)؛ جمع: `a-b` در صورت نامنفی و متمایز؛ ضرب: `(a+1)×b`.
  - `plus_ten` — جواب ±۱۰ (فقط باندهای c و d).
  - نگاشت باند → خانواده‌ها: `a: [off_by_one, off_by_one]` · `b: [off_by_one, operand_swap]` · `c: [off_by_one, plus_ten]` (با fallback به swap در برخورد) · `d: [plus_ten, operand_swap]`. رمزگذاری کامل و قطعی با `mulberry32(seed ^ salt)` در مولد؛ اگر خانواده مقدار معتبر نداد، ترتیب fallback تا پرشدن دو خانه.
- برچسب گزینه‌ها با رقم فارسی (`faNum` مولد) — قانون ۳ RULES.md؛ گیت طلایی الگوی `^[۰-۹]+$` را می‌بندد.
- جای پاسخ درست بین سه دکمه با چرخش قطعی (mulberry32 per item salt) متوازن می‌شود؛ گیت طلایی توازن هر جایگاه را در بازهٔ ۲..۳ می‌بندد.
- بدون `stim.window_ms` — برنچ `choice` آن را نمی‌خواند (فقط برنچ timedchoice سطر ۱۲۳۶ می‌خواند) و چک invariant ویندوز qa (`qa-games-pipeline.mjs:197-199`) دست‌نخورده می‌ماند.

### ۳-۳) بارگذاری و پیشرفت

- فازها: آیتم‌های train بازخورد می‌گیرند، probe بی‌بازخورد (`service.ts:1395-1419`)؛ مأموریت `probe: {items: 6, feedback: false, position: 'end'}` (الگوی schulte `0144`).
- استراحت بلوکی خودکار موتور هر `block_size` آیتم (سطر ۲۹۲ تا ۳۰۶ session.js) و مکث‌پذیری `visibilitychange` (سطر ۱۳۲ تا ۱۵۷) برای هر دو بازی رایگان است.
- اُمیشن در `choice`: بی‌پاسخی = `correct=false` (`pure.ts:108-110` پرچم omission نمی‌سازد؛ `timed_out` در response ثبت می‌شود) — صادقانه و هم‌رفتار با بانک‌های آزمایشی موجود.

---

## ۴) نردبان پنج‌مرحله‌ای و قواعد گذار

**فرض هم‌زمانی:** موج دیگر `STAGE_TOTAL` را از ۵ به ۶ می‌برد (`src/domain/games/stages.ts:10` امروز ۵ است). نردبان این دو بازی پنج‌مرحله‌ای و بر کلیدهای `s1..s5` است؛ اگر `STAGE_TOTAL=6` شد، فقط سقف جلوردن از تابع `stageProgressOfKind` (`stages.ts:245-247`) بالا می‌رود و `stageByIndex` برای s6 روی این دو بازی `null` می‌دهد (`stages.ts:50-53` — لیست مرحلهٔ ششم نداریم)؛ هیچ تضادی پیش نمی‌آید و قفلِ بازکردنِ مرحلهٔ ناموجود رخ نمی‌دهد.

- `stageList` مشترک دو باند نیست — لیست واحد (الگوی numline/stroop؛ سن هدف ۶..۸ و تفاوت باند فقط با `band_caps` اداره می‌شود).
- قاعدهٔ گذار: همان `ACCURACY_STAGE_RULE` مشترک (`registry.ts:86-91`): گذار ۶۵٪ · دوستاره ۷۸٪ · سه‌ستاره ۸۸٪ — با رِیشن‌های ثبت‌شده‌اش. گیت‌های موجود همین مقادیر را می‌بندند (`scan-stages.test.ts:46`، `nback.test.ts:232-234`) و تست پین تازه نیز عیناً همین را می‌بندد. مسیر محاسبه خودکار است: `stageOutcomeFor` (`stages.ts:115-136`) با `summary.pct.accuracy`.
- `overrides: {}` در هر پنج مرحله — اثبات اینکه لِوری زمانی لازم نیست: کلیدهای مجاز override فقط پنجره‌های زمانی‌اند (`stages.ts:12-19`)؛ پنجرهٔ مؤثر این دو بازی clamp جهانی `response_window_extended_ms` است (§۲) و سختی کامل از باندهای بانک می‌آید — عین الگوی استروپ که هر پنج مرحله‌اش `overrides: {}` دارد (`registry.ts:202-223`).

### نردبان numcompare — «مقایسهٔ گله‌ها»

| stage | title_fa | goal_fa | difficulty | باندهای مجاز |
|---|---|---|---|---|
| s1 | چمنزار آشنا | گله‌ها خیلی فرق دارند؛ بزرگ‌تر را لمس کن. | 1 | a |
| s2 | چمنزار سبز | گله‌ها کمی نزدیک‌تر شدند؛ همان قاعده، آرام و خوش‌حال. | 2 | a, b |
| s3 | تپه‌های دور | حالا گله‌ها شبیه‌تر شده‌اند؛ چشم‌هایت تیز است. | 3 | a, b, c |
| s4 | دشت بزرگ | شمارش نکن، فقط نگاه کن؛ حس تو دقیق‌تر می‌شود. | 4 | a, b, c, d |
| s5 | قهرمان گله‌ها | نزدیک‌ترین گله‌ها هم با هم — تو آماده‌ای! | 5 | همه |

### نردبان mathfacts — «قطار حساب»

| stage | title_fa | goal_fa | difficulty | باندهای مجاز |
|---|---|---|---|---|
| s1 | ایستگاه کوچک | جمع و تفریق تا ۱۰؛ آهسته و خوش‌حال. | 1 | a |
| s2 | ایستگاه دوم | عددها کمی بزرگ‌تر شدند؛ همان قاعده. | 2 | a, b |
| s3 | ایستگاه دور | تا ۲۰ می‌رویم؛ در ذهنت تکرار کن. | 3 | a, b, c |
| s4 | ایستگاه ضرب | جدول دوست‌داشتنی ۲ تا ۵ هم اضافه شد. | 4 | a, b, c, d |
| s5 | قهرمان قطار | همهٔ ایستگاه‌ها با هم — تو ماشینی قهرمان! | 5 | همه |

- `band_caps` (سقف جلوردن باند سنی، الگوی `NUMLINE_BAND_CAPS` در `registry.ts:525`): هر دو بازی `{ '4-6': 3, '7-12': null }` — کودک ۶ سال تا s3 جلو می‌رود، ۷..۸ سال تا s5.
- حجم جلسه (برای سنجش دوز ۱۰ دقیقه): هر بانک ۲۶ آیتم آموزشی (۷+۷+۶+۶) + ۶ پروب = ۳۲ آیتم؛ طول جلسه s1 = ۱۳ و s4/s5 = ۳۲ آیتم — با بازخورد و استراحت بلوکی زیر سقف دوز می‌ماند (فوق‌کف مرجع شولته۱ = ۲۴ آیتم).
- `itemInStage` بسته به لِوری (سمنتکس دقیق در §۵): `if (item.phase === 'probe') return true;` + چک باند برای train — الگوی `scan` (`registry.ts:633-642`) و `schulte` (`registry.ts:765-775`)؛ پروب به همهٔ مرحله‌ها می‌آید تا سنجهٔ هر جلسه از ۶ پروب ساخته شود (`runPublishGates` فقط «وجود دست‌کم یک probe» را می‌بندد — `pure.ts:457-461`).

---

## ۵) بلاک رجیستری + چک‌لیست قانون ۹

### ۵-۱) افزودن به `GAME_KIND_IDS` (`src/domain/games/registry.ts:6`)

```ts
export const GAME_KIND_IDS = ['gonogo', 'numline', 'scan', 'stroop', 'flanker', 'nback', 'corsi', 'span', 'simon', 'schulte', 'numcompare', 'mathfacts'] as const;
```

### ۵-۲) دو بلوک تازه در `GAME_KINDS` (`registry.ts` پس از بلوک schulte، سطر ۷۵۹ تا ۷۸۱)

```ts
const NUMCOMPARE_STAGE_BANDS: Record<string, string[] | null> = {
  s1: ['a'], s2: ['a', 'b'], s3: ['a', 'b', 'c'], s4: ['a', 'b', 'c', 'd'], s5: null
};
const MATHFACTS_STAGE_BANDS: Record<string, string[] | null> = {
  s1: ['a'], s2: ['a', 'b'], s3: ['a', 'b', 'c'], s4: ['a', 'b', 'c', 'd'], s5: null
};
const NUMSENSE_BAND_CAPS: Record<AgeBandId, number | null> = { '4-6': 3, '7-12': null };

const NUMCOMPARE_STAGES: StageDef[] = [
  { id: 's1', index: 1, title_fa: 'چمنزار آشنا', goal_fa: 'گله‌ها خیلی فرق دارند؛ بزرگ‌تر را لمس کن.', difficulty: 1, overrides: {} },
  { id: 's2', index: 2, title_fa: 'چمنزار سبز', goal_fa: 'گله‌ها کمی نزدیک‌تر شدند؛ همان قاعده، آرام و خوش‌حال.', difficulty: 2, overrides: {} },
  { id: 's3', index: 3, title_fa: 'تپه‌های دور', goal_fa: 'حالا گله‌ها شبیه‌تر شده‌اند؛ چشم‌هایت تیز است.', difficulty: 3, overrides: {} },
  { id: 's4', index: 4, title_fa: 'دشت بزرگ', goal_fa: 'شمارش نکن، فقط نگاه کن؛ حس تو دقیق‌تر می‌شود.', difficulty: 4, overrides: {} },
  { id: 's5', index: 5, title_fa: 'قهرمان گله‌ها', goal_fa: 'نزدیک‌ترین گله‌ها هم با هم — تو آماده‌ای!', difficulty: 5, overrides: {} }
];
const MATHFACTS_STAGES: StageDef[] = [
  { id: 's1', index: 1, title_fa: 'ایستگاه کوچک', goal_fa: 'جمع و تفریق تا ۱۰؛ آهسته و خوش‌حال.', difficulty: 1, overrides: {} },
  { id: 's2', index: 2, title_fa: 'ایستگاه دوم', goal_fa: 'عددها کمی بزرگ‌تر شدند؛ همان قاعده.', difficulty: 2, overrides: {} },
  { id: 's3', index: 3, title_fa: 'ایستگاه دور', goal_fa: 'تا ۲۰ می‌رویم؛ در ذهنت تکرار کن.', difficulty: 3, overrides: {} },
  { id: 's4', index: 4, title_fa: 'ایستگاه ضرب', goal_fa: 'جدول دوست‌داشتنی ۲ تا ۵ هم اضافه شد.', difficulty: 4, overrides: {} },
  { id: 's5', index: 5, title_fa: 'قهرمان قطار', goal_fa: 'همهٔ ایستگاه‌ها با هم — تو ماشینی قهرمان!', difficulty: 5, overrides: {} }
];
```

```ts
numcompare: {
  rt_floor_ms: 200,
  timed_choice: true,
  stage_rule: ACCURACY_STAGE_RULE,
  stageList: () => NUMCOMPARE_STAGES,
  levers: { bank_bands: NUMCOMPARE_STAGE_BANDS, band_caps: NUMSENSE_BAND_CAPS },
  itemInStage: (item, stageId) => {
    if (item.phase === 'probe') return true;
    const allowed = typeof stageId === 'string' && stageId in NUMCOMPARE_STAGE_BANDS ? NUMCOMPARE_STAGE_BANDS[stageId] : null;
    if (allowed === null) return true;
    const s = (item.stim ?? {}) as Record<string, unknown>;
    const band = typeof s.band === 'string' ? s.band : '';
    if (band === '') return true;
    return allowed.includes(band);
  },
  engine_metrics: []
},
mathfacts: {
  rt_floor_ms: 200,
  timed_choice: true,
  stage_rule: ACCURACY_STAGE_RULE,
  stageList: () => MATHFACTS_STAGES,
  levers: { bank_bands: MATHFACTS_STAGE_BANDS, band_caps: NUMSENSE_BAND_CAPS },
  itemInStage: (item, stageId) => {
    if (item.phase === 'probe') return true;
    const allowed = typeof stageId === 'string' && stageId in MATHFACTS_STAGE_BANDS ? MATHFACTS_STAGE_BANDS[stageId] : null;
    if (allowed === null) return true;
    const s = (item.stim ?? {}) as Record<string, unknown>;
    const band = typeof s.band === 'string' ? s.band : '';
    if (band === '') return true;
    return allowed.includes(band);
  },
  engine_metrics: []
}
```

نکته‌های انضباطی این بلوک:

- `engine_metrics: []` — الگوی numline (`registry.ts:625`). سنجه‌های این دو بازی فرمول عام `accuracy` دارند و ردیفشان از قبل در جدول `game_metrics` است (۰۰۸۷ سطر ۴۹-۵۰)؛ حل مأموریت→سنجه در `service.ts:1461-1462` اول از دیتابیس می‌خواند. افزودنی `ENGINE_METRICS` (`registry-extra.ts:6-8`) خالی می‌ماند.
- `itemInStage` همان معناشناسی بستهٔ scan/schulte است: پروب همیشه درون مرحله؛ آیتم بی‌باند در همهٔ مراحل مجاز است (دفاع نرم در برابر بانک دستی آینده).
- `timed_choice: true` شناسنامهٔ صادقانه است و نرخ بی‌پاسخِ پنجره را در پروندهٔ شواهد فعال می‌کند (`evidence.ts:56-57`).
- `stages.ts`: هیچ تغییر اجباری ندارد؛ فقط exports راحتی اختیاری‌اند (الگوی `NUMLINE_STAGE_THRESHOLDS` سطر ۱۰۳ و `stroopItemInStage` سطر ۱۶۶). `itemInStageFor` و `stageOutcomeFor` عمومی‌اند (`stages.ts:115-136,184-190`) و از بلوک رجیستری تغذیه می‌شوند.

### ۵-۳) چک‌لیست قانون ۹ — «آرایه‌های kind تک‌منبع» (RULES.md بند ۹)

| # | سایت قلاب | تغییر لازم | اثبات/ارجاع |
|---|---|---|---|
| 1 | `registry.ts` — GAME_KIND_IDS + GAME_KINDS | دو id + دو بلوک §۵-۱/۵-۲ | `registry.ts:6,599` |
| 2 | `page.ts` — KIND_FIGS | دو مدخل SVG مسیر (گلهٔ دو-توده‌ای؛ قطار/کارت معادله) — امروز fallback به gonogo می‌افتد (`kindFig` سطر ۳۸ تا ۴۱) | `page.ts:25-41` |
| 3 | `scene.js` — KIND_HEROES | دو مدخل قهرمان از خانوادهٔ موجود (fishPuppet/crabPuppet با رنگ‌های پالت یا svg محلی به سبک `fireflySvg`)؛ بدون این، قهرمان ماهی gonogo می‌افتد (`kindHero` سطر ۱۴۰ تا ۱۴۳) | `scene.js:127-143` |
| 4 | `play.js` / `preview.js` | **هیچ ویرایشی لازم نیست** — import پویا `./kinds/<KIND>.js` (`play.js:286`, `preview.js:62`) + عبور عمومی `intro/previewSteps/practiceInteractive/debriefMarkup/stimSvg` (`play.js:288-294`) + اسکن پسوندی `collectKindHooks` (`play.js:271-281`) | §۲ |
| 5 | `engine/session.js` | فقط **یک** برنچ گارددار numcompare پیش از برنچ `choice` (پیش از fallback `unsupported_kind` سطر ۱۴۴۶)؛ برنچ timedchoice سطر ۱۲۰۹ دست‌نخورده (پین `front-play-skins.test.ts:63-65`) | §۲ |
| 6 | پوسته‌ها | `skins/numcompare.css` + `skins/mathfacts.css` — ۱۲۰۰..۷۰۰۰ بایت، `.play-skin--<kind>`، `prefers-reduced-motion`، بدون `@keyframes/@import/url(https)`، کف font-size 12px، بدون `play-rotate` | `front-play-skins.test.ts:7,21-31,34-42,45-53,79-81` |
| 7 | `rehacom.js` — KIND_TIER_ROLE | افزودن `mathfacts: { tier: null, roles: ['main'], group: 'numeric' }` (سطر numcompare از قبل هست، سطر ۱۴۸؛ سطر `math_facts` نام هدف می‌ماند، سطر ۱۴۹). لازم است نه اختیاری: تست سیم‌کشی مسیر عضویت ref را می‌بندد | `rehacom.js:137-153`؛ `front-games-ui.test.ts:149-152`؛ `front-pathway-logic.test.ts:52` |
| 8 | ماژول‌های kind | `kinds/numcompare.js` + `kinds/mathfacts.js` (§۸) — با `FA_DIGITS` (گیت RULES `kinds-fa-digits`) | `qa-games-pipeline.mjs:29` |
| 9 | پین‌های تست | `front-play-skins.test.ts:6` آرایه KINDS + دو id؛ تست پین مراحل و بانک (§۹) | — |
| 10 | `results.ts` | سه مدخل الزامی چون `Record<GameKind,…>` تایپ‌شده است و tsc را می‌شکند: `KIND_FA` (سطر ۳۳۰ تا ۳۴۱: «مقایسهٔ گله‌ها»/«قطار حساب») و `SUPPLEMENT_METRICS` (سطر ۶۵۰: `accuracy_numcompare` و `accuracy_facts_math` با formula `accuracy`). و دو ویرایش معنایی: شاخهٔ استروپ/فلانکر در `activityLineFa` (سطر ۳۷۵ تا ۳۸۳) و `mainScoreOf` (سطر ۷۰۳) با نگاشت id (`accuracy_facts_math`) گسترش یابد تا خط گزارش و امتیاز اصلی این دو بازی به «سنجه‌های شولته تعریف‌نشده» و accuracy_schulte تهی نیفتد | `results.ts:343-432,650-679,685-717` |
| 11 | دفتر مایگریشن | سطرهای ۰۱۵۰/۰۱۵۱ در `docs/MIGRATIONS.md` | قاعدهٔ ۷ RULES |

ویرایش اختیاری (پیشنهادی، نه لازم): `playHintOf` در `service.ts:921-933` type `choice` را به شرط `newTrain` اضافه کند تا پرامپت آموزشی به hint برسد؛ بدون آن هم `intro.rule` خط پیش‌فرض دارد (الگوی `kinds/numline.js:124-130`).

---

## ۶) مولد بانک و مایگریشن‌ها ۰۱۵۰ / ۰۱۵۱

قرارداد مولد = کپی عین `scripts/make-schulte-seed-sql.mjs`:

- `mulberry32` تک‌منبع (سطر ۳ تا ۱۲)، seed ثابت ماژول + `salt` per item با `++salt * 2654435761` (سطر ۱۱۰)؛ صفر `Date`/`Math.random`؛ تابع `build<Kind>SeedSql()` با نام الگوی `^build.*SeedSql$` export شود تا گیت قطعیت qa آن را بگیرد (`qa-games-pipeline.mjs:104,120-136`)؛ export دومی `<KIND>_BANKS` برای گیت invariant (`qa-games-pipeline.mjs:166-188`).
- خروجی SQL بایت‌به‌بایت با فایل مایگریشن برابر است — گیت طلایی هم‌بایتی به سبک `src/__tests__/schulte-copy-wave1.test.ts:25-27`.
- سربرگ سه‌خطی مثل ۰۱۴۴ (شماره، نسخهٔ شش‌نقطه‌ای، توضیح idempotent و نگاشت هدف)، `STAMP` ثابت ISO.

### ۰۱۵۰_numcompare_bank.sql — `numcompare1@1.0.0`

```sql
-- (سربرگ سه‌خطی به سبک 0144 — شمارهٔ 0150)
UPDATE game_goals SET package_id = 'numcompare1'
  WHERE id = 'numcompare' AND package_id <> 'numcompare1';
INSERT OR REPLACE INTO game_packages (id, version, title_fa, evidence_level, dose_json, status, body_json, reviewed_by, reviewed_at, created_at) VALUES
  ('numcompare1', '1.0.0', 'حس عدد — مقایسهٔ گله‌ها', 'B', '{...دوز...}', 'published', '{...body کامل با missions/items...}', NULL, '<STAMP>', '<STAMP>');
```

### ۰۱۵۱_mathfacts_bank.sql — `mathfacts1@1.0.0`

```sql
UPDATE game_goals SET package_id = 'mathfacts1'
  WHERE id = 'math_facts' AND package_id <> 'mathfacts1';
INSERT OR REPLACE INTO game_packages ...
  ('mathfacts1', '1.0.0', 'حس عدد — قطار حساب', 'B', '{...}', 'published', '{...}', NULL, '<STAMP>', '<STAMP>');
```

- **بدون سطر `game_metrics`** — هر دو سنجه در ۰۰۸۷ سطر ۴۹-۵۰ ثبت‌اند؛ افزودن مجدد فقط ریسک واگرایی متن دارد.
- idempotent، فقط-افزودنی از نظر ساختار: بدون DELETE، بدون retire، بدون `DROP` (قانون ۷ RULES؛ گیت طلایی الگوی `/delete|retire|drop table/i` منفی — `schulte-copy-wave1.test.ts:44-53`).
- UPDATE گارددار idempotent است (اجرای دوباره = صفر ردیف تغییر) و REPLACE روی `game_packages` الگوی ۰۱۴۴ است.
- **چرا UPDATE هدف نه INSERT OR REPLACE؟** ردیف هدف از ۰۰۸۷ زنده است و `game_prescriptions.goal_id` به `game_goals(id)` ارجاع FK دارد (`0088_games_missions_m251.sql:12`) و مسیر خودمیزبان `PRAGMA foreign_keys = ON` می‌گذارد (`src/core/db/node-d1.ts:101`). REPLACE والد، ردیف را حذف/درج می‌کند و اگر روزی تجویزی به این هدف‌ها بسته باشد می‌شکند. امنیت امروز هم اثبات‌شده است — هیچ تجویزی نمی‌تواند به هدف با `package_id='numsense'` خورده باشد چون سد تجویز `goal.package_id !== input.packageId` است (`service.ts:423-425`) و بستهٔ numsense وجود ندارد؛ اما UPDATE از اساس بی‌ریسک‌تر است و title_fa/id دست‌نخورده می‌ماند.
- بدنهٔ بسته (body_json) شامل: `package_id`، `goals: ['numcompare'|'math_facts']`، `mode: 'training'`، `age: {min:6, max:8}`، `stages_enabled: true`، `adaptive_enabled: true`، `mastery: {threshold: 78, sessions: 2}`، چهار tone_rules، `parent_copy` بی‌سریزنش، یک مأموریت (`numcompare_m1` / `mathfacts_m1`) با `game` = kind id، `goal` = id هدف، `metric` و `metrics` = تک‌شناسهٔ سنجه، و کل بانک ۳۲ آیتم (۲۶ train + ۶ probe).
- تراز مرحله‌ها: هر مرحله دست‌کم یک آیتم train و پروبِ مشترک — گیت طلایی «پوشش هر مرحله» را می‌بندد (تولید s1 از باندهای a و s4 از چهار باند و s5 از همه).
- شماره‌گذاری: ۰۱۵۰/۰۱۵۱ پس از ۰۱۴۸/۰۱۴۹ موج s6؛ ثبت در دفتر هنگام پیاده‌سازی.

---

## ۷) سیم‌کشی هدف و سنجه — تصمیم (a) با اثبات کد

- **سد امروز:** `service.ts:423-425` — `goal.package_id !== input.packageId` → `ValidationError('هدف به این بسته تعلق ندارد')`. ردیف‌های `numcompare`/`math_facts` با `package_id='numsense'` آویزان‌اند و هر تجویزِ `numcompare1`/`mathfacts1` روی آن‌ها همین‌جا رد می‌شود؛ و چون بستهٔ `numsense` هیچ‌جا ساخته نشده، هیچ هدف دیگری هم جایگزین این دو ردیف نشده است.
- **انتشار مشکلی ندارد اما تجویز دارد:** گیت انتشار فقط «وجود id هدف در واژه‌نامه» را می‌بندد (`service.ts:365-371` + `pure.ts:442-447`) نه belongsTo بسته؛ پس بدون مایگریشن، بسته منتشر می‌شد و در تجویز می‌مرد. UPDATE package_id در همان مایگریشنِ بانک، هر دو را هم‌زمان می‌بندد.
- **تصمیم (a) درست است** (UPDATE همان ردیف‌ها به `numcompare1`/`mathfacts1`)، نه ساخت ردیف تازه: id هدف بخشی از واژه‌نامهٔ ثابت بالینی است (سربرگ ۰۰۸۷ سطر ۲ تا ۵: «سنجه و هدف واژه‌نامهٔ ثابت‌اند»)؛ ردیف تازه یعنی دو هدف موازی و آویزان ماندن ردیف قدیمی؛ و ردیف تازه با id متفاوت قرارداد هدفِ کارفرما را می‌شکند. title_fa تغییر نمی‌کند و سنجه/سنِ هدف همان می‌ماند.
- **سنجه‌ها نیازمند هیچ سطر تازه‌ای نیستند:** `accuracy_numcompare` و `accuracy_facts_math` با formula `'accuracy'` از ۰۰۸۷ حاضرند و فرمول `accuracy` عمومی سرور است (`pure.ts:375-377`). `engine_metrics` دو kind خالی می‌ماند و `ENGINE_METRICS` تغییری نمی‌کند (`registry-extra.ts:6-8`).
- زنجیرهٔ پس از UPDATE: تجویز (`service.ts:446`) → مأموریت → پیوند → جلسه؛ سنجهٔ جلسه از پروب‌ها با `computeMetricValue('accuracy')` (`service.ts:1460-1468`)؛ تسلط با آستانهٔ ۷۸ و دو جلسه.

---

## ۸) قرارداد ماژول کلاینت — `kinds/numcompare.js` و `kinds/mathfacts.js`

الگو: `kinds/numline.js` و `kinds/stroop.js`. مشترکات اجباری:

- سرآیند مجوز مکانیک در کامیت/مستندات (نه کامنت کد — ممنوعیت کامنت در `public/assets/play/**`، RULES بند ۱ و گیت `no-comments-code`)؛ رفرنس مکانیک: rechenkiste (MIT) فقط الگوی نمایش برای numcompare؛ mathfacts مکانیک عام آموزشی (منبع اقتباس ندارد).
- `const FA_DIGITS = '۰۱۲۳۴۵۶۷۸۹'` + `faNum` محلی در هر دو ماژول (گیت `kinds-fa-digits`).
- صفر ایموجی؛ SVG درون‌کد با پالت چهاررنگ بازی (`#153E50/#438C89/#E4AA46/#F5F0E5` — پین پالت `front-play-gates.test.ts:332-340`)؛ هیچ دارایی بیرونی؛ هیچ `fetch` (گیت تک‌fetch `front-play-gates.test.ts:326-329`)؛ بدون تایمر مرئی/رتبه/پیام شکست (قانون ۱۱).
- خروجی رندر هیچ‌گاه رشتهٔ `undefined/NaN` ندارد — گارد ورودی با متن آرام («این کارت گله ندارد.» به سبک `numlineMarkup` سطر ۲۶)؛ همین گارد، آزمون boot qa را با آیتم‌های صناعی بی‌گله سبز نگه می‌دارد (`qa-games-pipeline.mjs:55-99`).

### kinds/numcompare.js (حدود ۵..۶KB)

- `export function numcompareMarkup(item)` — دو کارت گله در ظرف `dir="ltr"`: هر کارت `<button type="button" class="play-option play-herd__card" data-option="i" aria-label="گلهٔ اول">` با SVG نقطه‌ها از `stim.herd[i].pts` و `dot_mm`؛ هدف لمس درشت (کارت ≥ ۳۸٪ vmin هم‌خوان `stimulus_scale_vmin` پروتکل). fallback متنی بی‌گله.
- `export function numcompareRevealTruth(item, stage, answerDisplay)` — هالهٔ آرام روی کارت درست (تطبیق برچسب دکمه با `answer_display`)، الگوی `stroopRevealTruth` (`kinds/stroop.js:118-131`).
- `export function numcompareResponsePoint(stage)` — مرکز کارت درست/انتخاب‌شده برای `fx.burstAt`.
- `export const intro = { name: 'مقایسهٔ گله‌ها', rule: (hint) => … }` — خواندن `hint.choice.label` با خط پیش‌فرض «دو گله را ببین؛ گلهٔ بزرگ‌تر را لمس کن.»
- `export function previewSteps()` — سه قدم ثابت SVG (دو گلهٔ آسان؛ تاکید «شمارش نکن، نگاه کن»؛ نمونهٔ نزدیک با هالهٔ پاسخ) — الگوی `stroop.previewSteps` سطر ۱۶۸ تا ۱۸۱.
- `export async function practiceInteractive({stage, sleeper})` — دو گام تعاملی با گلهٔ ساختگی متمایز از بانک، پنجرهٔ ۱۵ثانیه‌ای، بازخورد آرام، آشکارسازی پس از دو خطا، بدون شمارش خطا برای کودک — اسکلت `stroop.practiceInteractive` سطر ۲۴۱ تا ۳۰۰ با متن‌های گله.
- `export function stimSvg()` — قدم‌نمای پیش‌نمایش درمانگر.
- بدون `debriefMarkup` اختصاصی در v1؟ — دارد: کارت پایانی «مأموریت امروز تمام شد» با دو خط جمع‌بندی آرام (دقت تقریبی و ستاره‌ها) به الگوی `debriefMarkup` موتور (`session.js:1529-1542`).

### kinds/mathfacts.js (حدود ۴..۵KB)

- بدون export از خانوادهٔ `Markup` — رندر مأموریت از برنچ عام `choice` می‌آید (پرامپت معادله + سه دکمهٔ `.play-option`)؛ boot qa با یادداشت «markup از موتور» سبز می‌شود (`qa-games-pipeline.mjs:90-93`).
- `intro = { name: 'قطار حساب', rule }` با پیش‌فرض «جواب درست را از سه دکمه لمس کن؛ عجله‌ای نیست.»
- `previewSteps` سه قدم (کارت معادله؛ سه دکمه؛ «یکی‌شان جواب درست است»).
- `practiceInteractive` دو گام با آیتم‌های ساختگی (`stim` + `options` + پاسخ درست در ماژول، بی‌ربط به بانک) — همان قرارداد.
- `debriefMarkup` جمع‌بندی آرام؛ `stimSvg` کارت معادلهٔ نمونه.

### پوسته‌ها

`skins/numcompare.css` و `skins/mathfacts.css`: ریشهٔ `.play-skin--numcompare/.play-skin--mathfacts` (موتور کلاس را می‌گذارد — `session.js:113`)؛ کارت‌های گله دوتایی هم‌عرض، دکمه‌های معادله ستونی؛ `@media (prefers-reduced-motion: reduce)` خاموش‌ساز جابه‌جایی‌ها؛ بدون `@keyframes/animation/@import/url`؛ کف فونت ۱۲px؛ بین ۱۲۰۰..۷۰۰۰ بایت (گیت G7).

---

## ۹) برنامهٔ QA و آزمون

### ۹-۱) گیت‌های طلایی بانک (کپی `schulte-copy-wave1.test.ts`)

- `src/__tests__/numcompare-bank-golden.test.ts` ↔ `migrations/0150_numcompare_bank.sql` و `src/__tests__/mathfacts-bank-golden.test.ts` ↔ `0151`: هم‌بایتی مولد↔فایل؛ قطعیت دو اجرا؛ سربرگ `-- 0150/-0151`؛ بدون `delete/retire/drop`؛ شمار آیتم‌ها (۳۲ = ۲۶+۶) و یکتایی id؛ الگوی id `^nc1-(train|probe)-` و `^mf1-(train|probe)-`.
- ناوردهای numcompare: باندِ stim در دامنه؛ ratio ثبت‌شده == نسبت واقعی با یک رقم؛ ratio در بازهٔ باند؛ `dot_mm ∈ 9..17`؛ count در ۲..۲۴؛ هم‌وسعت باندهای c/d در ±۱۲٪؛ حداقل فاصلهٔ نقاط؛ گلهٔ بزرگ‌تر یکتا (بدون تساوی count)؛ `correct ∈ {0,1}` و توازن دو جایگاه.
- ناوردهای mathfacts: صحت جواب از `a,op,b`؛ دو پریشان‌ساز متمایز/غیرمنفی/نابرابر از خانوادهٔ باند؛ برچسب گزینه‌ها فقط رقم فارسی؛ توازن جایگاه پاسخ؛ تفریق `a>b`؛ ضرب محدود به ۲..۵.
- ایمنی نشت: serialize هر آیتم بعد از `stripAnswerKeys` و `toItemView` هیچ `"correct"`/`answer`/`tolerance` ندارد (الگوی نبردهای نشت `e2e-games-numline.test.ts:120-123`).

### ۹-۲) پین‌های مراحل (الگوی `scan-stages.test.ts`)

- `src/domain/games/__tests__/numsense-stages.test.ts`: `GAME_KINDS.numcompare.stage_rule` و `mathfacts` برابر {pass:65, star2:78, star3:88}؛ `stageOutcomeFor('numcompare', {pct:{…, accuracy:88}})` سه‌ستاره؛ `itemInStageFor` برای باند/probe/بی‌باند؛ `bandCapOf('numcompare','4-6') === 3`؛ طول هر دو stageList = ۵ و `overrides` همه `{}`.

### ۹-۳) e2e زنجیرهٔ کامل (الگوی عین `e2e-games-numline.test.ts`)

- `src/application/__tests__/e2e-games-numcompare.test.ts` و `e2e-games-mathfacts.test.ts` — ترتیب: ثبت سنجه با تحمل ۲۰۰/۲۰۱/۴۰۹ (numline سطر ۷۹ تا ۸۳) → upsert بسته → publish → upsert هدف با **id واقعی** `numcompare`/`math_facts` و `package_id` بستهٔ تازه (سمنتیک upsert هدف، `service.ts:285-289`، هم روی DB مایگریت‌شده و هم DB خالی هارنس درست است) → تجویز → مأموریت → پیوند →
  - `start`: `playGame === 'numcompare'`، `playStage.id === 's1'`، HTML `/m/<token>` حاوی `data-kind="numcompare"`؛
  - `next-item`: `type === 'choice'`، طول options درست، stim حاضر، JSON بدون `correct`؛
  - attempts: پاسخ آموزشی `{option}` با بازخورد دوحالتهٔ آرام، idempotency با idem_key دوم (الگوی سد سروری G1 سطر ۱۴۸ تا ۱۵۳)، پروب بی‌پیام؛
  - `finish`: `accuracy_numcompare === 100`، ستارهٔ s1 = ۳، `next_title_fa` = عنوان s2؛ جلسهٔ دوم → s2 باز؛
  - پیش‌نمایش درمانگر: `/play/preview/` با `data-kind` درست و بازخورد آموزشی بی‌نوشت؛
  - گزارش درمانگر: خط فعالیت با KIND_FA تازه و دقت محاسبه‌شده.

### ۹-۴) qa:games و گیت‌های ایستا

- `parseKindIds` (`qa-games-pipeline.mjs:48-53`) دو id تازه را boot می‌کند: `kinds/numcompare.js` باید Markup اصلیِ هم‌پیشوند داشته باشد که روی آیتم صناعی بی‌خروجی `undefined/NaN` رندر کند؛ `mathfacts` بدون Markup با یادداشت رد می‌شود (`:90-93`).
- مولدهای تازه: `buildNumcompareSeedSql`/`buildMathfactsSeedSql` دو اجرای هم‌بایت + baseline hash؛ `<KIND>_BANKS` از invariantهای فاز qa عبور می‌کند (id یکتا، phase، بدون `window_ms`).
- RULES json: `kinds/*.js` تازه هر دو `FA_DIGITS` دارند؛ بدون کامنت؛ بدون ایموجی؛ پوسته‌ها در چارچوب G7 (پس از افزودن دو id به آرایهٔ KINDS `front-play-skins.test.ts:6`).
- `front-engine-capabilities`/`front-play-gates` بی‌تغییر می‌مانند مشروط به رعایت پین‌های §۲ (هیچ `correct` در session.js؛ تک‌fetch؛ شمار ساعت‌ها؛ برنچ تازه با `window_ms: winH`).

### ۹-۵) e2e مرورگری — امکان‌سنجی یک حل واقعی

- زیرساخت موجود: `playwright.config.ts:14-19` وب‌سرور موتور روی 8791 (`node scripts/engine/engine.mjs --port 8791 --games-port 8792 --bind 127.0.0.1 --seed`) با `/health` و reuse؛ موتور خودش مایگریشن‌های D1 را اعمال می‌کند (`docs/games/reports/ROUND1-BROWSER-REPORT.md:12-13`) — پس ۰۱۵۰/۰۱۵۱ در محیط مرورگری از قبل زنده‌اند و بسته‌ها `published`. پوشهٔ spec: `e2e/browser/` (workers:1، قفل هم‌زمانی موتور طبق رسم موج‌ها با `flock /tmp/e2e-engine.lock`).
- مسیر حل واقعی یک کودک روی `/m/<token>`: ورود درمانگر seed → تجویز student نمونه با هدف `numcompare` (بعد از UPDATE مایگریشن مجاز) → مأموریت → link → `goto /m/<token>` → دکمهٔ والد «آمادهٔ شروع هستیم» → دکمهٔ intro → گام‌های practiceInteractive (لمس کارت گلهٔ درست — پاسخ درست گام‌ها ثابت ماژول است) → حل ۱۳ آیتم s1 با کلیک `[data-option="0|1"]` (حقیقت از import مولد بانک خوانده می‌شود، نه از DOM) → دکمهٔ «اتمام مأموریت» → دروازهٔ والد.
- ریسک‌ها و مهار: timeout پیش‌فرض ۳۰s برای جلسهٔ ۱۳ تایی کافی نیست → `test.setTimeout` مثل spec آرکید (۱۲۰s — `arcade-session.spec.ts` سطر ۲۲)؛ پنجرهٔ پاسخ ≥۵s در برنچ، پس بی‌پاسخی تصادفی نیست؛ listeners صفحه‌خطا/کنسول/requestfailed مثل spec آرکید سطر ۲۷ تا ۴۰. یک حل numcompare کافی است؛ mathfacts با e2e زنجیرهٔ API پوشش داده می‌شود و spec مرورگریاش اختیاری/موج بعد.

### ۹-۶) دروازه‌های انتشار موج (گام ۸ رودمپ §۳)

tsc صفر (با دو مدخل الزامی `Record<GameKind,…>` در results.ts) · vitest کامل (شامل qa:games --skip-vitest هم سبز) · bundle-smoke games · perf-budget · `node --check` دارایی‌ها · bامپ شش‌نقطه‌ای با `scripts/bump-version.mjs` + CHANGELOG.

---

## ۱۰) مفروضات، ریسک‌ها و پرسش‌های باز برای ناظر

1. **شمارهٔ مایگریشن:** ۰۱۴۸/۰۱۴۹ به موج s6 تعلق دارد (دستور هماهنگ). اگر موج s6 فایل‌هایش را نساخت و دفتر جلو نرفت، ۰۱۵۰/۰۱۵۱ همچنان معتبرند (بعدیِ دنباله‌دار بعد از ۰۱۴۹)؛ فقط سطرهای دفتر هنگام پیاده‌سازی ثبت شوند.
2. **STAGE_TOTAL=6:** نردبان پنج‌مرحله‌ای ما مستقل است (§۴)؛ اگر موج s6 مرحلهٔ ششم به این دو بازی هم افزود، تصمیمش خارج از این قرارداد و نیازمند بازطراحی باندهاست.
3. **حجم جلسهٔ s4/s5 (۳۲ آیتم):** زیر سقف دوز است اما بلندترین جلسهٔ خانوادهٔ حس عدد خواهد بود؛ اگر پیلوت خستگی نشان داد، اولین اهرمِ بازنگری «تقسیم بانک به دو مأموریت» است نه تغییر آستانه‌ها.
4. **مقیاس نقطه‌ها و صفحهٔ کوچک:** `dot_mm` در واحدهٔ viewBox است؛ رندر با `--stim-scale` پروتکل بزرگ‌نمایی می‌شود (`session.js:108`) — تست مرورگری روی ۸۳۴×۱۱۱۲ کف خوانایی را می‌سنجد.
5. **اهرم زمانی آینده:** اگر پیلوت نشان داد مقایسهٔ s5 نیازمند فشار زمانی است، مسیر رسمی افزودن `response_window_ms` مرحله‌ای به برنچ گارددار (الگوی سطر ۱۲۳۶) است — در v1 عمداً خنثی (لحن بی‌تایمر).
6. **پرسش باز ۱:** آیا هدف `numline` (سطر ۶۳ ۰۰۸۷، package_id='numsense' آویزان) هم باید در همین موج به `numline1` بسته شود؟ خارج از دامنهٔ این سند است اما همان الگوی UPDATE یک‌خطی دارد — تصمیم با ناظر موج.
7. **پرسش باز ۲:** برای mathfacts آیا سنجهٔ مکمل `median_rt` (میانهٔ زمان پاسخ درست) در v2 به `SUPPLEMENT_METRICS` اضافه شود؟ امروز برای نگه‌داشتن دامنهٔ سنجه بر اساس ۰۰۸۷ حذف شد.
8. **پرسش باز ۳:** عنوان نمایشی «قطار حساب» پیشنهاد این سند است (گزینه‌های رقیب: «جدول حساب»، «دوستان حساب») — تأیید نهایی لحن با کارفرما.
