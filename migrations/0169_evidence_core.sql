-- 0169 — هسته شواهد: اتم‌های شواهد، پیوند اتم، اجرای تحلیل پرونده و تصمیم متخصص
-- فقط-افزایشی: چهار جدول تازه + ایندکس؛ هیچ جدول یا ستون موجودی تغییر نمی‌کند.
--   evidence_atoms — کوچک‌ترین واحد شواهد (یک نتیجه از یک رویداد ابزار) با polarity/strength و
--   diagnostic_allowed برای تفکیک «داده بالینی» از «سرنخ»؛ item_ids_json و raw_values_json نسخه‌پذیرند؛
--   شناسه اتم قطعی است و ردیف به‌ازای هر اجرا تکرار می‌شود — کلید اصلی مرکبی (id, run_id).
--   evidence_links — پیوند اتم به target/criterion/event/item با کلید مرکب (atom_id, run_id, kind, ref_key).
--   case_analysis_runs — خروجی تجمیعی تحلیل (output_json) با input_hash برای کش/جایگزینی نسخه‌ها.
--   clinician_decisions — تصمیم ثبت‌شده متخصص روی هر اجرا؛ بدون هیچ استنتاج خودکار.
-- قرارداد هسته شواهد در src/domain/evidence-core (ماژول برگ — توابع pure بدون DB).
-- Idempotent — همه اشیاء با IF NOT EXISTS؛ اجرای دوباره امن و بی‌اثر است (گیت اجرای دوم check:d1).

CREATE TABLE IF NOT EXISTS evidence_atoms (
  id TEXT NOT NULL,
  student_id TEXT NOT NULL,
  run_id TEXT NOT NULL,
  target_key TEXT,
  rule_key TEXT,
  canonical_key TEXT,
  dependency_group_id TEXT,
  event_id TEXT NOT NULL,
  tool_key TEXT NOT NULL,
  informant_id TEXT,
  informant_role TEXT,
  polarity TEXT NOT NULL,
  strength TEXT NOT NULL,
  diagnostic_allowed INTEGER NOT NULL DEFAULT 1,
  source TEXT NOT NULL,
  occurred_at TEXT NOT NULL,
  item_ids_json TEXT NOT NULL DEFAULT '[]',
  raw_values_json TEXT NOT NULL DEFAULT '{}',
  summary_fa TEXT NOT NULL,
  created_at TEXT NOT NULL,
  PRIMARY KEY (id, run_id)
);
CREATE INDEX IF NOT EXISTS idx_atoms_student_run ON evidence_atoms(student_id, run_id);
CREATE INDEX IF NOT EXISTS idx_atoms_canonical ON evidence_atoms(student_id, canonical_key);

CREATE TABLE IF NOT EXISTS evidence_links (
  atom_id TEXT NOT NULL,
  run_id TEXT NOT NULL,
  kind TEXT NOT NULL,
  ref_key TEXT NOT NULL,
  PRIMARY KEY (atom_id, run_id, kind, ref_key)
);

CREATE TABLE IF NOT EXISTS case_analysis_runs (
  id TEXT PRIMARY KEY,
  student_id TEXT NOT NULL,
  input_hash TEXT NOT NULL,
  engine_version TEXT NOT NULL,
  output_json TEXT NOT NULL,
  atom_count INTEGER NOT NULL DEFAULT 0,
  superseded INTEGER NOT NULL DEFAULT 0,
  created_by TEXT,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_runs_student ON case_analysis_runs(student_id, created_at DESC);

CREATE TABLE IF NOT EXISTS clinician_decisions (
  id TEXT PRIMARY KEY,
  student_id TEXT NOT NULL,
  run_id TEXT,
  decision_key TEXT NOT NULL,
  action TEXT NOT NULL,
  note_fa TEXT,
  created_by TEXT NOT NULL,
  created_by_name TEXT,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_decisions_student_key ON clinician_decisions(student_id, decision_key, created_at DESC);
