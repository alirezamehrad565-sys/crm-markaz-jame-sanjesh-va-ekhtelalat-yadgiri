# تست اپ «دفتر درمانگر» — راهنمای اجرا

## اجرای واقعی در سندباکس (انجام شد — ۱۴۰۵/۹/۲۴)

کل پشتهٔ ساخت داخل سندباکس بوت‌استرپ شد و هر دو گیت واقعی سبز شدند:

| گیت | فرمان | نتیجه |
|---|---|---|
| تست JVM | `gradle :app:testDebugUnitTest` | **۷۶ تست، صفر شکست** |
| ساخت APK | `gradle :app:assembleDebug` | **app-debug.apk — ۹/۹MB** |

## ابزار (همه در `tools/` سندباکس — برون‌کرده از مخزن)

- **Gradle 8.7** → `tools/gradle-8.7` (بدون wrapper در مخزن؛ نسخه هم‌قرانداد AGP 8.5.2)
- **Android SDK 34** → `tools/android-sdk` (platform-tools + platform;android-34 + build-tools;34.0.0 + لایسنس‌ها)
- **Temurin JDK 17 کامل** → `tools/jdk-17-home` — سیستم فقط JRE-headless دارد و `jlink` لازم javac اندروید نبود؛ نصب کامل JDK الزامی بود
- **آینهٔ Maven**: `maven.aliyun.com/repository/public` — مرکال/پورتال پلاگین به IP سندباکس 429 می‌دهند. پلاگین‌ها هم با `resolutionStrategy.eachPlugin` به آرتیفکت اصلی مپ شدند چون markerها فقط روی plugins.gradle.org هستند. این تغییر در `settings.gradle.kts` **محلی است و کامیت نمی‌شود** — CI با تنظیم اصلی کار می‌کند.

## نکات اجرا

```bash
export JAVA_HOME=/home/z/my-project/tools/jdk-17-home
export ANDROID_HOME=/home/z/my-project/tools/android-sdk
export GRADLE_USER_HOME=/home/z/my-project/tools/gradle-home
cd android && gradle :app:testDebugUnitTest   # یا assembleDebug
```

- حافظه: سندباکس ۳GB رم دارد → `-Dorg.gradle.jvmargs=-Xmx1536m -Dkotlin.daemon.jvmargs=-Xmx1024m`
- **امولاتور ممکن نیست** (بدون KVM) — تست ابزاری روی دستگاه واقعی به موج دمو موکول است.

## باگ‌هایی که همین اجرای واقعی بیرون کشید (هر دو گیت قبلاً فقط «روی کاغذ» سبز بودند)

1. `Clinical.kt` — نام لامبای filter در لامبای map استفاده شده بود (`$tool` بیرون از دامنه)
2. `CalendarScreen.kt` — `todayYmd` تعریف‌نشده → `Jalali.tehranTodayYmd()`
3. `GamesScreen.kt` + `AssessmentScreen.kt` — import گمشدهٔ `core.Exercises`
4. `GamesScreen.kt` — بلوک آمار بازی قبل از تعریف `pickedStudent` درج شده بود (ارجاع جلوتر)
5. `ExercisesScreen.kt` — مپر `ExerciseEntity → Exercises.ExerciseRecord` هرگز نوشته نشده بود
6. `StudentsScreen.kt` + `Jalali.kt` — `ageFromJalali` صدازده می‌شد ولی وجود نداشت؛ حالا خالص + ۴ تست (قرض روز با طول ماه جلالی)
7. `WechslerTest.kt` — نام تابع با `..` (غیرمجاز JVM) و انتظارهای ناسازگار با جدول نُرم واقعی (band سن ۷ سال = sq-7؛ خام ۱۱ در sq-8 = نمرهٔ ۸)
8. `Wechsler.kt` — دکودر JSON برای فیلدهای رشته‌ای جدول واقعی (`"<.1"`) نرم شد (`isLenient` + `percentile: String?`)
9. `DigitsTest.kt` — خود تست دوباره‌پارس اشتباه داشت؛ قرارداد درست ثبت شد (faToEn یکتا، غیرارقام دست‌نخورده)
10. `Jalali.ageFromJalali` — تولد در آینده اکنون صفر برمی‌گرداند

## بعد از این موج

- APK در `/home/z/my-project/download/therapist-app-v0.1.0-debug.apk` قابل نصب روی گوشی واقعی است (install از فایل، نسخهٔ debug)
- گیت CI مخزن هم همان دو تسک را اجرا می‌کند؛ اکنون از سندباکس سبز بودن‌شان مستقیم اثبات شده است

## موج کتابخانه (۱۴۰۵/۹/۲۴ — مسابقهٔ طراحی دوم)

- **۹۵ تست JVM، صفر شکست** (۱۹ تازه: Protocol 3، Library 6، ContentExchange 6، Backup 4)
- Room v5→v6 با مهاجرت واقعی — روی دادهٔ واقعیِ همین دستگاه هم اجرا شد (بیلد موفق پس از مهاجرت = اعتبارسنجی طرح جدول‌ها)
- همان روش ابزار سندباکس بالای سند؛ سندباکس در میانهٔ موج بازیابی شد و بوت‌استرپ با `scripts/android-toolchain.sh` (نسخهٔ دوم، شامل Temurin) چند دقیقه‌ای برگشت — کش `tools/gradle-home` همهٔ وابستگی‌ها را حفظ کرد و دانلود Maven لازم نشد
- APK نسخهٔ ۰٫۲٫۰: `therapist-app-v0.2.0-library.apk` (۱۰٫۱MB) — چرخهٔ کامل کتابخانه/انتشار/دریافت/بازخورد + پشتیبان‌گیری

## موج ۵ — داشبورد + نقد اسکرین‌شات‌محور (۱۴۰۵/۹/۲۵)

- **۱۰۸ تست JVM، صفر شکست** (۹ تازهٔ Dashboard شامل رگرسیون locale + ۴ تست اسکرین‌شات Roborazzi)
- اسکرین‌شات: `gradle :app:recordRoborazziDebug` با متغیرهای محیطی سندباکس (`ROBOLECTRIC_DEPS`، اختیاری `ROBORAZZI_RECORD`) — در CI بدون این envها بی‌اثر و ایمن
- android-all-instrumented (151MB) فقط یک‌بار از آینهٔ aliyun به `tools/robolectric-deps` دانلود شد؛ حالت `robolectric.offline` محیط‌محور است
- APK نسخهٔ ۰٫۳٫۰: `therapist-app-v0.3.0-dashboard.apk` (۱۰٫۲MB) — versionCode ۳
- شواهد بصری موج ۵: `docs/android-platform/shots/w5-{today,students,calendar,library}.png`

## موج ۶ — اعتبارسنجی پورت WebView (۱۴۰۵/۹/۲۵)

- تست JVM قبلی (۱۰۸) با حذف معماری Compose/Room حذف شد؛ جای تست: **اجرای واقعی موتور روی کرومیوم ۱۴۳** (`scripts/w6-shots-final.py` در سندباکس) + هارنس Node (`w6-node-harness.mjs`) + engine-smoke مخزن
- جریان آزمون: بوت (۱۶۳ مهاجرت + سید) → ورود واقعی → ناوبری SPA → داشبورد/نوبت/حضور/مراجعین
- APK نسخهٔ ۰٫۴٫۰: `center-app-v0.4.0-webview-site.apk` — یک فایل Kotlin؛ تست نصب روی دستگاه واقعی گام بعد است

## موج ۶-۲ — آزمون پایداری cold-start (۱۴۰۵/۹/۲۵)
- جریان کامل UI روی کرومیوم ۱۴۳: راه‌اندازی → ورود مدیر از فرم سایت → بستن ویزار (demo_locked:2) → خروج → ورود واقعی درمانگر از فرم → reload خود کلاینت با بازیابی سشن+دیتابیس → داشبورد درمانگر با داده (۲۲ اشارهٔ جلسه، تایم‌لاین «همین حالا»، «هفتهٔ من» ۷ جلسه) ✓
- cold-start: صفحهٔ کاملاً تازهٔ همان ذخیره → مستقیم داشبورد درمانگر با همان داده ✓ (اثبات بازکردن دوبارهٔ اپ روی گوشی)
- ذخیرهٔ DB نزدیک‌فوری (۳۰ms) — سطر نشست در reload از دست نمی‌رود
- APK نسخهٔ ۰٫۴٫۱ (versionCode 5) با همین دارایی‌ها ساخته و محتوایش تأیید شد

## موج ۷ — آزمون بازی‌ها و جامعهٔ درمانگران (۱۴۰۵/۹/۲۵)
- نگاشت دایرکتوری→index.html: iframe واقعی `/arcade/baby-animal-fa/?embed=1` → رندر کامل «جفت‌یابی بچه‌جانوران» (۲۴ گره تعاملی) ✓؛ `/play/sd/` → «باشگاه ذهن» کامل ✓
- دیدگاه `#/games` مدیر: دکمه‌های «بازکردن همه»/«شروع باشگاه» فعال ✓
- جامعه: POST /api/staff با کد ملی نامعتبر → 400 (چک‌سام کار می‌کند)؛ با کد ملی معتبر → 201؛ خروج → ورود UI درمانگر جدید → داشبورد با داده ✓
- APK نسخهٔ ۰٫۴٫۲ (versionCode 6) — حاوی اصلاح Kotlin بازی‌ها
