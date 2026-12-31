-- 0167 — آموزش مجازی: حالت برگزاری نوبت (حضوری/مجازی) + پیوند بستهٔ تمرین به جلسه (۱.۳۰.۲۱ — مسابقهٔ طراحی، طرح A + کلید دادهٔ B)
-- فقط-افزودنی: ردیف‌های کهن همه «in_person» می‌گیرند و هیچ بک‌فلی لازم نیست.
-- عمداً از session_type (مهاجرت 0046) جداست: آن ستون «نوع/مسیر جلسه» است و معنای محل برگزاری را نمی‌رساند.
-- appointment_id روی exercise_batches پیوند نرم است (الگوی ستون‌های افزودنی 0166) — نشست‌های کهن تهی می‌مانند.
ALTER TABLE appointments ADD COLUMN delivery_mode TEXT NOT NULL DEFAULT 'in_person';
CREATE INDEX IF NOT EXISTS idx_appointments_delivery_mode ON appointments(delivery_mode, start_at);
ALTER TABLE exercise_batches ADD COLUMN appointment_id TEXT;
CREATE INDEX IF NOT EXISTS idx_exercise_batches_appointment ON exercise_batches(appointment_id);
