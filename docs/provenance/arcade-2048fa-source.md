# پروندهٔ نگاشت — عددخانه (arcade/2048-fa)

بازی کپی‌شدهٔ سطح صفر از خط تولید «کپی-اول» (`docs/games/PIVOT-REHACOM-CAPTAINSLOG.md` بند ۵). راستی‌آزمایی مخزن و لایسنس: ۲۰۲۶-۱۲-۰۳ از طریق GitHub API.

## منبع

- **مخزن:** https://github.com/gabrielecirulli/2048 — نسخهٔ رسمی بازی ۲۰۴۸ ساختهٔ گابریله چیرولی (JavaScript خالص، بدون وابستگی، بدون گام build)
- **SHA کامیت مبنا:** `478b6ec346e3787f589e4af751378d06ded4cbbc` (سر شاخهٔ main در زمان کپی — ۲۰۲۴-۱۰-۲۴)
- **لایسنس:** MIT — متن کامل در `public/arcade/2048-fa/LICENSE.txt` (عیناً کپی از LICENSE.txt مخزن) و ردیف در `ATTRIBUTIONS.md`
- **نگهدارندهٔ مبدأ:** گابریله چیرولی — بازی بر پایهٔ «1024» از Veewo Studio و شبیه مفهومی «Threes» از Asher Vollmer

## چه چیزی عیناً کپی شد

| فایل مقصد | فایل مبنا | تغییر |
|---|---|---|
| `js/animframe_polyfill.js` | همان | بدون تغییر |
| `js/application.js` | همان | بدون تغییر |
| `js/bind_polyfill.js` | همان | بدون تغییر |
| `js/classlist_polyfill.js` | همان | بدون تغییر |
| `js/game_manager.js` | همان | بدون تغییر |
| `js/grid.js` | همان | بدون تغییر |
| `js/keyboard_input_manager.js` | همان | بدون تغییر (سوایپ لمسی از پیش موجود بود) |
| `js/tile.js` | همان | بدون تغییر |
| `style/main.css` | همان | فقط حذف خط اول `@import url(fonts/clear-sans.css)` — فونت‌های بیرونی کپی نشدند |
| `LICENSE.txt` | همان | عیناً |

## چه چیزی بازنویسی شد

| فایل | تغییرهای نگاشت |
|---|---|
| `index.html` | بازنویسی کامل سربرگ و متن‌ها: `lang="fa" dir="rtl"`، عنوان «عددخانه — مرکز جامع سنجش»، راهنمای فارسی، دکمه‌های «صفحهٔ تازه / ادامه بده / از نو»، بن‌بست خنثی، پاراگراف ارجاع به مخزن مبنا؛ حذف لینک‌های meta/apple-touch و favicon بیرونی؛ favicon از ریشهٔ سایت (`/favicon.png`) |
| `js/html_actuator.js` | افزودهٔ تابع محلی `faNum` (تبدیل ارقام لاتین به فارسی) و اعمال آن روی کاشی‌ها، امتیاز، بهترین و افزودهٔ امتیاز؛ پیام‌های «You win!» / «Game over!» به «به کاشی ۲۰۴۸ رسیدی؛ اگر دوست داری ادامه بده.» و «هیچ حرکتی نماند؛ صفحهٔ تازه بساز.» برگردانده شد (قاعدهٔ بی‌پیام شکست) |
| `js/local_storage_manager.js` | فقط نام کلیدها: `bestScore→adadkhaneh-bestScore`، `gameState→adadkhaneh-gameState` — جلوگیری از تلاقی با پوستهٔ سایت |
| `style/fa.css` (جدید) | لایهٔ روی‌نویسی فارسی: فونت Vazirmatn از `/assets/fonts/Vazirmatn-Variable.woff2` همان مبدا؛ جابه‌جایی floatهای عنوان/امتیاز/دکمهٔ تازه برای RTL؛ `direction: ltr` برای `game-container/grid-container/tile-container` (مبنای استاتیک کاشی‌های `position:absolute` فیزیکی می‌ماند)؛ برچسب‌های CSS `Score/Best` به «امتیاز / بهترین»؛ احترام به `prefers-reduced-motion` |

## چه چیزی کپی نشد

`meta/` (تصاویر startup اندروید/آیفون)، `style/fonts/` (Clear Sans)، `style/helpers.scss` و `main.scss` (سورس Sass؛ خروجی CSS مبناست)، `Rakefile`، favicon.ico مبنا.

## مصرف در محصول

- مسیر زنده: `/arcade/2048-fa/` — صفحهٔ مستقل سطح صفر (بدون ثبت نتیجه)؛ گام بعدی طبق بند ۵ سند چرخش: پل نتیجه (سطح یک) در موج ۵.
- نگاشت بالینی: معادل سبک «Logical Reasoning» فهرست غربالگری RehaCom و ماژول «Logic Skills» / مکمل «Numeric Concepts» در Captain's Log.
- راستی‌آزمایی مرورگر واقعی: رندر جدول، حرکت با کلیدهای جهت، ادغام کاشی‌ها، امتیاز فارسی «۴»، بهترین دستگاه، کلیدهای فضانام‌گذاری‌شدهٔ localStorage — همه سبز روی نسخهٔ محلی پیش از انتشار.
