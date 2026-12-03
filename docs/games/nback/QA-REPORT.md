# گزارش QA مستقل — زنجیرهٔ بازی ن‌پشت «آلبوم خرچنگ»

- تاریخ: ۱۴۰۵/۰۹/۱۲ (۲۰۲۶-۱۲-۰۳)
- مخزن: `/home/z/my-project/crm` — شاخهٔ `game/nback`
- دامنهٔ بررسی: `public/assets/play/kinds/nback.js`، `public/assets/play/skins/nback.css`، موتور `public/assets/play/engine/session.js`، دامنهٔ سرور `src/domain/games/{protocol,scoring,stimulus,service}.ts`، آزمون‌های مرتبط، اسکریپت‌های `scripts/qa-games-pipeline.mjs` و `scripts/games-bundle-smoke.mjs`
- قید اجرا: شاخه و هیچ فایل کدی تغییر نکرده است؛ هیچ دستور git اجرا نشده است. فایل `docs/games/nback/TESTLOG.md` دست‌نخورده باقی مانده است.

## ۱) جدول پنج‌گامی خط لوله

| گام | دستور | نتیجهٔ واقعی | exit code |
|---|---|---|---|
| ۱ | `npm run typecheck` | پاس — `tsc --noEmit` بدون هیچ خطا | ۰ |
| ۲ | `grep -rln nback src --include='*.test.ts'` سپس `npx vitest run` روی ۸ فایل یافت‌شده | پاس — ۸ فایل، ۱۲۸ آزمون، همگی سبز؛ شکست: صفر | ۰ |
| ۳ | `npm run qa:games -- --skip-vitest` | شکست — ۱۹ سناریو همگی سبز (از جمله `boot:nback: pass`) ولی ۲۹ نقض قاعده؛ گزارش در `docs/qa/qa-last-report.json` نوشته شد | ۱ |
| ۴ | `npm run smoke:games` | پاس — باندل مستقل بازی‌ها چهار درخواست HTTP سبز | ۰ |
| ۵ | ممیزی کد (فقط خواندن) | انجام شد — هیچ نقص مسدودکننده (S1) در زنجیرهٔ nback یافت نشد؛ ۲ ریسک مهم (S2) و ۵ ریسک جزئی (S3) ثبت شد | — |

تفکیک گام ۲ بر پایهٔ فایل:
`nback.test.ts` (۱۹)، `e2e-games-nback.test.ts` (۴)، `newkinds-evidence.test.ts` (۲۱)، `ingest.test.ts` (۱۸)، `front-play-gates.test.ts` (۳۵)، `front-play-g3.test.ts` (۱۴)، `front-play-art.test.ts` (۱۰)، `front-play-skins.test.ts` (۷) — مجموع ۱۲۸ پاس از ۱۲۸.

## ۲) ریشه‌یابی یافتهٔ «scan.js → الگوی الزامی غایب FA_DIGITS»

- قانون مربوط: خط ۲۹ فایل `RULES.md` در بلاک JSON قواعد:
  `{ "id": "kinds-fa-digits", "glob": "public/assets/play/kinds/*.js", "require": ["FA_DIGITS"] }`
  یعنی هر فایل در مسیر `public/assets/play/kinds/*.js` باید نشانگر ثابت `FA_DIGITS` را داشته باشد.
- محل اجرا: تابع `stageRules` در `scripts/qa-games-pipeline.mjs:221-242`؛ الگوهای `require` در خط ۲۳۷ تا ۲۳۹ بررسی می‌شوند و غیبت الگو به فهرست `ruleViolations` افزوده می‌شود.
- شدت: مسدودکننده. در خط لوله هیچ سطح «هشدار» وجود ندارد؛ خط ۲۵۲ (`ruleViolations.length === 0` شرط `passed`) و خط ۲۶۰ (`process.exit(passed ? 0 : 1)`) هر نقضی را به exit code ۱ و شکست کل گیت تبدیل می‌کند.
- ارتباط با nback: ندارد. فایل `public/assets/play/kinds/nback.js:33` خودش `FA_DIGITS` را دارد (خط ۳۳) و تابع `faNum` (خط ۳۴ تا ۳۶) را تغذیه می‌کند؛ بنابراین این قانون برای nback برآورده است. نقض‌کننده‌ها دو فایل دیگر هستند: `public/assets/play/kinds/flanker.js` و `public/assets/play/kinds/scan.js` که فاقد این نشانگرند.
- مابقی ۲۷ نقض از نوع `no-emoji` (الگوی ممنوع `\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}`) در فایل‌های خارج از زنجیرهٔ nback است (مثل `src/application/notify/*`، `src/cloud-setup/*`، `src/domain/games/routes.ts` و ...). این نقض‌ها پیش از این دور وجود داشته‌اند و کل گیت `qa:games` را قرمز می‌کنند؛ برطرفشان خارج از مأموریت این گزارش و نیازمند تصمیم مالک هر ماژول است.

## ۳) معنای دقیق گام ۴ (smoke:games)

اسکریپت `scripts/games-bundle-smoke.mjs` باندل از پیش ساخته‌شدهٔ `worker/games-bundle.js` را `import` می‌کند (بازساخت نمی‌کند)، یک پایگاه‌دادهٔ SQLite درون‌حافظه‌ای با تمام مایگریشن‌ها و `scripts/seed-dev.sql` می‌سازد، آن را از طریق یک `MockD1` به ورکر گیمز وصل می‌کند و چهار درخواست واقعی HTTP به تابع `fetch` ورکر می‌زند:
۱. `GET /health` انتظار ۲۰۰ همراه `"module":"games"` و `"ok":true`؛
۲. `GET /api/games/packages` بدون احراز هویت، انتظار ۴۰۱؛
۳. `GET /api/games/packages` با هدر `X-Dev-Staff-Id` مدیر، انتظار ۲۰۰ همراه `"data"`؛
۴. `GET /api/me` با همان هدر، انتظار ۲۰۰ همراه `"role"`.
نتیجه در `/tmp/games-bundle-smoke-report.txt` نوشته می‌شود و با هر ناهم‌خوانی وضعیت یا محتوا exit ۱ می‌دهد. این دود آزمون یعنی «باندل مستقل بازی‌ها بالا می‌آید، لایهٔ احراز هویت بسته است و مسیرهای پایه جواب می‌دهند»؛ منطق اختصاصی nback را نمی‌سنجد. نکتهٔ جانبی: چون اسکریپت باندل را بازساخت نمی‌کند، نتیجه وابسته به تازگی آخرین build باندل است.

## ۴) ممیزی کد (گام ۵) — یافته‌ها

نکات مثبت (بازبینی مستقل، جدا از آزمون‌ها):
- نشت کلیدهای پاسخ: هیچ یافت نشد. حذف کلیدها در `ANSWER_KEYS` (`src/domain/games/pure.ts:661`) شامل `correct`، `correct_touch`، `answer`، `answer_display` و `match` است و هر کلید دربردارندهٔ رشتهٔ `correct` را هم حذف می‌کند (خط ۶۶۸). مسیر `next-item` از `toItemView` (`pure.ts:676-688`) می‌گذرد و hint بازی در `service.ts:869` نیز `stripAnswerKeys` می‌شود. بازخورد سرور (`service.ts:1289-1313`) برای آیتم‌های probe فقط `{recorded, phase}` برمی‌گرداند و `answer_display` فقط برای پاسخ نادرست train و پس از ثبت پاسخ صادر می‌شود — افشای پس از رویداد، نه پیش‌نگه‌داشت. کلاینت نیز در markup از `stim.match` استفاده نمی‌کند.
- escape/XSS: تمام درج‌های پویا در `kinds/nback.js` از `esc` می‌گذرند (خطوط ۳۰، ۵۷، ۷۶، ۸۳، ۸۸، ۲۱۱ و ۲۸۲)؛ `item.prompt` بی‌escape درج نمی‌شود (خط ۸۳). مسیرهای جایگزین موتور هم escape دارند (`session.js:1253-1256`، خطوط ۱۸۲ و ۱۹۵ برای خطوط پیش‌نمایش). حباب بازخورد با `textContent` پر می‌شود (`fx.js:156-161`) — امن. ورودی‌های SVG فقط از جدول ثابت `FISH` می‌آیند.
- حذف event listenerها: در جریان دوگزینه‌ای ن‌پشت، شنوندهٔ دکمه‌ها در `finishWindow` برداشته می‌شود (`session.js:1301`)، قلاب‌های توقف/ادامه خنثی می‌شوند (خط ۱۲۹۹-۱۳۰۰)، شواهد لمس با `stopTouchT()` بسته می‌شوند (خط ۱۳۱۷؛ پاک‌سازی در `observe.js:45-47` شامل شنوندهٔ سطح `document`). شنوندهٔ تمرین تعاملی هم در `tapOptionWithin` برداشته می‌شود (`kinds/nback.js:188`). نشتی حافظه‌ای یافت نشد.
- اعداد فارسی: همهٔ اعداد نمایشی از `faNum` می‌گذرند — برچسب گزینه‌ها (`nback.js:91`)، درصد دقت و میانهٔ زمان پاسخ و شمار تمرین‌ها در debrief (`nback.js:282، ۲۸۵، ۲۹۱`)، شمار ستاره‌ها و نشان‌های «قدم X از Y» در موتور (`session.js:11، ۱۸۱، ۱۹۴، ۲۰۷، ۱۳۷۹`).
- RTL و aria: دکمه‌ها `aria-label` دارند (`nback.js:75-76`)، کارت SVG نقش `img` با برچسب فارسی دارد (خط ۵۷)، نوار تایمر `aria-hidden="true"` است (خط ۹۴)، CSS از ویژگی‌های منطقی `inset-inline-start/end` استفاده می‌کند (`skins/nback.css:38-39`) و برای `prefers-reduced-motion` قاعده دارد (`skins/nback.css:92-97`).
- رفتار idem_key: سرور کلید را الزامی و تا ۱۰۰ نویسه می‌پذیرد (`service.ts:1216`)، با UNIQUE در `migrations/0088_games_missions_m251.sql:58` و یگانگی `session_id+item_id` در `migrations/0097_games_attempt_integrity_m269.sql:20-22` پشتیبانی می‌شود؛ درخواست هم‌زمان در `service.ts:1241-1248` با واکشی «برنده» حل می‌شود. تلاش تکراری همان آیتم با کلید متفاوت هم توسط `service.ts:1224-1228` به بازخورد همان پاسخ نخست می‌رسد — تکرار شمارش ناممکن است.
- قرارداد رکورد چرخش: تولید در `service.ts:1130-1141` به شکل `{kind:'nback', v:1, seed, train_count, probe_count, offset}`؛ اعتبارسنجی خواندن در `stimulus.ts:218-231` و انتخاب آفست فقط از میان اندیس‌های `rot_start` در `stimulus.ts:195-201` (بدون لنگر، آفست صفر). آزمون e2e خط ۱۲۸ تا ۱۳۶ دقیقاً `train_count=3`، `probe_count=8` و آفست در `{0,4}` را می‌سنجد و پاس است. ترتیب‌دهی چرخشی در `stimulus.ts:203-212` سالم است.
- tone_rules در سرور: پیام‌های بازخورد آرام‌اند — موفقیت «گرفتی!»، تلاش دوباره «این یکی سخته؛ بیا با هم دوباره نگاهش کنیم.» (`service.ts:84-86`)؛ هیچ پیام شکست یا رتبه‌بندی در متن‌ها نیست.

ریسک‌ها به ترتیب شدت:

| شدت | ریسک | ارجاع |
|---|---|---|
| S1 | یافت نشد — هیچ نقص مسدودکننده‌ای در زنجیرهٔ nback (کلاینت، پوسته، دامنهٔ سرور) مشاهده نشد | — |
| S2 | تضاد `tone_rules` اعلام‌شدهٔ پکیج (`no_timer`، `no_streak`) با رفتار واقعی موتور: نوار شمارش معکوس مرئی `.play-nback__timer` در markup رندر می‌شود (`kinds/nback.js:94`) و موتور آن را طی `stim.window_ms` از ۱۰۰٪ به صفر انیمیت می‌کند (`session.js:1268`، ۱۳۱۲-۱۳۱۳)، پایهٔ CSS آن `play.css:1408-1419` و پوسته آن را با نوار طلایی ۱۲ پیکسلی برجسته می‌کند (`skins/nback.css:67-71`). همچنین پیام‌های پیاپی «۳ تا پشت سر هم!» نمایش داده می‌شود (`session.js:1628-1634` و ۱۳۸۹). این تضاد برای سه نوع timed-choice مشترک است ولی پکیج nback آن را صریحاً ممنوع اعلام کرده است (`e2e-games-nback.test.ts:36`)؛ نیازمند تصمیم محصول: یا حذف/مخفی‌سازی نوار برای nback یا اصلاح `tone_rules` اعلامی | `kinds/nback.js:94`، `session.js:1268-1313`، `skins/nback.css:67-71`، `play.css:1408-1419`، `session.js:1628-1634` |
| S2 | گیت مشترک `qa:games` قرمز است (exit ۱) به‌علت ۲۹ نقض قاعده — هرچند سناریوهای عملکردی از جمله `boot:nback` سبزند. منشا: ۲۷ نقض `no-emoji` در فایل‌های بیرون از زنجیرهٔ nback و ۲ نقض `kinds-fa-digits` در `flanker.js` و `scan.js`. اگر این گیت در CI الزامی باشد، ادغام هر PR از جمله زنجیرهٔ nback را مسدود می‌کند | `RULES.md:29`، `scripts/qa-games-pipeline.mjs:237-239، ۲۵۲، ۲۶۰`، `docs/qa/qa-last-report.json` |
| S3 | نشت اطلاعاتی جزئی: کلید `stim.rot_start` توسط `stripAnswerKeys` حذف نمی‌شود (`src/domain/games/pure.ts:661-674`) و در payload کلاینت می‌ماند؛ این کلید پاسخ نیست ولی جای لنگرهای چرخش را لو می‌دهد. آزمون e2e تنها غیبت `match`/`correct`/`answer` را می‌سنجد (`e2e-games-nback.test.ts:116-119`) | `pure.ts:661-674`، `e2e-games-nback.test.ts:116-119` |
| S3 | `idem_key` کلاینت در هر ارسال تصادفی تولید می‌شود (`session.js:1351` با `crypto.randomUUID()`) و هرگز همان کلید دوباره ارسال نمی‌شود؛ معنای استاندارد کلید تکرارپذیر را ناتمام می‌گذارد. صحت داده با یگانگی سطح DB و سرور تضمین شده است، پس اثر عملی امروز صفر است، ولی قرارداد کلید عملاً یک شناسهٔ بی‌استفاده است | `session.js:1351`، `migrations/0097_games_attempt_integrity_m269.sql:20-22`، `service.ts:1222-1228` |
| S3 | آزمون بوت خط لوله برای nback سطحی است: آیتم نمونهٔ `synthItems` (`qa-games-pipeline.mjs:55-61`) فاقد `stim.fish` است، بنابراین `nbackMarkup` فقط مسیر جایگزین «این کارت عکس ندارد» را رندر می‌کند (`kinds/nback.js:79-96`) و کارت واقعی ماهی/گزینه‌ها هرگز در سناریوی `boot:nback` آزموده نمی‌شود | `scripts/qa-games-pipeline.mjs:55-76`، `kinds/nback.js:82` |
| S3 | حباب بازخورد و پیام‌های آموزشی `aria-live` ندارند (`fx.js:156-161`)؛ تغییرات بازخورد به فناوری‌های یاری اعلام نمی‌شوند. فراگیر همهٔ انواع بازی است، نه ویژهٔ nback | `fx.js:156-161` |
| S3 | در حالت `prefers-reduced-motion` انیمیشن نوار خاموش می‌شود (`skins/nback.css:92-97`) ولی خود نوار همچنان مرئی و پُر باقی می‌ماند — رفع ناقصِ همان ریسک تایمر مرئی | `skins/nback.css:92-97` |

## ۵) خلاصهٔ ماشین‌خوان

```json
{
  "typecheck": "pass",
  "vitest": "128/128",
  "qa_games": "fail",
  "smoke": "pass",
  "risks": [
    "S2: تضاد tone_rules اعلامی (no_timer/no_streak) با نوار شمارش معکوس مرئی و پیام‌های پیاپی موتور — kinds/nback.js:94، session.js:1268-1313 و 1628-1634، skins/nback.css:67-71",
    "S2: گیت مشترک qa:games قرمز (exit 1) با ۲۹ نقض قاعده — ۲۷ no-emoji خارج از زنجیره و ۲ kinds-fa-digits در kinds/flanker.js و kinds/scan.js؛ RULES.md:29 و scripts/qa-games-pipeline.mjs:237-239",
    "S3: نشت جزئی stim.rot_start به کلاینت — stripAnswerKeys در pure.ts:661-674 آن را حذف نمی‌کند",
    "S3: idem_key کلاینت per-submit تصادفی است (session.js:1351)؛ تضمین واقعی با یگانگی session_id+item_id در migrations/0097",
    "S3: سناریوی boot:nback فقط مسیر جایگزین markup را رندر می‌کند (qa-games-pipeline.mjs:55-76) و کارت واقعی آزموده نمی‌شود"
  ]
}
```
