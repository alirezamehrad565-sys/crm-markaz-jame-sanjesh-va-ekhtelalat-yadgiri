# NOTICE — تغییرات اعمال‌شده روی Synapse-Dojo (marked modifications)

مبنای وندور: `github.com/sedoglia/Synapse-Dojo` @ `e1f1a4b` (شاخهٔ main، کلون `--depth 1`)
لایسنس: PolyForm Noncommercial 1.0.0 (متن کامل در همین پوشه: `LICENSE`) — استفادهٔ غیرتجاری/آموزشی؛ فهرست کامل منابع در `docs/games/ATTRIBUTION.md` مخزن crm.
وضعیت: موج R1 (span) + موج R2 (flanker، corsi، span صوتی echo، بومی‌سازی fa) — قراردادها: `docs/games/sd-map/BRIDGE-DESIGN.md` و `docs/games/sd-map/PROTOCOL-V2.md`.

## فایل‌های تغییر یافته نسبت به upstream

| فایل | نوع تغییر | شرح |
| --- | --- | --- |
| `src/bridge.ts` | جدید (R1، گسترش R2) | حالت headless با `?profile=clinic` روی game.html؛ مسیریابی `ex=<span|flanker|corsi>` + `variant=echo`؛ پروتکل postMessage (sd:ready/present/response/cancel) با گارد origin و تک‌ارسال؛ labels از والد (fallback کلیدهای fa خود SD)؛ بدون هیچ نوشتن در storage |
| `src/exercises/span.ts` | افزودن export (R1) + واریانت صوتی (R2) | `presentExternal(..., opts?)` — آزمایش با دنبالهٔ بیرونی؛ opts `{audio, digitMs}` → گفتن ارقام با speechSynthesis (voice فارسی با voiceschanged، سقف ~۱۲۰۰ms)؛ voice نبود ⇒ ارائهٔ دیداری داخل همان child و `evidence.audioUsed=false` |
| `src/exercises/flanker.ts` | افزودن export (R2) | `presentExternalFlanker(arrows, windowMs, labels, onDone)` — بستهٔ فلش بانک والد، پد دودکمه‌ای، نوار پنجرهٔ زمان، بدون بازخورد فوری در فاز assessment |
| `src/exercises/corsiGrid.ts` | جدید (R2) | `presentExternalCorsi(seq, flashMs, gapMs, windowMs, labels, onDone)` — شبکهٔ ۳×۳ row-major، چشمک توالی‌وار، جمع تپ مرتب؛ بدون نردبان/امتیاز |
| `src/gamePage.ts` | افزودن شرط (R1) | با `profile=clinic` فقط `import('./bridge')` می‌شود؛ منطق عادی صفحه دست‌نخورده |
| `src/style.css` | افزودن (R1+R2) | `direction:ltr` روی `.digits-display/.digits-slots` (فیکس RTL) + بلوک‌های چیدمان `.sd-bridge`، `.sd-flanker*`، `.sd-tiles/.sd-tile` |
| `src/locales/fa.ts` | اصلاح ۷ رشته (R1) + ۴۸ رشته (R2) | R1: واژگان span؛ R2: msit/matrix/echo/dualTask + fb.* — یکدستی رقم/عدد، لحن کودک، LRM برای رشته‌های الگویی؛ سیاست nu-latn محرک‌ها حفظ شد (سند: docs/games/sd-map/fa-review-R2.md) |

هیچ تغییر دیگری (فهرست بازی‌ها، امتیازدهی داخلی، دارایی‌ها، فایل‌های دیگر) اعمال نشده است. این پرونده باید کنار هر به‌روزرسانی وندور دوباره تولید/بررسی شود.
