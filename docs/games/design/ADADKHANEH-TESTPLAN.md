# نقشهٔ آزمون و خودبازی بازی «عددخانه» (2048-fa) — اتصال به پل نتیجهٔ arcade

نسخهٔ ۱٫۰ · مالک: ایجنت طراحی نقشهٔ آزمون (موج ۱-c) · قرارداد مادر: docs/games/design/ARCADE-BRIDGE-DESIGN.md
دامنه: طراحی آزمون فقط — هیچ فایل کد یا آزمون در این چرخه نوشته یا تغییر نمی‌کند. بازی مرجع پیشین روی همان پل: «ترمز» (stop-signal-fa).

## ۰) نقشهٔ شواهد — خلاصهٔ خوانش‌های مبنای این سند

- ورودی کیبورد عددخانه: KeyboardInputManager روی document به keydown گوش می‌دهد و جهت را از event.which می‌خواند؛ نگاشت 38 بالا و 39 راست و 40 پایین و 37 چپ (مقادیر ۰ تا ۳) به‌علاوهٔ vim و WASD (keyboard_input_manager.js:34-69 به‌ویژه نگاشت 37-50 و خواندن which در 56). کلید R با کد ۸۲ ری‌استارت می‌کند (66-68). لمس: touchstart/touchend روی .game-container با آستانهٔ ۱۰ پیکسل (77-127) و مسیر pointer برای موس و pen (132-173).
- یک حرکت چگونه رخ می‌دهد: emit("move", جهت) → GameManager.move (game_manager.js:9 و 130-191)؛ اگر حرکتی انجام شد یک کاشی تصادفی افزوده و actuate می‌شود (182-190)؛ در ادغام score جمع می‌شود (167) و در رسیدن به ۲۰۴۸ won می‌شود (170).
- DOM پس از هر حرکت: HTMLActuator هر بار .tile-container را کامل خالی و بازسازی می‌کند (html_actuator.js:10 و 21-31 و 51-55)؛ کلاس هر کاشی tile و tile-<مقدار> و tile-position-x-y است (66) و متن کاشی با ارقام فارسی (73). رندر با requestAnimationFrame دو فاز است (21 و 77-80).
- اثبات هدف: shell با MutationObserver روی .tile-container منتظر ظهور .tile-<هدف> است (shell.js:112-134 با LEVEL_GOALS در 4) و در رسیدن، سه ستاره را پر و #dk-finish را نمایان می‌کند و پیشرفت را در کلید 'adadkhaneh-level' می‌نویسد (139-150). «دوباره» (#dk-again) پردهٔ آغاز را با هدف بعدی باز می‌کند (160-162 و 102-110) و #dk-start خودش .restart-button را کلیک می‌کند (153-158).
- کلیدهای localStorage عددخانه: 'adadkhaneh-level' (shell.js:5) و 'adadkhaneh-bestScore' و 'adadkhaneh-gameState' (local_storage_manager.js:22-23)؛ بازیابی صفحهٔ نیمه‌کاره در setup رخ می‌دهد (game_manager.js:36-45).
- قرارداد پل: بارنامهٔ بند ۲ سند طراحی (ARCADE-BRIDGE-DESIGN.md:34-54)؛ duration_ms فقط از پل (بند ۱، خط 28)؛ seq_done پس از completed (خط 26؛ arcade-bridge.js:287-292)؛ abandoned با visibilitychange/pagehide با latch (خط 27؛ arcade-bridge.js:408-417 و 326-350)؛ صف معلق در '__arcade_bridge_pending' با هش توکن (arcade-bridge.js:4 و 237-276)؛ حذف duration_ms از payload بازی در clonePayload (190-203) و افزودنش در report (367).
- مرجع payload: reportPayloadOf ترمز در stop-signal.js:217-237؛ begin در 650؛ report در 856.
- قرارداد سرور امروز: ArcadeResultReportSchema در routes.ts:139-158 با ArcadeResultMetricsSchema ترمز در 122-132 و ArcadeCompletedMetricKeys در 134-137؛ کران‌ها: level_index ۱ تا ۱۶ nullable (142)، score_raw ۰ تا ۳ nullable (144)، age_years ۳ تا ۱۵ nullable (145)، duration_ms ۰ تا ۳٬۶۰۰٬۰۰۰ (146)، metrics partial (147)، superRefine فقط برای completed (148-158). Endpoint عمومی POST /api/arcade/:token/results در routes.ts:565-573 و endpoint پروفایل در 442-445.
- سرویس: صدور توکن پل هنگام ساخت گروه با url دارای bridge و ai (service.ts:1869-1893)؛ خواندن result در sessionGroupResults (2013-2033)؛ ابطال توکن‌ها در revoke (2075-2093)؛ arcadeResultReport با چک اسلاگ (2115-2117) و upsert گروه+بازی (2120-2126) و audit (2134-2138). فهرست سفید شامل 2048-fa است (types.ts:347-358، سطر 357) و نوع payload امروز فقط سنجه‌های ترمز است (types.ts:415-434).
- موجودی آزمون‌های موجود: arcade-bridge-core.test.ts (پل با sandbox دست‌ساز new Function در 142؛ payload ترمز در 63-72)، arcade-bridge-server.test.ts (e2e سرویس کامل؛ golden ترمز 31-47؛ جریان‌های 108 تا 322 و پروفایل 325 تا 425)، e2e-games-session-contract.test.ts (بلوک‌های arcade در 98-129 و 180-206 و 273-276)، e2e/browser/arcade-session.spec.ts (پویش ۱۰ صفحه در 24-70 با ورودی 2048 در 13 و جریان جلسهٔ واقعی در 72-179). فایل‌های stop-signal-e2e اختصاصی در e2e/browser نیست (فقط سه spec موجودند) و newkinds-evidence.test.ts ارجاع arcade ندارد (rg خالی).
- محیط آزمون واحد node است و jsdom در وابستگی‌ها نیست (vitest.config.ts:8)؛ اما grid.js و tile.js عددخانه هیچ ارجاع DOM ندارند (rg خالی) پس GameManager در node بارپذیر است.
- گیت‌ها: qa:games کل vitest را هم اجرا می‌کند (qa-games-pipeline.mjs:209-213) و قواعد RULES.md را می‌بندد (221-242؛ ممنوعیت ایموجی در src)؛ راچت پین‌های فرانت سقف ۱۰۰۳ در front-gate-hygiene.test.ts:32-38 با شمارش در 7-29؛ check:csp-hash هش اسکریپت‌های inline ایندکس را با public/_headers می‌سنجد (check-csp-hash.mjs:12-30)؛ smoke:games دیتابیس درون‌حافظه با همهٔ migrations و seed می‌سازد (games-bundle-smoke.mjs:16-23)؛ playwright با webServer موتور روی 8791 و viewport تبلت از spec (playwright.config.ts:10-19؛ arcade-session.spec.ts:20).
- RTL: ظرف بازی صریحاً direction:ltr دارد (fa.css:30-32) و جای کاشی‌ها با transform فیزیکی ست می‌شود (main.css:234 به بعد) — جهت کلیدها از نظر بصری استاندارد است.

## ۱) ماتریس آزمون

نام‌گذاری: U=واحد، S=schema سرور، E=e2e سرویس، B=e2e مرورگر، M=خودبازی coordinator. برچسب [NEW] یعنی رفتار تازهٔ پس از توسعهٔ شاخهٔ بازی-محور و [KEEP] یعنی رفتار موجود که باید سبز بماند. پاسخ سرور در پوش data است و خطاها VALIDATION_ERROR یا CONFLICT یا NOT_FOUND با پیام فارسی (routes.ts:576-591).

| لایه | شناسه | سناریو | انتظار | وضعیت |
|---|---|---|---|---|
| واحد | U1 | بارنامهٔ طلایی سازندهٔ payload عددخانه در پایان موفقِ رسیدن به هدف مرحلهٔ ۱ | کلیدهای ریشه دقیقاً: schema_version=1 و game_slug='2048-fa' و level_index در ۱ تا ۶ و end_state='completed' و score_raw (امتیاز لحظهٔ ظهور کاشی هدف) و age_years و metrics؛ metrics دقیقاً best_tile و moves_count و stars و passed؛ stars=3 و passed=1 چون shell همیشه سه ستاره می‌دهد (shell.js:139 و 147-149)؛ الگوی مرجع: reportPayloadOf ترمز (stop-signal.js:217-237) | [NEW] |
| واحد | U2 | کلید duration_ms در خروجی سازندهٔ بازی نباشد | Object.keys شامل duration_ms نیست؛ پل خودش می‌سازدش (ARCADE-BRIDGE-DESIGN.md:28) و در clonePayload حذف و در report بازنویسی می‌کند (arcade-bridge.js:190-203 و 367)؛ آزمون قرارداد مشابه arcade-bridge-core.test.ts:241-246 | [NEW] |
| واحد | U3 | شمارندهٔ حرکت دقیقاً +۱ به ازای هر حرکت مؤثر | sandbox گره با بارگذاری tile.js و grid.js و game_manager.js (بدون DOM) و RNG بذرشده با vi.spyOn(Math,'random')؛ دلتای شمارنده برابر دلتای خانه‌های اشغال‌شده (حرکت مؤثر یعنی افزودن یک کاشی تصادفی، game_manager.js:182-183)؛ هندلر move مستقیماً از InputManager قلابی صدا زده می‌شود (game_manager.js:9) | [NEW] |
| واحد | U4 | شمارندهٔ حرکت روی حرکت بی‌اثر یا بازی پایان‌یافته جلو نمی‌رود | با won=true و keepPlaying=false هر move زود برمی‌گردد (game_manager.js:30-32 و 134)؛ شمارنده بدون تغییر و بدون actuate | [NEW] |
| واحد | U5 | بارنامهٔ طلایی ترمز دست‌نخورده | آزمون‌های arcade-stop-signal-criterion.test.ts و payloadOf ترمز در arcade-bridge-core.test.ts:63-72 بدون تغییر سبز | [KEEP] |
| واحد | U6 | قرارداد پل مشترک دست‌نخورده | هر هشت آزمون arcade-bridge-core.test.ts (ساختار فایل، حالت مستقل بدون fetch، POST با هدر و credentials و keepalive، سقف duration، payload نامعتبر، seq_done، latch بی‌حرکت، صف معلق با هش توکن) سبز می‌ماند | [KEEP] |
| schema | S1 | POST بارنامهٔ کامل عددخانه با توکن 2048-fa | 200 با Cache-Control: no-store؛ ردیف arcade_results با metrics_json یکسان round-trip و metrics_version='1' و activity_index درست (الگو: arcade-bridge-server.test.ts:140-175) | [NEW] |
| schema | S2 | دامنهٔ level_index عددخانه: ۱ تا ۶ پذیرفته، ۰ و ۷ رد | امروز سقف عمومی ۱۶ است (routes.ts:142) و ۶ درون آن می‌گنجد؛ اگر dev شاخهٔ بازی-محور با سقف ۶ بسازد باز هم ۷ رد می‌شود — هر دو حالت سبز؛ ۰ در هر دو حالت 400 | [NEW] |
| schema | S3 | score_raw عددخانه با مقدار واقعی بزرگ (مثلاً 1200) | امروز سقف score_raw عدد ۳ است (routes.ts:144 به معنای ستارهٔ ترمز) و چنین payload ای 400 می‌گیرد؛ پس از dev باید 200 شود — محدودهٔ تغییر پس از dev؛ اگر dev فراموش کند این مورد عمداً سرخ می‌ماند و گیت را می‌بندد | [NEW] |
| schema | S4 | completed عددخانه با metrics ناقص (نبودن best_tile یا moves_count) | 400 VALIDATION_ERROR با پیام فارسی و path روی metrics.best_tile یا metrics.moves_count (الگو: arcade-bridge-server.test.ts:287-308)؛ کلیدهای اجباری بازی-محور جایگزین ArcadeCompletedMetricKeys ترمز در superRefine (routes.ts:134-137 و 148-158) | [NEW] |
| schema | S5 | کلید سنجهٔ بیگانه در payload عددخانه (مثلاً ssrt_ms) | با 200 پذیرفته می‌شود اما پیش از ذخیره از metrics حذف می‌شود: metrics_json ذخیره‌شده ssrt_ms ندارد (SERVER-CONTRACT §2 رأی ۳ و §5-۱۲؛ پین رگرسیون: آزمون «نشت سنجه بین بازی‌ها» در arcade-bridge-server.test.ts) | [NEW] |
| schema | S6 | abandoned حداقلی عددخانه (level_index null و score_raw null و metrics {}) | 200 و ردیف end_state='abandoned'؛ superRefine فقط روی completed می‌بندد (routes.ts:148-158)؛ الگو: arcade-bridge-server.test.ts:267-285 | [KEEP] |
| schema | S7 | game_slug ناهم‌خوان با توکن (payload ترمز روی توکن عددخانه و برعکس) | 400 با پیام «هم‌خوان» و بدون نوشتن ردیف (service.ts:2115-2117؛ الگو: arcade-bridge-server.test.ts:197-209) | [KEEP] |
| schema | S8 | توکن منقضی و توکن ابطال‌شده | 409 CONFLICT با پیام «منقضی» و «باطل» (service.ts:2112-2114؛ الگو: arcade-bridge-server.test.ts:177-195 و 236-250) | [KEEP] |
| schema | S9 | upsert گروه+بازی: آخرین‌نویس برنده با id ثابت | POST دوم همان group_id و game_slug ردیف همان را به‌روز می‌کند و updated_at جلو می‌رود (service.ts:2120-2126؛ الگو: arcade-bridge-server.test.ts:211-234) — برای اسلاگ 2048-fa هم باید برقرار باشد | [KEEP] |
| schema | S10 | خواندن پروفایل /api/games/children/:id/arcade-results | ردیف 2048-fa در خروجی نزولی created_at با سقف ۵۰ و Cache-Control: no-store و دسترسی نقش‌محور (routes.ts:442-445؛ الگو: arcade-bridge-server.test.ts:367-402) | [KEEP] |
| e2e سرویس | E1 | جریان کامل عددخانه: ساخت گروه با آیتم 2048-fa و آیتم دوم → استخراج توکن از seq[0].url → POST بارنامهٔ طلایی → sessionGroupResults آیتم arcade با no_record=false و فیلد result → endpoint پروفایل ردیف دارد → ابطال گروه → POST بعدی 409 | قالب از arcade-bridge-server.test.ts کپی شود: صدور توکن و ادعای url با bridge و ai در 88-99 و 108-138، POST و results در 140-175، پیوستگی پروفایل در 404-424، ابطال در 236-250؛ regex url از service.ts:1889 | [NEW] |
| e2e سرویس | E2 | همهٔ آزمون‌های arcade-bridge-server.test.ts فعلی (۱۶ it در دو describe) | بدون تغییر سبز می‌مانند؛ شاخهٔ بازی-محور نباید مسیر ترمز را بشکند | [KEEP] |
| e2e سرویس | E3 | یکسانی فهرست اسلاگ سرور و کلاینت | SESSION_ARCADE_GAMES شامل 2048-fa (types.ts:347-358) ترتیب و عنوان برابر ARCADE_GAMES کلاینت (e2e-games-session-contract.test.ts:273-276) | [KEEP] |
| e2e سرویس | E4 | اسلاگ ناشناختهٔ آرکید همچنان مثل بسته رفتار می‌شود | 400 با پیام «مأموریت زمان‌بندی‌شده‌ای یافت نشد» (e2e-games-session-contract.test.ts:168-178) | [KEEP] |
| e2e مرورگر | B1 | پویش ۱۰ صفحهٔ آرکید روی تبلت ۸۳۴×۱۱۱۲ شامل 2048-fa: پردهٔ آغاز dk-open و دکمهٔ dk-start و نقشهٔ dk-map پر و بدون ایموجی و بدون خطای کنسول و بدون درخواست ناموفق | ARCADE_PAGES از امروز ورودی 2048-fa دارد (arcade-session.spec.ts:13 و 20 و 24-70)؛ همین آزمون بدون تغییر سبز می‌ماند | [KEEP] |
| e2e مرورگر | B2 | دور کامل مستقل: بازکردن و شروع و حرکت با کلید تا ظهور .tile-container .tile-64 و پردهٔ پایان با سه ستارهٔ is-filled و «دوباره» تا آغاز هدف ۱۲۸ — با صفر فراخوان /api/arcade در کل دور | شنوندهٔ request هیچ URL با پیشوند /api/arcade نبیند و localStorage بدون __arcade_bridge_pending (arcade-bridge.js:4)؛ مبنا: بدون bridge پل خاموش است (ARCADE-BRIDGE-DESIGN.md:13؛ رفتار آزموده در arcade-bridge-core.test.ts:198-219) | [NEW] |
| e2e مرورگر | B3 | دور درون‌جلسه با سرور واقعی: ورود manager/1234، POST /api/games/session-links با آیتم اول 2048-fa، ورود به state اجرا، قاب iframe با src دارای bridge و ai، حرکت واقعی کیبورد تا هدف، دریافت postMessage نوع seq_done با index=0 در والد، و POST /api/arcade/<توکن>/results با پاسخ 200 | seq_done فقط پس از ارسال موفق completed (arcade-bridge.js:287-292 و 372-377)؛ الگوی ورود از arcade-session.spec.ts:75-80 و گرفتن POST ساخت گروه از 125-133 و regex قاب از 136-139 | [NEW] |
| e2e مرورگر | B4 | خلاصهٔ جلسه پس از دور B3: کارت عددخانه با خط نتیجهٔ بازی‌محور (نه «بدون ثبت نتیجه — فقط اجرا») و مجموع ستاره‌ها به‌روز | arcadeResultLineOf شاخهٔ عددخانه می‌گیرد (الگوی پین‌های ترمز: front-session-mode.test.ts:286-333)؛ متن خط شامل «عددخانه» و ارقام فارسی و بدون ایموجی | [NEW] |
| e2e مرورگر | B5 | سازگاری moves_count و best_tile بارنامهٔ ثبت‌شده با مشاهدهٔ واقعی | moves_count بزرگ‌تر از ۵۰ و کوچک‌تر یا مساوی شمار کلیدهای فشرده‌شدهٔ ثبت‌شده در اسکریپت؛ best_tile بزرگ‌تر یا مساوی ۶۴؛ score_raw برابر متن .score-container پس از نگاشت ارقام فارسی | [NEW] |
| خودبازی | M1 | دور مستقل مرحلهٔ ۱ با راهبرد گوشه تا کاشی ۶۴ و پردهٔ پایان | بند ۲-۳ | [NEW] |
| خودبازی | M2 | ادعای صفر فراخوان /api/arcade در دور مستقل | بند ۲-۴ | [NEW] |
| خودبازی | M3 | دور درون‌جلسه با توکن واقعی و seq_done و POST موفق | بند ۲-۵ | [NEW] |
| خودبازی | M4 | ادعاهای عرضی: بدون خطای کنسول، تصاویر در /tmp، فالبک حرکت بیش از ۵۰ | بند ۲-۷ و ۲-۸ | [NEW] |

شمار کل: ۲۹ مورد — واحد ۶ (۴ تازه و ۲ نگهداشت)، schema ۱۰ (۵ تازه و ۵ نگهداشت)، e2e سرویس ۴ (۱ تازه و ۳ نگهداشت)، e2e مرورگر ۵ (۴ تازه و ۱ نگهداشت)، خودبازی ۴ (هر چهار تازه).

### ۱-۱) روش فنی آزمون‌های واحد بدون مرورگر

الگو عیناً از arcade-bridge-core.test.ts است: آن آزمون در node اجرا می‌شود و با new Function('window', bridgeJs)(sandboxWindow) در خط 142 ماژول را درون sandbox دست‌ساز بار می‌کند؛ vitest environment آن node است (vitest.config.ts:8) و jsdom در وابستگی‌ها نیست.

- برای U3 و U4: tile.js و grid.js و game_manager.js با یکدیگر در یک sandbox خوانده و با new Function اجرا می‌شوند؛ StorageManager قلابی (getBestScore صفر و getGameState null و setGameState توخالی) و Actuator قلابی (actuate و continueGame توخالی) و InputManager قلابی که هندلرهای move و restart و keepPlaying را ثبت می‌کند ساخته می‌شوند (سیم‌بندی در game_manager.js:3-11)؛ سپس مستقیماً هندلر move با جهت ۰ تا ۳ صدا زده می‌شود؛ قطعی‌سازی با vi.spyOn(Math,'random') تا جای کاشی‌ها ثابت باشد (addRandomTile در game_manager.js:69-76 با آستانهٔ 0.9 برای مقدار ۲).
- برای U1 و U2: پیشنهاد می‌شود dev سازندهٔ payload را به‌صورت سازندهٔ سراسری در فایل مستقل js/payload_builder.js تعریف کند (سبک سازنده‌های سراسری موجود مثل KeyboardInputManager در keyboard_input_manager.js:1 و LocalStorageManager در local_storage_manager.js:21) تا آزمون فقط همان فایل را در sandbox بخواند و ادعای کلیدها را بگیرد؛ اگر dev آن را درون IIFE اسکریپت shell.js نگه دارد، sandbox باید stub کامل document با getElementById برای ده شناسه (shell.js:15-26) و querySelectorAll('.play-finish__star') با طول ۳ و MutationObserver قلابی بدهد — ممکن اما شکننده؛ گزینهٔ فایل مستقل ترجیح دارد.
- ادعای «کلیدها دقیقاً» با مقایسهٔ آرایهٔ Object.keys پس از sort انجام شود نه با toMatchObject، تا کلید اضافه یا کمبود زودتر لو برود.

## ۲) پروتکل خودبازی coordinator

هدف: یک دور واقعی بازی عددخانه با مرورگر headless بدون stub مسیر بازی، در حالت مستقل و سپس درون‌جلسه. بودجهٔ زمانی: هر دور حداکثر ۳ دقیقه (حلقهٔ حرکت با انتظار کوتاه؛ در حالت بد وابسته به تصادفی‌بودن تا ۹۰ ثانیه).

### ۲-۰) راه‌اندازی سرور و مرورگر

- دستور سرور دقیقاً همان webServer پلی‌رایت: node scripts/engine/engine.mjs --port 8791 --games-port 8792 --bind 127.0.0.1 --seed (playwright.config.ts:15) و انتظار سبز شدن http://127.0.0.1:8791/health (خط 16). اگر پورت آزاد است می‌توانی از reuseExistingServer هم بهره بگیری (خط 17) — یعنی اگر e2e:browser تازه رفته باشد همان سرور کافی است.
- baseURL برابر http://127.0.0.1:8791 با Desktop Chrome و locale fa-IR (playwright.config.ts:10-12) و viewport تبلت ۸۳۴ در ۱۱۱۲ (arcade-session.spec.ts:20). شنونده‌ها را پیش از هر goto وصل کن: pageerror و console(type=error) و requestfailed و response با status بالای ۴۰۰ (الگو: arcade-session.spec.ts:27-40).

### ۲-۱) مکانیسم ورودی که اسکریپت باید استفاده کند

- KeyboardInputManager روی document گوش می‌دهد به keydown و جهت را از event.which می‌خواند (keyboard_input_manager.js:53 و 56). نگاشت کدها: 38 بالا=۰ و 39 راست=۱ و 40 پایین=۲ و 37 چپ=۳؛ به‌علاوهٔ vim 75/76/74/72 و WASD 87/68/83/65 با همان مقادیر (keyboard_input_manager.js:37-50).
- کلیدهای ترکیبی نادیده گرفته می‌شوند و کلید جهت preventDefault می‌شود (54-60)؛ کلید R با کد ۸۲ بازی را ری‌استارت می‌کند (66-68) — پس اسکریپت فقط و فقط Arrow* بفرستد و هرگز حرف r فشار ندهد.
- در پلی‌رایت کافی است قاب یا صفحه focus شود و سپس page.keyboard.press('ArrowDown') و 'ArrowLeft' — رویداد trusted با which طبیعی ۴۰ و ۳۷ می‌رسد. ساخت رویداد مصنوعی با KeyboardEvent توصیه نمی‌شود چون which و keyCode از init ست نمی‌شوند.
- مسیر لمسی هم موجود است: کشیدن روی .game-container با آستانهٔ ۱۰ پیکسل (keyboard_input_manager.js:80-127 با emit در 125) و کشیدن موس از مسیر pointer (132-173)؛ برای خودبازی از کیبورد می‌رویم چون قطعی‌تر و بی‌کدبردار است.

### ۲-۲) سلکتورهای دقیق DOM

- کاشی‌ها پس از هر حرکت در .tile-container از نو ساخته می‌شوند (html_actuator.js:10 و 21-31 و 51-55) و کلاس هر کاشی tile و tile-<مقدار> و tile-position-x-y است (html_actuator.js:66)؛ سلکتور هدف دقیق مرحلهٔ ۱: .tile-container .tile-64 — همان که shell در shell.js:134 می‌بیند. متن کاشی با ارقام فارسی است (html_actuator.js:73).
- امتیاز در .score-container و بهترین در .best-container (html_actuator.js:114-133؛ نگاشت وارونهٔ ارقام با FA_DIGITS در shell.js:7-11 و html_actuator.js:1-7).
- پرده‌ها و دکمه‌ها: #dk-open و #dk-finish و #dk-start و #dk-again (متن «دوباره») و #dk-finish-unlock و سه ستارهٔ .play-finish__star (index.html:17 و 35 و 39 و 44-46 و 49-50)؛ دکمهٔ ری‌استارت .restart-button (index.html:65) که خود shell پس از شروع کلیکش می‌کند (shell.js:153-158) و دکمهٔ «ادامه بده» .keep-playing-button (index.html:72).

### ۲-۳) مرحلهٔ الف — دور مستقل (M1)

1. page.goto('/arcade/2048-fa/')؛ پاک‌سازی چهار کلید localStorage طبق بند ۲-۶ و reload تا از مرحلهٔ ۱ با هدف ۶۴ شروع شود (پیش‌فرض unlocked:1 در shell.js:61 و LEVEL_GOALS در shell.js:4).
2. انتظار نمایان بودن #dk-open؛ کلیک #dk-start؛ انتظار پنهان شدن پرده و دیده شدن دو کاشی آغازین در .tile-container (game_manager.js:62-66 و startTiles=2 در 7).
3. حلقهٔ راهبرد گوشه: تناوب ArrowDown و ArrowLeft؛ هر جفت هشتم یک ArrowRight و هر دوازدهم یک ArrowUp برای شکستن بن‌بست؛ هر حرکت با انتظار تغییر شمار فرزندان .tile-container یا متن .score-container با timeout ۳۰۰۰ میلی‌ثانیه (رندر دو فاز requestAnimationFrame در html_actuator.js:21 و 77-80). سقف N=۶۰۰ حرکت.
4. موفقیت: ظهور .tile-container .tile-64 → سپس انتظار #dk-finish نمایان با هر سه ستارهٔ کلاس is-filled (shell.js:139 و 147-150) و نمایان شدن #dk-finish-unlock چون unlocked از ۱ به ۲ رفته (shell.js:140-146).
5. ثبت امتیاز: متن .score-container با نگاشت وارونهٔ ارقام فارسی به عدد لاتین؛ ثبت شمار حرکت‌های مؤثر (شمار انتظارهای موفق).
6. کلیک #dk-again (index.html:50) → انتظار #dk-open نمایان با kicker «مرحلهٔ امروز: کاشی ۱۲۸» (shell.js:102-110 به‌ویژه 104)؛ سپس کلیک #dk-start و چند حرکت نخست مرحلهٔ ۲ تا ری‌استارت بردِ سطح دوم ثابت شود — دور کامل مرحلهٔ ۲ لازم نیست.

### ۲-۴) مرحلهٔ ب — ادعای صفر فراخوان API در حالت مستقل (M2)

- از پیش page.on('request') و page.on('response') را وصل کن و در پایان دور assert کن هیچ URL با پیشوند /api/arcade دیده نشده و localStorage کلید __arcade_bridge_pending ندارد (arcade-bridge.js:4).
- مبنای قرارداد: بدون پارامتر bridge پل شنوندهٔ خاموش است و هیچ fetch و هیچ نوشتن localStorage و هیچ seq_done ندارد (ARCADE-BRIDGE-DESIGN.md:13؛ رفتار آزموده در arcade-bridge-core.test.ts:198-219).

### ۲-۵) مرحلهٔ ج — دور درون‌جلسه با سرور واقعی (M3)

- توکن قلابی ?bridge=FAKE&ai=0 برای سرور واقعی اعتبار ندارد: سرویس توکن را هش و در arcade_bridge_tokens می‌جوید و بی‌یافتن ۴۰۴ می‌دهد (service.ts:2104-2114)؛ پس فقط مسیر واقعی زیر:
1. ورود از رابط: goto '/' و پر کردن #login-username با manager و #login-password با 1234 و انتظار #/dashboard (الگو: arcade-session.spec.ts:75-80).
2. ساخت گروه: از context همان صفحهٔ واردشده با fetch به POST /api/games/session-links با body شامل child_id دانش‌آموز آزمون و items شامل {ref:'2048-fa', slot:'warmup', order:0} و آیتم دوم {ref:'pursuit-rotor-fa', slot:'closing', order:1}؛ پاسخ در پوش data با session_id و seq می‌آید؛ این همان POST ای است که spec موجود با waitForResponse می‌گیرد (arcade-session.spec.ts:125-133) و سرور برای آیتم arcade توکن می‌سازد و به url دو پارامتر bridge و ai می‌افزاید (service.ts:1869-1893) و اسلاگ 2048-fa در فهرست سفید است (types.ts:357).
3. از seq[0].url توکن bridge را استخراج کن. دو گزینهٔ مجاز: navigate به state واقعی نمای جلسه با hash #/games?session=1&s=run&sid=<session_id>&i=0 (الگوی URL در arcade-session.spec.ts:140 و گنجینهٔ gmk_session_live در 141-143) یا والد مینیمال با setContent و iframe با src همان url (هم‌مبدا است و frame-ancestors self هم‌مبدا را مجاز می‌داند — ARCADE-BRIDGE-DESIGN.md بند ۵). گزینهٔ اول ترجیح دارد چون قرارداد session-mode را هم می‌پوشاند و با spec موجود هم‌خوان است.
4. پیش از پایان بازی در والد شنوندهٔ window.addEventListener('message') بگذار که پیام‌های type==='seq_done' را در window.__seqDone جمع کند؛ قاب به والد با location.origin می‌فرستد (arcade-bridge.js:278-292).
5. داخل قاب: focus با کلیک روی .game-container (کلیک ساده حرکت نمی‌دهد چون آستانهٔ ۱۰ پیکسل است — keyboard_input_manager.js:123) و همان حلقهٔ راهبرد گوشهٔ بند ۲-۳ تا ظهور .tile-container .tile-64.
6. ادعاها: window.__seqDone شامل {type:'seq_done', index:0} شده؛ یک POST به /api/arcade/<توکن>/results با status 200 رخ داده (شنوندهٔ response)؛ body آن POST شامل best_tile بزرگ‌تر یا مساوی ۶۴ و moves_count سازگار و stars=3 و passed=1؛ پایان جلسه از UI با .gmk-sess__end و تأیید مودال (الگوی arcade-session.spec.ts:160-161) و کارت عددخانه در .gmk-sess__sumcard بدون برچسب «بدون ثبت نتیجه — فقط اجرا» (برچسب فعلی پین‌شده در front-session-mode.test.ts:272).
7. توجه زمانی: این مرحله پس از توسعه اجرا می‌شود؛ اگر پیش از توسعه اجرایش کنی score_raw بزرگ‌تر از ۳ به‌دلیل S3 رد می‌شود و ۴۰۰ می‌بینی — این طبیعی و امضای نبودِ شاخهٔ بازی-محور است.

### ۲-۶) کلیدهای localStorage که بین دورها و بین آزمون‌ها باید پاک شوند

- 'adadkhaneh-level' — پیشرفت مراحل و ستاره‌ها (shell.js:5 و 53-59)
- 'adadkhaneh-gameState' — وضعیت صفحهٔ نیمه‌کاره (local_storage_manager.js:23)؛ اگر نماند GameManager همان صفحه را بازیابی می‌کند و نه صفحهٔ تازه (game_manager.js:36-45)
- 'adadkhaneh-bestScore' — بهترین امتیاز (local_storage_manager.js:22)
- '__arcade_bridge_pending' — رکورد معلق پل، فقط در آزمون‌های درون‌جلسه (arcade-bridge.js:4)
- روش: page.evaluate با removeItem روی هر چهار کلید و سپس reload؛ هر test پلی‌رایت context تازه دارد ولی درون یک اسکریپت خودبازی که چند دور پشت هم بازی می‌کند پاک‌سازی بین دورها اجباری است وگرنه دور دوم با هدف بالاتر آغاز می‌شود و .tile-64 هرگز نمی‌آید.

### ۲-۷) ادعاهای عرضی کل دور (M4)

- pageerror و console.error از لحظهٔ goto تا پایان صفر؛ requestfailed و پاسخ‌های بالای ۴۰۰ صفر (الگوی جمع‌آوری arcade-session.spec.ts:27-33 و 62-63).
- تصاویر فقط در /tmp: /tmp/adadkhaneh-selfplay/01-open.png و 02-midboard.png (میانهٔ دور) و 03-finish.png (پردهٔ پایان با ستاره‌ها) و 04-bridge-done.png (لحظهٔ seq_done در والد).

### ۲-۸) فالبک اگر هدف در N=۶۰۰ حرکت ساخته نشد

- دور را fail نده به شرط سه ادعا: شمار حرکت‌های مؤثر بیش از ۵۰؛ بدون خطای کنسول؛ منطق پرده سالم یعنی کلیک .restart-button صفحه را به دو کاشی بازمی‌گرداند و #dk-open با کلیک #dk-start دوباره رفتار درست دارد.
- در آزمون e2e مرورگر B2 همین فالبک را با حد اکید حرکت بیش از ۵۰ و بدون رسیدن به هدف به‌صورت مسیر skip شرطی مستند کن تا flakiness تصادفی‌بودن کاشی‌ها گیت را نشکند؛ رسیدن به کاشی ۶۴ با راهبرد گوشه در عمل نرمال است و فالبک فقط بیمه است.

## ۳) گیت‌های پیش از انتشار

۱. typecheck — دستور npm run typecheck (tsc --noEmit؛ package.json بخش scripts). سبز: خروجی خالی و exit 0. پس از تغییر types.ts برای شاخهٔ بازی-محور (نوع ArcadeResultReportPayload در types.ts:415-434 امروز فقط سنجه‌های ترمز است) باید بدون خطا بگذرد.

۲. vitest کامل — دستور npm test (vitest run). سبز: همهٔ فایل‌ها passed و exit 0؛ باسل coordinator حدود ۳۷۲۹ آزمون به‌علاوهٔ موارد تازهٔ U1 تا U6 و S1 تا S10. نکتهٔ راچت پین‌های فرانت: سقف پین‌های متن سورس فرانت ۱۰۰۳ است و فقط کاهش مجاز است (src/__tests__/front-gate-hygiene.test.ts:32-38)؛ مکانیسم شمارش همان فایل countSourcePins است (خطوط 7-29): هر expect روی متغیری که از public/assets خوانده شده با toMatch یا toContain یک پین شمرده می‌شود. اگر dev برای تغییرهای session-mode.js یا student-profile.js پین متنی تازه اضافه کند سقف می‌شکند؛ راه درست: رفتار آزمودنی با export — الگوی موجود arcadeResultLineOf که به‌جای پین، import و اجرا می‌شود (front-session-mode.test.ts:5 و 299-314)؛ اگر پین ناگزیر بود پیام همان آزمون می‌گوید ثابت سقف را به عدد تازه تغییر ده (front-gate-hygiene.test.ts:37-38) و حداقل ۶۰ فایل آزمون فرانت هم باید در شمارش بماند (خط 34). آستانهٔ صعود راچت را در توضیح PR صریح بنویس.

۳. qa:games — دستور npm run qa:games (node scripts/qa-games-pipeline.mjs). سبز: JSON گزارش با passed:true و exit 0 (qa-games-pipeline.mjs:252-260). مرحله‌ها: بوت kinds (78-102)، قطعیت مولدهای seed (110-158)، ناورداها (160-207)، اجرای کامل vitest (209-213 — یعنی راچت پین‌ها به‌طور غیرمستقیم همین‌جا هم بسته می‌شود) و قواعد RULES.md (221-242) که از جمله ایموجی را در src/**/*.ts ممنوع می‌کند — پس فایل‌های آزمون تازه هم بدون ایموجی. تاریخچه در docs/qa/qa-history.json و گزارش در docs/qa/qa-last-report.json نوشته می‌شود (254-258).

۴. smoke:games — دستور npm run smoke:games (node scripts/games-bundle-smoke.mjs). سبز: exit 0؛ این اسکریپت دیتابیس درون‌حافظهٔ sqlite می‌سازد، همهٔ migrations و seed را می‌بندد و باندل worker/games-bundle.js را دود می‌کشد (games-bundle-smoke.mjs:16-23) — مایگریشن تازه یا تغییر سرویس عددخانه باید در همین مسیر هم سبز شود.

۵. check:csp-hash — دستور npm run check:csp-hash (node scripts/check-csp-hash.mjs). سبز: exit 0؛ هش sha256 اسکریپت‌های inline در public/index.html با پین‌های CSP در public/_headers برابر است (check-csp-hash.mjs:12-30). عددخانه فقط اسکریپت هم‌مبدا فایل‌محور دارد (index.html:117-127) و پل هم فایل‌محور است (ARCADE-BRIDGE-DESIGN.md بند ۵) پس تغییری در این گیت انتظار نمی‌رود؛ اگر dev اسکریپت inline در index.html اصلی افزود باید fix:csp-hash بگیرد — این را در PR فلگ کن.

۶. e2e:browser — دستور npm run e2e:browser (playwright test؛ testDir e2e/browser و workers:1 و retries:0 و timeout پایه ۳۰ ثانیه، playwright.config.ts:5-8). سبز: هر سه فایل spec موجود پاس به‌علاوهٔ موارد تازهٔ B2 تا B5؛ webServer خودش موتور را روی 8791 بالا می‌آورد یا از سرور موجود استفاده می‌کند (reuseExistingServer و timeout ۱۸۰ ثانیه، playwright.config.ts:14-19). پویش B1 باید دست‌نخورده سبز بماند.

- ترتیب پیشنهادی اجرا: typecheck و vitest و smoke:games و check:csp-hash و qa:games در هر push؛ e2e:browser پیش از merge؛ خودبازی بند ۲ فقط یک‌بار پیش از انتشار توسط coordinator.

## ۴) ریسک‌های آزمون

۱. تصادفی‌بودن کاشی‌ها زمان رسیدن به هدف را متغیر می‌کند و گیت مرورگری را flaky می‌کند. کاهش: راهبرد گوشه با تناوب پایین/چپ و گاهی راست/بالا، سقف N=۶۰۰ با انتظارِ تغییر DOM به‌ازای هر حرکت، فالبک بند ۲-۸ (حرکت بیش از ۵۰ و سالم‌بودن منطق پرده)، و در آزمون‌های واحد U3 و U4 قطعی‌سازی با vi.spyOn(Math,'random') تا آستانهٔ پایدار باشد.

۲. نشت وضعیت localStorage بین دورها و بین آزمون‌ها: سطح unlocked مراحل ('adadkhaneh-level')، صفحهٔ نیمه‌کاره ('adadkhaneh-gameState')، بهترین امتیاز ('adadkhaneh-bestScore') و صف معلق پل ('__arcade_bridge_pending'). کاهش: پاک‌سازی این چهار کلید دقیق در setup هر آزمون مرورگری و بین دورهای خودبازی (بند ۲-۶) به‌علاوهٔ reload؛ بازیابی صفحهٔ نیمه‌کاره در game_manager.js:36-45 یعنی نپاک‌کردن gameState رفتار دور را کامل عوض می‌کند.

۳. راست‌به‌چپ بودن صفحه و نگاشت جهت‌ها: نگرانی این است که ArrowLeft در RTL برعکس عمل کند. سند: ظرف بازی صریحاً direction:ltr گرفته است (fa.css:30-32) و جای کاشی‌ها با transform translate فیزیکی ست می‌شود (main.css:234 به بعد) پس جهت‌ها از نظر بصری استانداردند؛ ریسک باقی‌مانده چیدمان کلیدهای حرفی روی کیبورد فارسی است — کاهش: خودبازی و e2e فقط Arrow* بفرستند (نگاشت keyboard_input_manager.js:37-50) و هرگز کلید حرفی، و کلید R هم که ری‌استارت می‌کند از فهرست فشارها حذف بماند (keyboard_input_manager.js:66-68).

۴. پیام برد و keepPlaying در آخرین مرحله: رسیدن به ۲۰۴۸ won=true می‌گذارد (game_manager.js:170) و تا کلیک «ادامه بده» هر move زودبرمی‌گردد (game_manager.js:30-32) و پیام .game-won با دکمهٔ .keep-playing-button روی صفحه می‌ماند (html_actuator.js:135-143 و بایند در keyboard_input_manager.js:74). کاهش: حلقهٔ خودبازی پیش از هر حرکت اگر .game-message.game-won نمایان بود یک‌بار .keep-playing-button کلیک کند؛ برای اهداف ۶۴ تا ۱۰۲۴ این رخداد ممکن نیست و فقط در مرحلهٔ ۶ در نظر گرفته می‌شود؛ پردهٔ پایان shell مستقل از این پیام کار می‌کند چون observer خودش کاشی هدف را می‌بیند (shell.js:112-134).

۵. دوبارشمردن حرکت در شمارندهٔ تازه: مسیر pointer و مسیر touch روی دستگاه هیبریدی می‌توانند برای یک کشیدن دو رویداد بدهند؛ کد فعلی با گارد pointerType و firesTouchEvents و نادیده‌گرفتن رویداد روی a و button از دوبار emit جلوگیری می‌کند (keyboard_input_manager.js:132-173 به‌ویژه 136-146). کاهش دو لایه: آزمون واحد U3 شمارش را روی مسیر event محض می‌بندد و آزمون B5 سازگاری moves_count بارنامهٔ POST را با شمار کلیدهای فشرده‌شدهٔ ثبت‌شده در اسکریپت می‌سنجد (بزرگ‌تر از ۵۰ و کوچک‌تر یا مساوی شمار فشارها).

یادداشت پایانی: هیچ‌یک از موارد این سند ایجنت توسعه را به تغییر معنای کلیدهای موجود بارنامهٔ ترمز مجاز نمی‌داند — تعمیم فقط با افزودن شاخهٔ بازی-محور؛ همان قاعدهٔ سند طراحی: «سنجهٔ تازهٔ هر بازی فقط با افزودن کلید تازه به schema، هرگز تغییر معنای کلید موجود» (ARCADE-BRIDGE-DESIGN.md گام بعدی، بند ۵).
