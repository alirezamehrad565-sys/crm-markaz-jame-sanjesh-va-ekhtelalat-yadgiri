# پروندهٔ نگاشت — چراغ واکنش (arcade/alertness-fa)

بازی سطح صفر خط تولید «کپی-اول» (`docs/games/PIVOT-REHACOM-CAPTAINSLOG.md` بند ۵) — معادل ماژول **ALTA — Alertness** دستهٔ توجه RehaCom (تمرین واکنش ساده، تبلت‌محور، کودک). راستی‌آزمایی منبع و لایسنس: **۲۰۲۶-۱۲-۰۳** از طریق raw.githubusercontent.com و فید کامیت‌های GitHub.

## نکتهٔ مهم دربارهٔ منبع

پکیج `plugin-simple-reaction-time` که در دستور کار named شده بود، **در مخزن `jspsych/jspsych` و نیز `jspsych/jspsych-contrib` وجود ندارد** — نشانی‌های زیر در ۲۰۲۶-۱۲-۰۳ هر دو `404 Not Found` دادند:

- `https://raw.githubusercontent.com/jspsych/jspsych/main/packages/plugin-simple-reaction-time/package.json`
- `https://raw.githubusercontent.com/jspsych/jspsych/main/packages/plugin-simple-reaction-time/src/index.js`

فهرست کامل پکیج‌های هر دو مخزن هم بازبینی شد؛ هیچ پلاگینی با نام مشابه «simple reaction time» در jsPsych (نسخه‌های ۷/۸) یا jspsych-contrib نیست. در jsPsych پارادایم واکنش ساده با ترکیب `html-keyboard-response` (ثبت RT) و مکث پیش‌محرک (`pre_target_duration` در `serial-reaction-time-mouse`) پیاده می‌شود.

بنابراین مبنای پورت، **دو پکیج راستی‌آزمایی‌شدهٔ MIT از همان مخزن مرجع** قرار گرفت و پورت به‌صورت «مفهومی» انجام شد (انتقال منطق پارادایم، نه انتقال خط‌به‌خط کد — چون سورس واقعی TypeScript مقید به رانتِم jsPsych است و کپی عیناً در وانیلا اجرا نمی‌شد؛ بخش «چه چیزی پورت شد» را ببینید).

## منبع

- **مخزن:** https://github.com/jspsych/jspsych — مونوریپو رسمی jsPsych (نویسندهٔ اصلی: Josh de Leeuw)
- **پکیج مبنا ۱:** `@jspsych/plugin-html-keyboard-response` — نسخهٔ `2.2.0` — منطق اندازه‌گیری RT: «زمان از نخستین ظهور محرک روی صفحه تا پاسخ شرکت‌کننده، بر پایهٔ ساعت performance» + قاعدهٔ «فقط نخستین پاسخ ثبت می‌شود» + `response_ends_trial` (پایان آزمون با پاسخ). آخرین کامیتِ متأثر از سورس: `d6b7bf619e91f16c4c3c6edb86f8d866b5d091ea` (2026-07-21) — `packages/plugin-html-keyboard-response/src/index.ts`
- **پکیج مبنا ۲:** `@jspsych/plugin-serial-reaction-time-mouse` — نسخهٔ `2.2.0` — مفهوم مکث پیش‌محرک (ISI) با پارامتر `pre_target_duration` و شروع شمارش RT از لحظهٔ تغییر رنگ هدف
- **SHA سر شاخهٔ main هنگام راستی‌آزمایی:** `9e2b93ba7751a0f604198bad52ff3a876ee3fef6` (آخرین کامیت مخزن، 2026-11-14)
- **لایسنس:** MIT — فیلد `license: "MIT"` در `package.json` هر دو پکیج (ریشهٔ مخزن و پوشهٔ پکیج‌ها فایل LICENSE ندارند؛ لایسنس فقط در package.json اعلان شده — مطابق یادداشت بند ۳ سند چرخش). متن کامل در `public/arcade/alertness-fa/LICENSE.txt` قرار گرفت.
- **وابستگی‌ها (از package.json پکیج مبنا ۱):** `peerDependencies: jspsych >= 7.1.0`؛ `devDependencies: @jspsych/config ^3.3.4، @jspsych/test-utils ^1.3.0`؛ **هیچ وابستگی زمان‌اجرا غیر از خود فریم‌ورک jsPsych ندارد** — در پورت وانیلا هیچ‌یک لازم نشد.

## چه چیزی پورت شد (منطق مفهومی، بدون انتقال خط‌به‌خط)

| منطق مبنای jsPsych | معادل در `js/alertness.js` |
|---|---|
| RT از لحظهٔ نمایش محرک تا پاسخ، بر پایهٔ ساعت performance | `state.onsetTime = performance.now()` هنگام روشن‌شدن چراغ؛ `rt = performance.now() - onsetTime` هنگام لمس |
| ثبت فقط نخستین پاسخ (`if (response.key == null)`) | پرچم `state.responded`؛ لمس‌های بعدی در فاز روشن بی‌اثر |
| `response_ends_trial: true` (پایان آزمون با پاسخ) | پایان آزمون و پیشروی به آزمون بعد با نخستین لمس پس از روشن‌شدن |
| مکث پیش‌محرک (`pre_target_duration` / ISI) | `setTimeout(lightOn, isi)` با ISI تصادفی یکنواخت: دور ۱: ۱۵۰۰–۴۰۰۰ms، دور ۲ (سخت‌تر): ۱۲۰۰–۳۰۰۰ms |
| `trial_duration: null` (انتظار نامحدود برای پاسخ) | چراغ روشن تا لمس می‌ماند؛ بدون آستانهٔ شکست |

ساختار بلوکی «۲ دور × ۱۲ آزمون + پنل خنثی میان‌دور + خلاصهٔ میانگین/سریع‌ترین» طراحی خودِ ما طبق دستور کار است (در پلاگین‌های مبنایی فقط در سطح «ترIAL تکرارشونده در بلوک» وجود دارد) و پارادایم ALTA/RehaCom را دنبال می‌کند، نه کد منبع.

## چه چیزی بازنویسی شد (همهٔ فایل‌های بازی)

| فایل | توضیح |
|---|---|
| `index.html` | از صفر نوشته شد: `lang="fa" dir="rtl"`، عنوان «چراغ واکنش — مرکز جامع سنجش»، viewport تبلت (`maximum-scale=1, user-scalable=no`)، favicon `/favicon.png`، چهار صفحه (شروع/بازی/پنل میان‌دور/خلاصه)، پاراگراف پایانی معرفی jsPsych و لایسنس MIT؛ تنها یک `<script src="js/alertness.js">` — بدون اسکریپت inline، بدون CDN/فونت/تصویر بیرونی |
| `js/alertness.js` | پیاده‌سازی وانیلا، بدون وابستگی: ماشین‌حالت `start/waiting/lit/pause/retry/break/summary`؛ تابع محلی `faNum` (همهٔ اعداد نمایشی فارسی)؛ لمس با `pointerdown` روی کل صحنه (هدف لمسی بزرگ)؛ لمسِ پیش از روشن‌شدن = یادداشت خنثی «هنوز روشن نشده بود؛ این چراغ دوباره روشن می‌شود» (موج ۱.۲۷.۱۵۸ CL-7؛ پیش‌تر «این دور دوباره می‌شود») و تکرار همان آزمون بدون جریمه (شمارنده جلو نمی‌رود، ISI از نو تصادفی می‌شود)؛ خلاصهٔ پایان: میانگین + سریع‌ترین واکنش؛ `visibilitychange` هنگام افتادن تبلت از صفحه، همان آزمون را بی‌جریمه از نو اجرا می‌کند؛ هیچ fetch/شبکه/صدا |
| `style/alertness.css` | از صفر نوشته شد: @font-face مطابق الگوی `public/assets/css/base.css` با مسیر مطلق `/assets/fonts/Vazirmatn-Variable.woff2`؛ پالت هم‌خانوادهٔ سایت؛ چیدمان با متغیرهای viewport (`dvh`، `vmin`، `clamp`) برای نشستن در تبلت عمودی و افقی؛ دکمه‌ها ≥۶۴px؛ `touch-action: manipulation`؛ بدون وابستگی hover؛ احترام به `prefers-reduced-motion` (حذف transitionها)؛ چراغ با پس‌زمینهٔ CSS خالص (بدون تصویر) |
| `LICENSE.txt` | متن MIT پروژهٔ jsPsych با یادداشت فارسی دامنهٔ کاربرد |

## چه چیزی کپی نشد

هیچ فایلی از مخزن jsPsych عیناً کپی نشد (سورس TypeScript و مقید به رانتِم jsPsych است). همچنین هیچ عنصری از RehaCom/Captain's Log کپی نشد — این بازی «معادل سبکی» پارادایم واکنش سادهٔ ALTA است که پارادایمش در ادبیات سنجش آزاد است.

## localStorage

تنها کلید فضانام‌گذاری‌شده: `alertness-fa-best-rt` (سریع‌ترین واکنشِ دستگاه، میلی‌ثانیه). در نبود/غیرفعال‌بودن localStorage بازی بدون آن کامل کار می‌کند (try/catch بی‌صدا). هیچ رتبهٔ اجتماعی، هیچ ثبت سروری، هیچ fetch.

## مصرف در محصول

- مسیر زنده: `/arcade/alertness-fa/` — صفحهٔ مستقل سطح صفر (بدون ثبت نتیجه)؛ گام بعدی طبق بند ۵ سند چرخش: پل نتیجه (سطح یک) در موج ۵.
- نگاشت بالینی: ماژول **ALTA — Alertness** از فهرست رسمی دستهٔ توجه RehaCom (بند ۳ سند چرخش، ردیف «نداریم»)؛ پارادایم پژوهشی مشترک: واکنش ساده (Simple RT).
