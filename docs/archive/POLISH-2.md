# POLISH-2 — مرحله دوم: تکمیل چهارگانه دسکتاپ (فازهای D و E) + انتشار تولیدی ابر

منشأ: `docs/rust/server-cloud-update-design.md` (کامیت 29859d1) — طراحی چهارگانه دسکتاپ.
فازهای A/B/C تا v1.27.23 روی شاخه rust پیاده شده‌اند (نشانگر دو-لایه، اتصال ابری B1/A1 با
secure_store و cf_deploy و deploy_plan، ویزارد سه‌گامی پنل سلامت). این فهرست فقط بازمانده‌هاست —
همان انضباط تختِ تک‌تیکِ POLISH مرحله اول.

- [x] فاز D-۱ — پلاگین updater در پوسته: `tauri-plugin-updater` در Cargo.toml + ثبت در lib.rs + مجوز capabilities + کلید عمومی minisign از متغیر ساخت
- [x] فاز D-۲ — `scripts/make-latest-json.mjs`: ساخت latest.json از نسخه + نصاب ریلیز + امضای minisign در CI (راز MINISIGN_SECRET_KEY — کلید خصوصی نزد کارفرما)
- [x] فاز D-۳ — کانال دستی همیشه‌موجود: دکمه «بررسی نسخه تازه» در کارت «سرور محلی» پنل سلامت → مقایسه با ریلیز Latest گیت‌هاب → نمایش یادداشت‌ها → «دانلود نصاب از مرورگر» (هیچ دانلودی تک‌مسیر نیست — درس ریسک ۴)
- [x] فاز D-۴ — پین‌های desktop-check: هیچ مسیری از کد ارتقا به dataDir ندارد + رشته‌های updater/بررسی نسخه در سورس + مُهر سلامت `lastHealthyVersion` در install-manifest
- [x] فاز D-۵ — snapshot پشتیبان quick_check پیش از هر ارتقا + ردیف audit ارتقا (بدون هیچ توکن)
- [x] فاز E-۱ — ورک‌فلو `sync-main-to-rust.yml`: workflow_run پس از CI سبز main → checkout rust + merge main → تعارض؟ PR برچسب «تعارض» + توقف امن → بامپ پچ خودکار → گیت‌ها (tsc + vitest + build + باندل ورکر) → build ویندوز + امضا + latest.json → ریلیز draft با یادداشت خودکار → PR به rust (هرگز push مستقیم؛ publish فقط دستی کارفرما)
- [x] فاز E-۲ — پورت `cf-deploy.yml` از main به rust (دیپلوی تولیدی خط rust: بکاپ D1 → مایگریشن → wrangler deploy → دروازه سلامت ×۳ + رولبک خودکار)
- [x] مأموریت I — dispatch دیپلوی تولیدی workers.dev از CI + وارسی سلامت + وارسی مسیر `#/case-event-types` در باندل سرو‌شده + ثبت فرمان بازگشت (رولبک خودکار ورک‌فلو + بازگشت دستی ریلیز ورکر)
- [x] M1 — یادداشت بسته‌شدن: پاک‌سازی دولایه نشانه‌های AI (سورس + باندل رندرشده) = گیت همیشگی «زبان کاربر» (ui-voice-check: ۷۸ فایل، ۲۹۲۰۶ رشته، یافته قرمز صفر) — با شواهد مرحله اول بسته است

قواعد ثابت مرحله دوم: هر قلم = گیت تازه در desktop-check یا vitest؛ هیچ pushی مستقیم از پل به rust؛
publish ریلیز فقط دستی کارفرما؛ توکن‌ها فقط در Credential Manager / رازهای گیت‌هاب، هرگز در لاگ.
