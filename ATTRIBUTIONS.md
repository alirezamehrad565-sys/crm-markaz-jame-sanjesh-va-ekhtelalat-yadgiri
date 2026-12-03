# ATTRIBUTIONS — ارجاع کدها و مکانیک‌های اقتباس‌شده

> قرارداد طرح کپی بازی‌های شناختی (بند ۵ قواعد خط تولید): هر ماژول/بانک مأخوذ باید نام مخزن، لینک کامیت دقیق، متن لایسنس و نگاشت «چه چیزی از کجا» داشته باشد. پروندهٔ نگاشت هر بازی: `docs/provenance/<kind>-source.md`.

---

## allenlee9486/schulte-table-trainer — بازی شولته

- **مخزن:** https://github.com/allenlee9486/schulte-table-trainer — «A free, dependency-free Schulte table trainer» (دو فایل `index.html` + `schulte-game.js`؛ بدون وابستگی و بدون گام build؛ میزبانی عمومی: schultetable.online)
- **مبنای اقتباس مکانیک:** سرِ شاخهٔ `main` مخزن (راستی‌آزمایی ۲۰۲۶-۱۲-۰۳ — مخزن تک‌کامیت است؛ SHA کامیت ثبت نشد: سقف نرخ GitHub API هنگام راستی‌آزمایی پر بود و SHA ساختگی به سند وارد نمی‌شود) — مکانیک جدول شولته: شبکهٔ اعداد با چینش تصادفی، لمس به ترتیب صعودی، تایمر از نخستین لمس درست و شمارش لمس اشتباه بدون قطع اجرا؛ ترتیب دو‌رنگی گوربوو از سنت گوربوف-شولته (بخش ۲ پروندهٔ نگاشت) است نه از این مخزن — **هیچ کدی عیناً منتقل نشده است**
- **مصرف در:** بانک‌های authored `schulte1`/`schulte2` (موج کپی بازی‌های شناختی — 0144_schulte_bank.sql): نردبان ابعاد شبکه + شمارش خطا (error_count_schulte ↔ mis-tap counter) + کل زمان مأموریت (total_time_ms ↔ تایمر از نخستین لمس) با انحراف‌های سندشدهٔ پروندهٔ نگاشت (بدون الزام تثبیت مرکزی، اعداد فارسی، پنجرهٔ ۹۰ثانیه‌ای، بدون تایمر مرئی، skin شب‌تاب)
- **پروندهٔ نگاشت:** `docs/provenance/schulte-source.md`
- **لایسنس (رونوشت از LICENSE ریشهٔ مخزن):**

```
MIT License

Copyright (c) 2026 allenlee9486

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```
