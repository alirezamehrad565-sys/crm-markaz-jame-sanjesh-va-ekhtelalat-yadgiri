# ROADMAP — نوع‌بازی `mathfacts` («قطار حساب»)

> موج «شش‌مرحله‌ای شدن + حس‌عدد کامل» · سند قرارداد: `docs/games/design/NUMSENSE-KINDS-DESIGN.fa.md` · تاریخچهٔ اجرا در `TESTLOG.md`

## جای ردیف در نقشهٔ راه

- ردیف ۶ سند محتوا («بازیابی واقعیت‌های حسابی») و ردیف `math_facts` رجیستری پایهٔ ۰۰۸۷؛ ستون «حس عددی» کنار `numline` و `numcompare`.
- بانک: `migrations/0151_mathfacts_bank.sql` — بستهٔ `mathfacts1@1.0.0` (۳۲ آیتم = ۲۶ آموزش + ۶ پروب) با ترمیم گارددار ردیف هدفِ آویزان `math_facts` (package_id 'numsense' ← 'mathfacts1').
- سنجه: `accuracy_facts_math` از ۰۰۸۷ (formula 'accuracy') — بدون سطر تازهٔ `game_metrics`.

## وضعیت اجرا (این موج)

| قطعه | فایل | وضعیت |
|---|---|---|
| ماژول kind | `public/assets/play/kinds/mathfacts.js` | انجام شد — بدون Markup اصلی؛ رندر مأموریت از برنچ عام `choice` موتور |
| پوسته | `public/assets/play/skins/mathfacts.css` | انجام شد — ۳۵۳۰ بایت، در بازهٔ G7 |
| مولد بانک | `scripts/make-mathfacts-seed-sql.mjs` + `.d.mts` | انجام شد — mulberry32 قطعی، export `buildMathfactsSeedSql`/`MATHFACTS_BANKS` |
| مایگریشن | `migrations/0151_mathfacts_bank.sql` | انجام شد — تولیدشده از مولد، هم‌بایتی با گیت طلایی |
| گیت طلایی | `src/__tests__/mathfacts-bank-golden.test.ts` | انجام شد — ۱۳ آزمون سبز |
| e2e زنجیره | `src/application/__tests__/e2e-games-mathfacts.test.ts` | انجام شد — ۷ آزمون سبز |
| رجیستری/نردبان | `src/domain/games/registry.ts` (بلوک mathfacts) | هم‌موج — ایجنت دیگر؛ با بانک هم‌خوان است (باندهای s1..s5، band_caps، قانون ۶۵/۷۸/۸۸) |
| نتایج/کنسول/صفحه | `results.ts` · `page.ts` · `scene.js` · `rehacom.js` | هم‌موج — ایجنت‌های دیگر (KIND_FA، SUPPLEMENT_METRICS، قهرمان، گروه numeric) |
| دفتر مایگریشن | `docs/MIGRATIONS.md` ردیف 151 | هم‌موج — ایجنت دیگر؛ ثبت شد |

## گام‌های بعدی (خارج از این موج)

1. e2e مرورگری اختیاری روی `/m/<token>` (پوشش practiceInteractive و debriefMarkup در اجرای واقعی) — طبق سند طراحی §۹-۵ در موج بعد.
2. پیلوت: طول جلسهٔ s4/s5 (۳۲ آیتم) و اثر پنجرهٔ آرام ۵..۶۰ثانیه بر نرخ بی‌پاسخ (`window_miss_pct` در پروندهٔ شواهد).
3. پرسش‌های باز سند طراحی برای ناظر: سنجهٔ مکمل `median_rt` در v2 · تأیید نهایی عنوان «قطار حساب» با کارفرما.
4. pin `front-play-skins.test.ts` (آرایه KINDS) با رسیدن هم‌موج کامل — پوستهٔ mathfacts امروز بیرون آرایه است اما همهٔ قیود G7 را دستی پوشش داده (TESTLOG).
