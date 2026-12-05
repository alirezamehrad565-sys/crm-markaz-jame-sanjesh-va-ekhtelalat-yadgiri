# طراحی اتصال دوبارهٔ هفت بازی arcade قطع‌شده — قرارداد اجرایی

> تاریخ: ۲۰۲۶-۱۲-۰۵ · ناظر متمرکز · تصمیم کارفرما: «همهٔ بازی‌های قدیمیِ قطع‌شده از کد دوباره وصل شوند تا نگه‌داشتن یا حذفِ هرکدام با بازبینی واقعی تصمیم گرفته شود».
> مکمل: `design/ARCADE-BRIDGE-DESIGN.md` (قرارداد پل)، `design/TOWER-SERVER-CONTRACT.md` (الگوی بازی سوم)، `CONVERGENCE.fa.md` §۱.۴.
> قاعدهٔ سراسری: فقط-افزودنی؛ صفر تغییر service.ts؛ صفر مایگریشن (سنجه‌ها در `metrics_json`)؛ `schema_version` همان ۱ و `metrics_version` همان `'1'`؛ هیچ کلید موجودی معنایش عوض نمی‌شود.

## ۱) وضعیت امروز — چرا قطع‌اند

هر هفت بازی در `public/arcade/` بازیِ کاملِ قابل‌اجراست، در بانک بازی‌ها (`ARCADE_GAMES` در `rehacom.js`) و تجویز نشست (`SESSION_ARCADE_GAMES` در `types.ts`) ثبت‌اند و توکن پل صادر می‌شود، اما تگ اسکریپت پل را بار نمی‌کنند و هیچ `report`ی نمی‌فرستند؛ نتیجه در خلاصهٔ جلسه «بدون ثبت نتیجه — فقط اجرا» می‌افتد و در پروفایل چیزی نمی‌نشیند. اتصال یعنی همان الگوی سه بازی متصل (ترمز، عددخانه، برج): تگ پل + `begin` + یک `report` در پایان دور + سه نقطهٔ سرور + دو شاخهٔ نمایش + سه لایهٔ آزمون.

## ۲) قرارداد سنجه‌ها — رأی نهایی ناظر

کلیدها در یک اسکیمای تختِ مشترک می‌نشینند؛ پس هر بازی کلیدهای اختصاصی خودش را می‌گیرد (بدون اشتراک با بازی دیگر، به استثنای `stars` و `passed` که عمومی‌اند). دلیل نه‌بازیابی‌کردن `levels_done` برج توسط تنگرام: شاخهٔ نمایش برج روی حضور همین کلید سوار است و بازیابی، خطِ نمایش را خراب می‌کند.

| بازی | کلیدهای metrics تازه (دامنه) | score_raw | level_index | سن |
|---|---|---|---|---|
| alertness-fa «چراغ واکنش» | `srt_median_ms` (80..3000، در نبودِ هیچ پاسخ null) · `srt_fastest_ms` (20..3000، در نبودِ هیچ پاسخ null) · `srt_omissions` (0..500) · `srt_trials` (1..500) · `srt_omission_rate` (0..1) | ستاره‌ها 0..3 | 1..6 | دارد (3..15) |
| memory-match-fa «جفت‌یاب» | `mm_flips` (4..400) · `mm_pairs` (6..8) · `mm_phase` (1..3) | `mm_pairs` | 1..6 | خوانندهٔ سن افزوده می‌شود |
| pursuit-rotor-fa «دنبال‌رو» | `pr_on_target_mean` (0..100) · `pr_on_target_round1` (0..100) · `pr_on_target_round2` (0..100) | `pr_on_target_mean` | 1..5 | دارد (3..15) |
| spatial-nback-fa «ن‌پشت فضایی» | `nb_n_level` (1..2) · `nb_scored` (1..200) · `nb_correct` (0..200) · `nb_hits` (0..200) · `nb_misses` (0..200) · `nb_false_alarms` (0..200) · `nb_accuracy` (0..1) | `nb_correct` | 1..6 | خوانندهٔ سن افزوده می‌شود |
| tangram-fa «تنگرام» | `tg_levels_done` (1..6) · `tg_pieces_total` (4..12) · `tg_pieces_placed` (1..12) | `tg_levels_done` | 1..6 | خوانندهٔ سن افزوده می‌شود |
| trail-fa «مسیر پیوند» | `tr_wrong_taps` (0..200) · `tr_long_pauses` (0..200) · `tr_steps_total` (8..20) | ستاره‌ها 0..3 | 1..5 | خوانندهٔ سن افزوده می‌شود |
| vigilance-fa «نگهبان توجه» | `vg_hits` (0..300) · `vg_commissions` (0..300) · `vg_omissions` (0..300) · `vg_nogo` (0..200) · `vg_inhib_rate` (0..1) · `vg_omission_rate` (0..1) | ستاره‌ها 0..3 | 1..6 | دارد (3..15) |

- هر بازی + `stars` و/یا `passed` (مطابق ستون ستاره در §۳). دو بازی جفت‌یاب و تنگرام منطق ستاره ندارند — برایشان فقط `passed: 1` در اتمام می‌آید و ستارهٔ نمایشی HTML استاتیکِ آن‌ها دست نمی‌خورد.
- نقطهٔ گزارش — دقیقاً یک گزارش در پایان «دور» (نه پایان هر مرحله): alertness در `finishSession` (js/alertness.js:351) · memory-match در شاخهٔ «هر ۶ مرحله کامل شد» از `endGame` (js/memory-match.js:406، فقط مرحلهٔ آخر) · pursuit در `finishLevel` (js/pursuit-rotor.js:419) · spatial-nback در `showSummary` (js/spatial-nback.js:308) · tangram در `showFinish` (js/tangram.js:564) · trail در `showFinish` (js/trail.js:442) · vigilance در `showEnd` (js/vigilance.js:438). گزارش میان‌مرحله‌ای ممنوع (قاعدهٔ یک‌گزارش، TOWER-SERVER-CONTRACT سطر ۳۰۲ — رکورد abandoned از `lastPayload` مشتق می‌شود).
- خوانندهٔ سن چهار بازی فاقد سن با الگوی برج (`readAgeFromUrl`/`storeAge`، کلید `<slug>-age`، دامنهٔ 3..15) افزوده می‌شود؛ بازی‌هایی که درون‌جلسه سن ندارند `age_years: null` می‌فرستند.

## ۳) نقطه‌های ثابت هر بازی (از نقشهٔ واقعی کد)

| بازی | begin | report | ستاره موجود؟ | مالک منطق ستاره |
|---|---|---|---|---|
| alertness-fa | دکمهٔ شروع + «دوباره» | `finishSession` | بله (خطوط ۳۶۳-۳۸۰: قاعدهٔ پنجره/۳) | بازی |
| memory-match-fa | دکمهٔ شروع + «دوبارهٔ همین مرحله» | `endGame` فقط مرحلهٔ ۶ | نه — فقط `passed:1` | پل |
| pursuit-rotor-fa | گرفتن اولین نقطهٔ هر دور | `finishLevel` | بله (آستانه‌های `pass/star2/star3`) | بازی |
| spatial-nback-fa | دکمهٔ شروع هر بلاک | `showSummary` | نه — `passed` (acc ≥ 0.8 و hit ≥ 1) | بازی (passed) |
| tangram-fa | دکمهٔ شروع + «دوباره» | `showFinish` | نه — فقط `passed:1` | پل |
| trail-fa | اولین لمس درست هر مسیر | `showFinish` | بله (wrong=0 ⇒ ۲، + بی‌مکث ⇒ ۳) | بازی |
| vigilance-fa | دکمهٔ شروع + «دوباره» | `showEnd` | بله (۳ = مهار ≥ 0.90 همهٔ بلاک‌ها) | بازی |

- کورِ payload تابع خالص `buildPayload(input)` با نام ثابت `<Game>Core.buildPayload`، `module.exports` صادر می‌شود و گارد headless پس از آن می‌آید (الگوی tower.js:107-135 و shell.js:41-73). صفر کامنت، صفر ایموجی، صفر ارجاع به سنجهٔ بازی دیگر.
- `begin` با گارد `window.ArcadeBridge &&` روی همهٔ مسیرهای شروع؛ `report` fire-and-forget، پیش از تغییر متن دکمهٔ پایان و پنهان‌شدن پنل.

## ۴) تغییرات سرور — سه نقطهٔ فقط-افزودنی

1. `src/domain/games/types.ts` (خطوط ۴۲۳-۴۳۸): تمام کلیدهای تازهٔ جدول §۲ به `ArcadeResultReportPayload.metrics` (Partial) افزوده می‌شود؛ `SESSION_ARCADE_GAMES` دست نمی‌خورد.
2. `src/domain/games/routes.ts`:
   - کلیدها با همان دامنه‌ها به `ArcadeResultMetricsSchema` (خطوط ۱۲۲-۱۴۱)؛
   - هفت ثابت `AlertnessCompletedMetricKeys` … `VigilanceCompletedMetricKeys` کنار ثابت‌های موجود (۱۴۳-۱۵۰)؛
   - هفت شاخهٔ `if (v.game_slug === '<slug>')` در `superRefine` با الگوی برج: سقف score_raw (ستاره‌ای‌ها ۳؛ جفت‌یاب ۸؛ دنبال‌رو ۱۰۰؛ ن‌پشت ۲۰۰؛ تنگرام ۶)، سقف level_index هر بازی، اجباری‌شدن level_index و کلیدهای بازی در completed با پیام فارسی؛
   - هفت شاخهٔ transform با گسترش فهرست حذف شاخه‌های قبلی (قرارداد §5-۱۲: کلید بازی دیگر هرگز به DB نمی‌رسد).
3. service.ts و مایگریشن: صفر تغییر. endpoint و route-registry: صفر تغییر (`POST /api/arcade/:token/results` پین موجود).

## ۵) نمایش — دو تابع، هفت شاخهٔ کوچک

- `arcadeResultLineOf` در `public/assets/js/views/session-mode.js` (۵۵۸-۵۷۷) و `arcadeRowLineFa` در `public/assets/js/views/student-profile.js` (۱۲۱-۱۳۹): هفت شاخهٔ جدید بر مبنای حضور کلید اختصاصی هر بازی، پیش از شاخهٔ برج/عددخانه/ترمز نمی‌نشیند (کلیدها یکتا هستند، ترتیب اهمیت فقط برای خوانایی). الگوی متن با `fa()` و ارقام فارسی؛ نمونهٔ خط‌ها:
  - چراغ واکنش: «میانگین واکنش ۸۷۶ میلی‌ثانیه · حذف ۴ درصد»
  - جفت‌یاب: «۸ جفت · ۲۳ برگشت کارت»
  - دنبال‌رو: «همراهی هدف ۶۳ درصد»
  - ن‌پشت فضایی: «دوپشتی · دقت ۸۵ درصد»
  - تنگرام: «۴ سطح · ۱۲ قطعهٔ جاافتاده»
  - مسیر پیوند: «۲۰ گام · ۲ لمس نادرست»
  - نگهبان توجه: «مهار ۷۸ درصد · حذف ۶ درصد»
- خط ستارهٔ مشترک «ستاره‌ها X از ۳» از راه کلید عمومی `stars` خودش می‌آید؛ بازی‌های بدون ستاره فقط خط اختصاصی دارند.
- ratchet پین فرانت سقف ۱۰۰۳ است (`front-gate-hygiene.test.ts:32-38`) — شاخه‌های تازه بدون پین سورسِ تازه و با تست رفتاری روی توابع exportشده.

## ۶) آزمون — سه لایه + e2e، به ازای هر هفت بازی

1. **واحد کور بازی** — `src/__tests__/arcade-<slug>-criterion.test.ts` الگوی `arcade-tower-criterion.test.ts`: بارگذاری با `new Function('module','window','document', js)`، پین کلیدهای root و metrics، طلایی دور کامل، طلایی درون‌جلسهٔ کوتاه، مورد ناقص، مرز دامنهٔ کلیدها، قاعدهٔ ستاره/passed.
2. **سرور** — گسترش `src/__tests__/arcade-bridge-server.test.ts` با helper طلایی هر بازی: ① طلایی completed، ② غیبت هر کلید ⇒ 400 با پیام فارسی، ③ مرز score_raw و level_index، ④ ناهم‌خوانی اسلاگ/توکن، ⑤ upsert آخرین‌نویس‌برنده، ⑥ abandoned حداقلی، ⑦ حذف کلید بیگانهٔ سه‌ضلعی، ⑧ خلاصهٔ جلسه و پروفایل.
3. **فرانت رفتاری** — `front-session-mode.test.ts` و `front-student-profile-logic.test.ts`: خط خلاصه و خط پروفایل هر بازی با فیکسچر metrics.
4. **e2e مرورگر** — `e2e/browser/<slug>-session.spec.ts` آینهٔ `tower-session.spec.ts`: دور مستقل (صفر تماس `/api/arcade/`)، دور درون‌جلسه (صف، پین src قاب، حل واقعی بازی، دقیقاً یک POST با payload درست، `seq_done`، خط خلاصهٔ کامل با ارقام فارسی).
5. گیت‌ها: `typecheck` · `vitest` کامل · `qa:games` · `check:csp-hash` · `smoke:games` · بازتولید دو باندل ورکر.

## ۷) ریسک‌های شناخته‌شده و پادزهر

1. **پین e2e موجود** `arcade-session.spec.ts:133-176` خط «بدون ثبت نتیجه — فقط اجرا» را برای جریان سه‌بازیِ شروع‌نشده پین کرده — چون بازی شروع نمی‌شود خط عوض نمی‌شود و پین می‌ماند؛ هیچ بازی‌ای گزارش در زمان بارگذاری/خروج نمی‌فرستد.
2. **پل و tab-switch:** روی هر `visibilitychange→hidden` پس از begin، abandoned می‌فرستد — رفتار عمدی پل است و تغییر نمی‌کند؛ سنجه‌های هر دور مستقل بسته می‌شوند.
3. **صفر کامنت/ایموجی** در فایل‌های بازی — گیت‌های ساختاری موجود regex می‌زنند.
4. **CSP** `script-src 'self'`: فقط تگ پل، بدون inline؛ قاعدهٔ `_headers` دست نمی‌خورد.
5. **vigilance-fa بدون LICENSE.txt** — در همین موج یادداشت منشأ (پارادایم SART · Robertson 1997 · بدون کپی کد خارجی) هم‌سبک بقیهٔ پوشه افزوده می‌شود.

## ۸) مالکیت موج اجرا (سه تیم، شش عامل هم‌زمان)

| عامل | مالکیت | خروجی |
|---|---|---|
| ۲-ا سرور | routes.ts + types.ts + آزمون سرور | اسکیمای هفت‌بازی سبز |
| ۲-ب کلاینت گروه A | alertness + pursuit-rotor + vigilance (+ LICENSE.txt vigilance) | سه بازی متصل + کورهای صادره |
| ۲-پ کلاینت گروه B | memory-match + spatial-nback + tangram + trail (+ خوانندهٔ سن چهارگانه) | چهار بازی متصل |
| ۲-ت نمایش | session-mode.js + student-profile.js + آزمون فرانت | هفت شاخهٔ نمایش |
| ۲-ث آزمون واحد | هفت فایل criterion | گیت واحد سبز |
| ۲-ج e2e | هفت spec مرورگر | گیت e2e سبز |
| ناظر | ادغام، گیت کامل، بامپ، دیپلوی، خودبازی، STATUS/SESSION-LOG | انتشار + لینک زندهٔ تست برای کارفرما |
