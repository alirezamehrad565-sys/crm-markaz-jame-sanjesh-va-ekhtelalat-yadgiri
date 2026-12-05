# TESTLOG — numcompare

همهٔ نتایج زیر اجرای واقعی روی مخزن در وضعیت همین موج است (بدون ادعای گیت اجرانشده).

| تاریخ | گیت | نتیجهٔ واقعی | یادداشت |
|---|---|---|---|
| 2026-12-05 | `npx vitest run src/__tests__/numcompare-bank-golden.test.ts` | ۱۴/۱۴ سبز | هم‌بایتی مولد↔۰۱۵۰، قطعیت دو اجرا، ترکیب ۳۲=۲۶+۶، ناوردهای باند/نسبت/هم‌وسعت/فاصلهٔ نقاط، توازن ۱۳/۱۳ و ۳/۳، پوشش s1..s5، نشت صفر پس از stripAnswerKeys/toItemView |
| 2026-12-05 | `npx vitest run src/application/__tests__/e2e-games-numcompare.test.ts` | ۸/۸ سبز | زنجیرهٔ کامل: بستهٔ seedشدهٔ مایگریشن → publish → هدف واقعی numcompare → تجویز → مأموریت → link → start (s1 «چمنزار آشنا»، data-kind) → next-item (۱۳ آیتم s1، بدون correct) → بازخورد دوحالتهٔ آموزش + پروب بی‌پیام → سد idem_key (G1) → finish (accuracy_numcompare=۱۰۰ از ۶ پروب، سه‌ستاره، next «چمنزار سبز») → جلسهٔ دوم s2 با ۲۰ آیتم → پیش‌نمایش درمانگر (۳۲ آیتم) → گزارش با دقت ۹۲٫۳۱٪ |
| 2026-12-05 | `npx tsc --noEmit` | صفر خطا | شامل دکلاریشن scripts/make-numcompare-seed-sql.d.mts و دو تست تازه |
| 2026-12-05 | `node --check public/assets/play/kinds/numcompare.js` | سبز | ماژول ۳۱۷ سطر — زیر سقف پیچیدگی ۶۰۰ |
| 2026-12-05 | `npm run qa:games -- --skip-vitest` | passed=true · ۲۹ سناریو · صفر نقض قاعده | boot:numcompare سبز، replay:make-numcompare-seed-sql.mjs (ضبط baseline)، invariants سبز، صفر ایموجی/کامنت/نشتی در فایل‌های این موج |
| 2026-12-05 | اندازهٔ پوسته | ۴۰۶۴ بایت در بازهٔ ۱۲۰۰..۷۰۰۰ | `.play-skin--numcompare` + prefers-reduced-motion + کف فونت ۱۲px + بدون keyframes/animation/@import/URL |
| 2026-12-05 | `npx vitest run front-play-gates + front-play-skins + front-engine-capabilities` | ۵۵/۵۵ سبز | سیگنال هم‌نشینی با برنچ موتور و پین‌های پالت/پنجره (مالکیت دیگر فایل‌ها با ایجنت‌های هم‌موج) |
