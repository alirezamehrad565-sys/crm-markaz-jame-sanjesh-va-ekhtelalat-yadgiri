# طرح ب — «پل دو‌حبیط»

مداخله‌گر: طراح platform · شعار: «دادهٔ بالینی در Room، تعامل در D1، باینری در R2»

## ۱) فلسفهٔ داده

دو حبیط با مسئولیت متمایز:
- **حبیط محلی (Room) = مرجع اقتدارِ دادهٔ بالینی.** پرونده، نوبت، وکسلر، پاسخ‌های تشخیصی — همه روی دستگاه. سرور هرگز کپی بالینی نگه نمی‌دارد.
- **حبیط سرور (D1 مرکز + R2) = واسطهٔ تعامل.** فقط چهار چیز: توکن لینک‌های ارجاعی، پاسخ‌های خانواده (تا برداشت)، نسخه‌های اپ + چک‌این دستگاه‌ها (CP)، و feature flags.

همگام‌سازی = الگوی Outbox/Inbox یک‌طرفه؛ اپ هیچ‌وقت روی اینترنت «قفل» نمی‌شود.

## ۲) اسکیمای محلی (Room v۲ — مهاجرت 1→2)

جدول‌های فاز ۱ به‌علاوه:

```sql
-- ماژول‌ها
forms(id PK, title, kind, version, schema_json, scoring_json, family_fillable, source, active, updated_at)
form_responses(id PK, form_id, student_id, source, answers_json, score_json, link_id, started_at, completed_at)
games(key PK, title, config_schema_json, active, source, updated_at)
game_sessions(id PK, game_key, student_id, config_json, metrics_json, score, link_id, started_at, ended_at)

-- ارجاع
referral_links(local_id PK, server_id, kind, payload_json, url, status, opens, completed_at, expires_at, created_at)
family_submissions(server_id PK, local_link_id, kind, payload_json, received_at, reviewed, imported_id)

-- همگام‌سازی و CP
outbox(id AUTOINCREMENT PK, kind, payload_json, created_at, sent_at, attempts, last_error)
app_settings(key PK, value)   -- device_id، server_base، therapist_pin_hash، flags_cache، last_checkin
```

قاعده: هر چیز که باید «از دستگاه بیرون برود» اول در `outbox` ثبت می‌شود؛ هر چیز که «از سرور می‌آید» در جدول خودش با شناسهٔ سرور ذخیره می‌شود. اپ با ورود کاربر (و هر ۱۵ دقیقه در جلو) یک flush می‌زند؛ شکست → تلاش دوباره با backoff — بدون گم‌شدن داده.

## ۳) اسکیمای سرور (مهاجرت‌های 0166–0171 روی همان D1 مرکز)

با پیشوند `fam_` و `cp_` تا با جدول‌های مرکز شفاف جدا بمانند و از الگوی `game_links` (مهاجرت 0162) پیروی کنند:

```sql
-- 0166_fam_links.sql
CREATE TABLE fam_links (
  id TEXT PRIMARY KEY, staff_id TEXT NOT NULL,
  kind TEXT NOT NULL,                 -- form | questionnaire | exercise_package | game
  payload_json TEXT,                  -- تعریفِ قابل‌سرو (فرم/پکیج/پیکربندی بازی) — نه دادهٔ بالینی
  jti TEXT NOT NULL UNIQUE,
  token_hash TEXT NOT NULL,           -- sha256(jti.secret) — عین الگوی game_links مرکز
  expires_at TEXT NOT NULL, max_opens INTEGER NOT NULL DEFAULT 20,
  opens INTEGER NOT NULL DEFAULT 0, status TEXT NOT NULL DEFAULT 'active',
  created_at TEXT NOT NULL
);
-- 0167_fam_submissions.sql
CREATE TABLE fam_submissions (
  id TEXT PRIMARY KEY, link_id TEXT NOT NULL REFERENCES fam_links(id),
  kind TEXT NOT NULL, payload_json TEXT NOT NULL,
  created_at TEXT NOT NULL, exported_at TEXT, purged_at TEXT
);
-- 0168_cp_releases.sql
CREATE TABLE cp_releases (
  id TEXT PRIMARY KEY, version_code INTEGER NOT NULL UNIQUE, version_name TEXT NOT NULL,
  channel TEXT NOT NULL,              -- internal | beta | stable
  apk_r2_key TEXT NOT NULL, sha256 TEXT NOT NULL,
  notes_fa TEXT, rollout_percent INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL, published_at TEXT
);
-- 0169_cp_devices.sql
CREATE TABLE cp_devices (
  device_id TEXT PRIMARY KEY, label_fa TEXT, model TEXT, os_version TEXT,
  last_version_code INTEGER, first_seen TEXT NOT NULL, last_seen TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'active'
);
-- 0170_cp_flags.sql
CREATE TABLE cp_flags (key TEXT PRIMARY KEY, value_json TEXT NOT NULL, updated_at TEXT NOT NULL);
-- 0171: ایندکس‌ها + جدول لاگ cp_checkins(device_id, version_code, seen_at) + job پاک‌سازی
```

R2: bucket `therapist-platform` — مسیر `apk/<version_code>/<name>.apk` برای باینری‌ها (نه در ردیف DB).

## ۴) مدل ماژول‌ها

- **فرم/پرسشنامه:** تعریف JSON نسخه‌دار — هم‌اسکیمای ابزارهای باتری مرکز (`key/title/fields/bands/subscopes` + پرچم `familyFillable`). سید از `assets/battery/*.json`؛ درمانگر می‌تواند کپی محلی بسازد. نمره‌دهی پرسشنامه با `scoring_json` (باند/آستانه) سمت اپ انجام می‌شود.
- **بازی تعاملی:** `games` = رجیستری کلیدها + `config_schema_json`؛ `game_sessions` = metrics خام + score. نام کلیدها و metric‌ها با موتور تحلیل بازی مرکز هم‌قرارداد می‌ماند (headline_fa/status_kind) تا نتیجهٔ بازی خانواده در همان قالب به مرکز قابل‌گزارش باشد.

## ۵) لینک ارجاعی + CP مرکزی

- **ساخت لینک:** اپ POST `/fam/links` (احراز کارفرمای درمانگر) → سرور jti+secret می‌سازد، token_hash ذخیره می‌کند، URL کوتاه `f.<domain>/l/<jti>#<secret>` می‌دهد و آن را یک‌بار در پاسخ برمی‌گرداند. secret فقط در hash ذخیره می‌شود — سرور خودش لینک را نمی‌تواند بازکند.
- **سرو خانواده:** GET صفحهٔ PWA سبک؛ POST `/fam/l/:jti/submit` با rate-limit و محدودیت `max_opens`/انقضا. هر باز شدن یک counter می‌زند → درمانگر در تب ارجاع‌ها «حفر» دارد: ساخته‌شده / باز‌شده / تحویل‌شده.
- **برداشت پاسخ:** اپ از `fam_submissions` poll می‌کند (یا نوتیف بله از پاسخ تازه) → import به `family_submissions` محلی → مهر `exported_at` روی سرور → **purge خودکار بعد از ۹۰ روز** (migr 0171 + cron Worker).
- **CP مرکزی:** پنل جدید در همان SPA مرکز با نقش manager: فهرست releases + آپلود APK به R2 + رول‌اوت درصدی به‌تفکیک کانال + فهرست دستگاه‌ها با نسخهٔ نصب‌شده (از `cp_checkins`) + ویرایش flags. اپ هنگام شروع POST `/cp/checkin` می‌زند (device_id + version) و آخرین flags و «نسخهٔ مجاز کانال خودش» را می‌گیرد — اگر نسخهٔ نصب‌شده زیر حداقلِ کانال باشد، بنر ارتقای داخل‌اپ.

## ۶) نقاط ضعف صادقانه

1. یک Worker و دو مهاجرت تازه → سطح تماس سرور بیشتر از جزیره؛ نیاز به پایش ساده دارد.
2. پاسخ خانواده به‌صورت موقت روی سرور می‌نشیند — با retention ۹۰ روزه و purge اتومات کنترل می‌شود ولی صفر نیست.
3. poll از سمت اپ یعنی تحویل لحظه‌ای نیست (مگر با نوتیف بله در مرحلهٔ ۴).
4. D1 و APK در دست Cloudflare است — وابستگی زیرساختی همان مرکز، نه کمتر و نه بیشتر.
