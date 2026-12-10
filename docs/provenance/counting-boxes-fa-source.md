# پروندهٔ نگاشت — شمارش مکعب‌ها (arcade/counting-boxes-fa)

پورت وفادار از بازی Counting Boxes در موج ۱.۲۷.۱۶۳ (ارتقای پورتِ clean-room موج‌های
۱۶۰–۱۶۳ به پورت مبتنی بر منبع، به فرمان کارفرما: «نزدیک‌ترین ممکن به منبع اصلی»).
منبع واقعی خوانده و ترجمه شده است: components/GameComponent.tsx (۹۰۲ خط)،
patterns/PatternGenerators.ts، config.ts، styles.css، page.tsx و components/Game.tsx
از مخزن مبدأ، به‌همراه رشته‌های رابط از messages/en/games.json (namespace
games.countingBoxes).

## انحراف آگاهانهٔ موج ۱.۲۷.۱۷۶ — زمان مشاهدهٔ بلندتر (حکم کارفرما)

دستور کارفرمای ۲۰۲۶-۱۲-۱۰ پس از بازی کامل همهٔ بازی‌ها: «شمارش مکعب ها زمانش کمه».
زمان مشاهده (observeMs) همهٔ شش مرحله از مقادیر عینِ منبع (۸۰۰–۱۰۰۰ … ۲۵۰–۳۰۰ … ۳۰۰–۴۰۰)
به مقادیر بلندتر (۱۲۰۰–۱۵۰۰ … ۶۵۰–۸۰۰ … ۹۰۰–۱۱۰۰) کشیده شد — تنها انحراف از
LEVEL_CONFIGS منبع در این پورت؛ مولد الگو/برج و قواعد برج و قواعد امتیاز عین منبع ماندند.
پین criterion هم‌موج به‌روز شد: src/__tests__/arcade-counting-boxes-criterion.test.ts.

## منبع مکانیک و لایسنس

| فیلد | مقدار |
|---|---|
| بازی مرجع | Counting Boxes — https://www.freefocusgames.com/games/counting-boxes |
| مخزن مرجع | https://github.com/loethen/freefocusgames (commit 4b413da / main@2026-12) |
| لایسنس مرجع | **AGPL-3.0** (اعلانِ README مخزن مبدأ؛ فایل LICENSE در مخزن مبدأ همراه نشده است) |
| روش اقتباس | **پورت وفادار مبتنی بر منبع** — ترجمهٔ خط‌به‌خط GameComponent.tsx به vanilla JS/ESM و Three.js همان منبع؛ کد مشتق از منبع AGPL-3.0 با انتساب کامل. **مجوز کارفرما: اقتباس کد از منبع AGPL-3.0 برای پروژهٔ آموزشی مرکز مجاز است** (مکاتبهٔ داخلی، موج ۱.۲۷.۱۶۳)؛ این پورت خود به‌صورت AGPL-3.0 منتشر می‌شود (LICENSE.txt پوشهٔ بازی) |
| Three.js | همان نسخهٔ اکوسیستم منبع، build رسمی ESM: `three@0.177.0` (`build/three.module.min.js` + وابستگی هم‌پوشانهٔ `build/three.core.min.js`) به‌صورت محلی در `js/` — بدون CDN، بدون importmap خطی (CSP اسکریپت خطی را ممنوع می‌کند) |

## هم‌ارزی صحنهٔ Three.js (ترجمهٔ GameComponent.tsx به counting-boxes-ui.js)

| مورد منبع | پورت | محل در منبع |
|---|---|---|
| WebGLRenderer با antialias، alpha:false، high-performance، precision highp، stencil:false، depth:true، logarithmicDepthBuffer:false | یکسان (روی بوم `#cb-canvas` موجود به‌جای ساخت بوم تازه) | initThree، بخش ۳ |
| OrthographicCamera(−5,5,5,−5,1,1000) در (10,10,10) با lookAt مرکز، نسبت ثابت ۱ | یکسان | initThree، بخش ۲ |
| پس‌زمینهٔ صحنه 0xf5f5f5 | یکسان | initThree، بخش ۱ |
| GridHelper(5,5) رنگ 0x434343 در y=−0.01 + کادر LineLoop سیاه | یکسان | initThree، بخش ۴–۵ |
| نورها: Ambient 0.5 + Directional 1.2 از (−15,−10,10) با target مرکز + 0.3 از (10,15,5) + 0.4 از (0,20,0) | یکسان | initThree، بخش ۶ |
| مکعب واحد BoxGeometry(1) با MeshStandardMaterial: وجه بالا رنگی + emissive رنگ×0.3 شدت ۱٫۰، وجوه کناری 0xe1eaf0، roughness 0.1، metalness 0 | یکسان | addCube |
| EdgesGeometry + LineSegments سیاه با scale 1.001 | یکسان | addCube |
| نتیجه: بازرنگ مکعب‌ها به 0x1eba38 (درست) / سفید (غلط) | یکسان | checkAnswer |
| اندازهٔ رندر = min(عرض، ارتفاع، ۶۰۰px) مربعی با pixelRatio=devicePixelRatio؛ بوم با border-radius 8px؛ container max-width min(90vw,500px)، نسبت ۱، min-width 300px | یکسان | initThree/resize + styles.css |
| حلقهٔ رندر rAF پیوسته | یکسان | initThree |

## هم‌ارزی مکانیک و نردبان (PatternGenerators.ts + config.ts + LEVEL_CONFIGS)

| مورد منبع | پورت |
|---|---|
| نردبان شش سطح: blocksRange [3,4]/[4,6]/[5,7]/[7,9]/[3,4]/[20,23]؛ الگو corner، line+tower، cross+tower، scattered+tower، random_fill، random_fill؛ مشاهدهٔ [800,1000]/[700,800]/[600,800]/[600,800]/[250,300]/[300,400]ms؛ animation ["flyIn",""] یعنی شانس ۵۰٪ fly-in در سطوح ۲–۴ | عیناً `core.LEVELS` در `js/counting-boxes.js` (پین‌شده در آزمون معیار)؛ UI با `core.buildLevel` از همان لایه می‌سازد |
| الگوها: corner = چهار ربع گوشهٔ ۲×۲ (۱۶ خانه)؛ line = cross = ردیف میانی ∪ ستون میانی (۹ خانه — در منبع هم‌بایت‌اند)؛ scattered = random_fill = همهٔ ۲۵ خانه | عیناً `patternCells` |
| tower: ۱–۲ برج روی خانه‌های گوشه با ارتفاع ۲–۳؛ تک‌مکعب‌های باقی فقط در خانه‌های دیده‌شدنی از دید دوربین (۱۰ تلاش، fallback تک‌مکعب تخت) | عیناً `buildLevel`/`placeSingles`/`occludedCells` — تعبیر دید: قطر پشتِ برج در راستای قطر اصلی شبکه (همان راستای دید دوربین (۱۰،۱۰،۱۰) که هندسهٔ پرتو منبع می‌دهد) |
| پاسخ درست = مجموع ارتفاع برج‌ها (heightMap.reduce sum) | عیناً `sumHeights` |
| flyIn: rAF خطی ۳۰۰۰ms از (−12,8,8) به (12,−8,−8) همراه جابه‌جایی grid (y−0.01) و کادر، سپس پنهان‌شدن گروه | یک‌به‌یک در `AnimationControllers.flyIn` |
| ماشین حالت start، observing، animating، input، result، gameOver؛ مشاهده فقط قرص ایستای «در حال مشاهده…» (بدون شمارش معکوس)؛ نتیجهٔ سطوح ۱–۵: قرص «سطح بعدی: N ثانیه» با تیک ۱۰۰۰ms و گذار ۳۰۰۰ms؛ نتیجهٔ سطح ۶: گذار ۱۰۰۰ms به gameOver | یک‌به‌یک با useTimeout/useIntervalهای منبع |
| پایان دور: «دقت: x/۶ (درصد)» + «زمان کل: N ثانیه» (گرد به ثانیه) + چهار پلهٔ تشویق perfect/great/good/keepTrying + کانفتی فقط در تمام‌درست | یک‌به‌یک (کانفتی: هم‌ارز vanilla حدوداً ۳۰ خطی با همان particleCount=100، spread=70، origin.y=0.6) |
| آیکن‌های نتیجه CheckCircle/XCircle سبز/قرمز ۳۲px | SVG خطی معادل lucide |

## انحراف‌های سندشده (تنها انحراف‌های مجاز فعلی)

| انحراف | دلیل |
|---|---|
| **رابط فارسی و ارقام فارسی (faNum)** | مخاطب کودک ایرانی؛ ترجمهٔ رشته‌های games.countingBoxes.gameUI |
| **حذف ایموجی تبریکِ منبع و به‌کارگیری متن فارسی؛ حذف کانفتی کتابخانه‌ای و به‌کارگیری هم‌ارز vanilla** | قواعد مرکز: بدون ایموجی؛ بدون وابستگی جدید |
| **واژه‌گزینی بی‌آسیب در پاسخ غلط** «شمارش واقعی: N بود؛ دوباره می‌شماریم» به‌جای «Incorrect! Actual count: N» | قاعدهٔ لحن کودک‌درمان مرکز (مانند موج ۱۶۳) |
| **پل جلسه به‌جای صفحهٔ مستقل**: ArcadeBridge.begin()/report(buildPayload) و صفحهٔ آغاز/توقف مرکز (cb-open/cb-start) | یکپارچگی آرکید مرکز و ثبت در پرونده؛ بارنامه با قرارداد پین‌شدهٔ آزمون معیار |
| **پین روشنِ همیشه‌گانه** | صفحه حتی در embed تیره روشن می‌ماند (الگوی موج ۱۶۰/۱۶۲) |
| **بوم از پیش‌موجود `#cb-canvas` به رندرر داده می‌شود** (منبع بوم تازه می‌سازد و به container می‌افزاید) | حفظ شناسهٔ QA و چسب جلسهٔ مرکز |
| **مکعب‌های برجی همیشه = targetBlocks (بازهٔ سطح)**؛ در منبع ممکن است جمع برج‌ها تا ۱–۲ مکعب از target فراتر رود | قرارداد پین‌شدهٔ آزمون معیار (`arcade-counting-boxes-criterion.test.ts`): پاسخ هر دور دقیقاً برابر شمار اعلامی بازه است — تعمداً حفظ شد، آزمون تغییر نکرد |
| **import پویای Three.js** (`import('./three.module.min.js')` به‌جای import ایستا) | js/package.json {"type":"commonjs"} قیدِ آزمون معیار است و دستور پین‌شدهٔ `node --check js/counting-boxes-ui.js` تنها با فرم پویا پاس می‌شود؛ رفتار مرورگر (اسکریپت type=module با واردکردن نسبی بومی، بدون importmap) یکسان است |
| **ورودی متن با inputmode=numeric و نرمال‌سازی دوبیس** به‌جای type=number منبع | کودک با ارقام فارسی می‌نویسد؛ ورودی غیرعددی دوباره پرسیده می‌شود |
| **موج ۱۷۲ — ردیف‌های رفع ممیزی (همگی در لایهٔ نمایش/CSS/قرارداد؛ هستهٔ خالص یک بایت جز قرارداد detail تغییر نکرد)** | الف) **وقفهٔ تب مخفی** (visibilitychange: لغو بی‌ثبت آزمون مشاهده/پرواز و بازپخش همان نقشهٔ همان مرحله — الگوی ترمز ۱۶۹/قورباغه ۱۷۰). ب) **گارد بی‌WebGL/کانتکست لُست** (پیام فارسی + شنوندهٔ webglcontextlost؛ بدون ورود کورکورانه به دور). ج) **media قاب کوتاه ۳۷۵×۳۹۰** (صحنهٔ هم‌سنجیده؛ توقف لمس‌پذیر در هر سه فاز). د) **کنتراست intro/منبع ۴٫۵۵:۱ و touch-action pan-x pan-y/none و aria-live نتیجه و اصلاح واژهٔ پیام غلط**. ه) **گارد prefers-reduced-motion** برای fly-in/کانفتی. هیچ‌کدام معیار شمارش/پوشش‌دید/نردبان را تغییر نمی‌دهند |
| **موج ۱۷۲ — رفع F-A12: مکعب‌ها در فاز مشاهده رندر می‌شوند** (`cubesGroup.visible = true` پس از رندر نقشه در generateLevel) | پورت پیشین گروه را فقط در checkAnswer روشن می‌کرد — یعنی مکعب‌ها در فاز مشاهده هرگز دیده نمی‌شدند و کودک به شبکهٔ خالی پاسخ می‌داد (اثبات تصویری موج ۱۷۲). این رفع «بازگرداندن رفتار مورد انتظار منبع» است نه تغییر طراحی: منبع مکعب‌ها را در مشاهده نمایش می‌دهد و در پایان fly-in «پنهان‌شدن گروه» را مستند دارد؛ پنهان‌شدن در فاز ورود و روشن‌شدن در نتیجه عین خودشان ماندند |
| **موج ۱۷۲ — F-A5 (ضریب مشاهدهٔ سنی) و F-A11 (رندر درخواست‌محور rAF) اعمال نشدند** | هر دو نیازمند ردیف انحراف پذیرفته‌نشده از پورت وفادار بودند؛ در موج ۱۷۲ به‌عنوان یافته ثبت و موکول به حکم کارفرما شدند — عین خودشان ماندند |

## قرارداد بارنامهٔ نتیجه (پل arcade)

`buildPayload({correct, rounds, blocks, levelIndex, ageYears, detail?})` با نتیجهٔ `{schema_version:1,
game_slug:'counting-boxes-fa', level_index:1..6, end_state:'completed',
score_raw: correct clamp 0..6, age_years: int 3..15|null, metrics:{cb_correct 0..6,
cb_rounds 1..6, cb_blocks 0..200, cb_level 1..6, cb_detail: آرایه ≤۶ آیتم}}` — بدون duration_ms و بدون هیچ
رشتهٔ فارسی. پین‌شده در `src/__tests__/arcade-counting-boxes-criterion.test.ts`.
سنجهٔ اصلی روند: `cb_correct`.

**موج ۱۷۲ (F-A4) — سنجهٔ خام دوره‌ای `cb_detail`:** هر آیتم `{l,u,a,ok,rt}` عددی/بولی
خالص — l: سطح ۱..۶ · u: پاسخ کودک clamp ۰..۹۹ · a: پاسخ درست clamp ۰..۹۹ · ok: درستی
(فقط true) · rt: زمان پاسخ هر دور (ms، clamp ۰..۶۰۰۰۰۰؛ مهر از ورود فاز پاسخ). جهت خطا
(بیش‌شماری/کم‌شماری) از زوج u/a در مصرف‌کننده استخراج می‌شود؛ آیتم بی‌سطح دور ریخته
می‌شود و سقف شش آیتم. یادداشت کارفرما: rt درون detail با روح «بدون duration_ms» سازگار
است — آن پین دربارهٔ کلید ریشهٔ duration_ms است نه سنجهٔ خام دوره‌ای؛ هم‌موج با
`CountingBoxesCompletedMetricKeys` در arcade-schema.ts و آزمون معیار بسته شد. کلیدهای
چهارگانهٔ کهن و دامنه‌هایشان یک بایت تغییر نکردند.
