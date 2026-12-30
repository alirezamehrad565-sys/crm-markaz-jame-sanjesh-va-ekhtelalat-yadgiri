-- 0171 — جهت سنجه و خط هدف مسیر مداخله (دور ۴ — بستن حلقه‌های مداخله، تصمیم T9 رودمپ)
-- فقط-افزودنی: هر پنج ستون nullable یا دارای default تا دادهٔ قدیمی بی‌صدا بازنویسی نشود؛
-- جهت پیش‌فرض «بیشتر بهتر» (higher_better) عین رفتار مؤثر پیشین پراپ‌ها و تزریق خودکار بازی‌ها است
-- و source در پراپ‌های دستی درمانگر تهی می‌ماند؛ فقط تزریق پس‌زمینه‌ای بازی مبدأ منحصربه‌فرد می‌گیرد.
ALTER TABLE pathway_probes ADD COLUMN direction TEXT DEFAULT 'higher_better';
ALTER TABLE pathway_probes ADD COLUMN source TEXT;
ALTER TABLE intervention_paths ADD COLUMN target_metric TEXT;
ALTER TABLE intervention_paths ADD COLUMN target_direction TEXT DEFAULT 'higher_better';
ALTER TABLE intervention_paths ADD COLUMN target_value REAL;
