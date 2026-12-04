# تمرین span با پوستهٔ Synapse-Dojo — سند پایلوت R1

تاریخ: ۲۰۲۶-۱۲-۰۴ · مکمل: [BRIDGE-DESIGN.md](./BRIDGE-DESIGN.md) (طراحی کامل) و `crm/public/play/sd/NOTICE-MODIFICATIONS.md` (فهرست رسمی تغییرات وندور)
مسیرها: پل والد `crm/public/assets/play/kinds/sdspan.js` · delegate در `crm/public/assets/play/kinds/span.js` · پل فرزند `vendor-games/Synapse-Dojo/src/bridge.ts`

## ۱) شناسنامهٔ تمرین

- **زوج پیاده‌سازی:** SD span (`vendor-games/Synapse-Dojo/src/exercises/span.ts`) ↔ span ما (`kinds/span.js` با kind دامنه‌ای `span` روی سرور). پوستهٔ SD فقط ارائه است؛ موتور جلسات و API دست‌نخورده.
- **حوزه/زیرمهارت:** حافظهٔ کاری کلامی (فراخنای ارقام — تکلیف مرجع ظرفیت کوتاه‌مدت کلامی). در registry ما زیر kind `span` با متریک `digitspan_span_max`.
- **مکانیک مشترک:** ارقام لاتین 0-9 یکی‌یکی در `.digits-display`؛ روشن 650ms×pace، خاموش 250ms (span.ts:61-67)؛ ممنوعیت تکرار مجاور در تولید (span.ts:50-56)؛ ورودی با کیپد + کیبورد (widgets.ts:5،27)؛ ارسال خودکار در تکمیل طول (span.ts:80-82)؛ فراخنای ۳ تا ۹.
- **نردبان SD:** Kaernbach با target 0.75 (span.ts:24) — در حالت پل bypass می‌شود؛ بانک آیتم و نردبان سرور ما حاکم است.
- **خروجی native SD (رفرنس؛ در پل مصرف نمی‌شود):** score/detail/level/timeBonus + ctx{accuracy, avgCorrectRt, correctRts[], totalAnswers}.
- **داده‌های ما:** `item.stim.seq` و `pace_ms` (همان که session.js:1055 روی کلاینت دارد)؛ expected هرگز به کلاینت نمی‌آید (stripAnswerKeys) و مقایسه فقط سمت سرور است.

## ۲) تصمیم چارچوب SPEC §۹ — «ترکیب»

| مؤلفه | از SD | از ما |
| --- | --- | --- |
| پوستهٔ ارائه (نمایش دنباله، اسلات‌ها، کیپد/کیبورد، صدا آماده، فیکس RTL) | ✓ | |
| شمارش evidence فرزند داخل iframe (frame/input) — فقط telemetry | ✓ | |
| بانک آیتم و تولید دنباله + pace | | ✓ |
| نردبان `SEQ_MEMORY_THRESHOLDS` (registry.ts:100، ورود span :723-740) | | ✓ |
| کلید پاسخ و مقایسه (فقط سرور، stripAnswerKeys) | | ✓ |
| متریک `span_max` — بلندترین دنبالهٔ کامل (pure.ts:395) | | ✓ |
| idempotency تلاش (`idem_key` موتور، session.js:1163) | | ✓ |
| ثبت attempt و feedback سرور {correct, phase, message, answer_display} | | ✓ |
| قواعد لحن `TONE_RULES_BASE` در lint بستهٔ اجباری | | ✓ |

## ۳) قرارداد پل v1 (postMessage، JSON تخت با `v:1`، چک origin + source دو طرف)

- `sd:ready` (child→parent، یک‌بار): باید تا ۸۰۰۰ms پس از insert برسد.
- `sd:present` (parent→child): `{seq, paceMs(450..1400), mode}` — seq از `item.stim.seq`، pace با همان clamp سشن؛ R1 فقط forward.
- `sd:response` (child→parent، دقیقاً یک‌بار به‌ازای هر present): `{digits, firstInputMs, typedMs, evidence{timedOut, touchCount, prematureCount, frameDrops, maxFrameDelta, presentationMs}}` — گارد تک‌ارسال دو طرف؛ تکراری/پس از settled نادیده.
- `sd:cancel` (parent→child): فرزند state را ریست و listenerها را پاک می‌کند (bridge.ts:57-64)؛ در پیاده‌سازی فعلی والدِ span آن را نمی‌فرستد — fallback با حذف iframe انجام می‌شود.
- **fallback سه‌لایه:** ① iframe با opacity 0 تا رسیدن `sd:ready` (native زیرش نمایان است) ② در `spanBeginInput` اگر ready نیامده بود iframe حذف و false برگردانده می‌شود → همان آیتم کامل native ③ `spanRevealTruth` همیشه iframe را حذف می‌کند تا بازخورد `answer_display` سرور در فاز train روی ناحیهٔ native دیده شود. timeout موتور (پنجرهٔ ۲۴s، `finishInput(true)`) لایهٔ نهایی هر دو مسیر است.
- **relay synthetic:** برای هر `d∈digits` یک `pointerdown` روی `[data-key="d"]` پنهان و سپس `[data-key="go"]` (فاصلهٔ 60ms)؛ موتور خودش digits را پر و `finishInput(false)` می‌زند — سرعت پل هیچ کلیدی نمی‌سازد.
- **نقشهٔ فیلد sd:response → payload attempts** (`POST /api/m/:token/attempts` با `{item_id, response{…}, rt_ms, idem_key}`):

| فیلد | مقصد | وضعیت |
| --- | --- | --- |
| digits | `response.digits` از طریق tapهای relay | واقعی و دقیق |
| typedMs/firstInputMs | `used_ms`/`rt_ms` از ساعت خود موتور (clockD/firstRt ≈ +latency) | واقعی، تخمین والد |
| evidence.timedOut | `timed_out` از مسیر موتور (relay go=false؛ timeout والد=true) | واقعی؛ ابهام timeout دوطرفه (ریسک ۳ طراحی) |
| — | `presented_at`، `window_ms`، شمارنده‌های ledger | اندازه‌گیری والد؛ واقعی |
| — | `frame_drops`، `max_frame_delta` والد | فقط telemetry؛ در حالت پل بی‌معنا (انیمیشن داخل iframe) |
| — | `touch_count` (= digits+1)، `premature/multiple/out_of_surface_count` | فقط telemetry؛ آثار tapهای synthetic |
| firstInputMs/typedMs/evidence فرزند | در payload v1 جا نمی‌شود (schema ثابت) | فقط telemetry لانچ‌پیج؛ R2 فیلد اختیاری |

`idem_key` دست‌نخورده (بافر آفلاین وابسته به آن است) و `span_digits` در recordD از همان digits پر می‌شود.

## ۴) چک‌لیست پایلوت کارفرما

1. ساخت لینک `/play/<token>?pres=sd` (و یک لینک بدون پارامتر برای اطمینان از رفتار native).
2. **جلسهٔ کامل:** یک جلسهٔ span تا debrief؛ ثبت attemptها، متریک span_max و بازخورد train.
3. **قطع iframe قبل از شروع:** game.html را عمداً بلوکه کنید → نبود `sd:ready` در ۸s → همان آیتم کامل native.
4. **قطع وسط جلسه:** آیتم‌های بعدی native می‌شوند؛ تلاشِ در جریان با timeout ۲۴s موتور بسته می‌شود (timed_out=true).
5. **تست لمسی موبایل:** تپ روی پد فرزند و کیبورد نرم؛ اطمینان از درستی `digits` پس از relay.
6. **تست RTL دنباله:** ترتیب نمایش و ورودی ارقام (direction:ltr روی `.digits-display`/`.digits-slots`).
7. **تست بدون صدا:** device بی‌صدا — صدا در SD آماده است اما حیاتی نیست.

## ۵) مرزهای R1 و مسیر R2

- **واخوانی معکوس فعال نیست:** `sdspan.js` mode را روی `forward` قفل کرده (kind span ما backward تعریف نکرده؛ SD آن را برای سطح ۷+ دارد). در نبود ستون mode در بانک ما، reverse هرگز از سرور نمی‌آید.
- **چند تلاش SD در یک آیتم ممنوع:** هر present فقط یک `sd:response` (گارد settled دو طرف) و هر آیتم یک attempt با `idem_key`؛ پل هیچ درخواست جدا یا کلیدی نمی‌سازد.
- **R2:** فیلدهای evidence فرزند در payload سرور (فیلد اختیاری؛ schema فعلی ثابت است)، حذف relay به نفع submit مستقیم از `sd:response` (رفع آثار touch_count و ابهام timeout)، فوروارد pause به فرزند، و تعمیم الگو به بقیهٔ تمرین‌های پایلوت (msit، echo، matrix، dualTask).
- **Rollback ارزان:** حذف `pres=sd` از لینک یا حذف `public/play/sd/`؛ صفر تغییر DB/API/registry؛ بدون `profile=clinic` هیچ رفتار جدیدی در SD فعال نمی‌شود.
