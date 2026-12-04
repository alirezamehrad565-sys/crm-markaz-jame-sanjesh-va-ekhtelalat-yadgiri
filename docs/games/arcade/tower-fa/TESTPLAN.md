# نقشهٔ آزمون و خودبازی بازی «برج برنامه‌ریزی» (tower-fa) — اتصال به پل نتیجهٔ arcade

نسخهٔ ۱٫۰ · مالک: ایجنت نقشهٔ آزمون و سند بصری (موج ۳-c) · قرارداد مادر: docs/games/design/ARCADE-BRIDGE-DESIGN.md (بندهای ۰ تا ۶)
دامنه: طراحی آزمون فقط — در این چرخه هیچ فایل کد یا آزمونی نوشته یا تغییر نمی‌کند و هیچ کامیت و نمی‌سازد.
بازی سوم روی پل: پس از «ترمز» (stop-signal-fa) و «عددخانه» (2048-fa). قالب سند: چون docs/games/arcade/stop-signal-fa/TESTPLAN.md موجود نیست، قالب مرجع همان docs/games/design/ADADKHANEH-TESTPLAN.md است.
قرارداد سرور فرود آمد: docs/games/design/TOWER-SERVER-CONTRACT.md (عامل ۳-b) با ماتریس شماره‌دار بند ۵ (موارد ۱ تا ۱۵) — ردیف‌های بخش ۲ همین سند عیناً به شماره‌های همان ماتریس نگاشت شده‌اند. تنها وابستگی باز تصمیم باند سنی و متن یادداشت سنی از عامل ۳-a است — برچسب [در انتظار ۳-a].

## ۰) نقشهٔ شواهد — خلاصهٔ خوانش‌های مبنای این سند

### ۰-۱) آناتومی بازی (public/arcade/tower-fa)

- ساختار: tower.js یک IIFE با use strict است (js/tower.js:1-2)؛ ارقام فارسی با faNum روی FA_DIGITS (4-10)؛ prefersReducedMotion (12-15) که فقط تأخیر بازخورد حل‌شدن را از ۹۵۰ به ۳۵۰ میلی‌ثانیه می‌کاهد (386).
- مهارها و ظرفیت‌ها: PEG_CAPACITIES برابر ۳ و ۲ و ۱ (17)؛ رنگ‌های توپ R و B و G و Y به کلاس‌های ball-red و ball-blue و ball-green و ball-yellow نگاشت می‌شود (19-24).
- دادهٔ مراحل: LEVELS شش سطح، هر سطح دو مسأله (26-75)؛ کمینهٔ هر مسأله به ترتیب ۲ و ۲ و ۳ و ۳ و ۴ و ۴ و ۵ و ۵ و ۶ و ۶ و ۷ و ۷ است و جمع کمینهٔ دور کامل ۵۴ حرکت است (tower.js:31 تا 72)؛ سقف ستارهٔ هر سطح cap برابر ۴ و ۵ و ۶ و ۸ و ۹ و ۱۰ (29 و 37 و 45 و 53 و 61 و 69)؛ در هر مسأله هر رنگ دقیقاً یک توپ است پس حالت بازی با جایگاه چهار رنگ توصیف می‌شود — مبنای حل‌گر BFS بند ۵.
- نقشهٔ مسیر: renderMap (156-191) ردیف با کلاس play-map__row می‌سازد (158-160) با aria-hidden (160)، گره‌های done و cur و lock (170-183) و خط sr «سطح X از ۶» (185-187)؛ در آغاز صفحه با loadProgress رندر می‌شود (529).
- وضعیت جلسه: session با runMoves و levelMoves و locked (111-121)؛ loadProgress کلید 'tower-fa-level' را می‌خواند و فقط ۰ تا ۶ را می‌پذیرد (85 و 123-131)؛ saveProgress همان کلید را می‌نویسد (133-139).
- حرکت و هدف: tryMove فقط توپ بالای میله را جابه‌جا می‌کند و روی پر بودن میله مقصد رد می‌شود (321-331)؛ شمارندهٔ حرکت +۱ در هر حرکت مؤثر (329)؛ checkGoal برابری دقیق پشتهٔ هر سه میله است با ترتیب (333-342)؛ روی ردِ حرکت denyPeg لرزش ۳۴۰ میلی‌ثانیه می‌دهد بدون هیچ متن شکست (306-319 و 363-367).
- چرخهٔ حل‌شدن: afterMove نشان «برج ساخته شد» را آشکار می‌کند (381-388 به‌ویژه 385) و پس از تأخیر ۹۵۰ یا ۳۵۰ میلی‌ثانیه problemSolved نشان را پنهان و حرکت‌ها را در runMoves و levelMoves می‌نویسد (390-401)؛ ستارهٔ مسأله در problemStars برابر ۳ تا کف کمینه و ۲ تا کمینه+۱ و ۱ تا cap و وگرنه ۰ است (403-408).
- پنل سطح و پایان: showLevelDone کمینهٔ ستارهٔ دو مسأله را می‌گیرد (410-416)، یادداشت «حرکت‌های تو در این سطح: X — کمینهٔ ممکن: Y» می‌نویسد که Y جمع کمینهٔ دو مسألهٔ همان سطح است (422-424)، پیشرفت را ذخیره می‌کند (425-428) و متن دکمهٔ بعدی را در سطح آخر «پایان» می‌گذارد (429-433)؛ showFinish یادداشت «حرکت‌های تو در این دور: X در N مسأله» را می‌نویسد (448-457 به‌ویژه 453-454) — دور کامل بی‌نقص باید دقیقاً «۵۴ در ۱۲ مسأله» بدهد.
- مسیرهای آغاز: دکمهٔ شروع beginRun(Math.min(loadProgress(), LEVELS.length - 1)) صدا می‌زند (512-514) — یعنی کودکِ بازگردنده فقط آخرین سطح را می‌بیند؛ دکمهٔ «دوباره» همیشه beginRun(0) است (515-517)؛ beginRun پرده‌ها را می‌بندد و loadProblem(startLevel, 0) می‌کند (485-495). این ناسازگاریِ «ادامه از آخرین سطح» با «دوباره از صفر» همان پین استقلال از پیشرفت در B7 و M4 است.
- صفحه‌کلید و لمس: کلیدهای ۱ تا ۳ و Escape روی document (497-504)؛ هر میلهٔ لمسی یک .peg-zone با dataset.peg و role=button و tabindex=0 و aria-pressed است (233-248) و Enter یا Space هم onPegTap می‌کند (374-379)؛ عرض هر ناحیه کف ۴۸ پیکسل دارد (zoneSpan 209-217 و tower.css:141) و پین‌شده است (src/__tests__/arcade-wave2-fixes.test.ts:37-45).
- نشانه‌گذاری DOM: شناسه‌ها در tower.js:89-109 برمی‌شمارند: tower-level و tower-problem و tower-moves و tower-restart و tower-goal و tower-play و tower-solved و tower-hint و tower-level-done و tower-level-stars و tower-level-note و tower-next و tower-open و tower-start و tower-map-open و tower-finish و tower-finish-note و tower-map-finish و tower-finish-again — همین فهرست سلکتورهای آزمون است.

### ۰-۲) پوستهٔ بصری و عیب‌های تأییدشدهٔ خودبازی ناظر

- index.html: پوستهٔ مشترک /assets/arcade/shell.css (خط 7) سپس style/tower.css (خط 8)؛ نوار HUD (23-28)؛ بخش هدف و برج (30-39)؛ #tower-solved با attribute hidden در 38؛ پنل سطح (45-50)؛ راهنما با جملهٔ «در این بازی تایمر نیست» (52-54)؛ پردهٔ آغاز با نقشه و دکمهٔ شروع (63-87 به‌ویژه 83 و 84)؛ پردهٔ پایان با پیام مثبت و یادداشت و نقشه و «دوباره» (89-103 به‌ویژه 97 و 98)؛ تنها اسکریپت js/tower.js (105) — تگ پل arcade-bridge.js هنوز وجود ندارد و جست‌وجوی ArcadeBridge در public/arcade/tower-fa/ پوچ است (شاهد ناظر ۵).
- عیب P1 — نشان حل‌شدن از بارگذاری مرئی است: tower.css کلاس .solved-badge را display: block می‌کند (207-219) و هیچ گونهٔ [hidden] برای آن تعریف نشده؛ پس attribute hidden در index.html:38 خنثی می‌شود و کودک از لحظهٔ ورود بازخورد موفقیت می‌بیند. tower.js برعکس درست رفتار می‌کند: beginRun نشان را hidden می‌کند (491) و در afterMove/problemSolved attribute را صحیح می‌چرخاند (385 و 393) — عیب تماماً CSS است و اصلاحش بدون هیچ تغییر JS است.
- عیب P2 — شکستن ردیف نقشه در تبلت: سبک نقشه از /assets/arcade/shell.css می‌آید: .play-map__row با flex-wrap: wrap (154-160)، گره ۴۴ پیکسل (170-178)، ردپا ۲۲ پیکسل (162-168)، کارت max-width: 420 با border ۲ پیکسل و padding افقی ۲۲ پیکسل (33-45 به‌ویژه 36 و 38 و 39). ظرف مفید کارت ۳۷۲ پیکسل است (۴۲۰ منهای ۴ پیکسل border منهای ۴۴ پیکسل padding) و محتوای ردیف ۶ گره + ۵ ردپا برابر ۶×۴۴+۵×۲۲=۳۷۴ پیکسل است؛ دو پیکسل کسری یعنی گره ششم در ۸۳۴×۱۱۱۲ (عمودی، کارت ۴۲۰) به سطر دوم می‌افتد — شاهد ناظر ۴. با box-sizing: border-box سراسری tower.css (8-10) اندازهٔ گره‌ها همان ۴۴ است.
- پالت فعلی tower.css در سند هنری (ART-SPEC.md بخش ۳) با نسبت‌های کنتراست آمده است؛ reduced-motion بلاک tower.css:313-320 و بلاک هم‌ارز shell.css:257-268.

### ۰-۳) قرارداد پل و الگوی ادغام بازی دوم

- قرارداد: پل فایل‌محور arcade-bridge.js با سه تابع begin و report و context روی window (ARCADE-BRIDGE-DESIGN.md:14-24 و arcade-bridge.js:352-405)؛ duration_ms فقط پل می‌سازد (بند ۱ خط 28؛ measureDuration در 177-188 و report در 367) و clonePayload آن را از خروجی بازی حذف می‌کند (190-203)؛ بدون پارامتر bridge پل کاملاً خاموش است (13 و arcade-bridge.js:145-147)؛ seq_done فقط پس از ارسال موفق completed به والد می‌رود (26 و 287-292)؛ پایان بی‌حرکت با visibilitychange/pagehide و latch یک‌بار مصرف (27 و 326-350 و 407-417)؛ صف معلق در '__arcade_bridge_pending' با هش توکن (4 و 237-276).
- الگوی عددخانه که برج کپی می‌کند: تگ `<script src="/assets/arcade/bridge/arcade-bridge.js" defer></script>` پیش از اسکریپت بازی (2048-fa/index.html:127-128)؛ buildPayload خالص با کلیدهای ثابت (shell.js:41-57)؛ begin در کلیک شروع با گارد window.ArcadeBridge (shell.js:266-272 به‌ویژه 268)؛ report در لحظهٔ پایان (shell.js:263)؛ سن کودک از پارامتر ?age= با دامنهٔ ۸ تا ۱۵ و آینه در کلید '2048-fa-age' (shell.js:94-127)؛ پیشرفت در 'adadkhaneh-level' (shell.js:5).
- نکتهٔ ترتیب اسکریپت: پل defer است و tower.js اسکریپت کلاسیک؛ پس tower.js زودتر اجرا می‌شود و فراخوان‌های پل فقط در لحظهٔ کلیک کاربر (زمانی که deferها اجرا شده‌اند) رخ می‌دهند — الگوی گارددار shell.js:268 همین را پوشش می‌دهد و برای برج هم کافی است.
- سرور امروز: ArcadeResultMetricsSchema با سنجه‌های ترمز و عددخانه (routes.ts:122-137)؛ کلیدهای اجباری هر بازی در superRefine جداگانه (ترمز 157-171؛ عددخانه 172-186) و اسلاگ ناشناخته بی‌قاعدهٔ مرحله‌ای (187)؛ transform حذف سنجهٔ بیگانه پیش از ذخیره (188-200 — قرارداد §5-۱۲)؛ endpoint عمومی POST /api/arcade/:token/results (routes.ts:607) و خواندن پروفایل /api/games/children/:childId/arcade-results (484)؛ سرویس arcadeResultReport با هش توکن و ابطال و انقضا و چک اسلاگ و upsert و audit (service.ts:2104-2147)؛ arcadeResultsOfChild با سقف ۵۰ و ترتیب نزولی (service.ts:2149 به بعد)؛ SESSION_ARCADE_GAMES شامل tower-fa است (types.ts:347-358 به‌ویژه 353) و نوع payload در ArcadeResultReportPayload هنوز فقط سنجه‌های ترمز و عددخانه دارد (types.ts:415-436) — افزودن سنجه‌های برج یک شاخهٔ فقط-افزودنی همین Partial است.
- فهرست‌های فرانت: ARCADE_GAMES در rehacom.js ردیف tower-fa را دارد (rehacom.js:244-254 با titleFa «برج برنامه‌ریزی» و group executive و ages min 7)؛ session-mode.js همین فهرست را مصرف می‌کند (session-mode.js:374) و خط نتیجهٔ arcade در arcadeResultLineOf (558-574) امروز دو خانوادهٔ سنجه می‌شناسد: عددخانه (best_tile و moves_count در 565-567) و ترمز (ssrt و stop_rate در 569-570) — شاخهٔ سوم برج باید افزوده شود؛ برچسب «بدون ثبت نتیجه — فقط اجرا» (1196 و 1205) و ستارهٔ arcade در «مجموع ستاره‌های جلسه» نمی‌شمارد (1192-1193). پروفایل: arcadeRowLineFa در student-profile.js (121-134) با همان دو خانواده (126-132) و بخش «فعالیت‌های مستقل» (532-547 و 709-710).

- قرارداد سرور برج (TOWER-SERVER-CONTRACT.md، عامل ۳-b + همگرایی ناظر): سه کلید افزوده با کران بسته — moves_total صحیح ۱ تا ۱۰٬۰۰۰ و perfect_problems صحیح ۰ تا ۱۲ و levels_done صحیح ۱ تا ۶ (بند ۲، کد zod سطرهای 55-57)؛ TowerCompletedMetricKeys پنج‌عضوی (سطر 67)؛ شاخهٔ superRefine برج با سقف score_raw **۰ تا ۱۸** در هر دو end_state و سقف level_index ۱ تا ۶ و اجبار کلیدهای پنج‌گانه روی completed (سطرهای 110-127)؛ transform سه‌شاخه‌ای (سطرهای 132-143)؛ خطوط نمایش قطعی «X سطح · Y حرکت · ستاره‌ها N از ۳» در خلاصه و «تاریخ · برج برنامه‌ریزی · X سطح · Y حرکت» در پروفایل (بند ۴، سطرهای 198-204)؛ فرمول score_raw **قطعی: جمع ستاره‌های سطح‌ها، ۰ تا ۱۸** (رأی ناظر، بند ۲ سطر ۱۵۵ سند قرارداد)؛ e2e درون‌جلسهٔ قرارداد (مورد ۱۴) پس از حل باند محافظه‌کار (سطح‌های ۱ تا ۳ — بدون سن، شکاف P3) انتظار **یک POST completed در پایان باند** دارد (گزارش میان‌راهی ممنوع — D2 سند بازی و یادداشت تولیدکننده سطر ۳۰۲ قرارداد)؛ این چرخه مایگریشن تازه نمی‌خواهد (بند ۳ و ردیف ۱۸ جدول مصرف‌کننده‌ها).

### ۰-۴) موجودی آزمون‌های موجود

- واحد پل: arcade-bridge-core.test.ts یک describe (169) با ۹ آزمون در 170 و 198 و 221 و 249 و 262 و 276 و 290 و 319 و 363 — از جمله حالت مستقل بدون fetch (198-219) و latch (290-318) و صف معلق با هش توکن (363 به بعد)؛ محیط node است و jsdom نیست (vitest.config.ts:8) و sandbox با new Function ساخته می‌شود.
- واحد/خدمات سرور: arcade-bridge-server.test.ts دو describe (94 و 514) با ۲۳ it؛ طلایی ترمز (31-47 و 405-423)، جریان‌های انقضا و ابطال و upsert (194-268)، رفع S1/S2 (269-303)، required keys (304-326)، طلایی عددخانه (341-360)، کامل عددخانه در خلاصه و پروفایل و ابطال (424-451)، مرز مرحلهٔ ۶ (452-461)، upsert عددخانه (462-483)، score_raw ترمز در abandoned (484-492)، دامنهٔ abandoned عددخانه (493-499)، نشت سنجه §5-۱۲ (500-512)، خواندن پروفایل (556-592). tower-fa در این فایل فقط به‌عنوان آیتم دوم گروه‌ها آمده (110 و 199 و 430 و 436 و 598) — هیچ بارنامهٔ برجی آزموده نشده.
- قرارداد نشست: e2e-games-session-contract.test.ts بلوک‌های arcade در 98 و 168 (اسلات warmup/main/closing و اسلاگ بیرون فهرست سفید).
- فرانت: front-session-mode.test.ts پین‌های خط نتیجه در 286 تا 373 (خط کامل ترمز 299-302؛ تخریب نرم 311-312؛ ناتمام 318-324؛ بدون نتیجه 327-331؛ خط عددخانه 340-349 و 353-356؛ بازگشت ترمز پس از شاخهٔ عددخانه 366-373) و پین‌های برچسب 272-275؛ front-student-profile-logic.test.ts describe خط پروفایل در 42-70؛ front-pathway-logic.test.ts ردیف گرمابهٔ برج در 68-73؛ front-games-ui.test.ts فهرست کامل اسلاگ‌ها با tower-fa در 104.
- گیت‌های محتوایی برج: arcade-wave2-fixes.test.ts سه فایل برج را می‌خواند (5-7) و می‌بندد: صفر کامنت و صفر ایموجی در tower.js و tower.css و صفر کامنت HTML (27-35)، کف ۴۸ پیکسل .peg-zone (37-45)، وضعیت انتخاب و صفحه‌کلید (47-60)، بی‌اسکریپت‌درون‌خطی CSP (62-65) — پس هر CSS تازهٔ tower.css باید بدون کامنت باشد.
- e2e مرورگر: چهار spec در e2e/browser — arcade-session.spec.ts (پویش ده صفحه در 24-70 با ورودی tower-fa در 9؛ جریان جلسهٔ واقعی در 72-179؛ بلوک لمس برج در 181-240 که سطح ۱ را با tap واقعی حل می‌کند و یادداشت «کمینهٔ ممکن: ۴» را می‌بیند در 235-239)، adadkhaneh-session.spec.ts (دور مستقل 165-211؛ دور درون‌جلسهٔ کامل با سرور واقعی و seq_done و خلاصه در 214-359 — الگوی مستقیم spec برج)، security-contract.spec.ts و auth-journey.spec.ts.
- راچت: front-gate-hygiene.test.ts سقف پین‌های متن سورس فرانت را ۱۰۰۳ می‌بندد (32-38) و شمارش در 7-29 است — آزمون‌های تازهٔ خط برج باید رفتاری با export باشند نه پین متنی.
- مایگریشن: 0147_arcade_results.sql موجود و در docs/MIGRATIONS.md سطر 197 ثبت است؛ شمارهٔ بعدی 0148 است (docs/MIGRATIONS.md:237)؛ برج به مایگریشن تازه نیاز ندارد چون arcade_results عمومی است — اگر ۳-b پایگاه دیگری لازم بداند، گیت check:migrations-doc سطر سند را می‌بندد.

## ۱) گیت‌های ساخت

نام‌ها دقیقاً از package.json بخش scripts آمده است: typecheck (16) و test (18) و qa:games (29) و smoke:games (28) و check:csp-hash (30) و check:migrations-doc (31) و bench:gate (56) و e2e:browser (57). راچت پین‌ها درون گیت test بسته می‌شود (front-gate-hygiene.test.ts:32-38) و qa:games هم vitest کامل را دوباره می‌بندد (qa-games-pipeline.mjs:209-213).

| شناسه | گیت | دستور | معیار گذر | وضعیت |
|---|---|---|---|---|
| G1 | typecheck | npm run typecheck | exit 0؛ پس از افزودن کلیدهای moves_total و perfect_problems و levels_done به ArcadeResultReportPayload (types.ts:423-435) بدون خطا | [پایدار] |
| G2 | vitest کامل | npm test | همهٔ فایل‌ها passed؛ از جمله ردیف‌های تازه و پایدار بخش‌های ۲ تا ۴ (S1 تا S10 و F1 تا F7 و B1 تا B7) | [پایدار] |
| G3 | راچت پین‌های فرانت | درون G2 — front-gate-hygiene.test.ts:32-38 | سقف ۱۰۰۳ نشکند؛ خط برج با تابع export آزموده شود نه پین متنی (الگوی arcadeResultLineOf) | [پایدار] |
| G4 | qa:games | npm run qa:games | JSON گزارش passed:true و exit 0؛ قواعد RULES از جمله ممنوعیت ایموجی (qa-games-pipeline.mjs:221-242) | [پایدار] |
| G5 | smoke:games | npm run smoke:games | exit 0؛ دیتابیس درون‌حافظه با همهٔ migrations و seed (games-bundle-smoke.mjs:16-23) | [پایدار] |
| G6 | check:csp-hash | npm run check:csp-hash | exit 0؛ برج هیچ اسکریپت درون‌خطی نمی‌افزاید (arcade-wave2-fixes.test.ts:62-65) پس انتظار تغییر صفر | [پایدار] |
| G7 | check:migrations-doc | npm run check:migrations-doc | exit 0؛ برج مایگریشن تازه ندارد؛ اگر ۳-b مایگریت آورد سطرش در docs/MIGRATIONS.md (الگوی سطر 197) | [پایدار] |
| G8 | bench:gate | npm run bench:gate | exit 0؛ سازندهٔ payload تازه و شاخهٔ سوم arcadeResultLineOf و arcadeRowLineFa زیر آستانهٔ پیچیدگی بمانند | [پایدار] |
| G9 | e2e:browser | npm run e2e:browser | چهار spec موجود به‌علاوهٔ spec تازهٔ tower-session سبز؛ webServer موتور روی 8791 (الگوی ADADKHANEH-TESTPLAN.md بند ۳ مورد ۶) | [پایدار] |

ترتیب پیشنهادی: G1 و G2 و G5 و G6 و G7 و G8 و G4 در هر push؛ G9 پیش از merge؛ خودبازی بخش ۵ یک‌بار پیش از انتشار.

## ۲) آزمون‌های سروری — آینهٔ ماتریس قرارداد (TOWER-SERVER-CONTRACT.md بند ۵)

الگو و محل همهٔ ردیف‌ها: src/__tests__/arcade-bridge-server.test.ts (به‌علاوهٔ شاخهٔ برج در routes.ts:122-200 و types.ts:423-435)؛ ستون «قرارداد» شمارهٔ همان مورد در بند ۵ سند ۳-b است. کران‌ها قطعی‌اند: moves_total ۱ تا ۱۰٬۰۰۰ و perfect_problems ۰ تا ۱۲ و levels_done ۱ تا ۶ (قرارداد بند ۲ سطرهای 55-57) و score_raw برج ۰ تا ۱۸ (سطر 111-113) و level_index برج ۱ تا ۶ (سطر 114-116).

| شناسه | قرارداد | سناریو | انتظار | الگو/محل | وضعیت |
|---|---|---|---|---|---|
| S1 | مورد ۲ | POST بارنامهٔ طلایی completed برج: level_index=6 و score_raw=18 و duration_ms=240000 و age_years=8 و metrics با moves_total=54 و perfect_problems=12 و levels_done=6 و stars=3 و passed=1 | 200 با Cache-Control: no-store؛ ردیف arcade_results با group_id گروه و activity_index توکن و metrics_json round-trip و metrics_version='1' و audit با actor صادرکننده | الگوی طلایی عددخانه arcade-bridge-server.test.ts:341-359 | [تازه] |
| S2 | مورد ۳ و ۱۱ | completed برج با حذف تک‌تک کلیدهای پنج‌گانه (سه بارنامهٔ قرارداد به‌علاوهٔ stars و passed) | هر بارنامه 400 VALIDATION_ERROR با path روی metrics.<کلید> و پیام فارسی «اجباری» و بدون نوشتن ردیف؛ فارسی‌بودن همهٔ پیام‌های superRefine برج با الگوی assert فارسی 324 | arcade-bridge-server.test.ts:304-325 و 324 | [تازه] |
| S3 | مورد ۴ | score_raw=19 برای tower-fa در هر دو end_state | 400 با path score_raw و پیام فارسی «۰ تا ۱۸»؛ score_raw=18 پذیرفته؛ score_raw=4 ترمز همچنان 400 می‌ماند | پین 484-491 و شاخهٔ برج قرارداد سطر 111-113 | [تازه] |
| S4 | مورد ۵ | level_index=7 برای tower-fa رد؛ level_index=6 و level_index=3 پذیرفته (تولیدکننده در دور completed همیشه اندازهٔ باند را می‌فرستد — سطح schema مقدارهای پایین‌تر را فقط defensive می‌پذیرد) | 400 با path level_index و پیام «۱ تا ۶»؛ سقف پایهٔ 16 و رفع S1 ترمز دست‌نخورده | قرارداد سطر 114-116؛ آینهٔ 452-460 | [تازه] |
| S5 | مورد ۸ | abandoned حداقلی برج (level_index null و score_raw null و metrics {}) پذیرفته؛ abandoned برج با moves_total=0 و 10001 و perfect_problems=13 و -1 و levels_done=0 و 7 رد؛ abandoned با metrics {stars:2, passed:1} پذیرفته | 200 برای حداقلی و ستاره‌محض؛ 400 VALIDATION_ERROR برای هر کلید بیرون از دامنه — کران پایه روی abandoned هم | آینهٔ 393-403 و 294-301 و 493-498 | [تازه] |
| S6 | مورد ۱۲ | نشت سنجهٔ سه‌ضلعی §5-۱۲: بارنامهٔ برج با ssrt_ms و best_tile و moves_count | 200 اما metrics_json ذخیره‌شده عیناً {moves_total:54, perfect_problems:12, levels_done:6, stars:3, passed:1}؛ به‌علاوهٔ دو جهت معکوس (عددخانه با moves_total و ترمز با perfect_problems حذف پیش از ذخیره) | تعمیم 500-511 به سه‌ضلعی؛ transform سه‌شاخه‌ای قرارداد سطرهای 132-143 | [تازه] |
| S7 | مورد ۶ | ناهم‌خوانی اسلاگ/توکن سه‌راهی: توکن برج با slug ترمز و عددخانه، توکن عددخانه با slug برج | 400 با پیام «هم‌خوان» از سرویس و شمارش arcade_results ثابت | service.ts:2115-2117؛ تعمیم 214-226 | [تازه] |
| S8 | مورد ۷ | upsert برج: دو POST پیاپی با همان توکن | id ثابت و metrics_json نسخهٔ دوم و updated_at نزول‌ناپذیر — پایهٔ «گزارش پایان سطح، آخرین‌نویس‌برنده» | آینهٔ 462-482؛ service.ts:2123-2126 | [تازه] |
| S9 | مورد ۱۳ | زنجیرهٔ خواندن: پس از POST برج، GET /api/games/session-links/:id/results برای آیتم برج no_record=false و result.metrics_json با moves_total؛ خواندن پروفایل ردیف را می‌بیند | پیوستگی سه مسیر گزارش و خلاصه و پروفایل؛ برج آیتم اول گروه | زنجیرهٔ عددخانه 424-450 این بار با tower-fa؛ خواندن پروفایل الگوی 593-613 | [تازه] |
| S10 | مورد ۱ | رگرسیون کل بدون ویرایش: طلایی ترمز (157-192 و 405-422) و طلایی عددخانه (341-359) و upsertها (228-251 و 462-482) و نشت سنجه (500-511) و خواندن پروفایل (514-614) و هستهٔ پل (63-72 و 310-316)؛ انقضا و ابطال عمومی (194-212 و 253-267) که آیتم دومشان tower-fa است | همهٔ آزمون‌های موجود بدون ویرایش سبز می‌مانند؛ توکن برج از قبل صادر می‌شود | arcade-bridge-server.test.ts و arcade-bridge-core.test.ts | [پایدار] |

## ۳) آزمون‌های فرانت — پین‌های خط نتیجه و فهرست‌ها

شکل قطعی خط برج — عین بند ۴ قرارداد ۳-b (سطرهای 198-204) — لبهٔ نمایش، ارقام فارسی، بدون ایموجی:
- خلاصهٔ جلسه، پایان موفق: «برج برنامه‌ریزی — ۶ سطح · ۵۴ حرکت · ستاره‌ها ۳ از ۳» (levels_done به «X سطح»، سپس moves_total به «Y حرکت»، سپس خط مشترک ستاره‌ها؛ ستاره‌ها همیشه برای completed، حتی صفر)
- خلاصهٔ جلسه، ناتمام: «برج برنامه‌ریزی — ناتمام؛ در این جلسه فقط اجرا شد» (شاخهٔ موجود session-mode.js:560، صفر تغییر)
- بدون ردیف: «بدون ثبت نتیجه — فقط اجرا» (برچسب موجود session-mode.js:1196)
- پروفایل، پایان موفق: «۱۴۰۵/۰۹/۱۴ · برج برنامه‌ریزی · ۶ سطح · ۵۴ حرکت» — بدون ستاره
- پروفایل، ناتمام: «۱۴۰۵/۰۹/۱۴ · برج برنامه‌ریزی — ناتمام» (شاخهٔ موجود student-profile.js:123، صفر تغییر)
- تخریب نرم: ردیف برج بدون levels_done فقط «Y حرکت · ستاره‌ها …» می‌دهد؛ شاخه‌بندی با حضور levels_done یا moves_total است نه با game_slug (کد نهایی قرارداد سطرهای 210-229 و 235-253)

| شناسه | سناریو | انتظار | محل | وضعیت |
|---|---|---|---|---|
| F1 | شاخهٔ برج در arcadeResultLineOf خلاصهٔ جلسه (قرارداد مورد ۹): خط کامل با levels_done=3 و moves_total=14 و stars=2 عیناً «برج برنامه‌ریزی — ۳ سطح · ۱۴ حرکت · ستاره‌ها ۲ از ۳»؛ stars=0 به «ستاره‌ها ۰ از ۳»؛ بدون levels_done به «۱۴ حرکت · ستاره‌ها ۲ از ۳» (تخریب نرم)؛ abandoned و بدون result | آزمون رفتاری با import واقعی تابع export‌شده نه پین متنی؛ بدون رقم لاتین؛ پین‌های ترمز و عددخانه (298-372) بدون تغییر سبز | src/__tests__/front-session-mode.test.ts — describe تازه هم‌سبک 335-372؛ پیاده‌سازی کد نهایی قرارداد در session-mode.js:558-574 | [به‌روزرسانی] |
| F2 | شاخهٔ برج در arcadeRowLineFa پروفایل (قرارداد مورد ۱۰): خط کامل «۱۴۰۵/۰۹/۱۴ · برج برنامه‌ریزی · ۳ سطح · ۱۴ حرکت» و ناتمام «۱۴۰۵/۰۹/۱۴ · برج برنامه‌ریزی — ناتمام» | بدون «ستاره» و بدون رقم لاتین؛ خطوط ترمز و عددخانه فعلی (49-69) پایدار بمانند | src/__tests__/front-student-profile-logic.test.ts — itهای تازه؛ پیاده‌سازی کد نهایی قرارداد در student-profile.js:121-134 | [به‌روزرسانی] |
| F3 | بارنامهٔ طلایی سازندهٔ برج (خوراک مورد ۲ قرارداد): کلیدهای ریشه دقیقاً schema_version=1 و game_slug='tower-fa' و level_index و end_state و score_raw و age_years و metrics؛ metrics دقیقاً moves_total و perfect_problems و levels_done و stars و passed؛ دو طلایی: دور کامل بی‌نقص 54 و 12 و 6 و 3 و 1 با level_index=6 و score_raw=18 و دور درون‌جلسهٔ باند محافظه‌کار (سطح‌های ۱ تا ۳، بدون سن) 18 و 6 و 3 و 3 و 1 با level_index=3 و score_raw=9 (فرمول قطعی ناظر: جمع ستاره‌های سطح‌ها — قرارداد بند ۲ سطر ۱۵۵) | مقایسهٔ Object.keys پس از sort تا کلید اضافه/کم زود لو برود؛ stars از problemStars (tower.js:403-408) | فایل تازه src/__tests__/arcade-tower-criterion.test.ts؛ الگوی ADCore در shell.js:41-69 | [تازه] |
| F4 | کلید duration_ms در خروجی سازندهٔ برج نباشد | Object.keys شامل duration_ms نیست؛ پل می‌سازدش (ARCADE-BRIDGE-DESIGN.md:28 و arcade-bridge.js:190-203 و 367) | همان فایل F3 | [تازه] |
| F5 | ردیف برج در فهرست‌های فرانت پابرجاست: ARCADE_GAMES با tower-fa و titleFa «برج برنامه‌ریزی» و گروه executive (rehacom.js:244-254) و فهرست کامل اسلاگ‌ها (front-games-ui.test.ts:104) | بدون تغییر سبز | front-games-ui.test.ts و front-pathway-logic.test.ts:68-73 | [پایدار] |
| F6 | پیشنهاد مسیر برج در باندها (warmup ردیف اول) پابرجاست | بدون تغییر سبز | front-pathway-logic.test.ts:68-73 | [پایدار] |
| F7 | گیت محتوایی موج ۲ برج پابرجا: صفر کامنت و صفر ایموجی در tower.js و tower.css و index.html، کف ۴۸ پیکسل ناحیه‌ها، بی‌اسکریپت‌درون‌خطی | افزودنی‌های CSS و HTML این موج بدون کامنت و بدون اسکریپت درون‌خطی بنویسند تا این گیت سبز بماند | src/__tests__/arcade-wave2-fixes.test.ts:27-65 | [پایدار] |

## ۴) e2e مرورگر

فایل تازه: e2e/browser/tower-session.spec.ts — آینهٔ ساختاری adadkhaneh-session.spec.ts: viewport ۸۳۴×۱۱۱۲ (خط 11)، پاک‌سازی کلیدها با addInitScript پیش از هر goto (99-106)، شنونده‌های diagnostics با ردیاب /api/arcade/ (36-91)، و دو آزمون دور مستقل و درون‌جلسه. کلیدهای localStorage برج که بین دورها پاک می‌شوند: 'tower-fa-level' (tower.js:85) و '__arcade_bridge_pending' (arcade-bridge.js:4).

| شناسه | سناریو | انتظار | محل | وضعیت |
|---|---|---|---|---|
| B1 | پویش ده صفحهٔ آرکید روی ۸۳۴×۱۱۱۲ با ورودی tower-fa (9): پردهٔ tower-open و دکمهٔ tower-start و نقشهٔ tower-map-open پر و بدون ایموجی و بدون خطای کنسول | بدون تغییر سبز | e2e/browser/arcade-session.spec.ts:24-70 | [پایدار] |
| B2 | بلوک لمس برج: حل سطح ۱ با tap واقعی، عرض ناحیه‌ها ≥۴۸، متن نشان‌های HUD و یادداشت «کمینهٔ ممکن: ۴» | بدون تغییر سبز — اصلاح‌های این موج نباید آن را بشکنند | e2e/browser/arcade-session.spec.ts:181-240 | [پایدار] |
| B3 | دور کامل مستقل برج (قرارداد مورد ۱۵ به‌علاوهٔ ادعای کامل‌تر دورِ تمام): پاک‌سازی دو کلید، کلیک tower-start، حل هر ۱۲ مسأله با توالی بهینهٔ BFS از بند ۵-۳، پنل هر سطح و پردهٔ پایان | پایان: tower-finish نمایان با «حرکت‌های تو در این دور: ۵۴ در ۱۲ مسأله»؛ صفر فراخوان /api/arcade و صفر خطای کنسول؛ localStorage بدون '__arcade_bridge_pending' | e2e/browser/tower-session.spec.ts — آزمون اول؛ الگوی adadkhaneh-session.spec.ts:165-211 | [تازه] |
| B4 | دور درون‌جلسهٔ برج با سرور واقعی (قرارداد مورد ۱۴): ورود manager/1234، ساخت گروه با آیتم اول tower-fa و آیتم دوم pursuit-rotor-fa، iframe با src /^\/arcade\/tower-fa\/\?bridge=[0-9a-f]{64}&ai=0$/ (بدون سن — شکاف P3)، حل واقعی هر شش مسألهٔ باند محافظه‌کار (سطح‌های ۱ تا ۳) با ضربهٔ انتخاب-رهاکردن روی .peg-zone، **یک POST completed در پایان باند** با 200 و game_slug='tower-fa' و level_index=3 و score_raw=9 و metrics با moves_total=18 و perfect_problems=6 و levels_done=3 و stars=3 و passed=1، seq_done با index=0 در والد، خلاصهٔ جلسه با خط کامل اجباری «برج برنامه‌ریزی — ۳ سطح · ۱۸ حرکت · ستاره‌ها ۳ از ۳» (مجموع کمینهٔ باند ۳سطحی ۴+۶+۸=۱۸) | الگوی کامل از adadkhaneh-session.spec.ts:214-359 با تشخیص دو-شاخه‌ای به‌سبک 346-355 همان فایل؛ هیچ POST میان‌راهی پس از سطح ۱ و ۲ — فقط یک POST در پایان باند | همان — آزمون دوم | [تازه] |
| B5 | پین بصری نشان حل‌شدن (رفع P1): در بارگذاری صفحه با tower-open نمایان، #tower-solved نباید مرئی باشد (display none)؛ پس از حل نخستین مسأله همان نشان آشکار و سپس پنهان می‌شود | expect(#tower-solved).toBeHidden() در لحظهٔ بارگذاری؛ آشکارشدن فقط در بازهٔ بعد از حرکت پایانی هر مسأله | tower-session.spec.ts | [تازه] |
| B6 | پین نبودِ شکستن ردیف نقشه در ۸۳۴×۱۱۱۲ (رفع P2): boundingBox هر شش .play-map__row > .play-map__node در tower-map-open و tower-map-finish یک y مشترک دارد (اختلاف ≤۱ پیکسل) | هیچ گره‌ای به سطر دوم نمی‌افتد؛ هم‌سبک ادعای هم‌پوشانی ناحیه‌ها در arcade-session.spec.ts:203-206 | tower-session.spec.ts | [تازه] |
| B7 | پین استقلال از پیشرفت (رفع شاهد ۳): addInitScript کلید 'tower-fa-level' را '5' می‌گذارد؛ سپس بارگذاری؛ سپس نقشهٔ آغاز پنج گرهٔ done نشان می‌دهد (فقط نمایش، tower.js:529)؛ سپس کلیک tower-start و ادعای #tower-level عیناً «سطح ۱ از ۶» و #tower-problem «مسألهٔ ۱ از ۲» | دور تازه از پلهٔ اول نردبان شروع می‌شود نه از سطح ۵؛ پس از اصلاح ۳-a مسیر beginRun(0) جایگزین tower.js:513 می‌شود و این آزمون همان را می‌بندد | tower-session.spec.ts | [تازه] |

## ۵) خودبازی ناظر — پروتکل و قرارداد اسکریپت تازه

هدف: یک دور واقعی headless بدون stub مسیر بازی، در حالت مستقل و سپس درون‌جلسه؛ به‌علاوهٔ دو ادعای بصری و یک ادعای استقلال. بودجهٔ زمانی هر دور حداکثر ۳ دقیقه (۵۴ حرکت بهینه یعنی ۱۰۸ کلیک ناحیه با انتظار کوتاه؛ بازخورد ۹۵۰ میلی‌ثانیه‌ای هر مسأله مجموعاً حدود ۱۲ ثانیه).

### ۵-۱) راه‌اندازی

- سرور دقیقاً مثل webServer پلی‌رایت: node scripts/engine/engine.mjs --port 8791 --games-port 8792 --bind 127.0.0.1 --seed و انتظار /health؛ baseURL برابر http://127.0.0.1:8791 با Desktop Chrome و locale fa-IR و viewport ۸۳۴×۱۱۱۲ (arcade-session.spec.ts:20).
- پیش از هر goto با addInitScript پاک‌سازی 'tower-fa-level' و '__arcade_bridge_pending' (الگوی adadkhaneh-session.spec.ts:100-106) و reload.
- شنونده‌ها پیش از goto: pageerror و console(type=error) و requestfailed و response≥400 و ردیاب request برای پیشوند /api/arcade/ (الگو: adadkhaneh-session.spec.ts:36-91).

### ۵-۲) سلکتورهای دقیق DOM

- پرده‌ها و دکمه‌ها: #tower-open و #tower-start و #tower-finish و #tower-finish-again و #tower-next و #tower-restart (index.html:63-103؛ tower.js:89-109).
- ناحیه‌های لمس واقعی: .peg-zone با dataset.peg برابر ۰ تا ۱ از #tower-play (tower.js:233-248) — اسکریپت فقط و فقط روی این عناصر کلیک می‌کند (الزام ناظر)، نه با کلیدهای ۱ تا ۳ که مسیر جایگزین صفحه‌کلید است (497-504).
- شمارنده و نشان‌ها: #tower-moves با متن «حرکت‌های تو: N» (465)، #tower-problem «مسألهٔ X از ۲» (462-464)، #tower-level «سطح X از ۶» (460-461)، #tower-level-done و #tower-level-note (422-424)، #tower-finish-note (453-454)، #tower-solved (38).
- برد هدف: #tower-goal و برد بازی: #tower-play — توپ‌ها div با کلاس ball و ball-<رنگ> (162-167 و 256-261 و 270-275)؛ چیدمان ltr است (index.html:32 و 37 و tower.css:115).

### ۵-۳) حل‌گر BFS و ساخت توالی بهینه

- استخراج مسأله از خود DOM نه از سورس: پس از loadProblem هر سطح، برد هدف از #tower-goal خوانده می‌شود — رنگ هر توپ از کلاس ball-red/blue/green/yellow، میلهٔ آن از left نسبت به عرض برد (pegX برابر عرض/۴ × (i+1)، tower.js:193-195) و ترتیب پشته از top با نزولی (توپ پایین‌تر top بزرگ‌تر دارد؛ positionBall در 201-207). برد آغاز هم از #tower-play به همین روش پیش از هر کلیک.
- حالت BFS = جایگاه چهار رنگ R و B و G و Y روی سه میله با ظرفیت ۳ و ۲ و ۱ (tower.js:17)؛ گام مجاز = برداشتن آخرین پشتهٔ یک میله و گذاشتن روی میلهٔ ناپُر (tryMove در 321-331)؛ هدف = برابری دقیق پشته‌ها با ترتیب (checkGoal در 333-342). فاصلهٔ BFS همان کمینهٔ اعلامی LEVELS است و اسکریپت مساوی بودن BFS با min استخراجی را جداگانه ادعا می‌کند — هر ناهم‌خوانی یعنی دادهٔ LEVELS خراب شده و دور fail است.
- خروجی حل‌گر: برای هر مسأله فهرست جفت‌های [from,to]؛ طول توالی دقیقاً min مسأله.

### ۵-۴) دور مستقل (M1)

1. goto /arcade/tower-fa/؛ انتظار #tower-open؛ تصویر 01-open.png؛ کلیک #tower-start.
2. برای هر ۱۲ مسأله در هر ۶ سطح: خواندن برد هدف و برد آغاز؛ محاسبهٔ BFS؛ اجرای جفت‌کلیک‌ها روی .peg-zone[data-peg]؛ پس از هر جفت انتظار افزایش متن #tower-moves (timeout ۳۰۰۰)؛ پس از حرکت پایانی انتظار آشکارشدن #tower-solved و سپس پنهان‌شدن آن (بازهٔ ۹۵۰ میلی‌ثانیه؛ tower.js:385-393) و رفتن به مسألهٔ بعد یا نمایان‌شدن #tower-level-done.
3. ادعاها در هر سطح: شمارندهٔ همان مسأله دقیقاً برابر min BFS؛ متن #tower-level-note حاوی «کمینهٔ ممکن: X» با X برابر جمع کمینهٔ دو مسألهٔ سطح (۴ و ۶ و ۸ و ۱۰ و ۱۲ و ۱۴)؛ کلیک #tower-next. در سطح ششم متن دکمه «پایان» است (tower.js:429-433).
4. پردهٔ پایان: #tower-finish نمایان با #tower-finish-note عیناً «حرکت‌های تو در این دور: ۵۴ در ۱۲ مسأله»؛ تصویر 03-finish.png.
5. ادعای صفر API: هیچ request با پیشوند /api/arcade/ و بدون '__arcade_bridge_pending' — بدون bridge پل خاموش است (ARCADE-BRIDGE-DESIGN.md:13).

### ۵-۵) دور درون‌جلسه (M2)

- ورود manager/1234 (الگوی arcade-session.spec.ts:75-80)؛ ساخت گروه با POST /api/games/session-links با items شامل {ref:'tower-fa', slot:'main', order:0} و آیتم دوم {ref:'pursuit-rotor-fa', slot:'closing', order:1}؛ استخراج توکن از seq[0].url (سرویس service.ts:1869-1893 دو پارامتر bridge و ai می‌افزاید).
- ناوبری به حالت اجرا با hash گنجینهٔ زنده (الگوی arcade-session.spec.ts:140-143) و جمع‌کنندهٔ seq_done در والد (الگوی adadkhaneh-session.spec.ts:292-299).
- درون قاب: حل واقعی هر دو مسألهٔ سطح ۱ با توالی بهینهٔ BFS بند ۵-۳ روی frameLocator؛ ادعاها: پیام {type:'seq_done', index:0} در والد (arcade-bridge.js:287-292)؛ POST به /api/arcade/<توکن>/results با 200 و بدنه‌ای که game_slug='tower-fa' و level_index=1 و score_raw=5 و metrics با moves_total=4 و perfect_problems=2 و levels_done=1 و stars=3 و passed=1 دارد (قرارداد مورد ۱۴)؛ GET نتایج همان نشست برای آیتم برج no_record=false و result.metrics_json حاوی moves_total (قرارداد مورد ۱۳)؛ پایان جلسه از UI و کارت «برج برنامه‌ریزی» با خط کامل «۱ سطح · ۴ حرکت · ستاره‌ها ۳ از ۳» و ارقام فارسی.
- نکتهٔ گام بعدی (اختیاری برای ناظر): اگر توسعه گزارش پایان سطح را زودتر فرود آورد، تکرار همین دور تا پردهٔ پایان باید شش POST پیاپی با upsert آخرین‌نویس بدهد و ردیف نهایی levels_done=6 و moves_total=54 و score_raw=30 داشته باشد (هم‌خوان با طلایی مورد ۲ قرارداد).

### ۵-۶) ادعاهای عرضی (M3)

- pageerror و console.error و requestfailed و پاسخ‌های بالای ۴۰۰ صفر در کل دور (الگوی arcade-session.spec.ts:27-40).
- تصاویر فقط در /tmp: /tmp/tower-selfplay/01-open.png و 02-mid.png (میانهٔ دور، سطح سوم) و 03-finish.png و 04-bridge-done.png (لحظهٔ seq_done).
- پاک‌سازی بین دورها: دو کلید بند ۵-۱ به‌علاوهٔ reload — باقی‌ماندن 'tower-fa-level' رفتار دور بعد را عوض می‌کند (tower.js:512-514).

### ۵-۷) خودبازی استقلال از پیشرفت (M4)

- با 'tower-fa-level'='5' بارگذاری؛ ادعا: نقشهٔ آغاز پنج گرهٔ done و گرهٔ ششم جاری دارد (فقط نمایش؛ tower.js:529)؛ پس از کلیک #tower-start ادعا: #tower-level «سطح ۱ از ۶» و نخستین مسأله همان مسألهٔ اول سطح یک با کمینهٔ ۲ است؛ سپس دور کامل بند ۵-۴ بدون هیچ میان‌بُر — پین رفتاری تصمیم ۳-a: localStorage فقط برای نقشه می‌ماند و نردبان همیشه کامل است.

### ۵-۸) قرارداد فایل تازهٔ scripts/selfplay-tower-standalone.mjs و پس‌چک شواهد (M5)

- موتور: Node ESM با playwright؛ فقط آرگومان‌های --base-url و --out و --mode (standalone یا session)؛ بدون وابستگی به vitest و بدون stub.
- ورودی: واقعی — کلیک روی .peg-zone؛ هیچ تزریق وضعیت و هیچ دست‌کاری DOM و هیچ فراخوان مستقیم onPegTap.
- جدول دید: viewport ۸۳۴×۱۱۱۲ و locale fa-IR؛ localStorage پاک در آغاز (دو کلید بند ۵-۱).
- اجرا: حل‌گر BFS بند ۵-۳ از روی DOM؛ کلیک‌های واقعی؛ انتظار رندر پس از هر جفت.
- ادعاها: برابری per-problem moves با min BFS برای هر ۱۲ مسأله؛ برابری یادداشت هر سطح با جمع کمینه؛ متن پایان «۵۴ در ۱۲ مسأله»؛ در حالت standalone صفر فراخوان /api/arcade و در حالت session دقیقاً یک POST موفق با بدنهٔ قرارداد مورد ۱۴ (سطح اول)؛ صفر خطای کنسول.
- خروجی: JSON شواهد در --out (پیش‌فرض /tmp/tower-selfplay/evidence.json) با کلیدهای: viewport و startedAt و durationMs و levels[{index, titleFa, problems[{index, minBfs, minDeclared, movesActual, match}], noteOk}] و movesTotalExpected=54 و movesTotalActual و finishNote و arcadeCalls[] و consoleErrors[] و screenshots[] و pass:boolean — exit 0 فقط با pass:true و در غیر این صورت exit 1.
- فایل پس‌چک هم‌خوان: scripts/selfplay-tower-postcheck.mjs فقط همین JSON را می‌خواند و پنج ادعای نهایی (دوازده match و ۵۴ و صفر arcadeCalls و finishNote و noteOk همهٔ سطوح) را دوباره می‌سنجد تا شواهد بین جلسه‌ها قابل اتکا بماند.

## ۶) ریسک‌های آزمون

۱. بازخورد حل‌شدن ناهم‌زمان است: پس از حرکت پایانی، نشان ۹۵۰ میلی‌ثانیه می‌ماند و بعد مسألهٔ بعدی می‌آید (tower.js:385-393)؛ حلقهٔ کلیک باید آشکارشدن و پنهان‌شدن نشان را منتظر بماند وگرنه کلیک‌های مسألهٔ بعد به میله‌های قفل‌شدهٔ لحظهٔ انتقال می‌خورد — گارد session.locked (344-345 و 435) کلیک اضافه را بی‌اثر می‌کند نه خراب.
۲. resize در میانهٔ دور برد را از نو می‌سازد (519-527)؛ خودبازی و e2e اندازهٔ پنجره را ثابت نگه دارند تا توالی کلیک‌ها با مختصات ناحیه‌ها وا نرود.
۳. پارامتر bridge قلابی روی سرور واقعی اعتبار ندارد و ۴۰۴ می‌دهد (service.ts:2108-2111) — دور درون‌جلسه فقط با توکن واقعی گروه آزمایشی مثل بند ۵-۵.
۴. تغییر آیندهٔ دادهٔ LEVELS: هر آنچه در این سند عدد ۱۲ و ۵۴ بسته، از tower.js:26-75 مشتق است؛ اگر داده تغییر کند قرارداد مورد ۲ و ردیف‌های S1 و B3 و M1 باید با عدد تازه به‌روز شوند — اسکریپت خودبازی چون min را از BFS می‌گیرد فقط ادعای «۵۴ در ۱۲ مسأله» را باید از data بخواند نه از ثابت درون‌کد.
۵. عیب P1 اگر رفع نشود در دور خودبازی گمراه‌کننده است ولی fail نمی‌سازد (نشان همیشه مرئی است)؛ پین B5 تنها تلاش پیش از رفع سرخ می‌شود — یعنی ترتیب درست: رفع بصری، سپس گیت مرورگر.

شمار کل ماتریس (بخش‌های ۱ تا ۵): ۳۸ مورد — گیت‌های ساخت ۹ (همه پایدار)، سروری ۱۰ (۹ تازه و ۱ پایدار)، فرانت ۷ (۲ به‌روزرسانی و ۲ تازه و ۳ پایدار)، e2e مرورگر ۷ (۵ تازه و ۲ پایدار)، خودبازی ۵ (هر پنج تازه)؛ جمع تازه ۲۱ و به‌روزرسانی ۲ و پایدار ۱۵.

یادداشت پایانی: هیچ‌یک از موارد این سند ایجنت توسعه را به تغییر معنای کلیدهای موجود بارنامهٔ ترمز و عددخانه مجاز نمی‌داند — سنجهٔ تازهٔ برج فقط با شاخهٔ افزوده در schema و transform و superRefine بسته می‌شود (قاعدهٔ آغازین TOWER-SERVER-CONTRACT.md سطر 5 و ARCADE-BRIDGE-DESIGN.md گام بعدی بند ۵) و شماره‌گذاری مرجع آزمون‌های سروری و فرانت، ماتریس بند ۵ همان سند است.
