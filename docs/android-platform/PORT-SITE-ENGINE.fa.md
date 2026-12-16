# موج ۶ — پورت سایت (شاخهٔ main) به اندروید: WebView کاملاً آفلاین + موتور واقعی worker — ۱۴۰۵/۹/۲۵

## گرهٔ کار و تصمیم
بازخورد صاحب کار: UI موج‌های قبلی (Compose) «شبیه سایت اصلی نبود». تصمیم درست همان خواستهٔ ایشان بود — **کدهای جاوااسکریپت شاخهٔ main پورت شوند**. راه‌حل: به‌جای بازنویسی UI، اپ اندروید یک پوستهٔ WebView کاملاً آفلاین است که **کل سایت (public/ + باندل واقعی worker) را حرف‌به‌حرف باندل می‌کند**؛ فقط D1 ابر با SQLite واقعی روی گوشی جایگزین شده است.

## معماری (فایل‌های تازه: فقط شیم — کد سایت دست‌نخورده)
```
WebView (https://app.internal — WebViewAssetLoader از assets)
├── assets/** = کل public شاخهٔ main + باندل‌های واقعی worker (4.7MB) و games (1.6MB) + sql.js (660KB)
├── page-prelude.js : fetch را قبل از boot SPA می‌گیرد؛ /api/* و مسیرهای بازی → موتور
├── engine-worker.js (Dedicated Worker — globals تمیز مثل runtime ابر)
│     ├── worker-bundle.js و games-bundle.js با import — همان کد ابر
│     ├── D1 → sql.js (SQLite WASM) با منطق پورت‌شدهٔ scripts/engine/adapter/d1.mjs
│     ├── مهاجرت‌ها: همان ۱۶۳ فایل SQL مخزن + جدول _selfhost_migrations (پورت selfhost-migrate.ts)
│     ├── سید اولیه (الگوی seed-demo.mjs) + هش PBKDF2 با WebCrypto — همان قالب password.ts
│     └── سشن: توکن JWT از پاسخ login → هدر Authorization Bearer (مرورگر هدر Cookie را
│           روی Request ساخته‌شده با JS حذف می‌کند؛ میدل‌ویر سایت مسیر Bearer دارد)
└── AndroidBridge (Kotlin): loadDb/saveDb — کل دیتابیس در filesDir/center-d1.db پایدار می‌ماند
```

## باگ‌های واقعی که در مسیر پورت کشف و رفع شد (فقط در شیم — نه کد سایت)
1. **nodejs_compat ابر**: باندل worker از `process`/`Buffer` استفاده می‌کرد (`process.env.NODE_ENV`، `Buffer.byteLength`) — شیم حداقلی.
2. **کلاه‌برداری هدر Cookie**: مرورگر هدر Cookie را روی Request ساخته‌شده با JS حذف می‌کند → سشن به میدل‌ویر نمی‌رسید → پورت به مسیر رسمی `Authorization: Bearer` همان میدل‌ویر منتقل شد.
3. **نوشتن با RETURNING**: کوئری‌های نوشتاری با RETURNING از مسیر all()/first() می‌گذرند و ذخیرهٔ دیتابیس را رد می‌کردند (سطر نشست از دست می‌رفت) → getRowsModified در هر دو مسیر چک می‌شود.
4. **UMD در module worker**: sql-wasm.js در ESM هیچ صادراتی نمی‌گذارد → نسخهٔ ESM با گارد `var module, exports, define` در بیلد ساخته می‌شود.
5. **statement reuse در sql.js**: پس از free() قابل‌استفاده‌مجدد نیست (برخلاف node:sqlite) → هر اجرا statement تازه.

## اعتبارسنجی (کرومیوم ۱۴۳ — هم‌موتور WebView)
- جریان واقعی: بوت (۱۶۳ مهاجرت + سید) → صفحهٔ راه‌اندازی اولیهٔ خود سایت → ورود واقعی با JWT → داشبورد/نوبت‌ها/حضور/مراجعین با دادهٔ زنده — بدون هیچ سرور.
- هم‌زمان موتور روی **Node** (harness) و **adapter محلی مخزن** (node-main معادل) اجرا و با curl/playwright صحت‌سنجی شد.
- اسکرین‌شات‌ها: `engine/shots/w6-*.png` (داشبورد با «هفتهٔ من»، برنامه‌ریز هفتگی نوبت‌ها، حضور، مراجعین) — شواهد در download.

## دامنهٔ نسخهٔ اول (صادقانه)
- **کار می‌کند**: احراز، داشبورد، تقویم/نوبت، حضور، مراجعین، پرونده، تمرین‌ها، آمار — همه مسیرهای /api که به D1 تکیه دارند.
- **ناقص**: فایل‌های R2 (پیوست تمرین)، اعلان Bale (بدون توکن)، هم‌گامی ابری CP (بدون binding)، موتور بازی‌ها (games worker لود می‌شود ولی مسیرهای خاصش نیازمند تأیید روی دستگاه است).
- **بدهی‌ها**: صادرات دیتابیس کامل در هر ذخیره (برای حجم فعلی درمانگر انفرادی سریع است؛ بعداً incremental)، سشن در reload از localStorage بازیابی می‌شود (در WebView واقعی باید یک‌بار روی دستگاه تأیید شود)، لغو قبلی UI/Compose کاملاً حذف شد (تاریخچهٔ شاخه حفظ است).

## APK
`center-app-v0.4.0-webview-site.apk` (~۳۱MB — کل سایت + موتور داخلش) — versionCode 4. کد Kotlin اپ فقط یک فایل است: MainActivity (WebView + AssetLoader + Bridge).
