# پروتکل پل Synapse-Dojo — نسخهٔ v2 (موج R2: flanker، corsi، span صوتی)

تاریخ: ۲۰۲۶-۱۲-۰۴ · مکمل عملیاتی `BRIDGE-DESIGN.md` (v1، فقط span) · قواعد ثابت: موتور session.js و API دست‌نخورده، کلید پاسخ فقط سرور، هر آیتم فقط یک تلاش، idem_key موتور، صفر تغییر سرور در R2.

## ۱) جدول نگاشت نهایی R2

| تمرین SD | kind میزبان ما | پل SD (child) | پل والد (crm) | فعال‌ساز لینک |
| --- | --- | --- | --- | --- |
| `msit` — رد مستقیم: ارقام/۳گزینه ≠ پد دودکمه‌ای میزبان | `flanker` | `bridge.ts` + `presentExternalFlanker(arrows, windowMs, labels, onDone)` در `src/exercises/flanker.ts` | `kinds/sdflanker.js` (delegate از `kinds/flanker.js`) | `/m/<token>?pres=sd` |
| `matrix` — رد مستقیم: هم‌زمان + چرخش ذهنی + set-scoring (آلودگی سازه) | `corsi` | `bridge.ts` + `presentExternalCorsi(seq, flashMs, gapMs, windowMs, labels, onDone)` در `src/exercises/corsiGrid.ts` (جدید) | `kinds/sdcorsi.js` (delegate از `kinds/corsi.js`) | `/m/<token>?pres=sd` |
| `echo` — رد مستقیم: echo.ts خود SD عملاً n-back است، نه span؛ جایگزین: واریانت صوتی span | `span` | توسعهٔ `presentExternal` در `src/exercises/span.ts` با گزینهٔ `{audio}` | `kinds/sdspan.js` (توسعهٔ موج R1) | `/m/<token>?pres=sd&variant=echo` |
| `dualTask` | — | — | — | رد در R2 → R3: میزبان kind دوپردازشی ندارد و تزریق دو بارِ شناختی در یک آیتم، نمرهٔ هر دو سازه را آلوده می‌کند. |

الگوی ایزوله‌سازی R1 عیناً برقرار است: iframe src بر اساس kind (`/play/sd/game.html?ex=flanker|corsi|span&locale=fa&profile=clinic`)؛ فعال‌سازی فقط با پارامتر لینک (`pres=sd`، برای صوت `&variant=echo`)؛ بدون آن رفتار دقیقاً native برای همهٔ کاربران (الگوی kinds/span.js:7). kind دامنه‌ای، تولید آیتم، نردبان و اسکور از سرور خودمان می‌ماند و expected هرگز به کلاینت نمی‌آید (stripAnswerKeys). والد `ex` رسیده در `sd:ready` را با kind خودش مقایسه می‌کند؛ عدم تطابق ⇒ fallback native همان item.

## ۲) اسکیمای پیام‌ها — JSON تخت، همهٔ پیام‌ها با `v:1`

### پل flanker
- `sd:ready` `{type:'sd:ready', ex:'flanker'}` — یک‌بار پس از بوت؛ والد تا ۸۰۰۰ms منتظر می‌ماند وگرنه native برای همان item.
- `sd:present` `{arrows:('L'|'R')[] طول فرد ۳..۷, windowMs:800..8000, labels?}` — arrows از `item.stim.arrows` (اندیس میانی هدف)؛ windowMs همان clamp موتور (session.js:1236؛ 800..8000). ساختار labels در بند ۳.
- `sd:response` (دقیقاً یک‌بار به‌ازای هر present) `{dir:'L'|'R'|null, rtMs:number|null, timedOut:boolean, evidence:{firstInputMs, frameDrops, maxFrameDelta, presentationMs}}` — dir=null تنها با timedOut=true؛ در فاز assessment هیچ بازخورد فوری نمایش داده نمی‌شود.
- `sd:cancel` `{}` — بازگشت child به «منتظر present».

### پل corsi
- `sd:present` `{seq:number[] اندیس‌های ۰..۸ یکتا طول ۲..۹, flashMs:350..1200, gapMs:120..600, windowMs:6000..60000, cols:3, labels?}` — clampها عیناً session.js:596-613 (پیش‌فرض‌های 620/240/16000)؛ شبکه فقط ۳×۳ row-major با نگاشت identity.
- ارائه: چشمک توالی‌وار مثل corsi native (هر خانه flashMs روشن، gapMs فاصله)، سپس فاز یادآوری با تپ مرتب.
- `sd:response` `{order:number[] به ترتیب تپ (طول ≤ seq.length), firstTapMs, usedMs, timedOut, evidence:{frameDrops, maxFrameDelta, presentationMs}}` — پایان فاز یادآوری با `order.length===seq.length` یا انقضای windowMs (timedOut=true).

### پل span صوتی (واریانت echo)
- فعال‌سازی فقط با `?pres=sd&variant=echo` در لینک؛ والد فقط در این حالت `audio:true` می‌فرستد.
- `sd:present` `{seq, paceMs:450..1400, mode:'forward', audio:boolean, digitMs:number}` — digitMs فاصلهٔ اضافه پس از هر رقمِ گفتاری.
- صوت: speechSynthesis با جستجوی voice فارسی (getVoices + رویداد voiceschanged، سقف ~۱۲۰۰ms). voice نبود ⇒ child خودش به ارائهٔ دیداری همان الگوی span برمی‌گردد و `evidence.audioUsed=false` می‌گذارد؛ **هیچ fallback وسط‌آیتمی در والد نیست** (ارائهٔ native زیر iframe در جریان است و روشن‌کردنش وسط ارائه یعنی سوختن آیتم). صدا «بهبود» است نه پیش‌نیاز.
- `sd:response` — همان اسکیمای R1 (`digits, firstInputMs, typedMs, evidence`) به‌علاوهٔ `evidence.audioUsed:boolean` و `evidence.voice?{name,rate}`.

### قواعد مشترک v1 که سر جایش می‌ماند
- **origin:** هر دو طرف `event.origin === location.origin` و `event.source === پنجرهٔ مقابل` را چک می‌کنند (deploy هم‌مبدأ `/play/sd/`).
- **گارد تک‌ارسال:** هر present فقط یک `sd:response` از child و فقط یک relay از والد؛ پیام تکراری یا پس‌از-settled نادیده گرفته می‌شود (idempotency).
- **timeout موتور حاکم:** اگر bridge پاسخ ندهد، پنجرهٔ/timeout خود موتور (`finishInput(true)` و sleeper پنجره) attempt را می‌بندد؛ bridge هیچ مسیر ثبت دادهٔ جداگانه‌ای ندارد.
- **sd:cancel** در هر حالت session ⇒ state child به «منتظر present»، listenerهای ورودی پاک؛ والد به native همان item برمی‌گردد.

## ۳) قرارداد labels از والد

- والد در هر `sd:present` فیلد `labels:{...}` می‌فرستد — رشته‌های فارسیِ همان UI native میزبان، برای یکدستی کامل پل با نسخهٔ native:
  - flanker: `{prompt, left:'چپ', right:'راست'}` — prompt از item.prompt میزبان (همان منبع flankerMarkup).
  - corsi: `{watch:'با دقت نگاه کن...', recall:'نوبت توست! {n} صدف را به همان ترتیب لمس کن.'}` — `{n}` را child با ارقام فارسی پر می‌کند.
  - span/echo: `{watch, recall}` — همان دو رشتهٔ fa موج R1.
- child فقط اگر labels نیامده (مثلاً دموی sd-launch) از `tIn` کلیدهای موجود SD استفاده می‌کند؛ labels دریافتی کامل جایگزین رشته‌های محلی child است.
- هیچ کلید تازه‌ای به i18n SD اضافه نمی‌شود.

## ۴) نقشهٔ relay و گاردها

| پل | سلکتور native | رویداد | ترتیب/نکته |
| --- | --- | --- | --- |
| flanker | `.play-option[data-option="0"\|"1"]` — پد دودکمه‌ای در flankerMarkup (flanker.js:88) | pointerdown bubbles+cancelable | dir='L'⇒`data-option="0"`، 'R'⇒`"1"`؛ یک tap و پایان. dir=null ⇒ بدون tap؛ موتور با sleeper(winMs) پنجره را می‌بندد (ثبت session.js:1253-1303؛ اسکور `correct = opt === item.correct` در src/domain/games/pure.ts:121). |
| corsi | `.play-corsi__tile[data-idx="N"]` — شبکه در corsiMarkup (corsi.js:50) | pointerdown bubbles+cancelable | یک tap برای هر عنصر order به همان ترتیب، گام 60ms؛ بدون tap پایانی — موتور خودش با `order.length>=seq.length` می‌بندد (session.js:614-686). |
| span/echo | `.play-span__key[data-key="d"]` سپس `[data-key="go"]` | pointerdown bubbles+cancelable | عین R1: یک tap برای هر رقم و بعد go (session.js:1106-1124)؛ صوت فقط ارائه را عوض می‌کند، نه relay را. |

- گاردها همان سه‌گانهٔ R1 (sdspan.js:9-18): `armed` (فاز پاسخ native آغاز شده؛ در flanker ارائه و پاسخ هم‌پنجره‌اند ⇒ arm بلافاصله پس از ارسال present)، `pending` (sd:response زودرس تا زمان arm نگه داشته و در اولین گام relay تحویل می‌شود)، `settled` (یک relay در هر آیتم؛ تکرار نادیده).
- **تپ پس از settled موتور ممنوع:** پس از finishWindow/settle موتور، pointerdown بی‌اثر است؛ والد هم `sd:response` رسیده پس از settled را drop و فقط در telemetry ثبت می‌کند — attempt قبلاً با option:null/timed_out بسته شده.
- بازخورد train و truth روی ناحیهٔ native زیر iframe می‌ماند: flankerRevealTruth (flanker.js:113)، corsiRevealTruth (corsi.js:69) و spanRevealTruth — در این هوک‌ها والد iframe را حذف می‌کند؛ flankerResponsePoint (flanker.js:127) مختصات پاسخ را از native می‌خواند.

## ۵) سیاست evidence — payload سرور = اندازه‌گیری موتور (عین R1)

- **به payload سرور می‌رود (فقط از مسیر relay/موتور):** option و rt از ساعت موتور، order/used_ms/timed_out از موتور، touch ledger والد، frame_drops/max_frame_delta والد (observeDisplayFrames)، window_ms، presented_at؛ idem_key موتور دست‌نخورده و bridge هرگز درخواست جداگانه نمی‌فرستد.
- **فقط telemetry صفحهٔ تست/کنسول (هرگز payload):** تمام evidence فرزند — firstInputMs، frameDrops/maxFrameDelta/presentationMs فرزند، audioUsed، voice.name/rate، variant.
- مقادیر فرزند در پایلوت فقط برای سنجش سازگاری با ساعت موتور مقایسه می‌شوند؛ ساعت موتور حاکم است. اسکیمای سرور در R2 صفر تغییر (بند ریسک ۲ R1 باز می‌ماند؛ فیلد اختیاری سرور ⇒ R3).

## ۶) ریسک‌های R2

1. **دو ساعت مستقل:** پنجرهٔ child و پنجرهٔ موتور جدا پیش می‌روند و rtMs فرزند با rt موتور اختلاف latency دارد؛ مهار: windowMs دقیقاً همان clamp موتور، ساعت موتور حاکم، مقایسهٔ سازگاری در پایلوت.
2. **تپ پس از تایم‌اوت موتور:** sd:response دیرهنگام به attempt بسته‌شدهٔ timed_out می‌رسد و دادهٔ فرزند می‌سوزد؛ مهار: گارد settled دوطرفه + پایش نرخ افت در telemetry.
3. **صوت:** voice فارسی async/ناموجود، بلندگوی ضعیف دستگاه و محیط پرصدای کلینیک؛ مهار: دروازهٔ کالیبراسیون (بند ۷)، audio «بهبود» نه پیش‌نیاز، fallback دیداری فقط بین‌آیتمی از سمت child، voice/rate فقط telemetry.
4. **ابعاد شبکه:** هر انحراف از ۳×۳ row-major (cols≠3 یا نگاشت غیر identity) order را می‌شکند و پاسخِ درست را غلط ثبت می‌کند؛ مهار: cols:3 ثابتِ پروتکل، اعتبارسنجی اندیس ۰..۸ در والد، تست لبهٔ seq با طول ۲ و ۹.
5. **آلودگی سازهٔ چرخش:** matrix هم‌زمانی + چرخش ذهنی + set-scoring است و پل مستقیمش بار چرخشی را به سازهٔ corsi (فراخنای حافظهٔ فعال) تزریق می‌کرد؛ مهار: رد R2 و فقط ارائهٔ corsi خالص؛ بازنگری فقط در R3 با kind مستقل.

## ۷) چک‌لیست تست کارفرما (per-exercise)

**دروازهٔ کالیبراسیون صوت — پیش‌نیاز عملیاتی کارفرما، قبل از اولین آیتم واقعی echo:** روی دستگاه و در اتاقِ جلسه، `/play/sd-launch.html?demo=1&ex=span&variant=echo` را باز کنید، با پنل present یک seq کوتاه بفرستید و وضوح صدای ارقام را تأیید کنید؛ اگر بلندگوی دستگاه یا صدای محیط کافی نیست، از واریانت دیداری (بدون `variant=echo`) استفاده کنید. این بند یک گیت عملیاتی است، نه رفتار خودکار نرم‌افزار.

| # | تمرین | دمو (بدون توکن) | جلسهٔ واقعی | fallbackهایی که باید دستی آزموده شود |
| --- | --- | --- | --- | --- |
| ۱ | flanker | `sd-launch.html?demo=1&ex=flanker` — پنل present با arrows/windowMs دلخواه و نمایش خام dir/rtMs/evidence | `/m/<token>?pres=sd` روی یک تجویز flanker | برداشتن `pres` ⇒ native دست‌نخورده؛ بلاک‌کردن game.html ⇒ fallback native همان item؛ بی‌پاسخی تا انقضای پنجره ⇒ timed_out بدون crash |
| ۲ | corsi | `sd-launch.html?demo=1&ex=corsi` — seq/flashMs/gapMs دلخواه؛ نمایش order/usedMs/timedOut | `/m/<token>?pres=sd` روی یک تجویز corsi | برداشتن `pres` ⇒ native؛ seq لبه (طول ۲ و ۹)؛ تپ تکراری یا اضافه پس از تکمیل طول ⇒ نادیده؛ عدم تپ تا windowMs ⇒ timed_out |
| ۳ | span صوتی | همان لینک دروازهٔ کالیبراسیون؛ نمایش audioUsed/voice در پنل evidence | `/m/<token>?pres=sd&variant=echo` روی یک تجویز span | بدون voice فارسی ⇒ ارائهٔ دیداری با audioUsed=false و ادامهٔ سالم آیتم؛ برداشتن `variant` ⇒ پل دیداری R1؛ قطع iframe وسط ارائه ⇒ fallback native همان item |
