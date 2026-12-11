# ATTRIBUTIONS — ارجاع کدها و مکانیک‌های اقتباس‌شده

> **موج ۱.۲۷.۱۷۶ (حکم کارفرما پس از بازی کامل همهٔ بازی‌ها):** چهار بازی بازنشسته و حذف شدند — «ترمز» (پارادایم بازداری پاسخ)، «بساط بازار»، «ردیابی ماهی درخشان» و «نگاه مرکز، نشانهٔ پیرامون» (هر دو ردیف FreeFocusGames همین جدول) — کد/پوسته/کاتالوگ‌شان از مخزن برداشته شد و ردیف‌های تاریخچهٔ نتایج با LEGACY_ARCADE_TITLES خوانده می‌شوند؛ ردیف‌های نگاشتشان در docs/provenance تاریخچه ماندند.

> قرارداد طرح کپی بازی‌های شناختی (بند ۵ قواعد خط تولید): هر ماژول/بانک مأخوذ باید نام مخزن، لینک کامیت دقیق، متن لایسنس و نگاشت «چه چیزی از کجا» داشته باشد. پروندهٔ نگاشت هر بازی: `docs/provenance/<kind>-source.md`.

---

## allenlee9486/schulte-table-trainer — بازی شولتهٔ قدیمی (بسته‌شده — موج ۱.۲۷.۱۶۰)

- **وضعیت:** بانک‌های `schulte1`/`schulte2` با مایگریشن ۰۱۵۲ بازنشسته و **کل کد بازی در موج ۱.۲۷.۱۶۰ حذف شد** (به فرمان کارفرما؛ جانشین: دو بازی تازهٔ `schulte-table-fa`/`rotating-schulte-fa` در ردیف پایین). این ردیف فقط برای نسب‌شناسی دادهٔ تاریخچهٔ پایگاه (0144/0149) نگه داشته شده است.
- **مخزن:** https://github.com/allenlee9486/schulte-table-trainer (MIT) — هیچ کدی از آن دیگر در مخزن نیست؛ پروندهٔ نگاریخ: `docs/provenance/schulte-source.md` (سند تاریخچه)

---

## loethen/freefocusgames — بازی‌های بازنشستهٔ «ردیابی ماهی درخشان» و «نگاه مرکز، نشانهٔ پیرامون» (موج ۱.۲۷.۱۷۶) و بقیهٔ ردیف‌های زنده — دو شولتهٔ تازه (موج ۱.۲۷.۱۶۰)

- **مخزن:** https://github.com/loethen/freefocusgames — مجموعهٔ آزاد بازی‌های تمرکز شناختی (Next.js 15؛ میزبانی عمومی: freefocusgames.com)
- **مبنای اقتباس مکانیک:** سرِ شاخهٔ `main` (راستی‌آزمایی ۲۰۲۶-۱۲-۰۸ از طریق کلون محلی) — **پیاده‌سازی پاک‌اسکریپت (clean-room)؛ هیچ کدی عیناً منتقل نشده است.** فقط مشخصات مکانیک/پارامترها (واقعیت‌های غیرقابل مالکیت) برداشته شد: جدول شولتهٔ کلاسیک ۵×۵ با لمس صعودی ۱..۲۵، فلاش سبز/قرمز، چشم‌پوشی از لمسِ عدد عقب‌تر؛ شولتهٔ چرخان سه‌حلقه‌ای (۶+۱۲+۲۴=۴۲) با سرعت‌های ۲۰/۲۶/۳۳ ثانیه در جهت‌های مخالف و برچسب‌های هم‌فاز وارونه.
- **مصرف در:** `public/arcade/schulte-table-fa/` و `public/arcade/rotating-schulte-fa/` — انحراف‌های سندشدهٔ کارفرما: **حذف کامل تایمر و بهترین‌زمان**، بدون confetti/لیدربورد، ارقام فارسی با faNum، صفحهٔ همیشه‌روشن حتی در embed تیره.
- **پروندهٔ نگاشت:** `docs/provenance/schulte-table-fa-source.md` و `docs/provenance/rotating-schulte-fa-source.md`
- **لایسنس مرجع:** AGPL-3.0 — چون کدی از این مخزن منتقل نشده، محصول ما مشتق آن نیست؛ این ردیف برای صداقت نسب‌شناسی مکانیک آمده است.
- **یادداشت پوشش (موج ۱.۲۷.۱۶۳):** چهار بازی موج ۱.۲۷.۱۶۲ (`baby-animal-fa`، `fish-trace-fa`، `frog-memory-fa`، `peripheral-speed-fa`) هر یک پروندهٔ نگاشت اختصاصی و LICENSE.txt گرفتند اما ردیف ATTRIBUTIONS نگرفتند (شکاف ثبت موج ۱۶۲ که در تور دور ۱ موج ۱۶۳ کشف شد) — از این موج، همین ردیف و ردیف تازهٔ پایین هر شش پورت FreeFocusGames موج ۱۶۲+۱۶۳ را پوشش می‌دهند.

---

## loethen/freefocusgames — دو کاندید میانهٔ §۸ (موج ۱.۲۷.۱۶۳)

- **مخزن:** https://github.com/loethen/freefocusgames — مجموعهٔ آزاد بازی‌های تمرکز شناختی (Next.js 15؛ میزبانی عمومی: freefocusgames.com)
- **مبنای اقتباس مکانیک:** کامیت `4b413da` (سر شاخهٔ `main`، راستی‌آزمایی ۲۰۲۶-۱۲ از طریق کلون محلی) — **پیاده‌سازی پاک‌اسکریپت (clean-room)؛ هیچ کدی عیناً منتقل نشده است.** فقط مشخصات مکانیک/پارامترها (واقعیت‌های غیرقابل مالکیت) برداشته شد: شمارش مکعب‌ها (نمایش ایزومتریک و نردبان شش‌سطحی عین منبع — ۳-۴ مکعبِ الگوی گوشه با مشاهدهٔ ۸۰۰-۱۰۰۰ms تا ۲۰-۲۳ مکعبِ random_fill با ۳۰۰-۴۰۰ms، استخر الگو گوشه/خط/برج/صلیب/پخش و fly-in ۳۰۰۰ms)؛ توقف در ده ثانیه (شمارش درون‌زمانی و توقف روی ده ثانیه، دو حالت عادی/پنهان و رتبه‌گذاری فاصلهٔ میلی‌ثانیه‌ای با مرزهای عین منبع: بی‌نقص <۰٫۰۰۰۰۵s، پیشه‌رس <۰٫۰۱s، نزدیک <۰٫۰۵s، خوب <۰٫۱s).
- **مصرف در:** `public/arcade/counting-boxes-fa/` و `public/arcade/challenge-10-seconds-fa/` — انحراف‌های سندشدهٔ کارفرما: بازسازی Canvas 2D ایزومتریک به‌جای Three.js WebGL و بی‌تایمر مرئی و بی‌امتیاز و بی‌رکورد در شمارش مکعب‌ها؛ تقریب ارقام فارسی روی LED هفت‌قسمتی در توقف در ده ثانیه؛ هر دو با متن آرام فارسی و پایان‌بندی بی‌واژهٔ شکست — شرح کامل در دو پروندهٔ نگاشت پایین.
- **پروندهٔ نگاشت:** `docs/provenance/counting-boxes-fa-source.md` و `docs/provenance/challenge-10-seconds-fa-source.md`
- **لایسنس مرجع:** AGPL-3.0 — چون کدی از این مخزن منتقل نشده، محصول ما مشتق آن نیست؛ این ردیف برای صداقت نسب‌شناسی مکانیک آمده است (فایل LICENSE.txt کنار هر دو بازی).

---

## gabrielecirulli/2048 — عددخانه (اولین بازی کپی‌شدهٔ سطح صفر)

- **مخزن:** https://github.com/gabrielecirulli/2048 — نسخهٔ رسمی بازی ۲۰۴۸ ساختهٔ گابریله چیرولی (JavaScript خالص، بدون وابستگی، بدون گام build)
- **مبنای کپی:** SHA `478b6ec346e3787f589e4af751378d06ded4cbbc` (سر شاخهٔ main، راستی‌آزمایی ۲۰۲۶-۱۲-۰۳ از طریق GitHub API) — برخلاف schulte، این‌بار **کد عیناً منتقل شده است**: هشت فایل `js/*.js` بدون تغییر + `style/main.css` فقط با حذف `@import` فونت بیرونی
- **مصرف در:** `public/arcade/2048-fa/` («عددخانه») — برگردان فارسی RTL با اعداد فارسی، بن‌بست خنثی به‌جای پیام شکست، کلیدهای فضانام‌گذاری‌شدهٔ localStorage، لایهٔ روی‌نویسی `style/fa.css` (فونت Vazirmatn همان‌مبدا، جابه‌جایی floatها، `direction: ltr` برای بورد فیزیکی، احترام به `prefers-reduced-motion`)
- **پروندهٔ نگاشت:** `docs/provenance/arcade-2048fa-source.md`
- **لایسنس (رونوشت از LICENSE.txt ریشهٔ مخزن — عیناً در `public/arcade/2048-fa/LICENSE.txt` نیز موجود):**

```
The MIT License (MIT)

Copyright (c) 2014 Gabriele Cirulli

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

---

# موج RehaCom/Captain's Log — نه بازی سطح صفر (راستی‌آزمایی ۲۰۲۶-۱۲-۰۳)

> همهٔ بازی‌های این بخش در `public/arcade/<slug>/` میزبانی می‌شوند (سطح صفر خط تولید کپی-اول — `docs/games/PIVOT-REHACOM-CAPTAINSLOG.md` بند ۵) و پروندهٔ نگاشت اختصاصی هر کدام در `docs/provenance/<slug>-source.md` است. **متن لایسنس MIT** برای همهٔ ورودی‌های MIT این بخش همان متن استاندارد MIT است که عیناً در `LICENSE.txt` کنار هر بازی نیز موجود است (مخزن‌های jsPsych فایل LICENSE ریشه‌ای ندارند و لایسنس فقط در `package.json` همان پکیج اعلان شده — طبق بند ۳ سند چرخش چکِ لایسنس پکیج‌به‌پکیج انجام شد).

## jspsych/jspsych — پارادایم واکنش ساده (بازی «چراغ واکنش»)

- **مخزن:** https://github.com/jspsych/jspsych — پکیج‌های `@jspsych/plugin-html-keyboard-response` v2.2.0 و `@jspsych/plugin-serial-reaction-time-mouse` v2.2.0، هر دو `"license": "MIT"` (راستی‌آزمایی از `package.json` پکیج؛ SHA سورس مبنا `d6b7bf61…`، سر شاخه هنگام راستی‌آزمایی `9e2b93ba…`)
- **مصرف در:** `public/arcade/alertness-fa/` (معادل ماژول ALTA RehaCom) — **پورت مفهومی** پارادایم واکنش ساده (اندازه‌گیری RT از لحظهٔ محرک، پایان آزمون با پاسخ، مکث پیش‌محرک ISI) در vanilla JS؛ کد خط‌به‌خط منتقل نشده
- **پروندهٔ نگاشت:** `docs/provenance/alertness-fa-source.md` · **لایسنس:** MIT — `public/arcade/alertness-fa/LICENSE.txt`

## پارادایم پژوهشی SART — بازی «نگهبان توجه»

- **مرجع:** Robertson, Manly, Andrade, Baddeley & Yiend (1997), *J. Exp. Psychol.: Applied*, 3(1), 3–17 — https://doi.org/10.1037/1076-898X.3.1.3
- **مصرف در:** `public/arcade/vigilance-fa/` (معادل ماژول‌های SUSA/VIG2 RehaCom) — **پورت مفهومی پارادایم** (SOA=۱۱۵۰ms، محرک ۲۵۰ms، بازداری پاسخ به رقم هدف)؛ جست‌وجوی منبع کدِ لایسنس‌دار بی‌نتیجه بود (فهرست کامل jspsych-contrib ۶۰ پکیج بررسی شد) و **هیچ کدی منتقل نشده** — کد کامل متعلق به همین مخزن است
- **پروندهٔ نگاشت:** `docs/provenance/vigilance-fa-source.md` · **لایسنس:** بدون کد بیرونی

## @jspsych-contrib/plugin-stop-signal — بازی «ترمز»

- **مخزن:** https://github.com/jspsych/jspsych-contrib — پکیج `packages/plugin-stop-signal` v0.1.0، سازندگان Becca Bogstad و Josh de Leeuw، `"license": "MIT"` (راستی‌آزمایی ۲۰۲۶-۱۲-۰۳؛ SHA سر main `f5f3d155…`)
- **مصرف در:** `public/arcade/stop-signal-fa/` — **پورت ساختاری** (معماری آزمون گو/ناگو، پنجرهٔ ۱۰۰۰ms، SSD به‌مثابهٔ frame_delay، ثبت RT با performance.now)؛ پله‌بندی SSD و برآورد SSRT تازه نوشته شده (مبنا staircase ندارد)
- **پروندهٔ نگاشت:** `docs/provenance/stop-signal-fa-source.md` · **لایسنس:** MIT — `public/arcade/stop-signal-fa/LICENSE.txt`

## JitenRajpurohit/Memory-Matching-Game — بازی «جفت‌یاب چهره‌ها»

- **مخزن:** https://github.com/JitenRajpurohit/Memory-Matching-Game — مکانیک از `gameScript.js` سر شاخهٔ `main`؛ لایسنس از `LICENSE` ریشهٔ مخزن: **MIT، «Copyright (c) 2025 Vector Static»**
- **مصرف در:** `public/arcade/memory-match-fa/` (معادل ماژول GESI — حافظهٔ چهره) — پورت مکانیک برگرداندن کارت (ماشین وضعیت turn، بُر فیسر–یتس، شمارش برگشت) به DOM خالص؛ آرایهٔ ایموجی مبنا → چهره‌های SVG خودِ مرکز؛ تایمر مرئی حذف
- **پروندهٔ نگاشت:** `docs/provenance/memory-match-fa-source.md` · **لایسنس:** MIT — `public/arcade/memory-match-fa/LICENSE.txt`

## @jspsych-contrib/plugin-spatial-nback — بازی «ن‌پشت فضایی»

- **مخزن:** https://github.com/jspsych/jspsych-contrib — پکیج `packages/plugin-spatial-nback` v1.1.0، نویسنده A. Hunter Farhat، `"license": "MIT"` (راستی‌آزمایی از `package.json` پکیج)
- **مصرف در:** `public/arcade/spatial-nback-fa/` (معادل ماژول WOME — حافظهٔ فعال، نسخهٔ فضایی) — **پورت ساختار آزمون** (شبکه، جریان stimulus→ISI، نگهبان تک‌پاسخ، درستی بر پایهٔ is_target)؛ تولید دنباله طبق پارادایم Kane et al. 2007 تازه نوشته شده
- **پروندهٔ نگاشت:** `docs/provenance/spatial-nback-fa-source.md` · **لایسنس:** MIT — `public/arcade/spatial-nback-fa/LICENSE.txt`

## @jspsych-contrib/plugin-tower-of-london — بازی «برج برنامه‌ریزی»

- **مخزن:** https://github.com/jspsych/jspsych-contrib — پکیج `packages/plugin-tower-of-london` v1.0.0، نویسنده Josh de Leeuw، `"license": "MIT"` (راستی‌آزمایی ۲۰۲۶-۱۲-۰۳)
- **مصرف در:** `public/arcade/tower-fa/` (معادل ماژول Planning / Tower of London) — **پورت مفهومی** قواعد TOL (چیدمان میله‌ها، tryMove، checkGoal، تعامل دو-لمسی)؛ نردبان ۸ مسئله با BFS کامل فضای حالت راستی‌آزمایی شد؛ رندر SVG/SMIL افزونه → DOM+CSS
- **پروندهٔ نگاشت:** `docs/provenance/tower-fa-source.md` · **لایسنس:** MIT — `public/arcade/tower-fa/LICENSE.txt`

## @jspsych-contrib/plugin-trail-making — بازی «مسیر پیوند»

- **مخزن:** https://github.com/jspsych/jspsych-contrib — پکیج `packages/plugin-trail-making` v0.2.0، نویسنده Josh de Leeuw، `"license": "MIT"` (راستی‌آزمایی ۲۰۲۶-۱۲-۰۳)
- **مصرف در:** `public/arcade/trail-fa/` (معادل ماژول Trail Making) — **پورت مفهومی**؛ فقط تابع تصادفی قطعی LCG عیناً منتقل شده (با یادداشت ارجاع در `js/trail.js`)؛ الگوریتم پراکندن نقاط (فاصلهٔ کمینهٔ ۸۰px، حاشیهٔ امن) پورت و در ۱۵۰۰ حالت راستی‌آزمایی شد
- **پروندهٔ نگاشت:** `docs/provenance/trail-fa-source.md` · **لایسنس:** MIT — `public/arcade/trail-fa/LICENSE.txt`

## @jspsych-contrib/plugin-tangram-game — بازی «تنگرام»

- **مخزن:** https://github.com/jspsych/jspsych-contrib — پکیج `packages/plugin-tangram-game`، نویسنده Josh de Leeuw، `"license": "MIT"` (اعلان در `package.json` پکیج)
- **مصرف در:** `public/arcade/tangram-fa/` (معادل ماژول KONS — دیداری‌ساختنی) — **پورت مفهومی** مکانیک کشیدن/چرخش/قفل قطعه؛ **هیچ کدی عیناً منتقل نشده**؛ هندسهٔ قطعه‌چینی سیلوئت‌ها (مربع و مثلث) با حل‌گر قطعی مالکیت همین مخزن (`scripts/tangram-solver.py`، خارج از باندل) تولید و با آزمون پوشش دقیق (بدون هم‌پوشانی، مساحت کامل) راستی‌آزمایی شد
- **پروندهٔ نگاشت:** `docs/provenance/tangram-fa-source.md` · **لایسنس:** MIT — `public/arcade/tangram-fa/LICENSE.txt`

## @jspsych-contrib/plugin-pursuit-rotor — بازی «دنبال‌رو»

- **مخزن:** https://github.com/jspsych/jspsych-contrib — پکیج `packages/plugin-pursuit-rotor`، نویسنده Josh de Leeuw، `"license": "MIT"` (اعلان در `package.json` پکیج؛ راستی‌آزمایی ۲۰۲۶-۱۲-۰۳)
- **مصرف در:** `public/arcade/pursuit-rotor-fa/` (نگاشت Captain's Log: Visual Motor Skills) — فرمول مسیر چرخان `getTargetPosition` و منطق `isOnTarget` عیناً پورت شد؛ دور سوم (هشتِ لیساژو) و بازخورد درخشش پیوسته افزودهٔ پورت است
- **پروندهٔ نگاشت:** `docs/provenance/pursuit-rotor-fa-source.md` · **لایسنس:** MIT — `public/arcade/pursuit-rotor-fa/LICENSE.txt`

## mathieucaroff/open-pinball-recall — بازی «آینه‌های پنهان»

- **مخزن:** https://github.com/mathieucaroff/open-pinball-recall — نویسنده Mathieu CAROFF، `"license": "ISC"` (راستی‌آزمایی ۲۰۲۶-۱۲-۰۶ از `package.json`؛ سر main `67ce554`)
- **مصرف در:** `public/arcade/pinball-recall-fa/` (معادل ماژول WOME — حافظهٔ فعال، کلون FOSS پین‌بال بازیابی لومی‌زیتِی) — **پورت وفادار منطق**: معناشناسی چرخش آینه‌ها (`bumperTurn`)، ساخت مسیر با تضمین دو آینه (`createTrail`/`createGame`)، شروع لبهٔ تصادفی (`createStart`)، چیدمان آینه‌های بی‌هم‌پوشان (`createBumperArray`) و نردبان سازگارشوی دشواری (`resolveRound`) مطابق منبع؛ زمان نمایش آینه‌ها (پایهٔ ۲۰۰۰ + ۲۰۰ به‌ازای هر آینه) و امتیازدهی `size×bumperCount×10` عین منبع — رندر pixi.js/React → SVG خالص و DOM؛ صفر وابستگی بیرونی؛ RNG seedrandom → mulberry32 قطعی داخلی
- **تفاوت‌های آگاهانه از منبع:** حذف حالت تمرین ثابت و تنظیم‌های نشانی (بدون فعالیت اضافه طبق دستور کارفرما)، پیشروی خودپایه با دکمهٔ «دور بعد» در هر دو سرنوشت (به‌جای خودکارِ یک‌ثانیه‌ای)، حذف صداهای کمکی، متن آرام کودک‌محور فارسی
- **لایسنس:** ISC — `public/arcade/pinball-recall-fa/LICENSE.txt`

## MNaguib2611/Train-of-thoughts- — بازی «قطار افکار»

- **مخزن:** https://github.com/MNaguib2611/Train-of-thoughts- — بازی متن‌باز «Train of Thoughts» (سازندگان: علی اسماعیل، اسلام حنفی، منی عماد، محمد نجیب، محمد طارق) — خودِ بازسازی آزادِ پارادایم «Train of Thought» لومی‌زیتِی؛ مخزن پروندهٔ LICENSE ندارد (راستی‌آزمایی ۲۰۲۶-۱۲ از ریشهٔ مخزن)
- **مصرف در:** `public/arcade/train-of-thoughts-fa/` (معادل هدف «توجه تقسیم‌شده») — **پورت وفادار منطق**: نمودار ریل‌ها و کلیدها (nextId، nextType، firstNextId، firstNextType، direction، state) کپی عینی از `GameInitializer.js`، حرکت گام‌به‌گام و قفل کلید از `moveTrains.js`، جابه‌جایی مسیر کلید از `switchFunction.js` و قاعدهٔ ایستگاه (برابری kind قطار با railId ایستگاه + ۱ و ۱۰۰ امتیاز) عین منبع در هستهٔ خالص `train-core.js` — رندر canvas جواسکریپتی → SVG خالص و DOM؛ صفر وابستگی بیرونی؛ Math.random → mulberry32 قطعی داخلی
- **تفاوت‌های آگاهانه از منبع:** حذف صدا، انتخاب شخصیت، منوی دشواری و ورود اسم؛ جایگزینی منوی سختی با نردبان خودپایهٔ چهار دوره‌ای (۵ تا ۸ قطار، فاصلهٔ تولید ۹۰۰۰ تا ۶۹۰۰ میلی‌ثانیه)؛ حذف آگاهانهٔ kindهای ۲ و ۳ که در گراف منبع به هیچ ایستگاه هم‌نوعی نمی‌رسند (فقط پنج نوع قابل‌رسان تولید می‌شود)؛ بدون شمارندهٔ فشار؛ متن آرام کودک‌محور فارسی
- **لایسنس:** مخزن مبدأ پروانهٔ صریح ندارد — شرح اقتباس و تعهدات در `public/arcade/train-of-thoughts-fa/LICENSE.txt`
