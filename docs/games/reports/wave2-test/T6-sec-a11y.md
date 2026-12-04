# T6 — گزارش امنیت، دسترس‌پذیری و گیت‌های کیفیت (سنجش 1.27.128)

**عامل:** T6 · **تاریخ:** 2026-12-04 · **مخزن:** /home/z/my-project/crm (main، پاک — بدون تغییر کد) · **سایت زنده:** http://localhost:8787
**محدوده:** اجرای گیت‌های کیفیت، امنیت API زنده (curl)، دسترس‌پذیری واقعی با Playwright (chromium 1.65.1، viewport 820×1180)، اسرار مخزن.

---

## ۱) خلاصهٔ اجرایی

وضعیت کلی **سبز** است: هر ۱۰ گیتِ کیفیتی اجرا و ثبت شد؛ ۸ گیت کاملاً سبز، ۱ گیت (audit:sec) با ۰ HIGH اما ۸ یافتهٔ MED و ۲ LOW تمام‌شد و ۱ گیت (playwright) پس از رفع یک نقصِ **محیطی** (نبود باینری chromium در کش) ۸/۸ سبز شد. قرارداد امنیتی API زنده در همهٔ سناریوها پاس شد (۴۰۱/۴۰۳ فارسی، نقش‌سنجی، هدرهای کامل، کوکی سختگیرانه، مقاومت به XSS/SQLi، نرخ‌سنجی ورود با پیام یکسان و ۴۲۹). دسترس‌پذیری سه صفحهٔ کلیدی در هر پنج سنجه (فوکوس مرئی، aria آیکون‌ها، h1 یکتا، lang/dir، alt) بدون نقض بود؛ فقط نکات پولیش سطح P3 باقی است. **هیچ یافتهٔ P1 (بلاک‌کننده) وجود ندارد** و هیچ توکن/راز واقعی در مخزن یافت نشد.

---

## ۲) جدول گیت‌ها (نتیجهٔ واقعی اجرا)

| # | گیت | فرمان | نتیجه | جزئیات tail |
|---|-----|-------|-------|--------------|
| 1 | e2e مرورگر | `npx playwright test` | 🟢 **8/8 pass (17.8s)** | arcade×3، auth-journey×2، security-contract×3 — همه سبز. (اجرای نخست قرمز بود: نبود `chromium_headless_shell-1255` در کش؛ با `npx playwright install chromium` رفع محیطی شد — بدون تغییر کد) |
| 2 | هش CSP | `npm run check:csp-hash` | 🟢 | «1 بلاک inline ↔ 1 هش ثبت‌شده، کامل و بی‌هشِ کهنه» |
| 3 | سازگاری D1 | `npm run check:d1` | 🟢 **13/13** | 107 جدول + 149 ایندکس؛ اجرای دوم: 994 دستور، 128 ALTER ردشدهٔ مشروع، اسکیما بایت‌به‌بایت ثابت |
| 4 | رجیستری مسیرها | `npm run check:route-registry` | 🟢 | 446 ثبت در 56 ماژول (domain 335 · application 96 · other 15) |
| 5 | همگامی مایگریشن‌ها | `npm run check:migrations-doc` | 🟢 | 144/144 فایل در MIGRATIONS.md ثبت است |
| 6 | کنتراست AA | `npm run contrast-check` | 🟢 | 68 سنجش (34 جفت × ۲ تم): سبز 65 + مجازِ ثبت‌شده 3 · **تخلف ۰** |
| 7 | زبان کاربر | `npm run ui-voice-check` | 🟢 | 89 فایل، 34058 رشته · **یافتهٔ قرمز ۰** (۱ واژهٔ مجازِ لیست‌سفید: «درگاه») |
| 8 | ممیزی امنیت | `npm run audit:sec` | 🟡 | 38+ فایل اسکن · **HIGH=0، MED=8، LOW=2** (جزئیات در یافته‌ها) |
| 9 | دود سرویس بازی | `npm run smoke:games` | 🟢 | /health=200، packages بی‌توکن=401، با توکن=200، /me=200 — «باندل مستقل بازی‌ها سبز است» |
| 10 | دود موتور | `npm run smoke:engine` | 🟢 **28/28** | شامل ۴۰۱ بسته‌ها، توکن مشترک دو ورکر، پشتیبان فوری، ری‌استارت تمیز، SIGTERM |

**جمع: ۹ سبز · ۱ زرد (audit:sec) · ۰ قرمز**

---

## ۳) امنیت API زنده (curl)

### ۳-۱) endpoints حساس بدون توکن — همه ۴۰۱ با پیام فارسی + request_id
`/api/students` · `/api/staff` · `/api/finance/summary` · `/api/backup/status` · `/api/backup/export` · `/api/games/packages` · `/api/settings` · POST `/api/games/packages/:id/:version/publish` — همه:
`HTTP 401 · application/json · {"error":"AUTH_ERROR","message":"توکن دسترسی موجود نیست","request_id":"req-…"}` ✅

### ۳-۲) نقش‌سنجی (توکن درمانگر ali/1234 روی فقط-مدیر)
| endpoint | نتیجه |
|---|---|
| `/api/backup/status` · `/api/backup/export` · `/api/settings` | **403** `{"error":"FORBIDDEN","message":"نقش کاربر مجاز نیست",…}` ✅ |
| POST `/api/games/metrics` (فقط-مدیر) | **403** ✅ |
| POST publish بستهٔ ناموجود | 404 «بستهٔ محتوا پیدا نشد» (خودِ route مجازِ therapist است — `src/domain/games/routes.ts:206`، طراحی فعلی) |
| GET `/api/staff` و GET `/api/games/metrics` | 200 — طبق طراحی (GET metrics: `manager,therapist,secretary` در `routes.ts:163`)؛ فیلد ردیف staff فقط `id,fullName,role,active,notifyEnabled,createdAt` — بدون ایمیل/تلفن/هش ✅ |
| توکن خراب و JWT بدون امضا (alg:none) | هر دو **401** ✅ · CORS: هیچ هدر `Access-Control-Allow-*` صادر نمی‌شود (same-origin فقط) ✅ |

### ۳-۳) هدرهای پاسخ
- صفحهٔ HTML و آرکید: CSP کامل با هش اسکریپت (`script-src 'self' 'sha256-…'`)، `frame-ancestors 'none'` + `X-Frame-Options: DENY`، `X-Content-Type-Options: nosniff`، `Referrer-Policy: strict-origin-when-cross-origin`، `Strict-Transport-Security: max-age=31536000; includeSubDomains`، `Cross-Origin-Opener-Policy: same-origin`، `Permissions-Policy: camera=(), microphone=(), geolocation=()` — ✅
- API: `Cache-Control: no-store` روی auth + `X-Request-Id` ✅ · روی 401 یک CSP سختگیرانهٔ جدا `default-src 'none'` ✅
- کوکی نشست: `cs_session=…; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=1209600` ✅ (تطابق e2e «کوکی نشست HttpOnly»)

### ۳-۴) تزریق نمونه (XSS/SQLi)
POST `/api/students` با `first_name=<script>alert(1)</script>` و `last_name=O'Brien'\`; DROP TABLE students;--` (رکورد آرشیوی، بدون کد ملی):
- **ذخیرهٔ امن:** 201؛ پاسخ JSON فقط escape شده؛ جدول students سالم ماند (کوئری بعدی کار کرد) → کوئری‌های پارامتری ✅
- **رندر امن:** در `#/students` متنِ خام به‌صورت text node: `<div class="cell-main">&lt;script&gt;alert(1)&lt;/script&gt; O'Brien…</div>` — بدون اجرای اسکریپت، بدون dialog (اسکرین‌شات `/tmp/testwave/a11y-students-xss.png`) ✅
- **پاک‌سازی:** همان رکورد با DELETE `/api/students/:id` (مدیر) → **204** و دیگر در هیچ لیستی ظاهر نمی‌شود ✅

### ۳-۵) نرخ خطای ورود (۵ بار رمز غلط)
- ۵ پاسخ **کاملاً یکسان**: `AUTH_ERROR · «نام کاربری یا رمز عبور اشتباه است»` — بدون leak و بدون افتراق «کاربر موجود/ناموجود» (برای ناموجود، dummy-hash برای یکسان‌سازی زمان پاسخ: `src/application/auth/routes.ts:129`) ✅
- تلاش ششم (این بار با رمز درست) → **HTTP 429** `RATE_LIMITED · «تلاش‌های ناموفق بیش از حد مجاز است — 15 دقیقه دیگر دوباره تلاش کنید» + retryAfterSeconds:896` — قفل هویتی ۱۵ دقیقه‌ای (`LOGIN_MAX_FAILURES=5`، `LOGIN_IP_MAX_FAILURES=20`، `src/application/auth/routes.ts:10-12`) ✅ کارکرد درست؛ کف سقف IP (۲۰) هم مانع قفل‌شدن کل IP شد.

---

## ۴) دسترس‌پذیری واقعی (Playwright · 820×1180)

سه صفحه: **ورود** (`/` خارج از نشست)، **داشبورد** (`#/dashboard`، با کوکی مدیر)، **آرکید** (`/arcade/tower-fa/`).

| سنجه | ورود | داشبورد | آرکید برج |
|---|---|---|---|
| `lang`/`dir` | fa / rtl ✅ | fa / rtl ✅ | fa / rtl ✅ |
| h1 یکتا | 1 («پنل مدیریت») ✅ | 1 («امروز/داشبورد») ✅ | 1 («برج برنامه‌ریزی») ✅ |
| img بدون alt | 0 ✅ | 0 ✅ | 0 ✅ |
| دکمهٔ آیکونی بی‌aria-label | 0 ✅ | 0 ✅ | 0 ✅ |
| Tab — فوکوس مرئی | 6/6 توقف با ring ✅ | 6/6 ✅ | 6/6 ✅ |

- جدول `#/students`: 10 ستون `th` همگی با برچسب/الگوی درست ✅ · فرم ورود: label با `for="login-username|password"` متصل است ✅
- تزریق XSS هنگام پیمایش students: هیچ dialog اجرا نشد ✅
- اسکرین‌شات‌ها: `/tmp/testwave/a11y-login-real.png`، `a11y-dashboard.png`، `a11y-arcade-tower.png`، `a11y-students-xss.png`

---

## ۵) اسرار مخزن

- `git -C /home/z/my-project/crm status --short` → **خروجی خالی** (درخت پاک، شاخه main) ✅
- جست‌وجوی الگوهای `sk-…` / `ghp_…` / `cfat_…` / `AKIA…` در `src` و `scripts` → **بدون match** ✅
- الگوی `Bearer …`: همهٔ ۱۲ match در فایل‌های تست با مقادیر بدیهی ساختگی‌اند (`sess-token`, `demo-key`, `ck_live_test_key`, `nk_live_x`) — هیچ مقدار واقعی ✅
- `.dev.vars` موجود اما **gitignored و untracked** (git check-ignore OK)؛ `.dev.vars.example` فقط کلیدهای نمونه؛ `wrangler.toml` فقط `database_id` عمومی دارد ✅

---

## ۶) یافته‌ها (P1/P2/P3)

### P1 — هیچ یافتهٔ بلاک‌کننده‌ای وجود ندارد.

### P2
1. **توکن در querystring (MED×8 از audit:sec، تأیید دستی):** توکن‌های پرکردن نظرسنجی خانواده و دانلود فایل تمرین داخل متنِ URL ساخته می‌شوند — `src/domain/case-events/service.ts:80` و `:1354` و `:1510` و `src/domain/exercise-bank/service.ts:1658` (+۴ مورد بازتابی در آرتیفکت بیلد `.wrangler/tmp/dev-kpGRES/entry.js`). ریسک نشتی از لاگ سرور/هیستوری مرورگر؛ هم‌اکنون با `Referrer-Policy: strict-origin-when-cross-origin` (سرریف cross-origin را می‌بُرد) و انقضای توکن جبران می‌شود، اما انتقال به هدر/فرگمنت یا توکن یک‌بار‌مصرفِ کوتاه‌عمر توصیه می‌شود. شاهد اجرای گیت: «جمع: HIGH=0 MED=8 LOW=2».
2. **LOW×2 audit:sec — `JSON.parse` بدون try/catch:** `src/application/cp-link/body.ts:61` و `src/domain/games/routes.ts:288` — ورودی بدخرک می‌تواند 500 تولید کند (پیام‌های خطای کنترل‌شدهٔ فارسی را دور می‌زند).

### P3 (پولیش)
1. **قفل هویتی ورود به‌عنوان ابزار آزار:** با ۵ رمز غلطِ عمدی، حساب «manager» برای ۱۵ دقیقه 429 می‌شود (در همین تست رخ داد: `retryAfterSeconds:896`). trade-off امنیت/دسترس‌پذیری رایج است؛ در محیط واقعی، backoff نمایی + کپچا پس از آستانه، یا مسیر بازیابی برای کاربرِ دارای نشست فعال، آزارِ حساب‌محور را خنثی می‌کند. شاهد: `src/application/auth/routes.ts:10-12,80-93`.
2. **textarea یادداشت داشبورد بدون برچسب برنامه‌ای:** label تصویری بدون `for` و textarea بدون `id` — `public/assets/js/views/dashboard.js:1466` و `:1496` (WCAG 1.3.1/4.1.2 — حداقل `aria-label` لازم است).
3. **نبود skip-link** در صفحات اپ (داشبورد/دانش‌آموزان) و **ساختار تختِ عناوین** (h2–h6 = 0 در داشبورد و students) — ناوبری کاربر صفحه‌خوان سخت می‌شود.
4. **کُد انگلیسی خام در پایین صفحهٔ آرکید:** متن لینک منبع «plugin-tower-of-london از مجموعهٔ jsPsych-contrib» روی `/arcade/tower-fa/` نمایان است — با قواعد لحن/زبان کاربر ناسازگار است و ظاهراً صفحه‌های `public/arcade` تحت پوشش `ui-voice-check` نیستند.
5. **`style-src 'unsafe-inline'` در CSP** — آرام‌سازی رایج اما قابل حذف با هشِ استایل‌ها همانند اسکریپت‌ها (اسکریپت‌ها هم‌اکنون هش‌قفل‌اند ✅).

---

## ۷) پیشنهاد موج بعدی
1. **P2-1:** بازطراحی حمل توکن‌های عمومی (fill/download) به هدر یا فرگمنت + توکن کوتاه‌عمر یک‌بارمصرف؛ سپس افزودن الگوی `?token=` به `audit:sec` به‌عنوان سخت‌گیرانه‌تر (فقط استثناهای ثبت‌شده).
2. **P2-2:** پوشاندن دو `JSON.parse` با try/catch و نگاشت به `VALIDATION_ERROR` فارسی؛ گیت audit:sec را سبزِ کامل کنید (MED/LOW = 0).
3. **P3-2/3:** برچسب برنامه‌ای برای textarea یادداشت داشبورد + skip-link + سلسله‌مراتب h2 در ویوهای اصلی؛ و افزودن `public/arcade/**` به پوشش `ui-voice-check` (یافتهٔ P3-4 را می‌گیرد).
4. **محیطی:** اجرای `npx playwright install chromium` به‌عنوان گام bootstrap محیط CI/تستر تا گیت playwright از ابتدا سبز باشد (تغییری در مخزن لازم نیست).
5. پیگیری کف‌های نرخ‌سنجی پس از استقرار واقعی (کلید IP در لوکال `unknown` است؛ در Cloudflare از `cf-connecting-ip` می‌آید — در تست واقعی استقرار دوباره سنجیده شود).

## پیوست — شواهد
- گیت‌ها: خروجی‌های tail در بدنهٔ جدول §۲؛ لاگ e2e در transcript همین جلسه.
- توکن‌های تست: `/tmp/testwave/manager.token`، `/tmp/testwave/ali.token` (محلی؛ پس از پایان موج منقضی‌اند).
- اسکرین‌شات‌ها: `/tmp/testwave/a11y-*.png` · اسکریپت‌های تست (بیرون از مخزن): `/home/z/.testwave-tmp/a11y*.mjs`
- هیچ تغییری در مخزن داده نشد؛ تنها نصب باینری مرورگر Playwright در کش کاربر.
