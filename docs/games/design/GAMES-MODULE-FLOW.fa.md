# قرارداد جریان ماژول بازی‌ها — موج «شش‌مرحله‌ای شدن + حس‌عدد کامل»

سند طراحی برای ایجنت توسعه‌دهنده. این سند جریان سر‌تا‌سرِ ماژول بازی‌ها را با مختصات فایل و نماد مستند می‌کند، شکاف‌های ورود دو نوع‌بازی تازه (`numcompare` و `mathfacts`) و بلندشدن نردبان به شش مرحله (`s6`) را فهرست می‌کند و برای هر تغییر، پین‌های رگرسیون هم‌گام را نام می‌برد. هیچ تغییر کدی در این سند انجام نشده است؛ همهٔ مختصات از مخزن در شاخهٔ جاری خوانده شده‌اند.

قواعد حاکم: `RULES.md` — به‌ویژه بند ۹ (آرایه‌های kind تک‌منبع)، بند ۷ (مایگریشن فقط‌افزودنی و شماره‌گذاری بعد از دفتر ریموت)، بند ۴ (پوستهٔ kind) و بند ۱ (ممنوعیت کامنت).

## ۱. دامنهٔ موج

- بسته‌های موجود: `numline1` به نسخهٔ `1.1.0`، `schulte2` به نسخهٔ `1.1.0`، `attention2@1.2.0` بدون تغییر محتوایی (فقط رسیدن به `s6`) — فهرست نگه‌داشت‌شده‌ها در `migrations/0145_retire_old_packages.sql` سطر ۶.
- بسته‌های تازه: `numcompare1@1.0.0` (مقایسهٔ کمیتی) و `mathfacts1@1.0.0` (بازیابی واقعیت‌های حسابی) با دو نوع‌بازی تازه.
- نردبان شش‌مرحله‌ای (`s6`) روی سه بازی `gonogo`، `numline` و `schulte` در باند سنی ۷ تا ۱۲ — طرح محتوایی مراحل در `docs/games/design/DIFFICULTY-LADDER-DESIGN.md` (سطرهای ۶۹، ۸۷، ۲۶۴: gonogo «هم‌رنگ‌ها»، numline سقف ۱۰۰۰، schulte جدول ۷×۷).
- سه بستهٔ `schulte1@1.0.0`، `flanker1@1.0.0`، `simon1@1.0.0`، `stroop1@1.1.0` و `swarm1@1.0.0` از این موج بیرون‌اند و نباید دست بخورند.

## ۲. جریان فعلی — ردیابی کد، ایستگاه به ایستگاه

### ۲-۱. میز درمانگر: بانک بازی‌ها و کارت‌ها

- نما و چهار تب: `public/assets/js/views/games.js` تابع `renderGames` (سطر ۷۶۰) — تب‌های «بانک بازی‌ها»، «ارسال به دانش‌آموز»، «گزارش»، «حالت جلسه» (سطر ۷۶۸ تا ۷۷۳).
- رندر کارت‌ها کاملاً kind-محتوا-محور است نه kind-کلید-محور: `renderPackagesTab` (سطر ۵۵۰) فهرست `/api/games/packages` و `/api/games/goals` را می‌گیرد (سطر ۵۵۶ تا ۵۶۴)، `domainOf` (سطر ۵۵) از `pkg.body.goals` و نقشهٔ `REHACOM_GROUP_BY_GOAL` در `public/assets/js/rehacom.js` (سطر ۷۸ تا ۹۱) دستهٔ شناختی را می‌سازد و `pkgCard` (سطر ۳۰۷) کارت عمومی رندر می‌کند. هیچ `switch(case)` بر اساس kind در کارت‌ها نیست؛ تنها نقشه‌های دادهٔ `KIND_TIER_ROLE` (rehacom.js سطر ۱۳۷ تا ۱۵۳) و `kindRefOfPkg` (games.js سطر ۱۱۸ تا ۱۲۸) kind-محورند و کلیدهای `numcompare` و `math_facts` از قبل در آن‌ها حاضرند (rehacom.js سطر ۱۴۸ تا ۱۴۹).
- «۵ مرحلهٔ پیشرفتی» در `difficultyOf` (games.js سطر ۷۰ تا ۷۴) یک رشتهٔ پین‌شدهٔ عددی است — با `STAGE_TOTAL=6` باید هم‌گام شود.
- دکمهٔ «افزودن به جلسه» از کارت، پیش‌نویس نشست را در `sessionStorage` با کلید `gmk_session_draft` می‌نویسد (games.js سطر ۲۱۸ تا ۲۲۱ و ۳۴۲) و به تب «حالت جلسه» می‌برد.

### ۲-۲. تجویز: از مودال تا ردیف `game_prescriptions`

- مودال تجویز: `public/assets/js/games-console.js` تابع `prescribeModal` (سطر ۱۴۵) — فقط بسته‌های `published` (سطر ۱۵۴)، گزینهٔ بسته به‌شکل `id@version` (سطر ۱۶۰)، و فهرست هدف‌ها با فیلتر `g.package_id === pkgId` (سطر ۱۶۴ تا ۱۶۶). ارسال به `POST /api/games/prescriptions` با `child_id, package_id, package_version, goal_id, dose_override, suggested_by` (سطر ۲۰۸ تا ۲۱۵).
- API: `src/domain/games/routes.ts` سطر ۲۷۴ تا ۲۸۳ → `service.createPrescription`.
- اعتبارسنجی در `src/domain/games/service.ts` تابع `createPrescription` (سطر ۴۱۳): کودک فعال (۴۱۴)، بستهٔ منتشرشدهٔ همان نسخه (۴۱۷ تا ۴۲۲)، **هدف باید وجود داشته باشد و `goal.package_id` با `package_id` تجویز برابر باشد** (۴۲۳ تا ۴۲۵ — خطای «هدف به این بسته تعلق ندارد»)، مسیر مداخله (۴۲۶ تا ۴۳۴) و کلیدهای دوز (۴۳۵ تا ۴۴۲).

### ۲-۳. مأموریت و لینک کودک

- زمان‌بندی مأموریت: مودال `missionsModal` و `openMissionForm` (games-console.js سطر ۲۳۵ و ۳۲۱) — `mission_ref` از `pkg.body.missions` همان نسخهٔ تجویز خوانده می‌شود (سطر ۳۲۵ تا ۳۳۹) و به `POST /api/games/missions` می‌رود (سطر ۳۴۸). سرویس `scheduleMission` (service.ts سطر ۶۵۲): ارسالِ فعال (۶۵۵)، وجود مأموریت در بدنهٔ بسته (۶۵۷ تا ۶۵۹)، سقف دوز روزانه (۶۶۰ تا ۶۶۴).
- صدور لینک: `openLinkIssue` (games-console.js سطر ۳۵۸) → `POST /api/games/missions/:id/link` (routes.ts سطر ۳۲۰) → `issueLinkForMission` (service.ts سطر ۷۰۹): منقضی‌کردن مأموریتِ عقب‌افتاده (۷۱۶ تا ۷۱۹)، سقف روز (۷۲۳ تا ۷۲۷)، ابطال لینک‌های زندهٔ قبلی همان مأموریت (۷۲۸)، توکن `jti.secret` با هش SHA-256 در `game_links` (۷۲۹ تا ۷۳۸)، انقضا بر مبنای پایان روز تهران و TTL (۷۳۳ تا ۷۳۵) و نشانی `${base}/m/<token>` (سطر ۷۴۲). نشانی و QR در مودال نمایش داده می‌شود (سطر ۳۶۶ تا ۴۱۰).
- ردپای پایبندی و پیگیری: `listFollowups` (service.ts سطر ۵۵۶) با دلایل `never_scheduled`, `stalled`, `pending_overdue`, `today_unlinked` و سوییپ نشست رهاشدهٔ ۶ ساعته `expireStaleMissions` (سطر ۴۷۷ تا ۴۹۳).

### ۲-۴. نشست چندفعالیتی تبلت

- ساخت گروه: `POST /api/games/session-links` (routes.ts سطر ۳۳۴، شِمای `SessionLinkCreateSchema` سطر ۱۲۵ تا ۱۲۹؛ ۲ تا ۴ آیتم با اسلات warmup/main/closing و order) → `createSessionGroup` (service.ts سطر ۱۸۴۷): آیتم `arcade` با توکن پل در `arcade_bridge_tokens` و نشانی `/arcade/<slug>/` بدون ثبت نتیجه (۱۸۶۹ تا ۱۸۹۴)؛ آیتم `pkg` با یافتن مأموریتِ معلق و صدور لینک ۱۲۰ دقیقه‌ای و پیش‌ساخت نشست `parent_pre` با `session_group_id` و `activity_index` (۱۸۹۵ تا ۱۹۳۵).
- نتایج گروه: `GET /api/games/session-links/:sessionId/results?queue=` (routes.ts سطر ۳۴۶، نرمال‌ساز صف سطر ۱۱۶ تا ۱۲۰) → `sessionGroupResults` (service.ts سطر ۱۹۵۳): آیتم‌های بسته‌ای با سنجهٔ هر تلاش (`attemptMetricsOf` سطر ۱۹۸۸)، ستارهٔ مرحله از `summary_json` (`groupStageInfoOf` سطر ۱۷۸۲) و `stars_total` (۱۹۹۲ تا ۱۹۹۳ و ۲۰۵۰)؛ آیتم‌های آرکید از `arcade_results` (۲۰۱۳ تا ۲۰۳۴).
- خلاصهٔ چندفعالیتی: `POST /api/games/sessions/summary` (routes.ts سطر ۳۶۴) → `computeSessionSummary` (service.ts سطر ۲۱۶۰): تجمیع فعالیت‌ها با `combineSessionActivities`، خطوط روند نسبت به جلسهٔ قبل همان مأموریت (`previousSessionRowOf` سطر ۱۸۳۲) و در صورت `persist`، نوشتن `results_json` برای هر جلسه (۲۲۱۷ تا ۲۲۵۵).

### ۲-۵. صفحهٔ لینک کودک `/m/<token>`

- مسیر عمومی: `GET /m/:token` (routes.ts سطر ۴۱۴ تا ۴۳۰، CSP اختصاصی `EMBEDDABLE_ACTIVITY_PAGE_CSP`) → `renderGamesPage` در `src/domain/games/page.ts` (سطر ۱۳۰). وضعیت‌ها: پیوند مرده (۱۳۴)، `parent_pre` با `parent_copy.before` و دکمهٔ شروع (۱۳۹ تا ۱۴۸)، `child_active` با ریشهٔ `play-root` و `data-kind/data-hint/data-resume/data-stage/data-protocol` (۱۵۰ تا ۱۷۴)، `child_done` با کارت پایان ستاره‌دار و نقشهٔ مراحل (۱۷۷ تا ۱۹۴)، `parent_gate` (۱۹۶)، `parent_post` با شمار هفته/امروز و جملهٔ فردا از `parent_copy.after` (۲۰۲ تا ۲۱۴)، حالت بسته (۲۱۶).
- بوت: `public/assets/play/page-boot.js` (سطر ۱۷ تا ۲۱) دکمه‌ها را به `POST /api/m/<token>/start`, `/parent-gate`, `/confirm` می‌بندد و صفحه را دوباره بار می‌کند.
- منبع `playStage`: سرویس `stateViewOf` (service.ts سطر ۹۵۹) در حالت `child_active` و `mode=training` با `stageContextOf` (سطر ۱۱۵۱) مرحلهٔ جاری را می‌سازد و در سطر ۱۰۵۳ تا ۱۰۵۹ فیلد `playStage` با `total: STAGE_TOTAL` در JSON صفحه تزریق می‌کند؛ کارت پایان از `playStageResult` (سطر ۹۸۶ تا ۱۰۰۳) با `next_title_fa` از `stageByIndex('7-12', st.index + 1, kind)`.
- API نشست: `GET /api/m/:token/state` (routes.ts سطر ۴۶۷)، `POST start` (۴۷۵)، `GET next-item` (۴۸۷)، `POST attempts` (۴۹۵)، `POST finish` (۵۰۴)، `POST parent-gate` (۵۱۳)، `POST confirm` (۵۲۲).

### ۲-۶. پخش‌کنندهٔ کودک و موتور جلسه

- `public/assets/play/play.js`: خواندن `data-*` از ریشه (سطر ۸ تا ۹)، بافر تلاش معلق در `localStorage` با کلید `play-pending-attempt:v1:<token>` و تلاش دوبارهٔ محدود (سطر ۱۹۱ تا ۲۴۴)، بارگذاری kind با ایمپورت پویا `./kinds/<kind>.js` و جمع‌آوری قلاب‌ها (`collectKindHooks` سطر ۲۷۱ و `loadKind` سطر ۲۸۳ تا ۳۲۲)، سپس `runSession` از `engine/session.js` (سطر ۳۴۳ تا ۳۶۲).
- `public/assets/play/engine/session.js`: ماشین حالت با شاخه‌های آزمون به‌ترتیب — `numline` سطر ۳۱۰، `scan` سطر ۴۳۴، `corsi` سطر ۵۸۳، `schulte` سطر ۷۳۱، `simon` سطر ۸۹۴، `span` سطر ۱۰۴۲، `stroop/flanker/nback` سطر ۱۲۰۹، `choice` سطر ۱۳۴۹، و فالبک `touch_report` با `runTrial` (سطر ۱۴۵۱)؛ هر نوع ناشناخته در سطر ۱۴۴۶ تا ۱۴۴۸ با `unsupported_kind` قطع می‌شود — این خط، نقطهٔ درج شاخهٔ kinds تازه طبق بند ۹ `RULES.md` است.
- نشانگر مرحلهٔ جاری در جریان بازی: سطر ۲۴۱ با عبارت «مرحلهٔ X از Y» و فالبک `stageMeta.total || 5`.
- نقشه و نقطه‌ها: `play.js` تابع `dotsHtml` (۳۴) و `mapHtml` (۵۱) از `meta.total` داخل `data-stage` می‌سازند؛ نسخهٔ سروررندر در `page.ts` `stageDotsHtml` (سطر ۴۷ تا ۵۸ با متن SR «مرحلهٔ X از Y») و `stageMapHtml` (سطر ۶۲ تا ۷۷ با حلقهٔ `total = STAGE_TOTAL`).

### ۲-۷. امتیازدهی تلاش و پایان جلسه

- ثبت تلاش: `POST /api/m/:token/attempts` → `submitAttempt` (service.ts سطر ۱۳۱۶): تعلق آیتم (۱۳۲۰)، سقف `rt_ms` (۱۳۲۳)، نمرهٔ سروری با `scoreAttempt` از `src/domain/games/pure.ts` (سطر ۸۴؛ شاخه‌های `choice` سطر ۱۰۸، `numline` ۱۱۰، `stroop/flanker/nback` ۱۱۹، `simon` ۱۳۲، `corsi/span` ۱۳۸، `touch_report` ۱۵۲، `scan` ۱۵۹، `schulte` ۱۷۳)، جداسازی با `idem_key` و پاسخ تکراری (۱۳۲۸ تا ۱۳۳۴)، ستون‌های شواهد نمایش مایگریشن ۰۰۹۱ (۱۳۳۶ تا ۱۳۴۵).
- پایان: `finish` (service.ts سطر ۱۴۲۱) — اعتبار `decideValidity` (۱۴۴۱)، سنجه‌های ثبت‌شده از فهرست `mission.metrics` با فرمول‌های `game_metrics` (۱۴۴۳ تا ۱۴۶۸)، تزریق سنجه به مسیر مداخله در صورت وجود (۱۴۷۰ تا ۱۴۸۸)، حکم کیفیت `assessQuality` (۱۴۹۳ تا ۱۵۰۶)، ستاره و گذر مرحله با `stageOutcomeFor` از `src/domain/games/stages.ts` (سطر ۱۱۵) و نوشتن بلوک `stage` با `rules_version` در `summary_json` (۱۵۱۶ تا ۱۵۳۸)، خروجی موتور نتایج در `results_json` و `results_version` (۱۵۴۳ تا ۱۵۷۸، مایگریشن ۰۱۴۶)، تصمیم انطباقی `adaptive_json` (۱۵۷۹ تا ۱۵۹۷، مایگریشن ۰۰۹۳)، `game_missions.status='done'` (۱۵۹۸).
- گذار وضعیت والد: `parentGate` (سطر ۱۶۲۲) و `confirm` دو‌مرحله‌ای پایبندی با `game_adherence` (سطر ۱۶۳۱ تا ۱۶۵۱، مایگریشن ۰۰۸۸).

### ۲-۸. نتایج سمت درمانگر و والد

- موتور نتایج: `src/domain/games/results.ts` — نسخهٔ `RESULTS_ENGINE_VERSION = '1.0.0'` (سطر ۹)، سنجهٔ هر تلاش `attemptMetricsOf` (۶۳)، تجمیع `aggregateActivity` (۱۴۳) از `engine_metrics` رجیستری به‌علاوهٔ `SUPPLEMENT_METRICS` (سطر ۱۵۰ و جدول ۶۴۰ تا ۶۸۳)، ترکیب جلسهٔ `combineSessionActivities` (۲۳۴)، نمرهٔ باندی با `mainScoreOf/secondScoreOf/stabilityScoreOf` (۶۸۵ تا ۷۶۶)، خطوط فارسی `activityLineFa` (۳۴۳) و `sessionLineFa` (۴۲۲) و روند `trendLineFa` (۴۴۴).
- گزارش کودک: `GET /api/games/children/:childId/report` با سه قالب JSON/HTML/CSV (routes.ts سطر ۳۸۲ تا ۴۰۵)؛ HTML چاپی `renderReportHtml` (سطر ۱۷۴ تا ۲۱۵) ستون‌های گو/نوگو/کمیسیون/اُمیشن و «مرحله» را رندر می‌کند؛ CSV از `reportToCsv` در `src/domain/games/report.ts` (سطر ۷۰ تا ۱۱۶) با سرستون ثابت؛ مقایسهٔ سری زمانی `buildComparison` (سطر ۵۱).
- سطوح نمایش درمانگر:
  - تب «گزارش» میز بازی‌ها: `renderGamesReportPanel` و `buildReportBody` (games-console.js سطر ۷۲۴ و ۷۶۹) — KPI «مجموع ستاره‌ها» با توضیح «مسیر پنج‌مرحله‌ای تمرین» (سطر ۷۴۸ و ۷۷۹)، جدول جلسه‌ها با ستون‌های درصدهای گو/نوگو و مرحله (سطر ۸۱۱ تا ۸۴۱)، نمودارهای درصد و RT از `report.comparison.by_metric` (سطر ۷۸۴ تا ۸۰۱).
  - خلاصهٔ حالت جلسه: `renderSummary` در `public/assets/js/views/session-mode.js` (سطر ۱۱۷۵ تا ۱۲۶۵) — آیتم بسته‌ای فقط با ستاره‌ها و «گذر از مرحلهٔ X» رندر می‌شود (سطر ۱۲۲۲ تا ۱۲۲۸؛ kind-بی‌طرف) و `arcadeResultLineOf` (سطر ۵۵۸ تا ۵۹۹) فقط برای `type === 'arcade'` است؛ **برای kinds تازه بسته‌ای نیازی به شاخهٔ تازه ندارد**.
  - پروفایل دانش‌آموز: `public/assets/js/views/student-profile.js` — تب بازی‌ها همان `renderRxPanel` جا‌نما (سطر ۷۵۵ تا ۷۶۴) و تب «فعالیت‌های مستقل» از `/arcade-results` (سطر ۷۴۸ تا ۷۵۳) است؛ هیچ رندر kind-محوری برای نتایج بسته‌ها ندارد.
  - `public/assets/js/views/progress-board.js` تابلوی امتیاز همکاران است، نه نتایج kind — با این موج بی‌ربط است.
- والد: `/m/<token>` در `child_done` کارت ستارهٔ کودک را می‌بیند (page.ts سطر ۱۷۷ تا ۱۹۴) و در `parent_post` فقط شمار نشست‌های هفته و پاسخ‌های امروز (service.ts سطر ۱۰۳۱ تا ۱۰۳۵) — هیچ سنجهٔ عددی روبه‌والد نیست.

### ۲-۹. پیش‌نمایش درمانگر (توکن ۲۶۷)

- صدور: `POST /api/games/preview` (routes.ts سطر ۳۷۶) → `issuePreview` (service.ts سطر ۷۶۸) — فقط بستهٔ منتشرشده (۷۷۳)، توکن ۳۰ دقیقه‌ای در `game_preview_tokens` (مایگریشن ۰۰۹۵). نشانی `/play/preview/<token>`.
- اجرا: `GET /play/preview/:token` (routes.ts سطر ۴۳۴) → `renderPreviewPage` (page.ts سطر ۲۲۰) با `preview.js`؛ آیتم از `GET /api/play/preview/:token/item/:n` (سطر ۴۴۸) و بازخورد آزمایشی از `POST .../feedback` (سطر ۴۵۸) — هر دو فقط‌خواندنی روی بسته و با صفر نوشتن در جریان بالینی (`previewState/previewItem/previewFeedback` در service.ts سطر ۸۰۱ تا ۸۶۱). پاک‌سازی توکن‌های منقضی در `maintenance` (service.ts سطر ۴۹۵ تا ۵۱۶) و تست جریان در `e2e-games-g1.test.ts`.

## ۳. جدول جریان پنج بستهٔ هدف موج

| بسته | ردیف هدف (`game_goals`) | مسیر تجویز | جریان کودک | سنجه‌های تولیدی | ظهور برای درمانگر و والد |
|---|---|---|---|---|---|
| `numline1@1.1.0` — «حس عدد — جادهٔ عددها» | هدف `numline` (اکنون معلق روی `numsense` در مایگریشن ۰۰۸۷ سطر ۶۳ — باید به `numline1` بازنویسی شود)؛ سنجهٔ `pct_error_numline` (۰۰۸۷ سطر ۴۸) | همان مسیر عمومی §۲-۲؛ مودال تجویز هدف را فقط پس از اصلاح ردیف نشان می‌دهد | `/m/<token>` → شروع → مرحلهٔ `s1`..`s6` از `NUMLINE_STAGES` (registry.ts سطر ۱۵۶ تا ۱۷۷) → آیتم‌های `type:'numline'` با انتخاب جادهٔ مرحله در `nextItem` (سرویس سطر ۱۲۷۷) → بازخورد دو‌سطحی خط عدد (`numlineFeedbackOf` در pure.ts و سرویس سطر ۱۴۰۴) | `pct_error_numline` و `accuracy_numline` (SUPPLEMENT_METRICS نتایج سطر ۶۴۵ تا ۶۵۰ تقریبی؛ خطوط نتایج سطر ۳۶۱ تا ۳۶۶) + ستارهٔ مرحله از `stageOutcomeNumline` با آستانه‌های ۶۵/۷۸/۸۸ | جدول گزارش میز با ستون «مرحله»؛ خط فعالیت فارسی با «خطای جای عدد»؛ والد کارت ستاره می‌بیند |
| `schulte2@1.1.0` — «توجه پایدار و سرعت پردازش — جدول اعداد شولته ۲» | هدف‌های `sustained_attention` و `processing_speed` روی `schulte2` (۰۱۴۴ سطر ۹ تا ۱۱ — الگوی مرجع سیم‌کشی درست) | همان مسیر عمومی؛ بانک در `body_json` بستهٔ ۰۱۴۴ | آیتم‌های `type:'schulte'` با جدول‌های صعودی/گوربوف؛ شاخهٔ موتور session.js سطر ۷۳۱؛ انتخاب گروه بانک با `schulteItemInStage` (stages.ts سطر ۳۴۱) | `accuracy_schulte`, `total_time_ms`, `error_count_schulte` (۰۱۴۴ سطر ۵ تا ۸؛ خط نتایج سطر ۳۹۸ تا ۴۰۵) | همان سطوح گزارش؛ «میانهٔ زمان جدول» در خط فعالیت |
| `attention2@1.2.0` — گو/نوگو (بدون تغییر) | هدف `inhibition` (۰۰۸۷ سطر ۶۶ — توجه: این ردیف روی `attention` معلق است، نه `attention2`؛ تجویز نسخه‌قفلِ موجود از قبل فعال است) | بدون تغییر | بدون تغییر محتوایی؛ فقط رسیدن نردبان باند ۷-۱۲ به `s6` | چهار سنجهٔ موتور `correct_go_pct_gonogo`, `correct_nogo_pct_gonogo`, `commission_pct_gonogo`, `omission_pct_gonogo` (registry.ts سطر ۶۰۷ تا ۶۱۲) | بدون تغییر |
| `numcompare1@1.0.0` — مقایسهٔ کمیتی | هدف `numcompare` (۰۰۸۷ سطر ۶۴، معلق روی `numsense` — باید به `numcompare1` بازنویسی شود)؛ سنجهٔ `accuracy_numcompare` (۰۰۸۷ سطر ۴۹) | همان مسیر عمومی پس از اصلاح ردیف هدف و انتشار بسته | آیتم‌های تازه (پیشنهاد: `type:'choice'` دو‌گزینه‌ای «کدام بیشتر است؟» یا نوع اختصاصی `numcompare` — بنگر §۵) | دقت پروب با فرمول `accuracy`؛ برای نمرهٔ باندی به `mainScoreOf/secondScoreOf` شاخهٔ تازه می‌خواهد (§۵) | کارت عمومی بانک زیر دستهٔ «عدد و استدلال» (rehacom.js سطر ۸۶)؛ جدول گزارش و خلاصهٔ نشست kind-بی‌طرف |
| `mathfacts1@1.0.0` — واقعیت‌های حسابی | هدف `math_facts` (۰۰۸۷ سطر ۶۵، معلق روی `numsense` — باید به `mathfacts1` بازنویسی شود)؛ سنجهٔ `accuracy_facts_math` (۰۰۸۷ سطر ۵۰) | همان مسیر عمومی | آیتم‌های پاسخ کوتاه یا گزینه‌ای؛ همان تصمیم §۵ | فرمول `accuracy` + شاخهٔ نتایج تازه | همان سطوح |

یادداشت: ردیف هدف `inhibition` در ۰۰۸۷ روی بستهٔ `attention` نشسته که در دفتر ۰۱۴۵ جزو نگه‌داشت‌ها نیست؛ بستهٔ زندهٔ گو/نوگو `attention2@1.2.0` است. این ردیف در عمل با مکانیزم `upsertGoal` یا مایگریشن نگه‌داشت محتوایی باید به `attention2` بازنویسی شود تا تجویز تازهٔ گو/نوگو از مودال ممکن بماند؛ این اصلاح از موج‌های پیشین باقی‌مانده و خارج از محدودهٔ کد است ولی باید در همان مایگریشن ثبت اهداف این موج دیده شود.

## ۴. داورِ سیم‌کشی هدف → بسته (ردیف‌های معلق `numsense`)

**حکم: UPDATE ردیف‌های موجود، نه ساخت ردیف هدف تازه.** دلیل از کد:

1. رابط تجویز هدف را بر اساس `game_goals.package_id` فیلتر می‌کند (`games-console.js` سطر ۱۶۴ تا ۱۶۶)؛ تا وقتی `numcompare`/`math_facts` روی `numsense` باشند، درمانگر هرگز آن‌ها را برای بستهٔ `numcompare1`/`mathfacts1` نمی‌بیند و حتی اگر از API مستقیم بفرستد، `createPrescription` در سطر ۴۲۳ تا ۴۲۵ سرویس با خطای «هدف به این بسته تعلق ندارد» رد می‌کند.
2. `game_goals.id` کلید اصلی است (۰۰۸۷ سطر ۱۷ تا ۲۴) و `game_prescriptions.goal_id` به آن ارجاع دارد (۰۰۸۸ سطر ۱۲) — ردیف هم‌شناسهٔ دوم ممکن نیست و ردیف با شناسهٔ تازه واژه‌نامهٔ ثابت هدف‌ها را می‌شکند (سربند ۰۰۸۷: «سنجه و هدف واژه‌نامهٔ ثابت‌اند»).
3. مسیر به‌روزرسانی از قبل وجود دارد: `upsertGoal` در سرویس (سطر ۲۸۰ تا ۲۹۳) با `ON CONFLICT(id) DO UPDATE` عمل می‌کند و پیشگام مایگریشنی آن الگوی `INSERT OR REPLACE INTO game_goals` در ۰۱۴۴ سطر ۹ تا ۱۱ است که دقیقاً همین کار را برای `sustained_attention`/`processing_speed` کرده است.
4. قانون ۷ `RULES.md` حذف را ممنوع می‌کند؛ UPDATE (یا REPLACE هم‌شناسه) افزوده‌شمار است.

**اجرا پیشنهادی در مایگریشن این موج:** `INSERT OR REPLACE INTO game_goals` سه ردیف با همان شناسه‌ها و عناوین ۰۰۸۷، فقط با `package_id` تازه (`numline1`, `numcompare1`, `mathfacts1`) و بازبینی `age_min/age_max` هم‌تراز با بدنهٔ بسته‌ها (ردیف‌های ۰۰۸۷ اکنون ۶ تا ۸ دارند). به‌همراه آن دو بستهٔ تازه با `INSERT OR REPLACE INTO game_packages` (الگوی ۰۱۴۴ سطر ۱۲) با وضعیت `published` و بدنهٔ کامل missions/items/probe/mastery/parent_copy — و شمارهٔ مایگریشن بعد از بیشینهٔ دفتر ریموت طبق بند ۷. گیت طلایی هم‌بایتی فقط برای مایگریشن‌های مولد‌دار است (۰۱۴۴ و ۰۱۴۵)؛ اگر این مایگریشن با مولد ساخته شود، پین تست هم‌بایت نیز طبق روال (`retire-0145-golden.test.ts` الگوی کار) لازم است.

## ۵. شکاف‌های موج برای دو نوع‌بازی تازه — فایل → تغییر

فهرست واجبات بند ۹ `RULES.md`، به‌ترتیب وابستگی:

| فایل | مختصات امروز | تغییر لازم برای `numcompare` و `mathfacts` |
|---|---|---|
| `src/domain/games/registry.ts` | `GAME_KIND_IDS` سطر ۶؛ `GAME_KINDS` سطر ۵۹۹ | افزودن دو کلید با `stage_rule` (شکل `accuracy` از `ACCURACY_STAGE_RULE`)، `stageList`، `levers`، `itemInStage` و `engine_metrics` — این کلید به‌طور خودکار `skinLink` (page.ts سطر ۱۸ تا ۲۳) و `mergeEngineMetrics` (registry-extra.ts سطر ۶) را فعال می‌کند |
| `src/domain/games/page.ts` | `KIND_FIGS` سطر ۲۵ تا ۳۶؛ فالبک `kindFig` سطر ۳۸ تا ۴۱ | دو وکتور تازه؛ تا پیش از آن هر دو kind با شکل gonogo رندر می‌شوند (سقوط بی‌صدا، پذیرفتنی برای موج میانی نه نسخهٔ نهایی) |
| `public/assets/play/scene.js` | `KIND_HEROES` سطر ۱۲۷ تا ۱۳۸؛ فالبک سطر ۱۴۱ | دو قهرمان تازه (پاسخ‌پذیر از ماهی/خرچنگ/شب‌تاب موجود) |
| `public/assets/play/engine/session.js` | فالبک سطر ۱۴۴۶؛ شاخهٔ عمومی `choice` سطر ۱۳۴۹ | تصمیم معماری: اگر آیتم‌های دو بسته با `type:'choice'` نوشته شوند، **هیچ شاخهٔ تازه‌ای لازم نیست** (نمره‌دهی `choice` در pure.ts سطر ۱۰۸ حاضر است و بازخورد/تایم‌اوت عمومی سطر ۱۳۴۹ تا ۱۴۴۳ کامل است)؛ اگر نوع اختصاصی `numcompare`/`mathfacts` لازم شود، شاخهٔ نمایش تازه باید پیش از سطر ۱۴۴۶ درج شود — طبق بند ۹ «شاخهٔ موتور قبل از فالبک» |
| `public/assets/play/play.js` و `preview.js` | `loadKind` سطر ۲۸۳ تا ۳۲۲ و ۵۹ تا ۹۸ | قلاب‌های پسوند‌دار (`*Markup`, `*RevealTruth`, `*ResponsePoint`) خودکار جمع می‌شوند؛ قلاب‌های نام‌دار خارج از این الگو (`numlineValueFromTap`, `numlinePlaceGuess`, `numlineGuessPoint`, `scanCatchPoint`, `corsiBeginRecall`, `spanBeginInput`, `simonBeginRecall`) باید در هر دو فایل به‌طور صریح افزوده شوند اگر kind تازه تعاملی مشابه می‌خواهد |
| `src/domain/games/pure.ts` | `scoreAttempt` سطر ۸۴ | برای `choice` هیچ تغییری؛ برای نوع اختصاصی، شاخهٔ نمره‌دهی تازه با کف RT از `rtFloorFor` |
| `src/domain/games/results.ts` | `KIND_FA` سطر ۳۳۰؛ `activityLineFa` سطر ۳۴۹ تا ۴۰۶؛ `SUPPLEMENT_METRICS` سطر ۶۵۰ تا ۶۸۳؛ `mainScoreOf` سطر ۶۸۵ تا ۷۲۶؛ `secondScoreOf` سطر ۷۲۸ تا ۷۵۹؛ `stabilityScoreOf` سطر ۷۶۱ | شاخهٔ تازه برای هر دو kind؛ **توجه:** شاخهٔ نهاییِ فعلیِ هر سه تابع (سطر ۳۹۸، ۷۲۴، ۷۵۷) امروز برچسب «شولته» می‌سازد — بدون شاخهٔ تازه، خطوط نتایج دو بازی عددی به‌نادرست «سنجه‌های شولته تعریف‌نشده» می‌گیرند و نمرهٔ باندی از `accuracy_schulte` صفرِ تعریف‌نشده می‌خواند. این تعهد اختیاری نیست |
| `public/assets/play/skins/numcompare.css` و `mathfacts.css` | امروز وجود ندارند | ساخت طبق بند ۴ `RULES.md`: بازهٔ ۱۲۰۰ تا ۷۰۰۰ بایت، کلاس `.play-skin--<kind>`، گارد `prefers-reduced-motion`، بدون `@keyframes/@import/URL` بیرونی، کف فونت ۱۲ پیکسل — گیت `front-play-skins.test.ts` (سطر ۱۶) و `qa:games` چک می‌کنند |
| مایگریشن رجیستری | — | دو بسته + بازنویسی سه ردیف هدف (§۴)؛ فقط‌افزودنی |
| پین‌های تست | — | گیت بند ۹: پین‌های تازه برای دو kind در همان فایل‌های گیت موجود (بنگر §۷) |

چیزهایی که **نیازی به شاخهٔ تازه ندارند** (تأییدشده در کد):

- کارت‌ها و فیلترهای بانک بازی‌ها (games.js §۲-۱) کاملاً عمومی‌اند؛ فقط دادهٔ `KIND_TIER_ROLE`/`REHACOM_GROUP_BY_GOAL` از قبل کلیدها را دارند.
- خلاصهٔ حالت جلسه برای آیتم بسته‌ای kind-بی‌طرف است (session-mode.js سطر ۱۲۲۲ تا ۱۲۲۸)؛ `arcadeResultLineOf` فقط آرکید است و دست نمی‌خورد.
- `progress-board.js` ربطی به نتایج kind ندارد.
- مسیرهای API (routes.ts) هیچ kind-کلیدی ندارند؛ هم‌چنین `stageContextOf`/`stageProgressOfKind` با هر `GameKind` کار می‌کنند به شرط وجود `stageList` در رجیستری.
- تمرین تعاملی و کارت INTRO قرارداد ماژول kind است (`intro`, `practiceInteractive`, `debriefMarkup` در session.js سطر ۱۷۴ تا ۲۳۲) و پین آن `front-play-g3.test.ts` سطر ۱۵ است — دو ماژول تازه باید همین قرارداد را پاس کنند.

## ۶. تجربهٔ شش‌مرحله‌ای — چه چیزی با `STAGE_TOTAL=6` عوض می‌شود

منبع عدد: `src/domain/games/stages.ts` سطر ۱۰ (`STAGE_TOTAL = 5`). مسیر مقدار تا کودک: `service.stateViewOf` سطر ۱۰۵۵ (`total: STAGE_TOTAL` در `playStage`) → `data-stage` در page.ts سطر ۱۵۴ تا ۱۶۳ → رندر نقطه‌ها و نقشه در page.ts (`stageDotsHtml` سطر ۴۷، `stageMapHtml` سطر ۶۲) و play.js (`dotsHtml` سطر ۳۴، `mapHtml` سطر ۵۱، `augmentIntro` سطر ۱۲۹ تا ۱۳۴). پس نمایش کودک **داده‌محور** است و با گسترش فهرست مرحله‌ها خودکار شش‌تایی می‌شود؛ اما این پین‌ها باید هم‌گام تغییر کنند:

1. `src/domain/games/stages.ts:10` — عدد به ۶؛ همراه سطر ۲۴۵ (سقف گشودن) و سطر ۲۶۴ (`bandCapOf` فقط مقدار ≤ `STAGE_TOTAL` را می‌پذیرد) و بامپ `STAGE_RULES_VERSION` (سطر ۸، اکنون `1.9.1`) طبق سند نردبان.
2. فهرست مرحله‌ها: `registry.ts` — `GONOGO_STAGES_7_12` (سطر ۱۳۱ تا ۱۵۲) و `NUMLINE_STAGES` (سطر ۱۵۶ تا ۱۷۷) و `SCHULTE_STAGES_7_12` (سطر ۴۷۴ تا ۴۹۵) هر یک یک `StageDef` با `id:'s6', index:6` می‌گیرند؛ سقف‌های مرحله‌ای (`NUMLINE_STAGE_MAX` و هم‌خانواده‌های سطر ۳۱۰ تا ۳۵۴ و `SCHULTE_STAGE_MAX_SIZE` سطر ۴۹۹) کلید `s6` می‌خواهند و باند ۴-۶ با `band_caps` سطر ۵۲۳ تا ۵۳۳ همان پنج‌مرحله‌ای می‌ماند (کلمپ از `bandCapOf`).
3. امضای دیداری: `STAGE_VISUALS` (stages.ts سطر ۲۸۵ تا ۲۹۱) کلید `s6` می‌خواهد؛ پین `stage-visual.test.ts` سطر ۸ تا ۹ (کلیدهای s1..s5) و سطر ۱۳ تا ۱۵ (جفت کلاسیک s5) هم‌زمان ویرایش می‌شوند.
4. رشتهٔ فالبک موتور: `engine/session.js` سطر ۲۴۱ — `stageMeta.total || 5` به ۶ (یا حذف فالبک به‌نفع مقدار سرور) و عبارت «مرحلهٔ X از Y» داده‌محور می‌ماند.
5. رشته‌های درمانگری با عدد نوشته‌شده:
   - `games-console.js` سطر ۷۴۸ («ستاره‌های مسیر پنج‌مرحله‌ای تمرین») و سطر ۷۷۹ (KPI «مجموع ستاره‌ها» با همان توضیح) — به «شش‌مرحله‌ای».
   - `games.js` سطر ۷۳ — `${fa(5)} مرحلهٔ پیشرفتی` در `difficultyOf` به `${fa(6)}` (کلاینت ثابت سرور را ایمپورت نمی‌کند؛ هم‌گامی دستی الزامی است).
   - مستندات و گیت‌ها: `docs/games/design/DIFFICULTY-LADDER-DESIGN.md` سطر ۴۱۵ و ۴۲۲ خود را پین‌دار اعلام کرده‌اند.
6. چیزی که عوض نمی‌شود: ستارهٔ هر مرحله ۰ تا ۳ است («X ستاره از ۳» در page.ts سطر ۱۸۲، results.ts سطر ۴۱۷ و session-mode.js سطر ۱۲۲۵)؛ «گام X از Y» مسیر جلسهٔ پیشنهادی (games.js سطر ۶۳۰) به اسلات‌های نشست (۳ گام) تعلق دارد نه مراحل؛ `TIER_STEP_LABELS` (rehacom.js سطر ۱۲۳) مستقل است.
7. بازبینی بصری: `.play-map` با عرض بیشینهٔ ۳۸۰ پیکسل و گرهٔ ۴۴ پیکسلی (play.css سطرهای ۲۳۶ تا ۳۳۵ حدودی) با شش گره در تنگ‌ترین شیشه‌ها مرز می‌خورد — گرهٔ ششم QA بصری می‌خواهد؛ نقطه‌ها (`.play-dots` سطر ۹۴) با فاصلهٔ ۱۰ پیکسلی بی‌مشکل‌اند.

## ۷. ریسک‌های رگرسیون — پین‌های موجود که جریان را می‌بندند

هر تغییر این موج باید فهرست زیر را به‌روز کند؛ پین‌هایی که با `s6` یا kind تازه بی‌درنگ ویرایش می‌شوند با نشان «هم‌گام» آمده‌اند.

- `src/domain/games/__tests__/stages.test.ts` — سطر ۲۳ پین `STAGE_TOTAL=5` (هم‌گام)، سطر ۱۴۱ زنجیرهٔ گذار تا ۵ (هم‌گام)، فهرست کلیدهای بازنویسی و آستانه‌ها.
- `src/domain/games/__tests__/numline-stages.test.ts` — سطر ۴۶ پین `STAGE_RULES_VERSION='1.9.1'` و سطر ۴۷ آستانه‌های ۶۵/۷۸/۸۸ و سقف‌های جاده (هم‌گام با s6).
- `src/domain/games/__tests__/stage-visual.test.ts` — کلیدهای s1..s5 و جفت s5 (هم‌گام).
- `src/application/__tests__/e2e-games-stages.test.ts` — سطر ۱۱۹ پین `playStage.total=5` (هم‌گام)، سطر ۱۲۰ عنوان «گرم‌کردن»، سطر ۱۳۰ تا ۱۵۰ کارت پایان و `next_title_fa`، سطر ۱۵۲ گذار به s2، سطر ۱۸۸ بی‌مرحله‌بودن ارزیابی (C1).
- `src/application/__tests__/e2e-games-console.test.ts` — قفل‌بودن نسخهٔ بازنشسته (سطر ۸۲)، هویت انسانی فهرست تجویز (سطر ۱۰۹)، لینک زنده و ابطال (سطر ۱۴۴)، سرستون CSV با `session_id/correct_go_pct/quality_verdict` (سطر ۱۶۸ تا ۱۸۸)، دلایل پیگیری (سطر ۲۴۲)، سوییپ رهاشده (سطر ۲۸۳)، ممیزی خروج گزارش (سطر ۳۰۹)، آبشار حذف کودک (سطر ۳۲۱).
- `src/application/__tests__/e2e-games-play.test.ts` — صفحهٔ والد بدون دارایی بازی (سطر ۸۲)، راهنمای بی‌نشت (سطر ۸۹)، بازخورد «گرفتی!» و «عالی، صبر کردی!» (سطر ۱۱۱ تا ۱۲۶)، پروب بی‌بازخورد (سطر ۱۲۷)، دنبالهٔ seed ارزیابی (سطر ۲۱۱)، شواهد نمایش (سطر ۲۴۲)، گزارش JSON/HTML درمانگر (سطر ۲۹۸ و ۳۳۱).
- `src/application/__tests__/e2e-games-session-contract.test.ts` — اسلات رشته‌ای و آرکید بی‌ثبت (سطر ۹۸)، هم‌بایتی فهرست سفید آرکید با `rehacom.js` (سطر ۲۷۱)، ترتیب صف و «ستاره‌ها فقط از بسته» (سطر ۲۰۸ تا ۲۴۵).
- `src/application/__tests__/e2e-games-results.test.ts` — ساخت گروه و صف (سطر ۱۲۰)، سنجهٔ هر تلاش و جمع ستاره (سطر ۱۶۷)، خلاصهٔ ترکیبی و ذخیرهٔ `results_json` (سطر ۱۸۴)، روند نسبت به جلسهٔ قبل (سطر ۲۱۱).
- `src/application/__tests__/e2e-games-numline.test.ts` — انتخاب آیتم جادهٔ s1، بازخورد دو‌سطحی، سنجه‌های finish و گشایش «جادهٔ شهر» در جلسهٔ بعد (سطر ۱۰۲ تا ۱۹۰) — با `s6` جادهٔ تازه باید در همین الگو پین شود.
- `src/application/__tests__/e2e-games-preview.test.ts` — صدور ۳۰ دقیقه‌ای، صفحهٔ بی‌کلید، صفر نوشتن (سطر ۵۸ تا ۱۳۷).
- `src/application/__tests__/e2e-games-g1.test.ts` / `e2e-games-g3.test.ts` — نگهداشت دوره‌ای و پاکت خطا (g1 سطر ۷۴ و ۱۱۵)، ادامهٔ نرم `playResume` و پس‌گفت والد با محتوای واقعی (g3 سطر ۸۶ تا ۱۷۷).
- `src/__tests__/front-play-gates.test.ts` — شمار دارایی‌های صفحه (سطر ۹۰)، پین `stageDotsHtml`/`stageMapHtml`/«مسیر مراحل امروز»/ایمپورت `STAGE_TOTAL` (سطر ۱۰۹ تا ۱۳۸)، پین شاخه‌های پنجرهٔ پاسخ numline و choice در موتور (سطر ۲۵۴ تا ۲۶۵)، شواهد صفر هاردکد (سطر ۲۳۳).
- `src/__tests__/front-session-mode.test.ts` — ماشین چهاروضعیتی و بازیابی هش (سطر ۶۶)، ظرفیت اسلات (سطر ۱۱۵)، خلاصه به ترتیب صف (سطر ۲۵۷)، خطوط نتیجهٔ آرکید (سطر ۲۸۶ تا ۴۹۷)، پین‌های ساختاری کلاس‌ها (سطر ۶۳۷ تا ۶۵۰).
- `src/__tests__/front-games-ui.test.ts` — ترتیب تب‌ها (سطر ۱۲)، پین `difficultyOf` و رشتهٔ «مرحلهٔ پیشرفتی» (سطر ۳۴ — هم‌گام)، تک‌منبع rehacom و `KIND_TIER_ROLE.gonogo/schulte` (سطر ۱۴۸ تا ۱۵۷)، مسیر جلسهٔ باندها (سطر ۱۵۹ تا ۱۷۷)، قرارداد پیش‌نویس نشست (سطر ۱۹۹).
- `src/__tests__/front-play-skins.test.ts` — پوستهٔ هر kind زیر سقف حجم (سطر ۱۶ تا ۶۱) و پوشش شاخهٔ `timedChoice` (سطر ۶۳) — دو پوستهٔ تازه باید به همین گیت اضافه شوند.
- `src/__tests__/front-play-art.test.ts` — قهرمان kind از `scene.js` (سطر ۵۳) و «صحنه در هیچ شاخهٔ آزمون» (سطر ۷۷ تا ۹۰) — قهرمان‌های تازه پین می‌خواهند.
- `src/__tests__/retire-0145-golden.test.ts` — هم‌بایتی ۰۱۴۵ و فهرست نگه‌داشت‌ها (سطر ۹۶ و ۱۴۹) — مایگریشن جدید نباید فایل‌های مولد تاریخی را بازنویسی کند.
- `src/__tests__/fresh-install-parity.test.ts` و `src/domain/games/__tests__/results.test.ts` و `scoring.test.ts` و `pure.test.ts` — رفتار خنثای سن نامعلوم، قاعدهٔ مخرج صفر و خلوص قطعی؛ با شاخه‌های نتایج تازه باید نمونهٔ طلایی دو kind اضافه شود نه دست‌کاری پین‌های موجود.

## ۸. ترتیب اجرا و گیت‌های پایان موج

1. مایگریشن رجیستری (بسته‌های تازه + بازنویسی سه ردیف هدف + بازبینی ردیف `inhibition`) — فقط‌افزودنی، شماره بعد از دفتر ریموت.
2. رجیستری و نردبان: `GAME_KIND_IDS`/`GAME_KINDS`، فهرست‌های مرحله با `s6` برای gonogo/numline/schulte در باند ۷-۱۲، سقف‌های بانک، `STAGE_VISUALS.s6`، بامپ `STAGE_RULES_VERSION` و `STAGE_TOTAL=6`.
3. سرور نتایج: شاخه‌های `results.ts` برای دو kind تازه + پین‌های هم‌گام §۶.
4. کودک: پوسته‌ها، شکل‌ها (`KIND_FIGS`)، قهرمان‌ها (`KIND_HEROES`)، قلاب‌های `loadKind`، شاخهٔ موتور پیش از فالبک (یا نویسش با `type:'choice'` بی‌شاخه).
5. میز درمانگر: هم‌گامی رشته‌های «پنج‌مرحله‌ای» و «۵ مرحلهٔ پیشرفتی».
6. تست‌ها: به‌روزرسانی پین‌های هم‌گام §۷، افزودن e2e دو بستهٔ تازه در الگوی `e2e-games-numline.test.ts` و گیت بند ۹؛ اجرای `npm run qa:games` تا سبز شدن کامل.
7. بامپ نسخهٔ شش‌نقطه‌ای با `scripts/bump-version.mjs` طبق بند ۸ `RULES.md`.

پایان سند.
