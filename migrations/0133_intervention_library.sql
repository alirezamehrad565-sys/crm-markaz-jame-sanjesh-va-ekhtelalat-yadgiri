-- 0133 — ستون فقرات کتابخانهٔ مداخلات (فاز ۱ رودمپ — مایگریشن ۴)
-- زمینه: کتابخانه از دلِ محتوا متولد می‌شود، نه از کد (فاز ۰: پوشهٔ library-drafts)؛ این مایگریشن
-- فقط ساختار می‌سازد — چهار جدول با CREATE فقط و بدون هیچ UPDATE/INSERT تا رول‌بک امن باشد و
-- نصب تازه و پروداکشن موجود یکسان بمانند.
-- تصمیم‌های ثبت‌شده:
--   · مدخل (entry) صفحهٔ مرجع شش‌بخشیِ یک هدف کاتالوگ است؛ محتوای کار در sections_json با کلیدهای
--     what/when/assess/how/progress/family (همان قالب شش‌بخشی پوشهٔ library-drafts).
--   · نسخه‌ها تغییرناپذیرند (INSERT-only — سرویس هرگز UPDATE روی intervention_versions نمی‌زند)؛
--     انتشار = snapshot کامل عنوان/محتوا/ارجاع‌ها/پیوند مهارت‌ها در لحظهٔ انتشار.
--   · گیت «بدون ارجاع منتشر نمی‌شود» در سرویس اعمال می‌شود (دروازهٔ G2)؛ جدول فقط ساختار را نگه می‌دارد.
--   · داوری: داور ≠ مؤلف (گیت سرویس) — گردش draft → in_review → published؛ رد شدن به draft برمی‌گردد.
--   · «قفل نسخه»: مدخل منتشرشده با status='published' و version=published_version ویرایش نمی‌شود؛
--     ویرایش بعدی فقط با بازکردن نسخهٔ تازه (supersede) — نسخهٔ قبلی منتشرشده می‌ماند و خوانا است.
--   · بازخورد میدان خوراک نسخهٔ بعد است؛ ستون student_id عمداً نیست (قاعدهٔ برش رودمپ: هیچ چیز
--     ساخته نمی‌شود مگر پروندهٔ واقعیِ فعال به آن نیاز اثبات‌شده داشته باشد — پیوند جلسه در فاز ۲ می‌آید).
CREATE TABLE IF NOT EXISTS intervention_entries (
  id                TEXT PRIMARY KEY,
  key               TEXT NOT NULL UNIQUE,              -- شناسهٔ پایدار برای پیوند از کارت‌ها (فاز ۲: entry_key)
  title             TEXT NOT NULL,
  target_key        TEXT NOT NULL,                     -- کلید هدف کاتالوگ (clinical-engine/targets) — اعتبار در سرویس
  sections_json     TEXT NOT NULL DEFAULT '{}',        -- JSON شش‌بخشی: what/when/assess/how/progress/family
  references_json   TEXT NOT NULL DEFAULT '[]',        -- JSON آرایهٔ ارجاع‌ها — بدون حداقل یکی، انتشار ممنوع
  status            TEXT NOT NULL DEFAULT 'draft'
                    CHECK (status IN ('draft', 'in_review', 'published', 'archived')),
  version           INTEGER NOT NULL DEFAULT 1,        -- شمارهٔ نسخهٔ جاری (پیش‌نویس جاری)
  published_version INTEGER,                           -- آخرین نسخهٔ منتشرشده (NULL = هرگز منتشر نشده)
  review_decision   TEXT CHECK (review_decision IN ('approved', 'rejected')),
  review_note       TEXT,
  reviewed_by       TEXT,
  submitted_at      TEXT,
  reviewed_at       TEXT,
  created_by        TEXT NOT NULL,
  updated_by        TEXT,
  created_at        TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at        TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_intervention_entries_status ON intervention_entries(status, updated_at);
CREATE INDEX IF NOT EXISTS idx_intervention_entries_target ON intervention_entries(target_key);

CREATE TABLE IF NOT EXISTS intervention_versions (
  id              TEXT PRIMARY KEY,
  entry_id        TEXT NOT NULL REFERENCES intervention_entries(id),
  version         INTEGER NOT NULL,
  title           TEXT NOT NULL,
  sections_json   TEXT NOT NULL,
  references_json TEXT NOT NULL,
  skill_keys_json TEXT NOT NULL DEFAULT '[]',          -- snapshot پیوند مهارت در لحظهٔ انتشار
  published_by    TEXT NOT NULL,
  reviewed_by     TEXT,
  published_at    TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE (entry_id, version)
);
CREATE INDEX IF NOT EXISTS idx_intervention_versions_entry ON intervention_versions(entry_id, version);

CREATE TABLE IF NOT EXISTS intervention_entry_skills (
  entry_id  TEXT NOT NULL REFERENCES intervention_entries(id),
  skill_key TEXT NOT NULL,                              -- برگ درخت اسکیل v2 (allSkillKeys) — اعتبار در سرویس
  PRIMARY KEY (entry_id, skill_key)
);
CREATE INDEX IF NOT EXISTS idx_intervention_skills_key ON intervention_entry_skills(skill_key);

CREATE TABLE IF NOT EXISTS intervention_feedback (
  id          TEXT PRIMARY KEY,
  entry_id    TEXT NOT NULL REFERENCES intervention_entries(id),
  version     INTEGER,                                  -- نسخهٔ استفاده‌شده در میدان (اختیاری)
  staff_id    TEXT NOT NULL,
  kind        TEXT NOT NULL CHECK (kind IN ('helpful', 'problem', 'suggestion')),
  body        TEXT NOT NULL,
  status      TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'resolved')),
  resolution  TEXT,
  created_at  TEXT NOT NULL DEFAULT (datetime('now')),
  resolved_at TEXT
);
CREATE INDEX IF NOT EXISTS idx_intervention_feedback_entry ON intervention_feedback(entry_id, status);
