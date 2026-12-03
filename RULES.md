# RULES.md — قانون‌نامهٔ QA بازی‌ها (خواست کارفرما: بازنگری و تست همهٔ بازی‌ها در پایان هر موج)

هر ایجنت/ساب‌ایجنت پیش از هر تغییر و پیش از اعلام موفقیت این سند را رعایت می‌کند. QA-pipeline (`npm run qa:games`) این قواعد را ماشین‌وار چک می‌کند؛ نقض هر قاعده = گزارش قرمز.

## قواعد تاریخی (اشتباهات تکرارشدهٔ AI که نباید بازرخ دهد)

1. **ممنوعیت کامنت** (قانون 1.27): هیچ `//` یا `/* */` در کد/سند تولیدی. پیام‌ها و مستندسازی فارسی در commit/CHANGELOG.
2. **صفر اموجی تزئینی** در کد، کامنت، رشته‌های UI و اسناد؛ گیت check-ai-slop سدش است.
3. **رشته‌های رندرشونده فارسی + اعداد فارسی** (`faNum` محلی در هر ماژول kind؛ بدون توابع اشتراکی DOM جدید).
4. **پوستهٔ kind**: بین ۱۲۰۰..۷۰۰۰ بایت، `.play-skin--<kind>` + `prefers-reduced-motion`، بدون `@keyframes`/`animation`/`@import`/URL بیرونی، کف font-size 12px.
5. **صفر نشتی کلید**: `correct` هرگز به DOM/`data-hint` نمی‌رسد؛ کلید فقط سرور (`ANSWER_KEYS` + strip).
6. **گیت طلایی هم‌بایتی دست‌نخورده**: `buildXSeedSql()` ≡ فایل مایگریشن بایت‌به‌بایت؛ هر تغییر از مولد (تک‌منبع حقیقت با RNG قطعی mulberry32) بازتولید می‌شود، هرگز دستی ویرایش نمی‌شود.
7. **مایگریشن فقط-افزودنی**: بدون DELETE روی `game_packages` (retire فقط UPDATE)؛ شماره‌گذاری بعد از «بیشینهٔ دفتر کل مایگریشن ریموت D1» (نه فقط فایل‌های محلی) تا تلاقی ledger رخ ندهد.
8. **بامپ شش‌نقطه‌ای نسخه** با هر موج + پین‌های APP_VERSION با `scripts/bump-version.mjs` (ویرایش دستی پین ممنوع).
9. **آرایه‌های kind تک‌منبع**: افزودن kind یعنی هم‌زمان registry/GAME_KIND_IDS، page.ts/KIND_FIGS، scene.js/KIND_HEROES، play.js/preview.js hooks، شاخهٔ engine/session.js قبل از fallback، پوسته، پین‌های تست.
10. **صفر راز در کد/لاگ**: توکن‌های GitHub/Cloudflare هرگز در فایل، کامیت، اسکریپت یا خروجی ابزار نمی‌نشینند (فقط env لحظه‌ای).
11. **بدون تایمر مرئی/صدا/رتبه/پیام شکست** در بازی کودک (tone_rules چهارگانه).
12. **پرچم شکست صادقانه**: QA قبل از «fix» فقط گزارش می‌دهد؛ رفع باگ فقط با دستور صریح.

## بلاک ماشینی (qa-games-pipeline.mjs این JSON را اجرا می‌کند)

```json
{
  "checks": [
    { "id": "no-comments-code", "glob": "public/assets/play/**/*.{js,css}", "forbid": ["^\\s*//", "^\\s*/\\*"] },
    { "id": "no-emoji", "glob": "src/**/*.{ts,js}", "forbid": ["[\\u{1F300}-\\u{1FAFF}\\u{2600}-\\u{27BF}]"] },
    { "id": "skins-no-motion", "glob": "public/assets/play/skins/*.css", "forbid": ["@keyframes", "@import", "url\\(http"] },
    { "id": "no-secrets", "glob": "scripts/**/*.mjs", "forbid": ["ghp_[A-Za-z0-9]{20,}", "cfat_[A-Za-z0-9]{20,}", "sk-[A-Za-z0-9]{20,}"] },
    { "id": "kinds-fa-digits", "glob": "public/assets/play/kinds/*.js", "require": ["FA_DIGITS"] }
  ]
}
```
