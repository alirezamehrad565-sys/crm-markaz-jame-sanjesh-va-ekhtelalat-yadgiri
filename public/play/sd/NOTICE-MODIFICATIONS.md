# NOTICE — تغییرات اعمال‌شده روی Synapse-Dojo (marked modifications)

مبنای وندور: `github.com/sedoglia/Synapse-Dojo` @ `e1f1a4b` (شاخهٔ main، کلون `--depth 1`)
لایسنس: PolyForm Noncommercial 1.0.0 (متن کامل در همین پوشه: `LICENSE`) — استفادهٔ غیرتجاری/آموزشی؛ فهرست کامل منابع در `docs/games/ATTRIBUTION.md` مخزن crm.

## فایل‌های تغییر یافته نسبت به upstream

| فایل | نوع تغییر | شرح |
| --- | --- | --- |
| `src/bridge.ts` | جدید | حالت headless با `?profile=clinic` روی game.html: پروتکل postMessage (sd:ready / sd:present / sd:response / sd:cancel)، گارد origin و تک‌ارسال، بدون هیچ نوشتن در storage |
| `src/exercises/span.ts` | افزودن export | `presentExternal(seq, paceMs, mode, labels, onDone)` — یک آزمایش با دنبالهٔ بیرونی؛ بدون ctx.stair/track/score؛ reuse نمایش و keypad خود تمرین |
| `src/gamePage.ts` | افزودن شرط | با `profile=clinic` فقط `import('./bridge')` می‌شود؛ منطق عادی صفحه دست‌نخورده |
| `src/style.css` | افزودن | `direction:ltr` روی `.digits-display` و `.digits-slots` (فیکس ترتیب ارقام در RTL) + بلوک چیدمان `.sd-bridge` |
| `src/locales/fa.ts` | اصلاح ۷ رشته | واژگان تمرین span طبق بازبینی (رقم/عدد، لحن کودک، LRM در نمونه) — کلیدهای `ex.span.desc/example/watch/recallFor/recallBack/detail/how` |

هیچ تغییر دیگری (فهرست بازی‌ها، امتیازدهی داخلی، دارایی‌ها) اعمال نشده است. این پرونده باید کنار هر به‌روزرسانی وندور دوباره تولید/بررسی شود.
