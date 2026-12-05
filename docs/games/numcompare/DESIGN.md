# DESIGN — numcompare («مقایسهٔ گله‌ها»)

نوع‌بازی حس عدد تقریبی (ANS/Panamath) برای سن ۶..۸؛ کودک بدون شمردن، گلهٔ بزرگ‌تر را از میان دو گلهٔ نقطه‌ای لمس می‌کند.

## سند حاکم

قرارداد کامل این نوع‌بازی (برنچ موتور، نردبان مرحله‌ها، بلاک رجیستری، گیت‌های QA) در سند طراحی موج نوشته شده و این سند آن را تکرار نمی‌کند:
`docs/games/design/NUMSENSE-KINDS-DESIGN.fa.md` — بخش‌های ۲ (برنچ گارددار `choice` + گله)، ۳-۱ (شمای آیتم دوگله‌ای)، ۴ (نردبان پنج‌مرحله‌ای چمنزارها)، ۵ (بلاک رجیستری)، ۶ (مایگریشن ۰۱۵۰)، ۸ (قرارداد ماژول کلاینت)، ۹ (گیت‌های طلایی و e2e).

## هویت

- kind: `numcompare` · بسته: `numcompare1@1.0.0` · عنوان بسته: «حس عدد — مقایسهٔ گله‌ها»
- هدف: `numcompare` («مقایسهٔ کمیتی» — ردیف ۰۰۸۷؛ در مایگریشن ۰۱۵۰ با UPDATE گارددار به بسته پیوسته) · سنجه: `accuracy_numcompare` (فرمول accuracy — بدون سطر تازهٔ game_metrics)
- mastery: `{threshold: 78, sessions: 2}` (الگوی schulte ۰۱۴۴؛ هم‌سطح ستارهٔ دو) · دوز: ۳ روز/۱۰ دقیقه/۲ مأموریت/۴ هفته · شواهد B
- tone_rules چهارگانه؛ بدون تایمر مرئی/رتبه/پیام شکست

## بانک (تولید قطعی)

- مولد: `scripts/make-numcompare-seed-sql.mjs` (mulberry32 تک‌منبع، seed ثابت `0x4E6341` + salt per item؛ خروجی هم‌بایت با `migrations/0150_numcompare_bank.sql` — گیت طلایی `src/__tests__/numcompare-bank-golden.test.ts`)
- ۳۲ آیتم = ۲۶ آموزش (۷+۷+۶+۶ به ترتیب باندهای a/b/c/d) + ۶ پروب؛ فاز پروب بی‌بازخورد در پایان مأموریت
- نسبت وبر (max/min با یک رقم): a ۳٫۲..۴٫۶ · b ۲٫۲..۳٫۲ · c ۱٫۶..۲٫۲ · d ۱٫۳..۱٫۶ · پروب پراکندگی ۱٫۴..۳٫۰
- شمار گله ۳..۱۸ · قطر نقطه `dot_mm` ۹..۱۷ · مختصات authored روی شبکهٔ viewBox ۱۰۰×۷۰ با فاصلهٔ مرکز تا مرکز ≥ `dot_mm+۶` (شبکهٔ شش‌ضلعی جیتردار، بدون RNG سمت کلاینت)
- قاعدهٔ هم‌وسعت پانامات: باندهای c/d و پروب‌های p02/p03/p05 جوهر کل دو گله در ±۱۲٪ برابر (اندازه‌گیری `count·d²`)؛ باندهای a/b و پروب‌های آزاد هم‌بستگی جوهر با تعداد (نسبت جوهر ≥ ۱٫۱۵) به‌عنوان سهمیهٔ آسان
- توازن جایگاه پاسخ: آموزش ۱۳/۱۳ و پروب ۳/۳ برای `correct ∈ {0,1}` — گلهٔ بزرگ‌تر همیشه روی اندیس درست
- بدون `stim.window_ms` — پنجرهٔ پاسخ از clamp جهانی برنچ (۵..۶۰ ثانیه) می‌آید

## ماژول کلاینت

`public/assets/play/kinds/numcompare.js` — خروجی‌ها: `numcompareMarkup(item)` (دو کارت `<button class="play-option play-herd__card" data-option>` با SVG گله در ظرف `dir="ltr"` و fallback آرام «این کارت گله ندارد.»)، `numcompareRevealTruth(item, stage, answerDisplay)` (هالهٔ آمبر روی کارت هم‌نام `answer_display`)، `numcompareResponsePoint(stage)`، `intro`، `previewSteps()`، `practiceInteractive({stage, sleeper})` (دو گام با گلهٔ ساختگی ۱۸/۶ و ۹/۱۲ متمایز از بانک)، `debriefMarkup(stats, retries)` (دقت + میانهٔ زمان پاسخ با رقم فارسی)، `stimSvg()`. برنچ موتور (`session.js` — برنچ گارددار `choice`+`stim.herd` پیش از fallback) `markupFor.numcompare` را فرامی‌خواند و در نبود ماژول به رندر محلی خودش برمی‌گردد؛ بازی هرگز `unsupported_kind` نمی‌شود.

## پوسته

`public/assets/play/skins/numcompare.css` — ریشهٔ `.play-skin--numcompare`، چمنزار چهاررنگ پالت، کارت‌های هم‌عرض با هدف لمس درشت (≥ ۳۸٪ vmin)، هالهٔ پاسخ، `prefers-reduced-motion`، بدون keyframes/animation/@import/URL بیرونی، کف فونت ۱۲px، ۴۰۶۴ بایت.
