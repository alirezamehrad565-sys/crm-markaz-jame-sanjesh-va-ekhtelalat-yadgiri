# پروندهٔ نگاشت — نگاه مرکز، نشانهٔ پیرامون (arcade/peripheral-speed-fa)

پورت وفادار مبتنی بر منبع از بازی **Double Decision** — حکم کارفرما (موج ۱٫۲۷٫۱۶۳):
«closest to the original source; code derived from the AGPL-3.0 upstream is authorized
with attribution». نسخهٔ پیشین این بازی بازسازی clean-room از پارادایم بود (موج ۱٫۲۷٫۱۶۲)
و در همین موج با پورتِ منبع‌مشتق جایگزین شد.

**توجهِ ریدایرکت upstream:** مسیر `peripheral-speed-training` در مخزن مبدأ یک استابِ
ریدایرکت به `double-decision` است؛ بازی واقعی همان «تصمیم دوگانه» است که همراه آن آرشیو
شده است (`upstream-ref/peripheral-speed-training/double-decision/`). ارجاعِ رسمی بازی در
سایت مبدأ نیز `/games/double-decision` است.

## منبع

| فیلد | مقدار |
|---|---|
| بازی مرجع | Double Decision (پشت‌صحنهٔ peripheral-speed-training) — https://www.freefocusgames.com/games/double-decision |
| مخزن مرجع | https://github.com/loethen/freefocusgames |
| کامیت مبدأ | `4b413da` (SHA 4b413da3259e73b6759330aa0d442a660fb650a2) |
| لایسنس مرجع | **AGPL-3.0** (اعلان README مخزن مبدأ؛ فایل LICENSE در مخزن مبدأ همراه نشده است) |
| روش اقتباس | **پورت وفادار منبع‌مشتق** — ترجمهٔ vanilla از سورس واقعی (React/Next.js/Tailwind/shadcn → JS/CSS/SVG خالص) با مجوز صریح کارفرما و ذکر مبدأ؛ اثر مشتقِ سازگار با AGPL-3.0 (LICENSE.txt پوشهٔ بازی) |

## نگاشت فایل‌های مبدأ → این پورت

| فایل مبدأ | هم‌ارز مرکز | محتوا |
|---|---|---|
| `components/PeripheralSpeedGame.tsx` | `js/peripheral-speed.js` (هستهٔ خالص + ماشین فاز) + `index.html` + `style/peripheral-speed.css` | ماشین فاز دقیق `intro→countdown(۷۰۰ms/گام)→stimulus→mask(۱۲۰ms)→vehicle-answer→location-answer→feedback(۱۱۰۰ms)→results` · ثابت‌ها عین منبع: `INITIAL_DISPLAY_MS=1200`، `MASK_DURATION_MS=120`، `MIN=120`، `MAX=2200`، گزینه‌ها `TRIAL_OPTIONS [10,20,30]` / `SPEED_OPTIONS [800,1200,1600]` / `FIELD_OPTIONS [1,2,3]` · `DISTRACTOR_SIGNS ['P','50','→','!','STOP','H','↗']` · `FIELD_CONFIG` عین منبع (۳۱/۲۸ بی‌مزاحم، ۳۹/۳۶ با ۳ مزاحم، ۴۳/۴۱ با ۷ مزاحم؛ جایگاه‌ها ۰..۷ با `positionStyle` زاویه‌ای) · `VEHICLE_PAIRS` عین منبع برای هر میدان · نمایش تطبیقی خط‌به‌خط `finishTrial`: موفقیت کامل −۱۲۰ بالای ۵۰۰ms وگرنه −۴۰ (کف ۱۲۰)، خطا/ناقص +۲۲۰ (سقف ۲۲۰۰)، بازشدن میدان با سه موفقیت کامل پیاپی همراه جبران +۱۸۰، شمارش `successStreak/pointsTotal/maxFieldReached/fastestCorrectDisplayMs` هم‌نام منبع · پاسخ وسیلهٔ نادرست مستقیم به بازخورد می‌رود (پرسش مکان حذف می‌شود — عین منبع) |
| `_shared/lib/double-decision-score.ts` | `js/peripheral-speed.js` (هستهٔ خالص) | `calculateTrialPoints` = round(100 × ضرایب میدان {1, 1.25, 1.5} × clamp(0.75, 2.5, √(1200/displayMs)))؛ `calculateDecisionRating` = round(pointsTotal/trials/375 × 1000) — فقط برای نمایش پایان‌بندی؛ بارنامهٔ پل arcade همان قرارداد منجمد پیشین می‌ماند |
| `CityRoadBackground` | `style/peripheral-speed.css` + سازندهٔ `ps-bg` | زمین `#dce8df`، نوار آسمانی راست (۹۶px، `rgba(125,211,252,.7)`)، دو جادهٔ SVG (سفید ۴۴/۳۸ با خط‌چین `#94a3a3` در dasharray «13 13»، viewBox 0 0 760 440) عین pathهای منبع؛ جادهٔ سوم (سفید ۳۰، dasharray «11 11») در میدان ≥۲؛ شبکهٔ شهری `repeating-linear-gradient` با opacity ۰٫۴ در میدان ۳ |
| `StimulusScene` / `RouteTarget` / `DistractorSign` / `VisualMask` | همان فایل‌ها | مرکز دایرهٔ ۸۰px سرمه‌ای با حلقهٔ آسمانی و آیکون وسیلهٔ ۴۸px (stroke 1.8) · پلاک هدف با هالهٔ کهربایی `0 0 22px 8px rgba(251,191,36,.65)` و کارت «ROUTE 66» (۴۸px، فشردهٔ ۳۶px در میدان ۳؛ متن ۷px/۱۸px/۱۴px) · مزاحم‌های ۴۰px با نشانِ `DISTRACTOR_SIGNS[index % 7]` و سه شکل باقیماندهٔ جایگاه (دایرهٔ قرمز، مربع آبی، لوزی کهربایی ۴۵°) · نقاب دیداری: الگوی نقطه‌ای radial-gradient در گام ۷px با opacity ۰٫۵۵ + لایهٔ سفید ۰٫۲ · نقطهٔ ثابت‌نگاه قرمز ۸px با حلقهٔ سفید |
| `LocationResponse` | همان فایل‌ها | مرکز LocateFixed ۶۴px، هشت دکمهٔ گرد ۴۸px شماره‌دار (فارسی) با هاور کهربایی عین منبع، پیل پایین «پلاک کجا بود؟» |
| `SettingsDialog` | `index.html` (#ps-settings) + `style/peripheral-speed.css` | چرخ‌دندهٔ SVG درون‌خطی (Settings2)، کارت max-w-384 با سه گروه گزینهٔ ۳تایی (تعداد آزمود / نمایش آغازین / میدان آغازین) + متن راهنما و پندهای منبع، حالت انتخاب `aria-pressed`؛ تنظیمات فقط از شروعِ اجرای بعدی اثر می‌کند (عین `startGame` منبع: کپی به تنظیماتِ فعال) |
| `VehicleAnswer` (فاز) | همان فایل‌ها | پنل `#eef2ed` با پرسش «وسیلهٔ وسط چه بود؟» و دو دکمهٔ کارتی (آیکون ۶۴px با stroke 1.5 + نام فارسی وسیله) |
| `Feedback` / `Results` | همان فایل‌ها | بازخورد سبز/کهربایی با آیکون Check/X و افشای پاسخ؛ پایان‌بندی با امتیاز تصمیم درشت، «در N آزمود از M…» و سه کاشی دقت/بالاترین میدان/کوتاه‌ترین نمایش + دکمهٔ «تمرین دوباره» (RotateCcw درون‌خطی) |
| نمادهای lucide | `js/peripheral-speed.js` (ICON_PATHS) | مسیرهای SVG عین آیکون‌های ISC لوساید جاسازی شده‌اند: `CarFront`/`CarTaxiFront`/`BusFront`/`Truck` برای وسیله‌ها + `LocateFixed`/`Gauge`/`Play`/`RotateCcw`/`Settings2`/`Check`/`X` |
| `page.tsx` + `_shared/messages/en/games.json` (games.doubleDecision.gameUI) | رشته‌های فارسی در `index.html` و `js/peripheral-speed.js` | تمام رشته‌های رابط ترجمهٔ وفادار namespace ی games.doubleDecision («دو تصمیم در یک نگاه»، «وسیلهٔ وسط چه بود؟»، «پلاک کجا بود؟»، «هر دو پاسخ درست بود!»، «وسیلهٔ وسط اشتباه بود»، «جای پلاک اشتباه بود»، «امتیاز تصمیم»، «تمرین تمام شد»، نام وسیله‌ها، راهنماهای تنظیمات) |
| رکوردهای شخصی منبع (`doubleDecisionBestAccuracy`/`doubleDecisionBestRating`) | `peripheral-speed-fa-best-accuracy` / `peripheral-speed-fa-best-rating` | همان رفتار max-persist و نمایش در صفحهٔ آغاز، با فضای‌نام localStorage مرکز |

## انحراف‌های سندشده از منبع (قواعد لحن مرکز)

| انحراف | دلیل |
|---|---|
| **حذف لیدربورد و اشتراک‌گذاری** (`submitScoreToLeaderboard`، `ProgressShareModal`، متن‌های leaderboardRecorded/…) | قواعد لحن کودک‌درمان مرکز (بند ۱۱ RULES.md)؛ نتیجه فقط در پروندهٔ بالینی ثبت می‌شود |
| **ارقام فارسی + رابط راست‌به‌چپ فارسی** | خوانایی کودک ایرانی (الگوی trail-fa)؛ نشان‌های گرافیکی جاده («ROUTE 66»، «50»، فلش‌ها) به‌قرارِ منبع لاتین می‌مانند — بخشی از گرافیک بازی‌اند نه متن رابط |
| **صفحهٔ همیشه روشن** | پین توکن روشن با خاصیت بالاتر از پوسته (الگوی موج ۱۶۰/۱۶۱) — با ?theme=dark پخش‌کننده هم بدنه روشن می‌ماند |
| **قالب جلسه‌محور مرکز** (پردهٔ آغاز/پایان play-open/play-finish پوسته + دکمهٔ توقف + HUD بج‌ای) | یکسانی پوستهٔ آرکید مرکز؛ خودِ ماشین فاز درون صحنه وفادار است |
| **شماره‌گذاری HUD** به‌جای pill مونوی منبع («۳/۲۰ · ۶۵٪») | هم‌ارز محتوایی round/accuracy منبع در قالب بج‌های پوسته |
| **گام «GO» شمارش معکوس نمایش داده نمی‌شود** | در منبع هم مقدار ۰ فقط برای یک فریم رندر می‌شود و بلافاصله فاز محرک آغاز می‌گردد؛ اثر دیداری همان گذار ۳→۲→۱→محرک است |
| **بدون کتابخانهٔ اجرایی** (lucide-react/shadcn/Tailwind حذف) | محدودیت پوشهٔ بازی‌های مرکز؛ آیکون‌ها با مسیر عین منبع درون‌خطی شده‌اند |
| **`fastestMs` بارنامه هنگام صفرِ پاسخِ کامل = ۱۲۰۰** | قرارداد منجمدِ بارنامهٔ مرکز (`ps_fastest_ms` پیش‌فرض ۱۲۰۰)؛ نمایش پایان‌بندی خودش از `fastestCorrectDisplayMs` هم‌منبع استفاده می‌کند |
| **سن از ?age= در کلید `peripheral-speed-fa-age`** | الگوی ثابت بازی‌های آرکید مرکز |
| دکمه‌ها و چرخ‌دندهٔ تنظیمات ≥۴۴px | قاعدهٔ لمس مرکز — کمی بزرگ‌تر از اندازهٔ مبدأ (۳۶px) |
| پین همیشه‌روشن کامل (حتی OS تیره بدون پارامتر) | الگوی counting-boxes — بازبینی مستقل موج ۱۶۴ |

## قرارداد بارنامهٔ نتیجه (پل arcade)

`begin()` روی شروع/دوباره؛ `report()` یک‌بار در پایان جلسه. `score_raw` = درصد موفقیت
دوپاسخ · metrics: `ps_trials` · `ps_both_correct` · `ps_vehicle_correct` ·
`ps_location_correct` · `ps_field_level` · `ps_fastest_ms` · `passed` (دستکم ۷۰٪ —
هم‌آستانهٔ مرجع) — سنجهٔ اصلی روند: `ps_both_correct` (افزایش بهتر). امتیاز تصمیم منبع
(سقف ۳۷۵ برای آزمود، rating 0..1000) درون خودِ بازی برای پایان‌بندی نمایشی محاسبه می‌شود و
وارد بارنامه نمی‌شود. قرارداد هسته در آزمون
`src/__tests__/arcade-peripheral-speed-criterion.test.ts` منجمد است و بدون تغییر می‌گذرد.
