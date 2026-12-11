# لاگ موج R2 — گسترش پل Synapse-Dojo به flanker/corsi/span-صوتی + بومی‌سازی فارسی

تاریخ: ۲۰۲۶-۱۲-۰۴ · روش اجرا: پروتکل تیمی با ظرفیت کامل ۶ زیرعامل + مجری پورت متمرکز · قرارداد: `PROTOCOL-V2.md` (مکمل `BRIDGE-DESIGN.md`)

## گردش‌ها (هر گردش ورودی گردش بعد)

| گردش | نقش | خروجی |
| --- | --- | --- |
| ۱ (موازی ×۳) | نقد جفت‌به‌جفت: msit↔flanker ∥ matrix↔corsi ∥ echo↔span-صوتی | سه یافتهٔ سرنوشت‌ساز: هیچ‌کدام از تمرین‌های SD مستقیم قابل اتصال نیستند (msit ارقام/۳گزینه؛ matrix هم‌زمان+چرخش ذهنی+set-scoring؛ echo.ts عملاً n-back است) ⇒ سه پل ارائهٔ جدید که محرک بانک سرور ما را رندر می‌کنند |
| ۲ + ۳ (موازی ×۲) | طراحی پروتکل v2 ∥ بومی‌سازی fa | `PROTOCOL-V2.md` (۸۴ خط، schema سه پل + قرارداد labels-از-والد + سیاست evidence) ∥ ۴۸ اصلاح رشتهٔ fa (tsc سبز، پاریتهٔ fa/en سالم) + `fa-review-R2.md` |
| ۴ (متمرکز) | پورت اصلی (هماهنگ‌کننده) | سه پل SD + bridge چند-تمرینی + سه پل والد + delegate ×۳ + وندور مجدد |
| ۵ | QA | گیت کامل + انطباق خطی با پروتکل → یک باگ بحرانی گرفت و اصلاح شد |

## تصمیم‌های معماری

- **ردِ اتصال مستقیم:** msit/matrix/echo.ts نردبان و تولید محرک داخلی دارند؛ اتصال مستقیم یعنی کلید بدون سرور و آلودگی سازه (چرخش ذهنی در corsi، بازخورد فوری در assessment). الگوی span تکرار شد: پل‌های `presentExternalFlanker/Corsi(+Audio)` که فقط ارائه و جمع‌آوری می‌کنند.
- **labels از والد:** رشته‌های فارسیِ همان UI native میزبان با sd:present به child می‌روند — یکدستی کامل پل با نسخهٔ native و بدون کلید i18n تازه.
- **صوت «بهبود» است نه پیش‌نیاز:** بدون voice فارسی، child خودش دیداری ارائه می‌دهد (`audioUsed=false` در evidence) — هیچ fallback وسط‌آیتمی در والد (ارائهٔ native زیر iframe در جریان است). voice/rate فقط telemetry؛ payload سرور = اندازه‌گیری موتور (§5).
- **corsi فقط ۳×۳ row-major:** ردِ سطح‌های ۴×۴ SD و ردِ چرخش — حفظ `corsi_span_max` و SEQ_MEMORY_THRESHOLDS.
- **dualTask → R3:** میزبان kind دوپردازشی نداریم؛ تزریق دو بار شناختی در یک آیتم هر دو متریک را آلوده می‌کند.

## پیاده‌سازی (مجری پورت)

سمت SD (بیلد: tsc سبز + vite ۵۵۸ms؛ وندور ۱۲MB در `public/play/sd/` + NOTICE به‌روز):
- `src/exercises/flanker.ts`: `presentExternalFlanker` — بستهٔ فلش والد، پد دودکمه‌ای، نوار پنجرهٔ زمان، بدون بازخورد فوری
- `src/exercises/corsiGrid.ts` (جدید): `presentExternalCorsi` — چشمک توالی‌وار ۳×۳، جمع تپ مرتب
- `src/exercises/span.ts`: واریانت صوتی `presentExternal` (speechSynthesis fa + voiceschanged ≤۱۲۰۰ms + fallback دیداری داخل child)
- `src/bridge.ts`: مسیریابی `ex=<span|flanker|corsi>` + `variant=echo` + اعتبارسنجی/clamp فیلدها + labels-از-والد
- `src/style.css`: بلوک‌های `.sd-flanker*` و `.sd-tiles/.sd-tile`

سمت crm:
- `kinds/sdflanker.js` و `kinds/sdcorsi.js` (جدید) — همان الگوی sdspan: iframe شفاف تا sd:ready، relay با tapهای synthetic، fallback کامل native
- `kinds/flanker.js` + `kinds/corsi.js`: delegate فقط با `?pres=sd` — با **گارد practice** (teach از `nativeMarkup` داخلی استفاده می‌کند تا فاز آموزش هرگز iframe نسازد)
- `kinds/span.js` + `kinds/sdspan.js`: واریانت echo با `&variant=echo` — همان بانک/کلید/metric، فقط ارائهٔ شنیداری
- `public/play/sd-launch.html` نسخهٔ R2: انتخابگر تمرین + فیلدهای per-exercise + labels واقعی والد

## یافته‌های QA (گردش ۵) و اصلاحات

1. **بحرانی — پل flanker همهٔ آیتم‌ها را می‌سوزاند:** `flankerArm` (تک‌setter صحنه) در موتور فقط *بعد از* پنجرهٔ پاسخ صدا زده می‌شود (session.js:1317-1318)، پس relay با `state.stage===null` بی‌صدا drop می‌شد و هر آیتم `timed_out` می‌شد ⇒ اصلاح: صحنه در لحظهٔ sd:ready از `frame.closest('.sd-wrap')` گرفته می‌شود + fallback دوم در relay
2. چک `ex` در sd:ready هر سه پل والد افزوده شد (§1: فریم تمرین اشتباه ⇒ native ادامه می‌دهد)
3. دو ساعت مستقل/corsi لیزنرها: تأیید شد corsiBeginRecall **قبل از** اتصال لیسنر tileها صدا زده می‌شود (session.js:608 مقابل :643) — relay سالم؛ flanker لیزنرها بلافاصله بعد از markup وصل‌اند — relay با arm-در-ready سالم
4. teach/practice هر سه kind بدون iframe تأیید شد؛ لینک تست فقط `/m/<token>` می‌سازد

## نتیجهٔ گیت نهایی (بعد از اصلاحات)

- `qa:games`: **passed=true — ۲۲ سناریوی همه سبز** (boot×10، replay، invariants) + screenshot «recorded» سابقه‌ای · `rule_violations: []` · vitest کامل سبز
- دامنه: **صفر تغییر سرور/API/مایگریشن در R2** (CSP در R1 انجام شده بود) — فقط kinds + وندور + اسناد
- تذکر QA برای R3: کاور vitest پل‌ها صفر است (سناریوها فقط boot می‌کنند) — تست relay قابل‌نوشتن

## تست کارفرما

1. دمو: `/play/sd-launch.html` — انتخاب تمرین، پارامترها، نمایش زندهٔ پاسخ و evidence (شامل audioUsed/voice برای echo)
2. جلسهٔ واقعی: `/m/<token>?pres=sd` روی تجویز flanker یا corsi؛ برای span صوتی `/m/<token>?pres=sd&variant=echo`
3. **دروازهٔ کالیبراسیون صوت** (پیش‌نیاز عملیاتی echo): قبل از اولین آیتم واقعی، روی دستگاهِ جلسه صدا را از دموی echo تأیید کنید؛ اگر بلندگو/محیط مناسب نیست از نسخهٔ دیداری استفاده کنید
4. fallback: برداشتن `pres` ⇒ native دست‌نخورده؛ بلاک‌کردن iframe ⇒ ادامهٔ native همان آیتم

## بعدی (R3)

- dualTask (نیازمند kind میزبان دوپردازشی — طراحی جدا)
- تست relay در vitest (کاور صفر فعلی) + فیلد اختیاری evidence سرور برای شواهد child
- بازبینی متخصص گفتار برای TTS فارسی + واژه‌نامهٔ بالینی واحد (fa-review-R2.md بند توصیه‌ها)
