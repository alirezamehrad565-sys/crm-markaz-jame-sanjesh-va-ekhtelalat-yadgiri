# DESIGN — `mathfacts` («قطار حساب») آن‌گونه که پیاده شد

> قرارداد مرجع: `docs/games/design/NUMSENSE-KINDS-DESIGN.fa.md` §۲/§۳-۲/§۴/§۶/§۸ — این سند تصمیم‌های اجرایی و اختلاف‌های آگاهانه را ثبت می‌کند.

## ۱) مسیر رندر — برنچ عام `choice`، بدون Markup اصلی

- آیتم‌ها `type:'choice'` با `options` سه‌گانه؛ برنچ عام `session.js:1349..1444` خودش `item.prompt` (معادلهٔ فارسی) و `esc(o.label)` را رندر می‌کند و **هیچ‌جا `kind.markupFor` را صدا نمی‌زند** — `markupFor` فقط در برنچ timedchoice (`:1224`، محدود به stroop/flanker/nback) و گارد numcompare خوانده می‌شود؛ پس export یک `mathfactsMarkup` کد مرده می‌شد و از آن پرهیز شد (`collectKindHooks` در `play.js:271..281` چنین export ای را بی‌مصرف جمع می‌کرد).
- پنجرهٔ پاسخ از `P.response_window_extended_ms` با clamp ۵۰۰۰..۶۰۰۰۰ (سطر `:1367`) می‌آید؛ بار attempt شامل `response.option/timed_out/presented_at/شواهد لمس/window_ms` و `rt_ms/idem_key` است (سطر `:1413..1427`) و هیچ کلیدی ندارد.
- نمره‌دهی: `pure.ts:108..110` — `res.option === item.correct` با `correct` عددی (اندیس)؛ بازخورد آموزشی از `feedbackOf` (`service.ts:1395..1419`) با `answer_display` برچسب گزینهٔ درست (`stimuli.ts:50..53`)؛ پروب بی‌پیام.
- ماژول `kinds/mathfacts.js` فقط این exports را دارد: `intro` (نام + قاعدهٔ پیش‌فرض)، `previewSteps` (سه قدم)، `practiceInteractive` (دو گام با آیتم ساختگی درون‌ماژولی، پنجرهٔ ۱۵ثانیه، آشکارسازی پس از دو خطا)، `debriefMarkup` (دقت + میانهٔ RT + تمرین‌شمار، فارسی بی‌لحن شکست/رتبه/تایمر)، `stimSvg` — و `FA_DIGITS/faNum` محلی (گیت RULES). qa boot با یادداشت «markup صفحه از موتور جلسه می‌آید» سبز می‌شود.

## ۲) بانک `mathfacts1@1.0.0` — ۳۲ آیتم

- ساختار آیتم: `{id, phase, type:'choice', prompt, options[3], correct, stim:{band, op, a, b, window_ms}}`؛ پرامپت `«{faNum(a)} {نماد} {faNum(b)} = ؟»` با نمادهای `+ / − / ×`.
- باند و حجم (معنای اجرایی دستور موج — اختلاف آگاهانه با حروف باندهای §۳-۲ سند، پایین):
  - `a` جمع تا ۱۰ — ۷ آیتم · `b` جمع تا ۲۰ (همه با a>b تا پریشان‌ساز swap همیشه معتبر بماند) — ۷ · `c` تفریق با `a>b` و حاصل ≥۱ — ۶ · `d` ضرب با عوامل ۲..۵ و حاصل ≤۲۵ — ۶ · پروب آمیخته — ۶ (a:۱، b:۱، c:۲، d:۲).
  - ids: `mf1-train-a01..a07`، `mf1-train-b01..b07`، `mf1-train-c01..c06`، `mf1-train-d01..d06`، `mf1-probe-a01/b01/c01/c02/d01/d02` (پروب حرف باند خودش را در id دارد).
- پریشان‌ساز (دقیقاً دو تا، متمایز، غیرمنفی، نابرابر با جواب) بر پایهٔ نگاشت سند §۳-۲:
  - `a: [off_by_one, off_by_one]` · `b: [off_by_one, operand_swap]` · `c: [off_by_one, plus_ten]` · `d: [plus_ten, operand_swap]`.
  - تعریف‌ها: `off_by_one` جواب±۱ · `operand_swap` برای جمع a−b، برای تفریق a+b، برای ضرب (a+1)×b · `plus_ten` جواب±۱۰.
  - ladder در دسترس هر باند برای fallback تا پرشدن دو خانه: `a:[off_by_one]`، `b:[off_by_one, operand_swap]`، `c:[off_by_one, plus_ten, operand_swap]`، `d:[plus_ten, operand_swap, off_by_one]` — یعنی «off_by_one همهٔ باندها (به‌جز d طبق نگاشت سند)، swap از باند b، plus_ten از باند c»؛ در دادهٔ فعلی هیچ fallback ای رخ نمی‌دهد.
- توازن جایگاه پاسخ: در هر گروه باندی `correct = (k + offset) % 3` با offset قطعیِ گروه — گروه ۷تایی ۳/۲/۲ و گروه ۶تایی ۲/۲/۲ (گیت طلایی بازهٔ ۲..۳ را می‌بندد).
- `window_ms` هر آیتم: ۶۰۰۰ + هزارگامِ قطعی ≤ ۱۵۰۰۰ (دستور موج) — متادیتا؛ برنچ choice آن را نمی‌خواند و پنجرهٔ مؤثر از پروتکل با همان clamp می‌آید؛ در clamp qa (۱۰۰۰..۱۸۰۰۰۰) می‌ماند.
- قطعیت: `mulberry32(0x4D4631 ^ (salt * 2654435761))`، salt ترتیبی برای گروه و آیتم؛ بدون `Date`/`Math.random`؛ معادله‌ها authored و ثابت‌اند، فقط پریشان‌سازها/جایگاه/پنجره از RNG می‌آیند.

## ۳) بسته و مایگریشن 0151

- بدنه: `package_id mathfacts1` · `goals ['math_facts']` · `mode training` · `age 6..8` · `stages_enabled/adaptive_enabled true` · `mastery {threshold:65, sessions:2}` (دستور موج؛ سند می‌گفت ۷۸ — TESTLOG) · چهار `tone_rules` · `parent_copy` فارسی بی‌واژهٔ ممنوع · مأموریت `mathfacts_m1` با `game:'mathfacts'`، `goal:'math_facts'`، `metric/metrics:['accuracy_facts_math']`، `probe {items:6, feedback:false, position:'end'}`.
- SQL: چهار خط سربرگ (شماره، توضیح ردیف آویزان ۰۰۸۷، سنجهٔ موجود، مولد قطعی و نقشهٔ تجویز) + `UPDATE game_goals SET package_id='mathfacts1' WHERE id='math_facts' AND package_id<>'mathfacts1'` (idempotent، بدون INSERT تازهٔ هدف تا FK `game_prescriptions.goal_id` سالم بماند) + `INSERT OR REPLACE INTO game_packages` با STAMP ثابت `2026-12-03T00:00:00.000Z` — بدون DELETE/retire/DROP و بدون سطر `game_metrics` (۰۰۸۷ سطرهای ۴۹-۵۰).
- رندر ستون: `pkgRow` با `''` escaping؛ گیت طلایی round-trip با `JSON.parse` می‌بندد.

## ۴) نردبان و گذار

- پنج مرحلهٔ سند (ایستگاه کوچک … قهرمان قطار) با `overrides: {}` و باندهای `s1:[a] … s5:همه` در بلوک رجیستری هم‌موج؛ `band_caps {'4-6':3, '7-12':null}`؛ قانون گذار مشترک ۶۵/۷۸/۸۸.
- طول جلسه: s1 = ۱۳ آیتم (۷ آموزش باند a + ۶ پروب) · s4/s5 = ۳۲ — در سقف دوز ۱۰ دقیقه.
- sessionLength s2 = ۲۰ (a+b+پروب) — e2e می‌بندد.

## ۵) ایمنی کلید و نشتی

- `toItemView` نمای صریح می‌سازد (id/phase/type/prompt/options/range/stim/media) و `correct` اصلاً عبور نمی‌کند؛ `stripAnswerKeys` کلیدهای `correct/answer/…` را می‌برد.
- صفحهٔ `/m/<token>` فقط `data-hint:null` (چون choice در `playHintOf` نیست)، `data-protocol` (اعداد)، `data-stage` و `data-resume` را جاسازی می‌کند — هیچ `mf1-`، `"correct"`، `"stim"`، `"window_ms"`، `"options"`؛ e2e همین را می‌بندد. `options` برای کودک لازم است و از `next-item` می‌آید (نه از HTML صفحه).

## ۶) پوسته

- `skins/mathfacts.css` (۳۵۳۰ بایت): ریشهٔ `.play-skin--mathfacts` با پالت چهاررنگ بازی، کارت معادلهٔ درشت (۴۰px)، دکمه‌های گزینه ستونی (۳۰px، هدف لمس ≥۷۶px)، بلوک `prefers-reduced-motion` خاموش‌ساز، بدون `@keyframes/animation/@import/url` و بدون `play-rotate`؛ کف فونت ۱۴px در متن‌های ثانویه.
