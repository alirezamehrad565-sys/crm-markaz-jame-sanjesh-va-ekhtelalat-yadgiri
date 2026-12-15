-- ─────────────────────────────────────────────────────────────────────────────
-- مسابقهٔ طراحی دوم اپ «دفتر درمانگر» — حکم طرح ب «پل دو‌حبیط» (verdict.fa.md)
-- مهاجرت‌های 0166 تا 0171 روی همان D1 مرکز — پیشوند fam_ (لینک ارجاعی خانواده) و cp_ (کنترل مرکزی)
-- الگوی توکن عیناً از game_links (مهاجرت 0162): jti.secret + token_hash = sha256
-- اجرا: کپی به migrations/ با شماره‌های همین ترتیب، سپس runner معمول مرکز
-- ─────────────────────────────────────────────────────────────────────────────

-- 0166_fam_links.sql — لینک‌های ارجاعی درمانگر به خانواده
CREATE TABLE IF NOT EXISTS fam_links (
  id          TEXT PRIMARY KEY,
  staff_id    TEXT NOT NULL,
  kind        TEXT NOT NULL CHECK (kind IN ('form','questionnaire','exercise_package','game')),
  payload_json TEXT,                 -- تعریف قابل‌سرو (فرم/پکیج تمرین/پیکربندی بازی) — هرگز دادهٔ بالینی
  jti         TEXT NOT NULL UNIQUE,
  token_hash  TEXT NOT NULL,         -- sha256(jti.secret) — secret فقط همین‌جا به‌صورت هش می‌نشیند
  expires_at  TEXT NOT NULL,
  max_opens   INTEGER NOT NULL DEFAULT 20,
  opens       INTEGER NOT NULL DEFAULT 0,
  status      TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','revoked','expired','completed')),
  created_at  TEXT NOT NULL
);

-- 0167_fam_submissions.sql — پاسخ خانواده (تا برداشت درمانگر)
CREATE TABLE IF NOT EXISTS fam_submissions (
  id          TEXT PRIMARY KEY,
  link_id     TEXT NOT NULL REFERENCES fam_links(id),
  kind        TEXT NOT NULL,
  payload_json TEXT NOT NULL,        -- پاسخ فرم/نتیجهٔ بازی — بعد از export به دستگاه، purge می‌شود
  created_at  TEXT NOT NULL,
  exported_at TEXT,
  purged_at   TEXT
);

-- 0168_cp_releases.sql — نسخه‌های اپ اندروید
CREATE TABLE IF NOT EXISTS cp_releases (
  id            TEXT PRIMARY KEY,
  version_code  INTEGER NOT NULL UNIQUE,
  version_name  TEXT NOT NULL,
  channel       TEXT NOT NULL CHECK (channel IN ('internal','beta','stable')),
  apk_r2_key    TEXT NOT NULL,       -- کلید آبجکت در bucket R2 «therapist-platform»
  sha256        TEXT NOT NULL,
  notes_fa      TEXT,
  rollout_percent INTEGER NOT NULL DEFAULT 0 CHECK (rollout_percent BETWEEN 0 AND 100),
  created_at    TEXT NOT NULL,
  published_at  TEXT
);

-- 0169_cp_devices.sql — نصب‌های شناخته‌شده
CREATE TABLE IF NOT EXISTS cp_devices (
  device_id        TEXT PRIMARY KEY,
  label_fa         TEXT,
  model            TEXT,
  os_version       TEXT,
  last_version_code INTEGER,
  first_seen       TEXT NOT NULL,
  last_seen        TEXT NOT NULL,
  status           TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','retired'))
);

-- 0170_cp_flags.sql — پرچم‌های ازراه‌دور
CREATE TABLE IF NOT EXISTS cp_flags (
  key        TEXT PRIMARY KEY,
  value_json TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

-- 0171_cp_checkins.sql + ایندکس‌ها + سیاست نگهداری
CREATE TABLE IF NOT EXISTS cp_checkins (
  device_id    TEXT NOT NULL REFERENCES cp_devices(device_id),
  version_code INTEGER NOT NULL,
  seen_at      TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_fam_links_staff ON fam_links(staff_id, created_at);
CREATE INDEX IF NOT EXISTS idx_fam_links_expiry ON fam_links(status, expires_at);
CREATE INDEX IF NOT EXISTS idx_fam_submissions_link ON fam_submissions(link_id, created_at);
CREATE INDEX IF NOT EXISTS idx_fam_submissions_pending ON fam_submissions(exported_at) WHERE exported_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_cp_checkins_device ON cp_checkins(device_id, seen_at);

-- سیاست purge (کرون Worker هر شب): پاسخ خانوادهٔ export‌شده بعد از ۹۰ روز پاک می‌شود
-- DELETE FROM fam_submissions WHERE exported_at IS NOT NULL
--   AND julianday('now') - julianday(exported_at) > 90;
-- لینک‌های منقضی: status → 'expired' و payload_json نال می‌شود (محتوا نه، فقط ردیف شمارشی می‌ماند)

-- ─────────────────────────────────────────────────────────────────────────────
-- الحاقیهٔ ۰۱۷۲ — صفحهٔ انتشار (OFFLINE-FIRST-ARCHITECTURE.fa.md): کمپین تبلیغ اپ درمانگر
-- ─────────────────────────────────────────────────────────────────────────────

-- 0172_cp_campaigns.sql — کمپین/تبلیغ داخل اپ (تنها کانال پیام بیرونی، با کلید خاموش‌کردن)
CREATE TABLE IF NOT EXISTS cp_campaigns (
  id           TEXT PRIMARY KEY,
  title_fa     TEXT NOT NULL,
  body_fa      TEXT NOT NULL,
  audience     TEXT NOT NULL DEFAULT 'all',   -- all | below_version:<code>
  active_from  TEXT NOT NULL,
  active_until TEXT NOT NULL,
  enabled      INTEGER NOT NULL DEFAULT 1,
  created_at   TEXT NOT NULL
);

-- شمارش نسخه‌های دانلودی/نصب‌شده:
-- adoption هر نسخه = COUNT(cp_devices) با last_version_code مشخص (از چک‌این‌های cp_checkins)؛
-- شمارش «دانلود» خام از لاگ دسترسی R2 bucket خوانده می‌شود — جدول تازه لازم نیست.
