# پرونده نگاشت — جفت‌یابی بچه‌جانوران (arcade/baby-animal-fa)

**وضعیت (موج ۱.۲۷.۱۶۳، حکم کارفرما: «نزدیک‌ترین به منبع اصلی»):** این پوشه از بازسازی مشاهده‌محور پیشین به **پورت وفادارِ متن‌مأخذ** (faithful source-derived port) تغییر یافت. کد از منبع AGPL-3.0 برگرفته شده و این اقتباس به حکم کارفرما با ذکر انتساب مجاز است.

## منبع

| فیلد | مقدار |
|---|---|
| بازی مرجع | Baby Animal Matching — https://www.freefocusgames.com/games/baby-animal-matching |
| مخزن مرجع | https://github.com/loethen/freefocusgames |
| بازبینی مأخذ | **4b413da** (4b413da3259e73b6759330aa0d442a660fb650a2) |
| فایل‌های مأخذ | `components/GameClient.tsx` (۳۹۶ خط) · `components/FlipCard.tsx` (۹۸ خط) · `page.tsx` · `_shared/app-globals.css` (keyframes `card-match-effect`، خطوط ~۱۴۸–۱۶۲) · `messages/en/games.json` (`games.babyAnimalMatching.gameUI`) |
| لایسنس مرجع | **AGPL-3.0** (README مخزن مبدأ؛ فایل LICENSE در مخزن همراه نشده است) |
| روش اقتباس | **پورت وفادار vanilla** — ترجمه یک‌به‌یک منطق و ظاهر React/Next.js/Tailwind v4 به JS/CSS خالص، تک‌فایلی (هسته خالص بالای فایل + لایه UI زیر نگهبان window)؛ تصویرهای مبدأ کپی و کاهش‌ابعاد شده‌اند |

## هم‌اصلی با منبع (چک‌لیست وفاداری)

| مکانیک منبع | پورت مرکز | محل |
|---|---|---|
| چهار سطح دقیق Easy 3×2/3، Medium 4×2/4، Hard 4×3/6، Expert 4×4/8 | عیناً در `DIFFICULTIES`؛ `LEVELS` هسته خالص با پین سنی ۴/۴/۶/۷ دست‌نخورده | `js/baby-animal.js` |
| کارت سه‌بعدی: `perspective-1000px`، `transform-3d`، `rotate-y-180`، `backface-hidden`، `transition-transform 500ms`، `hover:scale-105` | ترجمه مستقیم utilities تايلویند v4 به CSS خالص | `style/baby-animal.css` |
| پاپ کارت جفت‌شده | keyframes `card-match-effect` **عیناً کپی از app-globals.css** (0.8s ease-in-out، both، pointer-events none) روی بیرونیِ کارت | همان |
| سنجش جفت با تأخیر ۵۵۰ms (`CHECK_DELAY_MS`) و بازگشت نادرست پس از ۸۰۰ms (`FLIP_BACK_MS`) | عیناً همان ثابت‌ها و جریان checkMatchCallback | `js/baby-animal.js` |
| شمارنده حرکت + زمان سپری‌شده + بهترین زمان هر سطح در localStorage | کلید `animalMatchBestTime_{numPairs}` عیناً از منبع؛ تایمر زنده HUD افزوده سندشده | همان |
| جدول با `gridLayouts` (max-w-lg / max-w-2xl / max-w-lg / max-w-sm و pb-[110/110/105/100%]) | عیناً کلاس‌های `ba-max-*` و متغیر `--ba-card-pb` | CSS + JS |
| هشت تصویر بچه‌جانور (`animal-0..7.png`) | کپی از مبدأ؛ با PIL به حداکثر بعد ۵۱۲ و PNG بهینه (≤۱۱۰KB) | `img/` |
| پیش‌بارگیری تصویرها + پوشش بارگیری black/30 + blur | عیناً `preloadImages` و `.ba-loading` | JS/CSS |
| پایان دور: قفل زمان قبل از تأخیر ۶۰۰ms → رکورد → مودال نتایج سفید rounded-xl shadow max-w-sm (حرکت/زمان/بهترین/دشواری) → کانفتی `particleCount:200, spread:120, origin y 0.5, zIndex 100` | عیناً؛ کانفتی بست vanilla بدون کتابخانه (~۳۰ خط) | JS |
| دکمه‌های دشواری `min-w-[80px]` با قفل `(moves > 0 && !showResults) || isLoading` | عیناً + پین سنی مرکز | JS |
| پس‌زمینه گرادیان from-green-300 to-blue-300، rounded-xl، px-4 py-8، تیترهای سفید drop-shadow | عیناً در `.ba-panel` / `.ba-title` | CSS |

## قرارداد بارنامه (دست‌نخورده)

هسته خالص `buildPayload({moves, levelIndex, ageYears})` عیناً حفظ شده است: `level_index` کلامپ ۱..۴، `end_state: "completed"`، `score_raw = efficiencyOf(pairs, moves)` با سقف ۱۰۰، `age_years` عدد صحیح ۳..۱۵ یا null، metrics `{bm_moves clamp 0..200, bm_pairs [3,4,6,8], bm_level 1..4, passed: 1}`. تست معیار `src/__tests__/arcade-baby-animal-criterion.test.ts` بدون تغییر سبز می‌ماند.

## انحراف‌های سندشده از منبع

| انحراف | دلیل |
|---|---|
| **رابط تماماً فارسی، ارقام فارسی، RTL** | مخاطب کودک ایرانی؛ ترجمه `games.babyAnimalMatching.gameUI` (آسان/متوسط/سخت/حرفه‌ای) |
| **حذف ShareModal و دکمه اشتراک** | حکم کارفرما — بدون اشتراک‌گذاری بیرونی |
| **حذف lucide-react / canvas-confetti** | بدون وابستگی؛ کانفتی بست vanilla، آیکن‌ها SVG درون‌خطی |
| **چسب جلسه درمانگر** | صفحه شروع (`ba-open`/`ba-start`)، توقف (`ba-stop`)، پل `ArcadeBridge.begin()/report`، پین سنی `minAge [4,4,6,7]` با `ageCap()` و زنجیره باز شدن `baby-animal-fa-level` — مرکز |
| **تایمر زنده HUD** (نشان «زمان») | افزوده سندشده برای جلسه؛ منبع زمان را فقط در مودال نتایج نشان می‌دهد |
| **صفحه همیشه روشن** | پین توکن روشن با خاصیت بالاتر از پوسته (الگوی موج ۱۶۰/۱۶۱)؛ منبع حالت تاریک دارد |
| **نردبان هشت‌مرحله‌ای (موج‌های ۱.۲۸.۱۳+۱.۲۸.۱۶)** | حکم کارفرما «نردبان رو عمیق تر کن» + «نردبان رو تخصصی تر و عمیق تر کن» — منبع چهار سطح دارد؛ پین‌های سنی ۴/۴/۵/۶/۷/۸/۹/۱۰ و پله‌های ۵×۲/۵×۴/۶×۴/۶×۵ افزوده‌های مرکزند (مکانیک همان جفت‌یابی منبع) |
| **شانزده تصویر بچه‌جانور (animal-0..15.png)** | چهار نشانی تازهٔ موج ۱.۲۸.۱۳ (خرگوش/پاندا/روباه/خرس قطبی) + چهار نشانی تازهٔ موج ۱.۲۸.۱۶ (پنگوئن/خوک/سنجاپ/جغد) — تصویرسازی هم‌سبک تولید مرکز برای سقف قهرمان ۱۵جفت؛ بازتولید تمیز توله خرس قطبی هم‌موج (نسخهٔ ۱.۲۸.۱۳ متن مزاحم داشت) |
| **پلهٔ «افسانه» ۶×۵/۱۵جفت (۱۰+)** | موج ۱.۲۸.۱۶ — سقف قهرمان واقعی؛ سخت‌ترشدن فقط از تراکم جفت، صفر تغییر مکانیک/سنجش 
| **تصویرها کاهش‌ابعاد (۵۱۲px، PNG بهینه ≤۱۱۰KB از ۲۰۸–۳۰۰KB)** | بودجه حجم مرکز؛ کیفیت بصری حفظ شده (RMS < ۳) |
| **سطح دشواری > پین سنی غیرفعال؛ پیش‌فرض = min(بازشده، پین)** | نگه‌داشتن gating سنی فعلی مرکز روی انتخاب آزاد منبع |
| دکمه‌ها و چرخ‌دنده تنظیمات ≥۴۴px | قاعده لمس مرکز — کمی بزرگ‌تر از اندازه مبدأ (۳۶px) |
| پین همیشه‌روشن کامل (حتی OS تیره بدون پارامتر) | الگوی counting-boxes — بازبینی مستقل موج ۱۶۴ |
