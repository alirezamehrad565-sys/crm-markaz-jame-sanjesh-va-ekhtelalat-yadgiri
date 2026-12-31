-- 0166 — پیوند ارسال بازی به هدف درمانی و نوبت (طراحی D-4 «ارسال بازی به دانش‌آموز») — فقط-افزودنی
-- دو ستون صفر-تخریب روی game_sessions: درمانگر هنگام ساخت لینک نشست می‌تواند هدف درختی (game_goals.id)
-- و نوبت مرتبط (appointments.id) را ضمیمه کند؛ نشست‌های کهن هر دو ستون تهی می‌مانند و هیچ بک‌فلی لازم نیست.
-- بدون REFERENCES: بی‌اعتنایی به ردیف هدف/نوبت نباید صدور لینک را بشکند (الگوی ستون‌های افزودنی 0146/0162).
ALTER TABLE game_sessions ADD COLUMN goal_id TEXT;
ALTER TABLE game_sessions ADD COLUMN appointment_id TEXT;
