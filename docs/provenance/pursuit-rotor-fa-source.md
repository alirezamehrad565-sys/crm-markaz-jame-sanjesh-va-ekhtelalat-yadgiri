# پروندهٔ نگاشت — دنبال‌رو (arcade/pursuit-rotor-fa)

بازی پورت‌شدهٔ سطح صفر از خط تولید «کپی-اول» (`docs/games/PIVOT-REHACOM-CAPTAINSLOG.md` بند ۵). راستی‌آزمایی مخزن و لایسنس: ۲۰۲۶-۱۲-۰۳ از طریق `raw.githubusercontent.com` (درخواست GitHub API برای SHA کامیت با محدودیت نرخ روبه‌رو شد؛ SHA ثبت نشد و شاخهٔ `main` مبناست).

## منبع

- **مخزن:** https://github.com/jspsych/jspsych-contrib — پکیج `packages/plugin-pursuit-rotor`، افزونهٔ رسمی jsPsych ۸
- **فایل‌های مبنا (شاخهٔ main):** `packages/plugin-pursuit-rotor/package.json` و `packages/plugin-pursuit-rotor/src/index.ts`
- **لایسنس:** MIT — اعلان در فیلد `license` فایل `package.json` پکیج (در مخزن jspsych-contrib پروندهٔ LICENSE سطح ریشه در دسترس raw نیست)؛ متن اطلاع MIT همراه یادداشت فارسی در `public/arcade/pursuit-rotor-fa/LICENSE.txt` و ردیف پیشنهادی در `ATTRIBUTIONS.md`
- **نگهدارندهٔ مبدأ:** Josh de Leeuw (فیلد `author` پکیج)
- **نگاشت بالینی:** معادل ماژول «دیداری‌حرکتی / Pursuit Rotor» — نگاشت Captain's Log: «Visual Motor Skills»

## چه چیزی عیناً پورت شد (مکانیک، از `src/index.ts`)

| منطق مبنا | جایگاه در پورت | تغییر |
|---|---|---|
| `getTargetPosition`: `angle = startAngle + (direction * elapsed/1000) * 2π * rotation_speed` روی مسیر دایره‌ای | تابع `targetAt` (شاخهٔ `circle`) | فرمول عیناً؛ سرعت‌ها برای سه دور تنظیم شد (۰٫۱۸ و ۰٫۳۸ دور بر ثانیه) |
| `isOnTarget`: فاصلهٔ اقلیدسی اشاره‌گر تا مرکز هدف ≤ `target_radius` | تابع `isOnTarget` | آستانه از ۲۵px به ۳۶px (انگشت بزرگ‌تر از ماؤس) |
| `wait_for_start` + `start_text`: شروع دور با گرفتن نقطهٔ هدف | `onPointerDown` در حالت `ready` | متن شروع از روی بوم به راهنمای زیر بوم منتقل شد |
| `time_on_target` با گام نمونه‌برداری `sample_interval=16ms` | `createTracker().step` | انباشت dt هر فریم با سقف ۵۰ms — همان نسبت نهایی «زمان همراهی / مدت دور» |
| `percent_on_target = time_on_target / trial_duration * 100` (گِرد به ۲ رقم) | `tracker.percent` (گِرد به عدد صحیح برای نمایش فارسی) | — |
| `rotation_direction` (ساعتگرد/پادساعتگرد) | فیلد `direction` در `ROUNDS` | دور ۲ پادساعتگرد |
| `target_color_on` / `target_color_off` | رنگ نقطه هنگام همراه بودن / نبودن | به‌جای تعویض دو رنگ قطعی، درخشش پیوسته با شدت وابسته به فاصله |

## چه چیزی بازنویسی شد

| فایل | تغییرهای نگاشت |
|---|---|
| `index.html` | سربرگ کامل فارسی: `lang="fa" dir="rtl"`، عنوان «دنبال‌رو — مرکز جامع سنجش»، viewport تبلت، favicon `/favicon.png`، سه ستارهٔ پیشرفت دورها (SVG درون‌خطی)، بوم با wrapper `dir="ltr"`، پیام پایان خنثی و مثبت با دکمهٔ «دوباره»، پاراگراف ارجاع به مخزن مبنا + لایسنس |
| `js/pursuit-rotor.js` | نوشتار کامل به سبک بازی‌های استاتیک سایت: بدون jsPsych و بدون کتابخانه؛ `faNum` برای همهٔ اعداد نمایشی؛ دور ۳ = مسیر هشتِ لیساژو (افزودهٔ این پورت، مبنا فقط دایره است)؛ هر دور ۲۰ ثانیهٔ داخلی؛ هیچ تایمر مرئی نیست — فقط ستاره‌ها؛ Pointer Events + `touch-action: none`؛ بازخورد پیوستهٔ نرم درخشش و دنباله؛ قطع شدن انگشت بدون پیام شکست؛ `prefers-reduced-motion` (خاموشی پالس/دنباله، کاهش درخشش)؛ `localStorage` فقط با پیشوند `pursuit-rotor-fa-` (کلید `best`)؛ هستهٔ خالص (`PRCore`) بدون DOM برای آزمون دودی Node |
| `style/pursuit-rotor.css` | نو: فونت Vazirmatn از `/assets/fonts/Vazirmatn-Variable.woff2` (الگوی `public/assets/css/base.css`، بدون منبع بیرونی)، پالت آرام درمانی، چیدمان عمودی تبلت، `direction: ltr` فقط برای wrapper بوم، ستاره‌ها و حالت کاهش حرکت |
| `LICENSE.txt` | متن اطلاع MIT نسبت به Josh de Leeuw / plugin-pursuit-rotor + یادداشت فارسی (چون پورتِ مشتق از پکیج MIT است) |

## چه چیزی کپی نشد

`dist/` (خروجی rollup)، `test/` (jest)، `README.md` و کل زیرساخت jsPsych (بدون هیچ وابستگی به runtime پلاگین؛ بازی مستقل کار می‌کند)، پارامترهای نمایشی افزونهٔ مبنا مانند `mean_deviation` و آرایهٔ `samples` (برای نمایش کودک‌محور حذف شد).

## مصرف در محصول

- مسیر زنده: `/arcade/pursuit-rotor-fa/` — صفحهٔ مستقل سطح صفر (بدون ثبت نتیجه)؛ گام بعدی طبق بند ۵ سند چرخش: پل نتیجه (سطح یک) در موج ۵.
- نگاشت بالینی: معادل ماژول «دیداری‌حرکتی / Pursuit Rotor» و نگاشت Captain's Log «Visual Motor Skills».
- راستی‌آزمایی: `node --check` روی `js/pursuit-rotor.js` + آزمون دودی Node خارج از مخزن (ساعت مجازی/DOM در `/tmp`): شبیه‌سازی یک دور ۲۰ ثانیه‌ای با ۱۵ ثانیه همراهی، ۳ ثانیه قطع و ۲ ثانیه همراهی مجدد → نسبت ۸۵٪ مطابق انتظار. نکتهٔ اجرا: چون ریشهٔ مخزن `package.json` با `type: module` دارد، فایل بازی در آزمون به‌صورت هم‌بایت با پسوند `.cjs` در `/tmp` بارگذاری شد (در مرورگر اسکریپت کلاسیک است و این نکته اثری ندارد).
