-- 0147 — پل نتیجهٔ بازی‌های arcade (سند ARCADE-BRIDGE-DESIGN بند ۳) — فقط-افزودنی
-- arcade_bridge_tokens: توکن پل کوتاه‌عمر (۱۲۰ دقیقه) برای آیتم‌های arcade در نشست چندفعالیتی؛ هش SHA-256 توکن کلید است
-- arcade_results: نتیجهٔ هر دور arcade با UNIQUE(group_id, game_slug) — آخرین‌نویس برنده؛ بدون دست‌زدن به game_sessions/game_attempts
CREATE TABLE IF NOT EXISTS arcade_bridge_tokens (
  token_hash TEXT PRIMARY KEY,
  group_id TEXT NOT NULL,
  child_id TEXT NOT NULL REFERENCES students(id),
  game_slug TEXT NOT NULL,
  activity_index INTEGER NOT NULL,
  issued_by TEXT NOT NULL REFERENCES staff(id),
  expires_at TEXT NOT NULL, revoked_at TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS arcade_results (
  id TEXT PRIMARY KEY,
  group_id TEXT NOT NULL,
  child_id TEXT NOT NULL REFERENCES students(id),
  game_slug TEXT NOT NULL,
  activity_index INTEGER,
  end_state TEXT NOT NULL CHECK (end_state IN ('completed','abandoned')),
  duration_ms INTEGER, score_raw INTEGER, age_years INTEGER,
  metrics_json TEXT NOT NULL, metrics_version TEXT NOT NULL DEFAULT '1',
  updated_at TEXT NOT NULL, created_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE (group_id, game_slug)
);
CREATE INDEX IF NOT EXISTS idx_arcade_results_child ON arcade_results(child_id, created_at);
