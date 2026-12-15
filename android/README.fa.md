# دفتر درمانگر — اپ نیتیو اندروید (شاخهٔ `android`)

**اپ مستقل شخصی «دفتر درمانگر»** (حکم کارفرما ۱۴۰۵/۹/۲۴): با یک فرم ثبت‌نام فعال می‌شود و بعد از آن تقویم نوبت‌ها، مدیریت مراجعین، بانک تمرین، مسیر تشخیص بالینی و وکسلر را شخصی استفاده می‌کند — آفلاین‌اول، داده فقط روی دستگاه، فارسی/جلالی/RTL، بدون وابستگی به سرور برای استفادهٔ عادی.

این پروژه روی شاخهٔ `android` (از `therapist-app` → `main` @ v1.۲۹.۲) ساخته شده و منطق هستهٔ آن **پورت هم‌ارز** ماژول‌های مرکز است — نه بازنویسی آزاد.

## وضعیت فعلی (مرحلهٔ ۱ و ۲ از ROADMAP)

| قطعه | وضعیت | منبع پورت |
|---|---|---|
| تقویم جلالی (تبدیل، طول ماه، روز هفته، ارقام فارسی) | ✅ پورت + تست | `src/core/shared/time.ts` |
| موتور نوبت (تعارض، شبکهٔ اسلات ۱۵د، ۱۵–۲۴۰د، پنجرهٔ تهران) | ✅ پورت + تست | `conflict-engine/engine.ts`، `time.ts` |
| مغز اسلات (پیشنهاد اولین جای خالی) | ✅ پورت (الگوی طرح جِ مسابقه) | — |
| بانک تمرین (مدل، فیلتر، صفحه‌بندی، سید نمونه) | ✅ پورت + تست | `exercise-bank/types.ts`، `pure.ts` |
| مسیر تشخیص بالینی (۱۰ مجموعه‌قاعده، وزن‌ها، هم‌رأیی، آستانه‌ها) | ✅ پورت + تست | `clinical-engine/rules.ts`، `infer.ts` |
| وکسلر (نرم‌ها، گیت جانشین‌ها، شاخص‌ها، GAI، باندها) | ✅ پورت + تست | `wechsler-engine/engine.js` + `wisc-norms.json` |
| Room نسخهٔ ۲ (ثبت‌نام صاحب اپ / مراجع / نوبت / تمرین) + گیت ثبت‌نام | ✅ | حکم کارفرما — اپ مستقل |
| UI Compose پنج‌تبی RTL (امروز/تقویم/مراجعین/تمرین‌ها/ارزیابی) | ✅ نسخهٔ کارکردی اولیه | فهرست ادغام مسابقهٔ طراحی |
| یادآورها و بله، صندوق خروجی، کپی هفته، پل مرکز | ⏳ مراحل ۳–۶ | `ROADMAP.fa.md` |

## ساخت

- **Android Studio** (ساده‌ترین راه): پوشهٔ `android/` را باز کنید؛ wrapper را خودش می‌سازد. Gradle 8.9 / AGP 8.5.2 / Kotlin 2.0.21 / JDK 17 / minSdk 26.
- **خط فرمان:** `gradle -p android testDebugUnitTest assembleDebug`
- **CI:** push روی شاخهٔ `android` → workflow `android-build.yml` تست‌ها و APK debug را می‌سازد و آرتیفکت می‌گذارد.

تست‌های هسته (۵ فایل) روی همان جدول نرم واقعی مرکز (`app/src/test/resources/norms/wisc-norms.json`) و منطق فرم ثبت‌نام اجرا می‌شوند و سناریوهای مرجع موتور بالینی (A/B/F سند سناریوهای مرکز) را پوشش می‌دهند.

## فونت وزیرمتن

فونت مرکز `woff2` است و اندروید مستقیم نمی‌پذیرد؛ TTF وزیرمتن (مجوز OFL) را در `android/app/src/main/res/font/` بگذارید و در `ui/Theme.kt` به `Typography` معرفی کنید. تا آن موقع فونت سیستم با RTL کامل استفاده می‌شود.

## قراردادها

- **پورت هم‌ارز:** تغییر منطق دامنه فقط با تست هم‌ارز مرکز (این قانون از AGENTS.md مخزن گرفته شده).
- **قانون ۳ (حفر):** هر شمارندهٔ UI به فهرست واقعی پشت عدد می‌رود.
- **قانون ۴ (رایگان):** هیچ مسیر پرداخت/صورت‌حساب — مرکز دولتی و خدماتش رایگان.
- **بدون دادهٔ فیک مراجع:** بانک تمرین نمونه سید می‌شود؛ مراجع را خود درمانگر بعد از ثبت‌نام تعریف می‌کند — دیتابیس شخصی فقط یک فرم ثبت‌نام می‌گیرد.
- تک‌درمانگر: `staffId = "therapist-local"` — مالکیت با دستگاه است؛ همگام‌سازی مرکز فقط در مرحلهٔ ۶.

## ساختار

```
android/
  app/src/main/java/ir/sdt144/center/therapist/
    core/     Jalali.kt · Wechsler.kt · Clinical.kt · ClinicalRules.kt · Exercise.kt · Schedule.kt · Owner.kt
    data/     Db.kt (Room نسخهٔ ۲) · Seed.kt
    ui/       AppNav · RegistrationScreen (گیت ثبت‌نام) · Today · Calendar · Students · Exercises · Assessment · Theme
    App.kt · MainActivity.kt
  app/src/main/assets/   norms/wisc-norms.json · battery/*.json · seeds/exercises.json
  app/src/test/          JalaliTest · WechslerTest · ClinicalTest · CorePortsTest · OwnerTest
.github/workflows/android-build.yml
```
