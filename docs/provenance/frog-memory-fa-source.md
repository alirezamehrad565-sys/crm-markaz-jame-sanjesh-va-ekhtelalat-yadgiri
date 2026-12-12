# پرونده نگاشت — پرش قورباغه (arcade/frog-memory-fa)

پورت وفادار مبتنی بر منبع از بازی Frog Memory Leap در موج ۱.۲۷.۱۶۳ (ارتقای پورتِ
clean-room مشاهده‌محور موج ۱.۲۷.۱۶۲ به پورت منبع‌محور، به فرمان کارفرما: «نزدیک‌ترین ممکن
به منبع اصلی؛ کد مشتق از منبع AGPL-3.0 با انتساب مجاز است»). منبع واقعی خوانده و ترجمه
شده است: components/GameComponent.tsx (۶۴۰ خط)، components/scene/engine.ts (۲۹۸ خط)،
components/scene/pond.ts (۲۵۴ خط)، components/scene/frog.ts (۲۰۸ خط)،
hooks/useFrogEngine.ts (۱۰۴ خط)، page.tsx و رشته‌های رابط از
_shared/messages/en/games.json (namespace games.frogMemoryLeap).

## منبع مکانیک و لایسنس

| فیلد | مقدار |
|---|---|
| بازی مرجع | Frog Memory Leap — https://www.freefocusgames.com/games/frog-memory-leap |
| مخزن مرجع | https://github.com/loethen/freefocusgames (commit 4b413da / main@2026-12) |
| لایسنس مرجع | **AGPL-3.0** (اعلانِ README مخزن مبدأ؛ فایل LICENSE در مخزن مبدأ همراه نشده است) |
| روش اقتباس | **پورت وفادار مبتنی بر منبع** — ترجمه خط‌به‌خط صحنه Canvas-2D و مؤلفه بازی به vanilla JS/CSS همان منبع؛ کد مشتق از منبع AGPL-3.0 با انتساب کامل. **مجوز کارفرما: اقتباس کد از منبع AGPL-3.0 برای پروژه آموزشی مرکز مجاز است** (مکاتبه داخلی، موج ۱.۲۷.۱۶۳)؛ این پورت خود به‌صورت AGPL-3.0 منتشر می‌شود (LICENSE.txt پوشه بازی) |

## هم‌ارزی صحنه Canvas-2D (ترجمه scene/* به js/frog-scene.js)

| مورد منبع | پورت |
|---|---|
| کلاس `FrogPondScene`: حلقه rAF، بافر پس‌زمینه کش‌شده، `dpr = min(devicePixelRatio, 2)`، `resize` با بازترسیم برکه، `destroy` | یک‌به‌یک — کلاس ES6 با همان API (setPads/placeFrog/hopTo/cue/markWrong/showHint/setAmbientHops/resize/destroy/frame) |
| `padRadiusFor(w,h) = max(22, min(64, w×0.095, h×0.12))` | عیناً |
| ثابت‌های صحنه: `CUE_MS = 900`، `LAND_DIP_MS = 260`، notches `−π/2 + ((id×2.3) mod 1.6) − 0.8`، فاز شناورش `id×1.7` | عیناً |
| منحنی‌های پرش: crouch `min(dur×0.22, 180)`، landing `min(dur×0.22, 170)`، `easeOut/easeOutBack`، `along = k×0.75 + k²(3−2k)×0.25`، ارتفاع `min(dist×0.32 + r×0.35, r×2.4)`، مقیاس `(1 + 0.2·sin(πk))`، جای‌گذاری با `popAt` در ۲۸۰ms | عیناً |
| موج‌های آب (فرود با life 700 / محیطی با life 2600 و فواصل 1800+rand×1600 و 2600+rand×1800)، تکان pad غلط ۴۲۰ms با `sin(k/28)×4`، تابش cue `0.65+0.35·sin(now/220)` برای hint | عیناً |
| `pond.ts`: گرادیان آب `#e4f5f3→#c9e8ec`، RNG بذردار `seeded(7)`، ۱۶ رگه نور، ۱۰ نقطه/حلقه ممفیس، تزئینات ساحل (سنگ/نی/لاک‌لِیل/شکوفه) در مختصات عین منبع، `PAD_TILT = 0.72`، مسیر نیلوفر با شکاف notch 0.32، رگبرگ‌های ۶گانه، سایه افست `rgba(60,70,86,0.16)` | عیناً |
| `frog.ts`: قورباغه طلایی رویه‌ای — بدن `#feb109`، اندام `#ee8a14`، انگشتان `#a8121c`، چشم `#1f1d1c`، حاشیه استیکری سفید با لبه `rgba(60,70,86,0.28)`؛ اندام‌های رَجدار (LEG_FOLDED/LEG_KICKED/ARM_PLANTED/ARM_REACHING با همان joints/toes/widths)، جهت‌گیری با `headingTo = atan2(dx, −dy)` و چرخش از راه کوتاه | عیناً |
| `jumpDuration(from, to) = round(400 + t×800)` با `t = clamp((dist−10)/70)` | عیناً (`SceneLib.jumpDuration`) |

## هم‌ارزی موتور بازی و رابط (ترجمه useFrogEngine.ts + GameComponent.tsx به js/frog-memory.js)

| مورد منبع | پورت |
|---|---|
| ده جای ثابت نیلوفر (درصد) | عیناً `ALL_POSITIONS` در هسته خالص (پین آزمون معیار) |
| نردبان: نیلوفر `min(4+⌊(ل−۱)/۲⌋,10)` · پرش `min(1+ل,9)` · `jumpDelay max(1200×0.94^(ل−۱),500)ms` | عیناً `levelParams` در هسته خالص (پین آزمون معیار)؛ `jumpDelay` مثل منبع فقط در نردبان می‌ماند و ریتم دمو با زمان‌بندی GameComponent انجام می‌شود (INTRO 1500 / START_CUE 500 / مکث بین پرش‌ها 200 / OUTRO 300) |
| دنباله پرش با ممنوعیت تکرار پیاپی (تلاش <۲۰) | عیناً `generateSequence` |
| ماشین فاز watching → playing → success/fail؛ دمو با `hopTo(…, cue)` و `demoStep`؛ بازگشت قورباغه به نیلوفر شروع با pop؛ لمس غلط = `markWrong` + `showHint` | یک‌به‌یک |
| امتیاز دور: `100 + ل×20 + (زمان<۵ث؟۵۰ : زمان<۱۰ث؟۲۵ : 0)`؛ پاپ‌آپ «+N» بالارونده | عیناً `calculateScore` + پاپ‌آپ |
| پیشروی خودکار پس از ۲۲۰۰ms؛ بنر مرحله در ۱۵۰۰ms نخست؛ بنر نوبت ۱۱۰۰ms | عیناً |
| قرص وضعیت: idle ذهنی/خاکستری، watching چشم/کهربایی (bg-amber-100 text-amber-800)، playing/success سبز (bg-emerald-100 text-emerald-800)، fail ضربدری/سرخابی (bg-rose-100 text-rose-800) | عیناً با SVG خطی هم‌ارز lucide |
| بنرها: مرحله سفید `rounded-2xl border-2 border-slate-600/70 px-5 py-2 text-2xl font-black shadow-[4px_4px_0_rgba(60,70,86,0.18)]`، نوبت `bg-emerald-50/95 text-emerald-700`؛ حرکت scale 0.6→1 با کلید‌فریم CSS | عیناً (framer-motion → CSS keyframes) |
| نقطه‌های دمو `w-3 h-3 rounded-full border-2` با پرِ کهربایی (bg-amber-300 border-amber-500) در تماشا و سبز (bg-emerald-300 border-emerald-500) در بازی؛ متن‌های jumpsToWatch/startHint/jumpProgress | عیناً |
| نوار پیشرفت دمو (h-1 کهربایی با تیک rAF) | عیناً |
| دکمه‌های نامرئی نیلوفر روی جای‌گیری درصدی با ابعاد `r×2 × r×2×PAD_TILT`، aria-label «نیلوفر n»، فعال فقط در فاز playing، حلقه فوکوس slate-500/60 | عیناً (روی `#fg-svg`) |
| پس‌زمینه محوطه بازی `#d6eef0`؛ قاب تخته aspect ۳/۴ موبایل و ۴/۳ در md | عیناً (قاب تخته) |

## انحراف‌های سندشده (تنها انحراف‌های مجاز فعلی)

| انحراف | دلیل |
|---|---|
| **رابط فارسی و ارقام فارسی (faNum)، RTL، بدون ایموجی** | مخاطب کودک ایرانی؛ ترجمه رشته‌های games.frogMemoryLeap.gameUI |
| **واژه‌گزینی بی‌آسیب در خطا** «این دور سخت بود؛ دوباره تمرین می‌کنیم» به‌جای رونوشت رشته منبع («Oops, wrong pad») | قاعده لحن کودک‌درمان مرکز (بند ۱۱ RULES.md) |
| **پل جلسه به‌جای صفحه مستقل**: ArcadeBridge.begin()/report(buildPayload) و صفحه‌های آغاز/توقف/پایان مرکز (#fg-open/#fg-start/#fg-stop/#fg-finish/#fg-again)؛ **پایان جلسه با نخستین خطا یا رسیده به مرحله ۹** | یکپارچگی آرکید مرکز و ثبت در پرونده بالینی؛ منبع در خطا اجازه تلاش دوباره همان مرحله می‌دهد |
| **سقف جلسه MAX_LEVEL = 9** (منبع بی‌سقف است) و حذف رکورد localStorage و لیدربورد/ProgressShareModal/اشتراک/دیالوگ تنظیمات (startLevel) | قواعد لحن مرکز: بدون تایمر/رکورد؛ جلسه درمانگر‌محور با شروع از مرحله ۱؛ بارنامه نتیجه قرارداد پین‌شده دارد |
| **بوم روی قاب موجود `#fg-svg`** (منبع canvas بی‌شناسه در container) و نگه‌داشتن کلاس `.fg-pad` روی دکمه‌های لمسی | حفظ شناسه/کلاس‌های QA اسکریپت موج ۱۶۲ (`qa-browser-wave162-candidates.mjs`) و چسب جلسه مرکز |
| **سه‌گام راهنما در کارت صفحه آغاز مرکز** به‌جای روکش شناور روی برکه (صفحه آغاز منبع) | الگوی play-open مرکز؛ همان محتوا و آیکن‌های منبع (Eye/Brain/MousePointerClick) |
| **پین روشنِ همیشه‌گانه صفحه** | صفحه حتی در embed تیره روشن می‌ماند (الگوی موج ۱۶۰/۱۶۲/۱۶۳) |
| **نبض دکمه شروع با حلقه سایه گسترش‌یابنده (کلید‌فریم CSS)** و بنرها/پاپ‌آپ با CSS keyframes | بدون framer-motion؛ همان حس حرکتی (نبض ۲s، بنر scale 0.6→1 و خروج scale 1.2، پاپ‌آپ بالا رفتن ۶۰px)؛ نبض روی سایه است نه transform تا کلیک پایدار اسکریپت QA ([id$="-start"]) ناپایدار نشود |

## قرارداد بارنامه نتیجه (پل arcade)

`buildPayload({topLevel, roundsDone, wrongTaps, ageYears})` با نتیجه `{schema_version:1,
game_slug:'frog-memory-fa', level_index = score_raw = clamp(topLevel) 1..9,
end_state:'completed', age_years: int 3..15|null, metrics:{fg_top_level 1..9,
fg_rounds_done 1..9, fg_wrong_taps 0..100, passed = topLevel≥3?1:0}}` — بدون duration_ms
و بدون هیچ رشته فارسی. پین‌شده در `src/__tests__/arcade-frog-memory-criterion.test.ts`
(آزمون در این موج تغییر نکرده است). سنجه اصلی روند: `fg_top_level` (افزایش بهتر).

## موج ۱.۲۸.۱۷ — نردبان پایه‌محور (همه گروه‌های سنی و همه پایه‌ها)

انحراف آگاهانهٔ تازه به دستور مالک: پین سنی باندی رشدی (`LEVEL_MIN_AGE` — سه‌پله‌ای ۴/۶/۸/۱۰
+ پله‌های ۱۱/۱۲) به نردبان فرمولی نشست و سقف سن‌گوش درون‌روند `runCapOf` افزوده شد — نشستِ
کودک با آخرین پلهٔ مجازِ سنِ خودش کامل می‌شود و پایان «همه N مرحله» با N سنی است. سقف نردبان
۱۲→۱۴ (توالی ۱۵تایی؛ سقف jumpCount ۱۲→۱۴؛ تأخیر همان فرمول ۱۲۰۰×۰٫۹۴^(ل−۱) با کف ۵۰۰ —
L14 ≈ ۵۵۶ms). مکانیک پرش و قواعد امتیاز یک بایت تغییر نکردند. رکورد نردبان:
`LADDER-DEEPENING-DESIGN.fa.md` §۳-ث/§۶.
