# TESTLOG — `mathfacts` («قطار حساب»)

> فقط نتایج واقعی اجراشده؛ تاریخ اجرا: 2026-12-05 · مخزن: `/home/z/my-project/repo`

## گیت‌های خواستهٔ موج

| گیت | فرمان | نتیجه |
|---|---|---|
| تایپ | `npx tsc --noEmit` | صفر خطا (کل مخزن؛ شامل ۵ فایل تازهٔ این kind) |
| آزمون‌های مالکیت‌شده | `npx vitest run src/__tests__/mathfacts-bank-golden.test.ts src/application/__tests__/e2e-games-mathfacts.test.ts` | ۲ فایل سبز — ۲۰ آزمون (۱۳ گیت طلایی + ۷ e2e) |
| سینتکس دارایی | `node --check public/assets/play/kinds/mathfacts.js` | سبز (ماژول ۲۰۷ خط، زیر سقف ۶۰۰) |
| QA بازی‌ها | `npm run qa:games -- --skip-vitest` | `passed: true` — `rule_violations: []` · سناریوهای این kind: `boot:mathfacts=pass` با یادداشت «markup صفحه از موتور جلسه می‌آید — فقط بوت ماژول سنجیده شد» · `replay:make-mathfacts-seed-sql.mjs=recorded` (دو اجرای هم‌بایت) · `invariants:make-mathfacts-seed-sql.mjs=pass` |
| حجم پوسته | `wc -c skins/mathfacts.css` | ۳۵۳۰ بایت — در بازهٔ ۱۲۰۰..۷۰۰۰ |

## جزئیات گیت طلایی (۱۳ آزمون)

- هم‌بایتی `buildMathfactsSeedSql()` ↔ `migrations/0151_mathfacts_bank.sql` — سبز.
- قطعیت دو اجرا + نبود `Math.random`/`new Date` در مولد — سبز.
- سربرگ `-- 0151`، توضیح ردیف آویزان ۰۰۸۷، UPDATE گارددار، بدون delete/retire/trail/drop، بدون سطر تازهٔ `game_metrics` — سبز.
- round-trip ردیف `game_packages` با `MATHFACTS_BANKS` (dose + body) — سبز.
- شناسنامهٔ بسته: `mathfacts1@1.0.0`، عنوان «حس عدد — قطار حساب»، هدف `math_facts`، تسلط ۶۵/۲، دوز ۳/۱۰/۲/۴، چهار قاعدهٔ لحن، سن ۶..۸، مأموریت `mathfacts_m1` با سنجهٔ `accuracy_facts_math` و پروب ۶تایی انتها — سبز.
- شمار آیتم ۳۲ = ۲۶+۶؛ گروه‌ها a:۷ b:۷ c:۶ d:۶ پروب:۶؛ id یکتا با الگوی `^mf1-(train|probe)-` — سبز.
- جوابِ درست از `a/op/b` روی برچسب رقم‌فارسی گزینهٔ `correct` — سبز.
- ناوردی باندها (جمع ≤۱۰، جمع ≤۲۰ با a>b، تفریق a>b، ضرب ۲..۵ با حاصل ≤۲۵) — سبز.
- پریشان‌سازها: متمایز/غیرمنفی/نابرابر با جواب و عضو خانوادهٔ باند (a دو off_by_one؛ b obo+swap؛ c obo+±۱۰ یا swap؛ d ±۱۰+swap) — سبز.
- توازن جایگاه: هر گروه ۲..۳ برای هر اندیس — سبز.
- پوشش نردبان: s1 دقیقاً ۱۳ آیتم و هر مرحله آموزش+پروب دارد — سبز.
- نشت: `stripAnswerKeys`/`toItemView` بدون `correct/answer` — سبز.

## جزئیات e2e زنجیره (۷ آزمون، الگوی `e2e-games-numline.test.ts`)

- پیش‌فرض: هارنس `createTestDb` همهٔ مایگریشن‌ها از جمله 0151 را اعمال می‌کند؛ بستهٔ `mathfacts1@1.0.0` از قبل `published` است و آزمون آن را می‌خواند (نه بازنویسی).
- ثبت سنجه با تحمل ۲۰۰/۲۰۱/۴۰۹ → سبز (۴۰۹ چون ۰۰۸۷ همان را دارد).
- upsert هدف واقعی `math_facts` با `package_id:'mathfacts1'` (۲۰۱) → تجویز `mathfacts1@1.0.0` (۲۰۱) → مأموریت `mathfacts_m1` → پیوند — همه سبز؛ یعنی UPDATE 0151 سد `service.ts:423-425` را برداشته است.
- start: `playGame='mathfacts'`، `playStage` s1 «ایستگاه کوچک»، `playHint:null` — سبز.
- صفحهٔ کودک `/m/<token>`: شامل `data-kind="mathfacts"` و پوسته؛ بدون `"correct"`/`"stim"`/`"window_ms"`/`"options"`/`mf1-` — نتیجهٔ بازبینی نشتی: **هیچ نشتی options/correct در HTML صفحه نیست** (گزینه‌ها فقط از `next-item` می‌آیند و `correct` از `toItemView` حذف می‌شود).
- next-item: `mf1-train-a01`، type choice، سه گزینهٔ رقم‌فارسی، stim با band/op/a/b، total=۱۳، JSON بدون correct — سبز.
- attempts: پاسخ نادرست → `correct:false` + پیام آرام «این یکی سخته؛ بیا با هم دوباره نگاهش کنیم.» + `answer_display` برچسب گزینهٔ درست؛ سد G1 با idem_key تازه همان بازخورد ذخیره‌شده؛ پاسخ درست → «گرفتی!»؛ پروب → بی‌پیام/بی‌correct — سبز.
- finish: `accuracy_facts_math=100` از ۶ پروب (probeCount=6)، سه‌ستارهٔ s1، `next_title_fa` «ایستگاه دوم»، دقت کل جلسه ۹۲.۳۱ به‌خاطر یک پاسخ نادرست عمدی — سبز.
- جلسهٔ دوم: s2 «ایستگاه دوم» باز، total=۲۰ (a+b+پروب) — سبز.
- پیش‌نمایش درمانگر: صفحه با `data-kind="mathfacts"`، آیتم ۰ بی‌کلید، بازخورد درست بی‌نوشت — سبز.
- گزارش درمانگر: `summary.pct.accuracy≈92.31`، `stage.stars=3`، سنجهٔ `accuracy_facts_math=100` — سبز.

## بازبینی‌های هم‌موج (زمینه، نه گیت من)

- `front-play-skins.test.ts` + `front-play-gates.test.ts` بعد از رسیدن برنچ numcompare و بلوک رجیستری هم‌موج: ۵۱/۵۱ سبز. آرایه KINDS پوسته‌ها هنوز mathfacts را ندارد (سایت قلاب ایجنت دیگر)؛ پوستهٔ من همهٔ قیود همان گیت را مستقلاً پوشش داد: ریشهٔ `.play-skin--mathfacts`، بلوک `prefers-reduced-motion`، بدون `@keyframes`/`animation:` (جز none)/`@import`/URL بیرونی، کف فونت ۱۴px، بدون `play-rotate`.

## اختلاف‌های آگاهانه با سند طراحی (تصمیم دستور موج)

1. **معنای باندها:** دستور موج باندها را عملیاتی تعریف کرد — s1 جمع تا ۱۰، s2 جمع تا ۲۰، s3 تفریق (a>b)، s4 ضرب ۲..۵، s5 آمیخته؛ سند §۳-۲ حروف باندها را «a جمع/تفریق تا ۱۰ · b تا ۱۸ · c تا ۲۰ مرز ده · d تا ۲۰ + جدول» می‌گفت. حروف بانک همین §۳-۲ است اما محتوایش از دستور موج پیروی کرد؛ نگاشت مرحله→باند و حجم ۷+۷+۶+۶ + ۶ پروب عین سند ماند.
2. **`stim.window_ms`:** دستور موج خواستار window_ms ۶۰۰۰..۱۵۰۰۰ بود؛ سند «بدون stim.window_ms» می‌گفت. درج شد (متادیتا، در clamp qa؛ برنچ choice آن را نمی‌خواند) و در DESIGN ثبت است.
3. **mastery:** دستور موج `threshold:65` داد؛ سند ۷۸. اجرا با ۶۵ (برای مأموریت و بسته).
4. **off_by_one در باند d:** خلاصهٔ دستور موج «off_by_one همهٔ باندها» بود؛ نگاشت دقیق سند برای d برابر `[plus_ten, operand_swap]` است — نگاشت سند حاکم شد و ladder fallback د را `plus_ten → swap → obo` گذاشتم.
5. **برخورد فرمولی در باند c:** در `c02` مقدار plus_ten (۱۷) با فرمول swap (a+b=۱۷) یکی می‌شود؛ گیت طلایی خانوادهٔ باند c را با «±۱۰ یا swap» می‌بندد (تک‌مقدار، هر دو برچسب خانواده) — رفتار مولد سالم است.
6. **id پروب:** پروب‌ها حرف باند خودشان را در id دارند (`mf1-probe-a01`) نه پیشوند p؛ الگوی سند `^mf1-(train|probe)-` برقرار است.
