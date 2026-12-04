# TESTLOG — چرخهٔ تست ۱ بازی «ترمز» (stop-signal-fa)

- **تاریخ اجرا:** ۲۰۲۶-۱۲-۰۴ (۱۰:۲۹ تا ۱۰:۵۰ UTC)
- **اجراکننده:** ایجنت تست واقعی (بدون هیچ دستور git، بدون هیچ تغییر کد — فقط اجرا و ثبت نتیجهٔ واقعی؛ فایل‌های موقت اسکریپت خارج از مخزن در `/home/z/tmp-tests/`)
- **مخزن:** `/home/z/my-project/repo` · node v24.23.0 · npm 11.21.3 · Playwright 1.65.1 · vitest 2.1.9
- **نکتهٔ محیطی مهم:** بسته‌های ساخت (`worker/bundle.js`، `worker/games-bundle.js`، `public/assets/dist/*`) در شروع کار مالیت ۰۷:۰۸/۰۹:۰۳ داشتند در حالی که منبع cycle-1 تا ۱۰:۱۲ تغییر کرده بود. موتور engine.mjs این بسته‌های کهنه را سرو می‌کرد؛ برای آزمودن منبع واقعی، هر سه بسته در حین این چرخه بازسازی شد (بدون تغییر هیچ فایل منبع).

## جدول نتایج واقعی

| تاریخ/ساعت | گیت یا آزمون | نتیجهٔ واقعی (عدد و exit code) | یادداشت |
|---|---|---|---|
| ۱۰:۲۹ | `npm run typecheck` | exit 0 — صفر خطا | tsc --noEmit سبز |
| ۱۰:۲۹ | `npm run qa:games -- --skip-vitest` | exit 0 — صفر rule_violation | همهٔ ساب‌لاین‌ها pass؛ screenshot:kinds فقط «recorded» |
| ۱۰:۲۹ | `npm run smoke:games` | exit 0 — ۴/۴ چک سبز | health 200، packages 401/200، /me 200 |
| ۱۰:۲۹ | `npm run check:csp-hash` | exit 0 — ۱ بلاک inline ↔ ۱ هش | کامل، بی‌هشِ کهنه |
| ۱۰:۲۹ | vitest هدفمند — ۸ فایل در یک دستور | exit 0 — **۱۰۷/۱۰۷ تست پاس، ۸/۸ فایل** | criterion 11 + ladder 18 + bridge-core 9 + bridge-server 9 + wave2-fixes 7 + front-session-mode 44 + e2e-games-session-contract 7 + route-registry 2 |
| ۱۰:۳۱ | Playwright اجرای اول `e2e/browser/arcade-session.spec.ts` | exit 1 — **۳/۳ fail: مرورگر نصب نبود** | خطای واقعی: `Executable doesn't exist at ~/.cache/ms-playwright/chromium_headless_shell-1255/...` (کش فقط 1200 داشت) |
| ۱۰:۳۲ | `npx playwright install chromium --with-deps` | exit 1 — شکست واقعی | `sudo: a terminal is required to read the password` — نصب وابستگی سیستم ناممکن؛ سپس `npx playwright install chromium` بدون deps → exit 0 (chromium-1255 دانلود شد) |
| ۱۰:۳۳ | Playwright اجرای دوم (بسته‌های کهنهٔ موتور) | exit 1 — **۲ پاس، ۱ شکست** | fail: `arcade-session.spec.ts:97` — `toBeDisabled` → `Received: enabled` |
| ۱۰:۳۶ | بازسازی `build:games-worker` + اجرای سوم spec | exit 1 — ۲ پاس، همان ۱ شکست در `:97` | کشف: `POST /api/games/session-links` بدون `?bridge=` بود؛ علت: `worker/bundle.js` کهنه (۰۷:۰۸) بود، نه games-bundle |
| ۱۰:۳۷ | بازسازی `build-worker-bundle.mjs` + restart موتور → پروب API | `POST /api/games/session-links` → 201 با `url: "/arcade/<slug>/?bridge=<token>&ai=<i>"` | قرارداد جدید seq سرو شد ✓ |
| ۱۰:۳۸ | پروب خلاصه (اسکریپت موقت، ویوپورت تبلت 834×1112) | خلاصه رندر شد اما کارت نتیجه‌دار «بدون ثبت نتیجه — فقط اجرا» | علت ریشه‌ای: **chunk کلاینت کهنه** `dist/games.RT4NJ3TZ.js` (۰۹:۰۳) فاقد `matchResult`/`arcadeResultLineOf` بود — با fetch-wrapper و route-injection ثابت شد (ماژول served فعلی درست است، اما اپ از dist باندل‌شده اجرا می‌شود؛ index.html → `boot.*.js`) |
| ۱۰:۴۵ | بازسازی `build:client` + `build-worker-bundle` + restart موتور | chunk جدید `games.CET24V7P.js` شامل matchResult/arcadeResultLineOf؛ boot chunk جدید 200 | (در میانه: اجرای spec با index.html جدید ولی موتور قدیمی → 404 روی `boot.M4M3NPLK.js` و fail در login؛ بعد از بازسازی worker bundle حل شد) |
| ۱۰:۴۶ | Playwright اجرای چهارم `e2e/browser/arcade-session.spec.ts` | exit 1 — **۲ پاس، ۱ شکست قطعی** | پاس: «۱۰ صفحهٔ آرکید روی تبلت» (شامل بارگذاری پاک stop-signal-fa، پردهٔ آغاز، نقشهٔ مراحل، صحنهٔ اجرا، بدون ایموجی، بدون خطای کنسول) و «برج با لمس». شکست: `e2e/browser/arcade-session.spec.ts:97` — `Expected: disabled / Received: enabled` (تکرار‌پذیر در هر ۳ اجرا) |
| ۱۰:۴۸ | بررسی قرارداد شروع جلسه (اسکریپت موقت) | دکمهٔ شروع با صف خالی و دانش‌آموز انتخاب‌شده **enabled** + پیام راهنما «برای شروع، دست‌کم دو فعالیت به خط جلسه اضافه کنید.» | منطبق با قرارداد جدید session-mode.js:726 (`startBtn.disabled = !state.childId`) که `src/__tests__/front-session-mode.test.ts:135-140` آن را پین کرده — پس انتظار spec در `:97-98` کهنه است، نه کد |
| ۱۰:۴۸ | خلاصهٔ پایانی — شاخهٔ «بدون نتیجه» | ۳ کارت، هر سه `sumcard--noreg` با «فعالیت مستقل» + «بدون ثبت نتیجه — فقط اجرا»؛ head «خلاصهٔ جلسه + امیر رضایی»؛ URL با `s=summary&sid=<uuid>`؛ بدون خطای کنسول (تنها 401 موردانتظار /api/me پیش از لاگین) | ✓ قرارداد تازه رعایت است |
| ۱۰:۴۸ | خلاصهٔ پایانی — شاخهٔ «با نتیجه» | `POST /api/arcade/<token>/results` → 200؛ کارت ۱: «چراغ واکنش — زمان ایست ۲۲۰ میلی‌ثانیه · نرخ ایست ۷۵ درصد · ستاره‌ها ۳ از ۳»؛ کارت‌های ۲ و ۳ بدون نتیجه | ✓ هر دو شاخهٔ قرارداد رندر می‌شوند |
| ۱۰:۴۹ | پل stop-signal-fa سرتاسری (تبلت) | صفحهٔ `/arcade/stop-signal-fa/?bridge=<token>&ai=0` → intro visible، **صفر خطای کنسول**؛ POST نتیجه با `game_slug: stop-signal-fa` → 200 | توکن پل به اسلاگ بازی متصل و قابل‌گزارش است |
| ۱۰:۴۹ | `GET /api/games/children/:childId/arcade-results` | 200 — ۱۰ ردیف، شامل ردیف stop-signal-fa ثبت‌شده | endpoint تجمیعی کودک کار می‌کند |

## شکست‌های باز (واقعی، بدون ادعای سبز ناجرا)

1. **`e2e/browser/arcade-session.spec.ts:97`** — `await expect(startBtn).toBeDisabled()` شکست قطعی (۴x تکرار): پیام واقعی `Expected: disabled / Received: enabled`. دلیل: session-mode.js:726 در cycle-1 به `startBtn.disabled = !state.childId` تغییر کرد و `src/__tests__/front-session-mode.test.ts:135` (`expect(src).not.toContain('startBtn.disabled = !v.ok')`) این قرارداد را پین کرده؛ انتظارات `:97` و `:98` (پیام خام «حداقل دو فعالیت لازم است» در حالی که کد فعلی پیام راهنمای متفاوتی می‌دهد) کهنه‌اند. **پیامد مهم‌تر:** این شکست جریان e2e را قبل از رسیدن به ادعاهای خلاصهٔ پایانی (`:145-155`) می‌شکند؛ یعنی تنها تست مرورگریِ قرارداد خلاصه عملاً از کار افتاده است — پوشش شاخه‌های «با نتیجه/بدون نتیجه» در این چرخه فقط با اسکریپت موقت خارج از مخزن اثبات شد.
2. **(محیطی/فرایندی) موتور محلی بسته‌های ساخت کهنه را سرو می‌کند** — تا قبل از بازسازی دستی، موتور نسخهٔ ۰۷:۰۸/۰۹:۰۳ را اجرا می‌کرد: seq بدون توکن پل و خلاصهٔ همیشه «بدون ثبت نتیجه». هیچ گایتی (typecheck/qa/smoke/csp) این ناهمگونی را نمی‌گیرد چون همگی روی منبع یا باندل تازهٔ temp اجرا می‌شوند. هر اجرای e2e محلی بدون `build:client` + `build-worker-bundle` + `build:games-worker` و restart موتور، عملاً کد قدیمی را آزمایش می‌کند.

## نقض‌های P1 باز (داوری)

- **P1-۱ (تناقض قراردادها در خود مخزن):** قرارداد واحد (`front-session-mode.test.ts:135`: دکمه با انتخاب دانش‌آموز فعال است) با قرارداد e2e (`arcade-session.spec.ts:97`: دکمه باید disabled باشد) ناسازگار است و e2e قرمز دائمی دارد. باید یکی از دو طرف به‌روزرسانی شود — تا آن زمان هر ادعای «e2e حالت جلسه سبز است» ناجور است.
- **P1-۲ (پوشش ازدست‌رفته):** با شکست قطعی `:97`، هیچ تست مرورگریِ درون مخزن به ادعاهای خلاصهٔ پایانی (`:145-155`، همان قرارداد نتیجهٔ cycle-1) نمی‌رسد؛ پوشش آن در چرخهٔ فعلی فقط خارج از مخزن (اسکریپت موقت) تأمین شد و در CI وجود ندارد.
- **P2 (یادداشت):** نبود گیت تازگی باندل — بسته‌های dist/worker ممکن است ساعت‌ها از منبع عقب بمانند و موتور همان‌ها را سرو کند؛ در اجرای اول این چرخه همین موضوع قرارداد `?bridge=` را در سطح سروِ‌شده می‌شکست.
