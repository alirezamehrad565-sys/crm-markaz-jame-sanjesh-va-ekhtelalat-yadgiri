-- 0146 — موتور محاسبهٔ نتایج بازی‌ها (R1-V3) — ستون‌های فقط-افزودنی روی game_sessions
-- results_json: خروجی موتور نتایج (جدا از summary_json تا لایهٔ محاسبه‌شدهٔ فعلی دست‌نخورده بماند)
-- results_version: نسخهٔ RESULTS_ENGINE_VERSION هنگام تولید
-- session_group_id / activity_index: گروه اجرای چندفعالیتی تبلت و ترتیب فعالیت (۰ مبنا)؛ برای جلسات تک‌فعالیتی null — سازگاری کامل
-- هیچ DELETE و هیچ ستون تازه‌ای روی game_attempts و game_packages — طبق بند ۶ سند RESULTS-ENGINE-DESIGN و قانون ۷ RULES.md
ALTER TABLE game_sessions ADD COLUMN results_json TEXT;
ALTER TABLE game_sessions ADD COLUMN results_version TEXT;
ALTER TABLE game_sessions ADD COLUMN session_group_id TEXT;
ALTER TABLE game_sessions ADD COLUMN activity_index INTEGER;
CREATE INDEX IF NOT EXISTS idx_game_sessions_group ON game_sessions(session_group_id);
