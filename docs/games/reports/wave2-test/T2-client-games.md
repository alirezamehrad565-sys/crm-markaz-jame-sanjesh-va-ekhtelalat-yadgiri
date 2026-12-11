# T2 — تست کلاینت بازی‌های سرویس‌محور (نسخه 1.27.128)

عامل: T2 · دامنه: `public/assets/play/**` (engine/session.js، kinds، skins، play.js/preview.js/scene.js/fx.js)، `src/domain/games/page.ts` + مسیرهای `/m/:token` و `/play/preview/:token`، `public/assets/play/play.css` · مخزن: `/home/z/my-project/crm` (فقط خواندن/اجرا؛ صفر تغییر کد)
اجرا: audit ایستا + Playwright/Chromium واقعی، viewport تبلت 820×1180، دیتای واقعی D1 محلی (`http://localhost:8787`)
شواهد اجرا: `/tmp/testwave/t2-browser-result.json`، `/tmp/testwave/t2-dom.json`، `/tmp/testwave/t2-mission-result.json`، اسکرین‌شات‌ها `/tmp/testwave/shots-t2/` (۴۰+ فریم)

---

## ۱) خلاصهٔ اجرایی

کلاینت بازی از نظر معماری و پاکیزگی رویدادها در وضعیت خوبی است: ماشین حالت ۱۲ وضعیته با گذارهای محدود، ساعت قابل‌مکث و Sleeper منجمدشونده، دفتر شواهد لمس (premature/multiple/out_of_surface)، پاکسازی کامل listenerها در سطح هر ترایال، توقف/ادامهٔ خودکار روی visibilitychange و رندر ۱۰۰٪ فارسی/RTL. تست مرورگر روی هر ۱۰ kind **صفر خطای کنسول، صفر pageerror و صفر درخواست شکسته** داشت و آیتم‌های API **بدون کلید پاسخ** به صفحه می‌رسند (strip سروری تأیید شد).

اما سه مسالهٔ واقعی پیدا شد: (۱) **وابستگی به `crypto.randomUUID` بدون فالبک** که کلاینت را روی زمینهٔ غیرامن (HTTP روی IP محلی — سناریوی رسمی `scripts/dev-lan.mjs` و تبلت خانگی) در نخستین ثبت پاسخ می‌شکند؛ (۲) **نوار تایمر مرئیِ کوچک‌شونده در ۶ بازی** که نقض صریح tone_rules (قاعدهٔ ۱۱ RULES.md و بند ۱۲ سند بازنویسی UI و قرارداد `no_timer` داخل خود بسته‌ها) است؛ (۳) **سه پوسته بدون `prefers-reduced-motion`** (corsi/simon/span) با نقض قاعدهٔ ۴ و گپ گیت ماشینی qa:games. به‌همراه یک یافتهٔ دقت‌داده (از‌دست‌رفتن پاسخ آخرین آیتم در قطعی شبکه) و چند یافتهٔ دسترس‌پذیری/پولیش.

- گیت‌های در حال اجرا: `qa:games` سبز (`rule_violations: []` — اما فاقد چکِ تایمر و reduced-motion پوسته‌ها)، vitest کامل پایان‌یافته.

---

## ۲) یافته‌ها

### P1 — بلاکنگ در استقرار واقعی

**P1-۱. `crypto.randomUUID()` بدون گارد → شکست نشست روی زمینهٔ غیرامن (HTTP/LAN)**
- شواهد: `public/assets/play/engine/session.js:349, 515, 682, 841, 1009, 1196, 1358, 1478, 1525` — هر `api.submit` به `idem_key: crypto.randomUUID()` وابسته است.
- `crypto.randomUUID` فقط در Secure Context (HTTPS یا localhost) موجود است. اسکریپت رسمی `scripts/dev-lan.mjs` سرور را `0.0.0.0:8787` با HTTP خام بالا می‌آورد و خودش می‌گوید «از موبایل/دستگاه دیگر باز نشد…» — یعنی تبلت/گوشی خانگی با `http://192.168.x.x:8787` وارد بازی می‌شود؛ در آنجا نخستین `submit` یک TypeError می‌دهد، catch عمومی آن را «network» تفسیر می‌کند و کاربر پیام گمراه‌کنندهٔ «اتصال قطع شد؛ نتیجهٔ این قسمت ثبت نشد» می‌بیند (`session.js:351-355` + `play.js:191-207`). نتیجه: نشست درمانی روی همان سناریوی هدف (تبلت خانگی) عملاً ثبت‌نشدنی است.
- تست زنده روی localhost ممکن نشد چون secure است؛ یافته از تحلیل ایستا + مستند `dev-lan.mjs` است. پیشنهاد فالبک: `(crypto.randomUUID ?? fallbackUlid)()` در یک نقطه.
- پیوست: همین الگو در `service.ts` سمت سرور بی‌خطر است (Node secure).

### P2 — مهم

**P2-۱. تایمر مرئی (نوار کوچک‌شونده) در ۶ بازی — نقض tone_rules**
- مارک‌آپ: `kinds/stroop.js:115`، `kinds/flanker.js:105`، `kinds/corsi.js:58`، `kinds/simon.js:100`، `kinds/span.js:49`، `kinds/scan.js:85` — همه `<div class="play-*__timer" aria-hidden="true"><span style="width:100%">`.
- انیمیشن کوچک‌شدن تا صفر: `engine/session.js:428-434` (scan)، `606-612` (corsi)، `933-939` (simon)، `1105-1111` (span)، `1285-1291` (stroop/flanker/nback) — `width → 0%` خطی.
- تأیید زندهٔ DOM (تست Playwright، 820×1180): نوارهای scan/stroop/flanker visible با ابعاد 320×10px و inner 100% (`/tmp/testwave/t2-dom.json`)؛ اسکرین‌شات‌های `scan-3-mid.png`، `stroop-2-practice.png`، `flanker-2-practice.png`.
- ناسازگاری سه‌گانه: RULES.md قاعدهٔ ۱۱ «بدون تایمر مرئی…» · `docs/games/design/UI-REWRITE-DESIGN.md:377` «صفحهٔ کودک در هیچ وضعیتی تایمر مرئی… ندارد» · قرارداد خود بسته‌ها `tone_rules:["no_timer",…]` (نمونهٔ بستهٔ منتشرشدهٔ flanker1 — `/tmp/testwave/flanker1_full.json`). یعنی سرویس‌دهنده قرارداد no_timer امضا می‌کند و کلاینت نوار شمارش معکوس می‌کشد؛ برای کودک ADHD دقیقاً همان فشار زمانی است که قرار بود حذف شود. (aria-hidden بودن، مرئی‌بودن را تغییر نمی‌دهد.)

**P2-۲. سه پوسته بدون `prefers-reduced-motion` — نقض قاعدهٔ ۴ RULES.md**
- `skins/corsi.css` (1824B)، `skins/simon.css` (1587B)، `skins/span.css` (2906B) هیچ بلاک `@media (prefers-reduced-motion: reduce)` ندارند؛ ۷ پوستهٔ دیگر دارند.
- گپ گیت: بلاک ماشینی RULES.md (`qa-games-pipeline.mjs:226-238` + JSON در RULES.md:22-31) فقط `@keyframes/@import/url(http)` را در پوسته‌ها می‌بندد و reduced-motion را چک نمی‌کند → نقض بدون قرمز شدن گیت.
- اثر واقعی: انیمیشن‌های transition (سنگ‌ها/پدها/کلیدها) زیر «کاهش حرکت» سیستم همچنان اجرا می‌شوند؛ فقط جاوااسکریپت (`fx.js` با `motionOk`) و `play.css` مؤدب هستند.

**P2-۳. گم‌شدن پاسخِ آخرین آیتم در قطعی شبکه (بدون صف/بافر محلی)**
- مسیر: پاسخ ثبت‌شده در UI → `api.submit` fail (بعد از یک retry ۱۲۰۰ms فقط برای خطای شبکه، `play.js:171-188`) → `machine.to(INTERRUPTED)` → `calmPanel` → تنها راه ادامه `location.reload()` (`play.js:200-204`).
- پاسخ همان آیتم هیچ‌جا serialize نمی‌شود؛ با reload سرور همان آیتم را دوباره می‌دهد (`data-resume`) و کودک باید دوباره پاسخ دهد — دادهٔ آن ترایال (RT واقعی) از بین می‌رود. در خانِ با اینترنت ناپایدار (هدف اصلی محصول) این یعنی سوگیری داده در خلاصهٔ جلسه. `idem_key` از قبل تولید شده و زیرساخت dedupe سرور آماده است؛ فقط بازارسل خودکار محلی وجود ندارد.

**P2-۴. بازی‌پذیری کیبورد/ساعت مودال: همهٔ پاسخ‌ها فقط `pointerdown`**
- تمام هندلرهای پاسخ روی `pointerdown`‌اند و `click`/`keydown` bind نمی‌شود: `engine/session.js:296-304` (numline)، `455-476` (scan)، `632-645` (corsi)، `959-971` (simon)، `1141-1158` (span)، `1311-1320` (timedchoice)، `response.js:49-50`، و همهٔ practiceها در kinds.
- عناصر `<button>` واقعی‌اند ولی با Enter/Space فعال نمی‌شوند (رویداد click تولید می‌شود، نه pointerdown) → WCAG 2.1.1 (Keyboard) نقض. روی تبلت مشکلی نیست (اولویت محصول)، ولی صفحه‌خوان+کیبورد و کاربران assistive از پاسخ دادن باز می‌مانند.

### P3 — پولیش/دقت‌داده

**P3-۱. نشتی listener سطح document در `runSession`** — `session.js:121-124` `visibilitychange` را به document اضافه می‌کند و هیچ‌جا remove نمی‌شود؛ هر فراخوانی runSession یک کلوزور نگه‌داشتهٔ machine/sleeper/قدم‌های قبلی می‌سازد. در جریان فعلی (پایان با reload) کم‌اثر، ولی در اجرای چندبارهٔ runSession در یک صفحه (سناریوی «نشست چندمرحله‌ای بدون رفرش» که هدف آینده است) تجمع می‌یابد. بقیهٔ listenerها (پاسخ/ledger/premature) در پایان هر ترایال درست پاک می‌شوند — تأیید ایستا.

**P3-۲. حباب بازخورد بدون `role`/`aria-live`** — `page.ts:166` `<div class="play-bubble" id="play-bubble" hidden>`؛ `fx.popBubble` (`fx.js:156-168`) فقط متن می‌ریزد. پیام‌های تشویق به صفحه‌خوان نمی‌رسد، در حالی که statusهای corsi/simon/span (`aria-live="polite"`) و pill (`role="status"`, `fx.js:189`) مؤدب‌اند.

**P3-۳. گلیف‌های `✓` (U+2713) و `⌫` (U+232B) در span** — `kinds/span.js:60-61,71,122,256`. `✓` در بازهٔ چک ایموجی qa است ولی گیت فقط `src/**` را می‌پوشاند (RULES.md:26) نه `public/assets/play` → گپ گیت. رندر ایموجی‌وار بسته به پلتفرم ممکن است؛ جایگزین: واژهٔ «ثبت»/«پاک» یا SVG.

**P3-۴. `isi_ms` ثبت‌شده = صفر در اغلب رکوردها** — `session.js:329 (numline), 494 (scan), 660 (corsi), 817 (schulte), 987 (simon), 1174 (span), 1337 (timedchoice به‌جز nback), 1457 (choice)`؛ در حالی که فاصلهٔ واقعی بین آیتم‌ها = تأخیر فیدبک (≥۴۰۰ms) + ISI پیش‌محرک `rand(isi_min..isi_max)` در `session.js:275`. فقط nback jitter واقعی ثبت می‌شود (`1253-1256`). سنجهٔ ISI در دیتای پژوهشی/داشبورد گمراه‌کننده است.

**P3-۵. کد مرده/فرتور**
- استریک محاسبه ولی هرگز نمایش داده نمی‌شود: `session.js:223, 384-386, 1558-1560` با `streakLine()` همیشه‌null در `session.js:1636-1638` (از نظر tone درست است؛ کد باید حذف شود).
- `preview.js:4` به `#play-bar` اشاره می‌کند که در هیچ مارک‌آپی وجود ندارد (تست `src/__tests__/front-play-gates.test.ts:116` حذفش را می‌خواهد) → پارامتر `bar` پیش‌نمایش همیشه null.
- `play.js:27-32 seqKicker` به `data-seq` وابسته است؛ `page.ts` هیچ‌وقت `data-seq` نمی‌سازد → kicker همیشه «مرحلهٔ امروز» می‌ماند و «فعالیت X از Y» هرگز رندر نمی‌شود (تأیید زنده: متن intro در mission flow فقط «مرحلهٔ امروز»).

**P3-۶. حلقهٔ تمرین بی‌نهایت بدون مسیر عبور** — همهٔ `practiceInteractive` (مثلاً `gonogo.js:174-220`) تا موفقیت کودک لوپ می‌زنند؛ برای کودکی که نمی‌تواند موفق شود هیچ پنجرهٔ رد‌شدن/ادامه‌ای نیست (نشست می‌تواند در تمرین قفل شود). پیام‌ها آرام‌اند (tone درست) اما خروج اضطراری محصول ندارد.

**P3-۷. گپ گیت qa:games** — تایمر مرئی، reduced-motion پوسته‌ها و پوشش ایموجیِ `public/assets/play` در بلاک ماشینی نیستند (RULES.md:22-31)؛ نقض‌های P2-۱/P2-۲/P3-۳ هم‌اکنون سبز می‌گذرند.

**P3-۸. `kinds/gonogo.d.ts` در مسیر استاتیک** — آرتیفکت تایپ‌اسکریپت در `public/assets/play/kinds/` سرو می‌شود (بی‌خطر، پولیش بیلد).

**P3-۹. هدف لمسی numline بدون semantics** — `.play-numline__road` یک div لمسی ۷۸-۹۲px است (≥48px ✓) ولی بدون `role`/ارتفاع لمس اعلام‌شده/راه کیبورد (`kinds/numline.js:43-48`, `play.css:533-540`). روی صفحه‌خوان «ناشناس» است.

**مشاهدهٔ عملیاتی (خارج از دامنهٔ کد):** throttle ورود (0047) بعد از چند لاگین ناموفق هم‌زمانِ عوامل تست، ۱۵ دقیقه 429 می‌دهد (`POST /api/auth/login`) — تست با JWT ذخیره‌شده ادامه یافت؛ برای موج‌های تست موازی بهتر است توکن مشترک استفاده شود.

---

## ۳) جدول وضعیت ۱۰ بازی (تأیید ایستا + زندهٔ Playwright)

| kind | تایمر مرئی | رتبه/استریک/شکست | ارقام فارسی | ایموجی | RTL | هدف لمسی ≥۴۸px | aria | کنسول (زنده) | رندر با دیتای واقعی |
|---|---|---|---|---|---|---|---|---|---|
| gonogo | ندارد ✓ | هیچ ✓ | faNum محلی ✓ | ندارد ✓ | rtl ✓ | ✓ (بدون هدف کوچک) | stage-dots sr + aria-hidden صحنه | ۰ خطا / ۰ failed | ✓ (بستهٔ آزمایشی t2) — practice دوقدمی تعاملی |
| numline | ندارد ✓ | هیچ ✓ | faNum ✓ (labels، chip) | ندارد ✓ | rtl؛ road عمداً ltr (درست علمی) ✓ | ✓ road 78-92px | برچسب‌های عدد فقط visual؛ road بدون role (P3-۹) | ۰ / ۰ | ✓ — markup جاده از `range`/`stim.number` |
| scan | **دارد ✗** (85) | هیچ ✓ | faSig/faNum ✓ | ندارد ✓ | rtl ✓ | ✓ tiles 76px+ | `aria-label="ربات"` + دکمهٔ گزارش ✓ | ۰ / ۰ | ✓ — tiles از `stim.tiles` |
| stroop | **دارد ✗** (115) | هیچ ✓ | faNum ✓ | ندارد ✓ | rtl ✓ | ✓ opt 84px+ | aria-label روی گزینه‌ها + role=img روی کارت واژه ✓ | ۰ / ۰ | ✓ — واژه/جوهر از `stim` |
| flanker | **دارد ✗** (105) | هیچ ✓ | faNum (2 گزینه) ✓ | ندارد ✓ | rtl؛ ردیف گرگ‌ها ltr (درست) ✓ | ✓ btn 84px+ | دکمه‌ها متن‌دار «چپ/راست» ✓ | ۰ / ۰ | ✓ — arrows از `stim.arrows` |
| nback | ندارد ✓ | هیچ ✓ | faNum ✓ | ندارد ✓ | rtl ✓ | ✓ opt 84px+ | aria-label «همان است/فرق دارد» ✓ | ۰ / ۰ | ✓ — کارت ماهی از `stim.fish` |
| corsi | دارد در ترایال اصلی ✗ (58) | هیچ ✓ | faNum ✓ (شمارش‌ها) | ندارد ✓ | rtl ✓ | ✓ tile 64px+ | tiles «صدف N» + status aria-live ✓ | ۰ / ۰ | ✓ — flash دنباله از `stim.seq` |
| span | دارد در ترایال اصلی ✗ (49) | هیچ ✓ | faNum ✓ (کلیدها/اسلات‌ها) | **✓/⌫ (P3-۳)** | rtl؛ حباب/اسلات ltr (درست) ✓ | ✓ key 64px+ | کلیدها aria-label فارسی ✓ | ۰ / ۰ | ✓ — pace از `stim.seq` |
| simon | دارد در ترایال اصلی ✗ (100) | هیچ ✓ | faNum ✓ | ندارد ✓ | rtl ✓ | ✓ pad 64px+ | pads «ماهی/خرچنگ/…» + status live ✓ | ۰ / ۰ | ✓ — flash از `stim.seq` |
| schulte | ندارد ✓ (درست برای هانت بی‌زمان) | هیچ ✓ | faNum ✓ | ندارد ✓ | rtl ✓ | ✓ سلول‌ها | cells «ستارهٔ کهربایی N» + live ✓ | ۰ / ۰ | ✓ — grid/correct از سرور |

منابع ستون‌ها: audit ایستا kinds/*.js (خط‌های تایمر در P2-۱)، `t2-dom.json` (اندازهٔ اهداف/direction/aria در DOM زنده)، `t2-browser-result.json` (کنسول)، FA_DIGITS در هر ۱۰ فایل (۲ مورد در هر فایل، تعریف+faNum).

**تأیید FA_DIGITS:** `rg -c FA_DIGITS public/assets/play/kinds/*.js` → همهٔ ۱۰ فایل ≥۲. هیچ ارقام لاتین 0-9 در رشتهٔ نمایشی پیدا نشد (تنها در data-key/data-idx که نمایشی نیستند).

---

## ۴) ممیزی موتور session.js (بخش A)

- **زمان‌بندی محرک/ISI:** پیش‌محرک بعد از `rand(isi_min_ms..isi_max_ms)` (پیش‌فرض ۸۰۰–۱۲۰۰، `session.js:275`)؛ fixation 250ms در timedchoice و nback با clamp ۱۲۰–۱۵۰۰ (`1252`)؛ پنجره‌ها clamp سختمند: timedchoice 800–8000 (`1270-1272`)، scan wave 4s–30s (`409-411`)، corsi/simon 6–60s، span 8–60s، schulte 20–120s، numline/choice 5–60s (`293, 1423`)؛ استراحت هر `block_size` آیتم با `min(break_min_ms,2000)` + لمس (`259-273`). سخت‌گیریِ clampها در برابر پروتکل‌های خراب خوب است؛ ثبت isi واقعی ناقص (P3-۴).
- **پاسخ‌خاتمه‌دهنده/timeout:** پنجرهٔ پاسخ با `sleeper` + `collectResponse.resolveNoResponse` بسته می‌شود (`trials.js:67-68`)؛ کلاس‌بندی لمس premature/multiple/out_of_surface (`machine.js:74-79`)؛ ساعت قابل‌مکث RT را فقط زمان مرئی می‌شمارد (`timing.js:64-77`) و هنگام pause تب freeze می‌شود. در هر kind پناهِ timeout پاسخ null/timed_out=true می‌سازد و فرم درست به سرور می‌رود.
- **retry/timeout شبکه:** `requestJson` یک retry پس از 1200ms فقط روی خطای transport؛ 4xx/5xx بدون retry مستقیم به calmPanel؛ در همهٔ شاخه‌های kind submit داخل try است و fail → INTERRUPTED+calmPanel (بدون باف، P2-۳).
- **پاکسازی listener:** در پایان هر ترایال همهٔ هندلرها remove می‌شوند (finish/finishWindow/finishRecall/finishHunt + `stopTouch*` برای ledger سطح document در `observe.js:33-49`)؛ `hideTimer`/`errTimer` هم clearTimeout دارند (`trials.js:70`, `session.js:766`). تنها نشتی: visibilitychange (P3-۱). در نشست چندمرحله‌ای فعلی هر مرحله با reload تمام می‌شود، پس انباشت واقعی رخ نمی‌دهد — ولی قرارداد آینده (بدون reload) را می‌شکند.
- **visibilitychange:** مخفی‌شدن تب → `gatePause` (ساعت+sleeper+freeze نوار) و بازگشت → `gateResume` با احتساب زمان توقف در `pauseTracker` که در `finish` به `session_evidence` می‌رود (`session.js:1603`) — طراحی علمی درست؛ فاقد unlock برای حذف listener (P3-۱).
- **دوبار-tap:** پاسخ primary فقط یک‌بار پذیرفته می‌شود (`response.js:36-38` answered flag)؛ لمس دوم/خارج صحنه به‌عنوان multiple/out_of_surface در ledger می‌آید و در `response` آیتم ثبت می‌شود. در kindهای چندلمسی (scan toggle، corsi/simon picked-guard، schulte hit-guard) تپ تکراری بی‌اثر است. مشکل دوبار-tap دیده نشد.

## ۵) تست مرورگر واقعی (بخش D)

- مسیر: login JWT manager → `GET /api/games/packages` → برای هر kind پیش‌نمایش (`POST /api/games/preview`) → بازکردن `/play/preview/:token` در 820×1180 → کلیک «شروع!» → دو لمس صحنه → اسکرین‌شات هر وضعیت؛ به‌علاوه کنسول بازی‌ها (`/#/games`)، صفحهٔ مأموریت واقعی `/m/:token` و توکن ساختگی.
- **نتیجه: ۱۲+ صفحه، ۰ خطای کنسول، ۰ pageerror، ۰ requestfailed، ۰ پاسخ ≥400 در صفحات بازی/پیش‌نمایش** (`t2-browser-result.json`). dir/lang همه‌جا `rtl/fa`. تنها 401/429 مربوط به خود صفحهٔ ورود پنل (خارج از دامنهٔ بازی).
- اسکرین‌شات‌ها (نمونهٔ کلیدی): `shots-t2/{kind}-1-intro.png … {kind}-4-endstate.png` برای هر ۱۰ kind؛ `mflow-gonogo-*.png`، `mflow-numline-*.png` (جریان والد→کودک)، `console-games.png`، `bogus-token.png`.

## ۶) دیتای واقعی (بخش E)

- **بدون کلید پاسخ:** payload `item/0` برای هر ۱۰ kind فقط `{id, phase, prompt, type, stim[, options|range]}` — هیچ `correct`/`correct_touch`/`answer_display` در JSON نیست (`t2-browser-result.json`; تست regex روی کل بدنه). در جریان مأموریت واقعی هم `next-item` همین قرارداد را دارد. (strip سروری `toItemView/stripAnswerKeys` مؤثر است.)
- **بدون بسته/بدون تجویز:** ۶ kind اساساً بستهٔ منتشرشده نداشتند (فقط flanker/stroop/scan/schulte موجبود). برای تست، ۶ بستهٔ آزمایشی سطح C (`t2*1`) ساختم (دیتای تست، نه کد) — یعنی اگر درمانگر برای آن ۶ بازی «پیش‌نمایش» بخواهد، مسیر فعلی فقط خطای 409 «پیش‌نمایش فقط برای بستهٔ منتشرشده است» می‌دهد؛ بانک خالی = بدون پیش‌نمایش/تجویز.
- **پیوند نامعتبر:** `/m/bogus-token-xyz` پیام فارسی آرام «این پیوند فعال نیست…» بدون کرش (`page.ts:134-137`) — اسکرین‌شات `bogus-token.png`.
- **جریان والد→کودک واقعی (gonogo و numline با بستهٔ تازه):** parent_pre با متن «کنار ماندن و تشویق آرام» → start → child_active با نقطه‌های مرحله + نقشهٔ مسیر + کارت آغاز («مرحلهٔ ۱ از ۵ … شروع!») → practice تعاملی → `next-item` با `progress:{done,total}` و بدون کلید؛ صفر خطا (`t2-mission-result.json`).

## ۷) پیشنهادها (به‌ترتیب اثر)

1. **فالبک `crypto.randomUUID`** در session.js (یک تابع محلی با `Math.random`/timestamp) — رفع P1 با ۳ خط.
2. **حذف یا بی‌صداکردن نوارهای `__timer`** در ۶ kind (یا به‌روزرسانی رسمی tone_rules در RULES/بسته‌ها اگر عمد است) — هم‌راستاسازی قرارداد سه‌لایه.
3. افزودن بلاک `prefers-reduced-motion` به سه پوسته + افزودن چکِ ماشینی آن و «تایمر مرئی» و بازهٔ ایموجی به qa-games-pipeline (گسترهٔ glob تا `public/assets/play`).
4. صف تلاش مجدد محلی برای `submit` (ذخیرهٔ last response در حافظه + بازارسل با همان `idem_key` پس از برگشت شبکه) — از دست رفتن RT حذف می‌شود.
5. bind موازی `click`/`keydown` برای همهٔ پاسخ‌ها (یا یک helper واحد) برای WCAG؛ افزودن `role="status"` به حباب بازخورد.
6. ثبت `isi_ms` واقعی (زمان فیدبک+ISI) در رکوردها؛ حذف کد مردهٔ استریک/`play-bar`/`seqKicker` یا وصل‌کردن `data-seq` در page.ts.
7. سقف تلاش یا دکمهٔ «با هم نگاه کنیم» برای حلقه‌های تمرین بی‌نهایت؛ حذف `gonogo.d.ts` از مسیر استاتیک.

*پایان گزارش T2 — هیچ تغییری در کد مخزن داده نشد؛ فقط دیتای تست (بسته‌های t2*، prescription/mission/link آزمایشی برای gonogo/numline) از طریق API خود محصول ساخته شد.*
