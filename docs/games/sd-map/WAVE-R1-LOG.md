# لاگ موج R1 — پذیرش پوستهٔ Synapse-Dojo برای تمرین span

تاریخ: ۲۰۲۶-۱۲-۰۴ · روش اجرا: پروتکل تیمی با زیرعامل‌ها (ظرفیت ۵ از ۶) + هماهنگ‌کنندهٔ متمرکز به‌عنوان مجری پورت · سند طراحی: `docs/games/sd-map/BRIDGE-DESIGN.md`

## گردش‌ها (هر گردش خروجی‌اش ورودی گردش بعد)

| گردش | نقش | خروجی |
| --- | --- | --- |
| ۱ (موازی ×۲) | نقد بالینی span در SD ∥ نقد مهندسی span و API خودمان | مکانیک SD (نردبان Kaernbach 0.75، ریتم 650/250، keypad خودکار)، فیلدهای نتیجه، لنگرگاه پل (`play.ts:213`)؛ قرارداد attempts ما (`{item_id,response,rt_ms,idem_key}`)، idempotency تک‌تلاش، stripAnswerKeys، قواعد لحن |
| ۲ | طراحی پل | BRIDGE-DESIGN.md — معماری iframe در هوک spanMarkup + پروتکل postMessage v1 + relay با tapهای synthetic + fallback سه‌لایه + **صفر تغییر سرور** |
| ۳ (متمرکز) | پورت اصلی (هماهنگ‌کننده) | وندور + پل + فیکس‌های fa (بخش پیاده‌سازی پایین) |
| ۴ | توسعهٔ اسناد | `sd-map/span.md` (سند پایلوت) + `sd-map/fa-review.md` (بازبینی ترجمه) |
| ۵ | QA | یافتهٔ ۳ ایراد واقعی قبل از کامیت + اجرای گیت کامل |

## پیاده‌سازی (مجری پورت)

سمت SD (بیلد: `npx tsc` + `npx vite build --mode web` — سبز، خروجی ۱۲MB):
- `src/bridge.ts` (جدید): حالت headless با `?profile=clinic&ex=span&locale=fa` روی game.html؛ پروتکل چهارپیام با گارد origin و تک‌ارسال؛ بدون هیچ نوشتن در storage
- `src/exercises/span.ts`: `presentExternal()` — یک آزمایش با دنبالهٔ بیرونی، بدون نردبان/امتیاز داخلی
- `src/gamePage.ts`: شرط clinic → فقط bridge؛ `src/style.css`: `direction:ltr` روی digits + بلوک `.sd-bridge`
- `src/locales/fa.ts`: ۷ رشتهٔ span اصلاح (رقم/عدد، لحن کودک، LRM در نمونه)
- خروجی وندور در `public/play/sd/` + `LICENSE` + `NOTICE-MODIFICATIONS.md`

سمت crm:
- `public/assets/play/kinds/sdspan.js` (جدید): پل والد — iframe شفاف تا `sd:ready`، سپس `sd:present` با `item.stim.seq`؛ `sd:response` → relay با tapهای synthetic روی پد native و tap go (موتور خودش digits را پر و attempt را با idem خودش می‌بندد)؛ fallback کامل native
- `public/assets/play/kinds/span.js`: delegate چهار هوک فقط با `?pres=sd` — بدون پارامتر، رفتار دقیقاً native برای همهٔ کاربران
- `public/play/sd-launch.html`: صفحهٔ تست مستقل demo (بدون API)
- `src/core/shared/csp.ts`: **تنها تغییر سرور موج** — `frame-src 'self'` به `EMBEDDABLE_ACTIVITY_PAGE_CSP` (یکی‌خطی؛ بدون آن iframe در /m/:token بلاک می‌شد — یافتهٔ QA)

## یافته‌های QA (گردش ۵) و اصلاحات

1. crash ماژول در Node (qa بدون window) → گوش‌دادن پیام با گارد `typeof window !== 'undefined'`
2. نقض `kinds-fa-digits` → ثابت `FA_DIGITS` افزوده شد؛ نقض `no-comments-code` → حذف کامنت آغازین فایل
3. **CSP**: `EMBEDDABLE_ACTIVITY_PAGE_CSP` فاقد frame-src بود → iframe در جلسهٔ واقعی بلاک می‌شد → یکی‌خطی اعمال شد
4. لینک تست `/play/<token>` نادرست بود → `/m/<token>?pres=sd`
5. مغایرت شمارش NOTICE (۸→۷ رشته) اصلاح شد

## نتیجهٔ گیت نهایی (بعد از اصلاحات)

- `qa:games`: **۲۳ سناریو pass** (شامل `boot:span`) + ۲ recorded (playwright طلایی ضبط نشده — سابقه‌ای) · `rule_violations: []`
- `vitest:full`: **۳٬۷۷۹ پاس / ۰ شکست** (۱ skip سابقه‌ای)
- دامنهٔ تغییرات: هیچ فایل API/موتور/مایگریشن — فقط csp.ts (یکی‌خطی)، kinds/span.js (+۱۴/−۱)، فایل‌های جدید

## تست کارفرما

1. دمو بدون توکن: `/play/sd-launch.html` — دکمهٔ present با دنبالهٔ دلخواه؛ پاسخ و evidence را زنده نشان می‌دهد
2. جلسهٔ واقعی: لینک `/m/<token>?pres=sd` (توکن از یک تجویز span معمولی) — ارائه و کی‌پد با پوستهٔ SD، ثبت تلاش همان مسیر قبلی
3. fallback: پارامتر `pres=sd` را بردارید → رفتار native دست‌نخورده

## مرزها و بعدی (R2)

- واخوانی معکوس در R1 فعال نیست؛ هر آیتم فقط یک تلاش (idempotency) — نردبان SD در حالت پل bypass است و بانک/نردبان سرور ما حاکم
- R2: بقیهٔ پایلوت‌ها (msit، echo، matrix، dualTask)، فیلدهای evidence فرزند در payload سرور (telemetry فعلی فقط لاگ صفحهٔ تست)، حذف relay به نفع ثبت مستقیم، تعمیم بازبینی fa به کل کاتالوگ
