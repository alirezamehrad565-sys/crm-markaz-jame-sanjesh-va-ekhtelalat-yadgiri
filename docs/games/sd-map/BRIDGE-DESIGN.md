# طراحی پل Synapse-Dojo (SD) ↔ crm — نسخهٔ R1، پایلوت تمرین span

تاریخ: ۲۰۲۶-۱۲-۰۴ · SD: `/home/z/my-project/vendor-games/Synapse-Dojo` · قید: موتور جلسات و API دست‌نخورده، کلید پاسخ فقط سرور، هر item فقط یک تلاش.

## ۱) معماری انتخاب‌شده و دو گزینهٔ ردشده

- **انتخاب:** iframe بیلد SD با `src=/play/sd/game.html?ex=span&locale=fa&profile=clinic` داخل صحنهٔ هوک `spanMarkup` ما؛ kind دامنه‌ای همان `span` می‌ماند — تولید آیتم، نردبان، ثبت تلاش و اسکور از سرور خودمان.
- **ردِ فری‌ران کامل SD:** نردبان Kaernbach و scoring در SD محلی است (span.ts:24، 92، 105)؛ کلید پاسخ سمت سرور، idempotency تلاش‌ها و evidence هر آیتم (touch ledger/frame) از دست می‌رود — نقض قواعد تصمیم.
- **ردِ موتور ارائهٔ خودمان** (kinds/span.js موجود): کار می‌کند اما پیلوت برای اعتبارسنجی الگوی vendor و کیفیت ارائهٔ SD است؛ همین مسیر native در همین معماری نقش fallback را دارد.
- **چرا iframe داخل هوک:** session.js/API صفر تغییر؛ مرز خرابی شفاف (fallback native در همان صحنه)؛ به child فقط `seq` برای نمایش می‌رسد (همان چیزی که session.js:1055 روی کلاینت دارد)؛ expected هرگز به کلاینت نمی‌آید (stripAnswerKeys — service.ts:916، 926) و مقایسه فقط سمت سرور است.

## ۲) پروتکل postMessage (v1)

پیام‌ها JSON تخت با فیلد `type`؛ جهت‌ها: child→parent: `sd:ready`، `sd:response` — parent→child: `sd:present`، `sd:cancel`.

- `sd:ready` (یک‌بار پس از بوت iframe): `{type:'sd:ready', ex:'span'}`
- `sd:present`: `{type:'sd:present', seq:number[], paceMs:number(450..1400), mode:'forward'|'reverse', trialsLeft?:number}` — `seq` از `item.stim.seq`، `paceMs` با همان clamp سشن (session.js:1056).
- `sd:response` (دقیقاً یک‌بار به‌ازای هر present): `{type:'sd:response', digits:number[], firstInputMs:number, typedMs:number, evidence:{timedOut:boolean, touchCount:number, prematureCount:number, frameDrops:number, maxFrameDelta:number, presentationMs:number}}`
- `sd:cancel`: `{type:'sd:cancel'}` — در هر حالتِ session، فوراً state صفحهٔ child به «منتظر present» برمی‌گردد و listenerهای ورودی پاک می‌شوند.
- **origin:** هر دو طرف `event.origin === window.location.origin` و `event.source === پنجرهٔ مقابل` را چک می‌کنند؛ deploy هم‌مبدأ (`/play/sd/`) است، پس توکنی در پیام‌ها جابه‌جا نمی‌شود.
- **timeout:** `sd:ready` باید تا ۸۰۰۰ms پس از insert برسد؛ وگرنه bridge برای همان item به native برمی‌گردد (بند ۴). پاسخ ورودی تا پنجرهٔ ۲۴s (برابر winD پیش‌فرض session.js:1075) پذیرفته می‌شود؛ اگر bridge پاسخ نداد، timeout موتور خودِ سشن (`finishInput(true)`) مسیر را می‌بندد. `sd:response` تکراری یا پس از settled نادیده گرفته می‌شود. فاصلهٔ گام والد (gap 340) و خاموشی child (250ms) با «تأخیر در آرام‌سازی relay» جمع می‌شود (بند ۴).

## ۳) تغییرات سمت SD (marked modifications)

- **جدید `src/bridge.ts`**: boot وقتی query دارای `profile=clinic` است (منو/ساراتصلاً اجرا نمی‌شود)؛ listener اعتبارسنج‌شدهٔ `sd:present`، emitter با گارد تک‌ارسال `sd:response`، هندلر `sd:cancel`، شمارش evidence داخل iframe (rAF خودش را می‌سنجد).
- **`src/exercises/span.ts`**: export جدید `presentExternal(seq, paceMs, mode, onDone)` — یک trial با دنبالهٔ داده‌شده، بدون `ctx.stair` (خط 24) و بدون مقایسه/track (خطوط 91-92). reuse: ساخت UI نمایش/اسلات/کیپد (خطوط 25-31)، `flash` از dom.ts، `keypad` و `keypadKeyboard` (widgets.ts:5، 27)، ریتم نمایش 650/250 (خطوط 61-67 با paceMs بیرونی)، گارد رقم و done خودکار در تکمیل طول (خطوط 80، 82). خروجی: `{digits, firstInputMs, typedMs, evidence…}`.
- **`src/style.css:1594-1600`**: افزودن `direction:ltr` به `.digits-slots` (و `.digits-display` برای یکنواختی) — فیکس RTL ورودی ارقام.
- **`src/locales/fa.ts`**: رشته‌های بخش ۶.
- **بیلد (فقط اسکریپت، نه runtime)**: entry جدید Vite (`game.html`) که فقط style.css + bridge.ts را بوت می‌کند؛ خروجی در `crm/public/play/sd/` کپی می‌شود. صفحهٔ نتیجهٔ SD (play.ts:99-222، 300-320: XP و جلوهٔ آتش و کانفتی) در این مسیر هرگز اجرا نمی‌شود؛ اگر کسی `profile=clinic` را مستقیم باز کند، حالت demo بدون پاداش اجرا شود.

## ۴) قرارداد `crm/public/assets/play/kinds/sdspan.js` (الگوی هوک‌ها از kinds/span.js)

فعال‌سازی: `kinds/span.js` در بارگذاری، query `pres=sd` را می‌خواند و هوک‌های span را به `./sdspan.js` delegate می‌کند (تغییر presentation-asset، نه engine). بدون این پارامتر رفتار دقیقاً native است.

- `spanMarkup(item)` (الگوی span.js:37-50): shell شامل مارکاپ کامل native (bubble/entry/pad از keypadHtml:52-63، مخفی) + `<iframe class="sd-frame" src=…&profile=clinic>` بدون sandbox (هم‌مبدأ). پیام‌ها با listener ماژول-سینگلتون مدیریت می‌شود.
- چرخه: `sd:ready` (≤8s، چک origin/source) → مخفی‌کردن native و ارسال `sd:present`؛ عدم ready → حالت native برای همان item (عناصر native نمایان می‌شوند) و موتور بدون تغییر ادامه می‌دهد.
- `spanBeginInput(stage, len)` (الگوی :65-73): relay را «مسلح» می‌کند؛ اگر `sd:response` زودتر رسیده باشد همین‌جا تحویل داده می‌شود.
- **relay:** برای هر `d∈digits` یک `pointerdown` bubbles روی دکمهٔ `[data-key="d"]` پنهان و سپس `[data-key="go"]` — موتور خودش (session.js:1106-1124) digits را پر و `finishInput(false)` را می‌زند. گارد settled تک‌بار ⇒ idempotency. `sd:cancel`/دوباره‌سازی → native + پاک‌سازی listener؛ پاسخ پس از settled نادیده.
- `spanRevealTruth(item, stage, answerDisplay)` (:75-90) و `spanResponsePoint(stage)` (:92-99): روی ناحیهٔ native زیر iframe برای بازخورد `answer_display` سرور در فاز train (session.js:1175-1182).
- بقیهٔ exports (`stimSvg`, `previewSteps`, `intro`, `practiceInteractive`, `debriefMarkup`): delegate به `./span.js` (تمرین teach با موتور خودمان می‌ماند).
- **نگاشت sd:response → payload attempts (session.js:1149-1164، service: ثبت تلاش):** `digits` ⇒ tapهای relay ⇒ `response.digits` (دقیق)؛ `used_ms`/`rt_ms` ⇒ ساعت خود موتور (clockD/firstRt، تقریب typedMs/firstInputMs + latency)؛ `timed_out` ⇒ مسیر موتور (relay با go = false؛ timeout والد = true)؛ `presented_at`، `window_ms`، `frame_drops`، `max_frame_delta`، `touch_count`، شمارنده‌های ledger ⇒ اندازه‌گیری والد (توضیح بند ۸)؛ `span_digits` در recordD از همان digits.
- **idem_key:** دست‌نخورده — همان `sessionIdemKey()` در session.js:1163 (بافر آفلاین play.js:191-244 به `body.idem_key` وابسته است)؛ bridge هرگز کلید نمی‌سازد و درخواستی جدا نمی‌فرستد.

## ۵) تغییرات سرور: صفر

- **`'sdspan'` به `GAME_KIND_IDS` (registry.ts:6) اضافه نمی‌شود** و لازم هم نیست: `gameKindOf` (registry.ts:8-11) و مصرف‌کنندگانش (service.ts:961، 1200، 1204، 1274، 1431، 1510، 1820) بر اساس همین kind، stageList/levers/metrics را از registry می‌خوانند (ورود span در :723-740)؛ برای 'sdspan' هیچ rule ثبت نشده و تولید/اسکور می‌شکست. ارائه، مسئلهٔ کلاینت است نه kind دامنه‌ای.
- skinLink (page.ts:19-22) برای kind `span` همان `skins/span.css` را می‌آورد و sdspan از همان کلاس‌های `.play-span*` استفاده می‌کند — پس page.ts هم تغییر نمی‌کند؛ `data-kind` (page.ts:159-171) همان span می‌ماند و regex نام kind در session.js:113 فقط برای future است.
- تنها «بررسی» لازم (نه تغییر قطعی): CSP صفحهٔ /play باید `frame-src 'self'` را بپذیرد (iframe هم‌مبدأ است). اگر نبود، یک دایرکتیو — تنها خط سروریِ ممکن.
- **اجرا شد (بازبینی QA موج R1):** `EMBEDDABLE_ACTIVITY_PAGE_CSP` در `src/core/shared/csp.ts` فاقد frame-src بود و `default-src 'none'` هر iframe را می‌بست؛ `frame-src 'self'` به همان ثابت افزوده شد (تنها تغییر سرور این موج — یکی‌خطی، بدون دست‌برد به API/موتور).

## ۶) فیکس‌های fa — اعمال در `src/locales/fa.ts`

| کلید | رشتهٔ پیشنهادی |
| --- | --- |
| `ex.span.watch` (759) | `به دقت نگاه کن؛ {n} رقم می‌آید` |
| `ex.span.recallFor` (760) | `حالا همان ارقام را به همان ترتیب وارد کن` |
| `ex.span.recallBack` (761) | `حالا ارقام را از آخر به اول وارد کن` |
| `ex.span.desc` (754) | `ارقام یکی‌یکی ظاهر می‌شوند؛ همان ترتیب را بازگو کن` |
| `ex.span.example` (756) | `‏4 8 1 9‏ — ارقام را به همان ترتیب وارد کن` (با LRM دو طرف، وگرنه RTL ترتیب ارقام را وارونه نشان می‌دهد) |
| `ex.span.detail` (762) | `{ok} از {n} درست · فراخنای {span}` |
| `ex.span.how` (1420) | مانند متن فعلی، فقط «بنویسید» → «وارد کن» و «ترتیب وارونه» → «از آخر به اول» |
| بازخورد مشترک | `fb.right`/`fb.wrong`/`fb.was` در حالت bridge اصلاً نمایش داده نمی‌شوند (verdict در play.ts:144-158 به ctx.answer وصل است که presentExternal صدا نمی‌زند)؛ در R1 دست نمی‌خوریم. |

## ۷) صفحهٔ تست مستقل `crm/public/play/sd-launch.html`

- استاتیک و بدون توکن؛ پارامترهای خودش: `?demo=1`.
- demo: iframe همان `game.html?ex=span&locale=fa&profile=clinic` + پنل ارسال `sd:present` (seq دلخواه، paceMs، mode) و نمایش خام `sd:response` و evidence با زمان‌بندی؛ دکمهٔ `sd:cancel` و سناریوی عمدیِ timeout آمادهٔ ready (با بلوکه‌کردن game.html) برای تست fallback.
- برای جلسهٔ واقعی فقط لینک `/play/<token>?pres=sd` می‌سازد (بدون هیچ فراخوانی API) و وضعیت origin/handshake را نشان می‌دهد.

## ۸) ریسک‌ها و rollback (حداکثر ۵)

1. آثار relay مصنوعی: `touch_count` برابر digits+1 می‌شود و ledger والد ممکن است tapهای synthetic را بشمارد؛ `frame_drops` والد در حالت bridge بی‌معناست (انیمیشن داخل iframe است). در پایلوت با evidence child مقایسه شود؛ R2: مسیر submit مستقیم.
2. evidence بالینی child (`firstInputMs`, `typedMs`, `frameDrops`) در payload بستهٔ attempts فعلی جا نمی‌شود (schema ثابت است) — R1 فقط telemetry/لانچ‌پیج؛ R2 فیلد اختیاری سرور.
3. timeout دوطرفه ممکن است `timed_out=false` ثبت کند در حالی که child واقعاً timeout شده (relay داده‌ها را حفظ می‌کند ولی فلگ را جابه‌جا می‌کند)؛ pause والد به child فوروارد نمی‌شود (پروتکل v1 بدون pause) و توقف طولانی می‌تواند تایم‌اوت ۲۴s را بسوزاند.
4. خرابی iframe (بیلد ناقص، CSP، مسیر) باید در پایلوت عمداً تست شود؛ fallback native نباید هرگز تجربهٔ کاربر را بشکند.
5. Rollback ارزان: هیچ تغییر DB/API/registry نیست؛ غیرفعال‌سازی = حذف `pres=sd` از لینک (گارد در span.js) یا حذف `public/play/sd/`؛ تغییرات SD ایزوله‌اند (بدون `profile=clinic` هیچ رفتار جدیدی فعال نمی‌شود) و مسیر native span پیش‌فرض همهٔ کاربران باقی می‌ماند.
