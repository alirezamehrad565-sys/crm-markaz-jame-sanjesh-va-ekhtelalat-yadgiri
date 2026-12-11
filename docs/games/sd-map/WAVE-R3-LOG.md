# لاگ موج R3 — رساندن پورت‌ها به main + پوشش تست relay پل‌ها

تاریخ: ۲۰۲۶-۱۲-۰۴ · ادامهٔ رودمپ پس از R2 · روش: مجری متمرکز (بدون زیرعامل — کار مشخص و خطی بود)

## ۱) تشخیص و رفع وضعیت «پورت‌ها به main»

- ریموت main از قبل **f218139 (موج R2)** بود — پورت‌ها روی ریموت بودند ولی چک‌اوت محلی روی `0d6d1d9` مانده بود (merge-base = خودِ HEAD ⇒ محلی صرفاً عقب بود، نه واگرا).
- `git merge --ff-only` ⇒ محلی اکنون دقیقاً f218139: سه ماژول پل (`sdspan/sdflanker/sdcorsi`) + بستهٔ وندور `public/play/sd/` + NOTICE روی دیسک. پوش این موج fast-forward خواهد بود.

## ۲) پوشش تست relay (بند صفر تذکر QA موج R2)

فایل: `src/domain/games/__tests__/sd-bridge-relay.test.ts` — **۱۷ تست، همه سبز** با فیک DOM مینیمال (بدون jsdom؛ ماژول‌ها با گارد «بدون window» در Node import می‌شوند). سه فایل `kinds/*.d.ts` مطابق پیش‌گام `gonogo.d.ts` برای تایپ‌چک افزوده شد.

پوشش به‌تفکیک:
- **sdspan:** markup/src، present با labels از والد، واریانت echo (`audio:true` + `digitMs` + label گوش‌کن)، pending → relay مرتب `4,8,1,go` روی `.play-span__key`، گارد تک‌ارسال، fallback بدون ready (false + حذف iframe)، چک ex
- **sdflanker:** present با arrows/windowMs/labels، بستهٔ نامعتبر هرگز present نمی‌رود، relay `dir` → `data-option="0"/"1"`، تایم‌اوت بدون tap، گارد settled، چک ex
- **sdcorsi:** present با clampهای موتور (350..1200/120..600/6000..60000) و `cols:3`، beginRecall قبل از ready ⇒ fallback، pending → سه tap مرتب **بدون tap پایانی**، گارد settled، چک ex

سه اشکال هارنس حین نگارش رفع شد: پاک‌شدن listenerها در beforeEach (ماژول‌ها یک‌بار ثبت می‌کنند)، نداشتن `v:1` در پیام‌های شبیه‌سازی‌شدهٔ فرزند، و آلودگی متقابل ماژول‌ها در هارنس مشترک (در تولید فقط ماژول همان kind لود می‌شود — با دلتا/خاموش‌سازی حل شد).

## ۳) گیت نهایی

- `npm run typecheck` ⇒ exit 0
- `npm run qa:games` ⇒ **passed=true · ۲۲ سناریو همه سبز · rule_violations: []** (vitest کامل داخل پایپ‌لاین حالا ۱۷ تست تازه را هم شامل است)

## ۴) راهنمای تست کارفرما

`docs/games/sd-map/TESTING-R2.md` — سه سطح: دموی `/play/sd-launch.html`، جلسهٔ واقعی `/m/<token>?pres=sd[&variant=echo]`، سناریوهای fallback + دروازهٔ کالیبراسیون صوت.

## بعدی (R4)

- dualTask: نیازمند kind میزبان دوپردازشی (طراحی جدا + بانک) — طبق PROTOCOL-V2 §1
- فیلد اختیاری evidence سرور برای شواهد child (audioUsed/voice) — فعلاً فقط telemetry صفحهٔ دمو
- بازبینی متخصص گفتار برای TTS فارسی (خارج از توان ایجنت — نیازمند انسان)
