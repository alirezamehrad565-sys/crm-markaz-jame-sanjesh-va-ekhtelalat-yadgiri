-- 0101 — ۱.۲۵.۵۱ — نقد سه‌گانه بازی‌ها: بازنشستگی بسته «رد پای دزد» (trail1)
-- نقد سه‌گانه (سختی/آموزش/کارکرد — docs/research/cognitive-games-critique.md) «رد پای دزد»
-- را نگذراند: سقف سختی ۷ گره در برابر TMT واقعی ۲۵ گره، آمیختن عدد/حرف فقط در دو مرحله
-- آخر، پنجره ۱۸–۲۰ ثانیه‌ای که انتظار می‌سازد؛ آموزش ماندگار و بار شناختی کافی ندارد.
-- قرارداد بازنشستگی: UPDATE بدون DELETE و بدون REPLACE ناقص — تاریخچه جلسه‌های گذشته و
-- پاسخ‌های ثبت‌شده دست‌نخورده می‌ماند؛ فقط تجویز تازه نمی‌گیرد (فیلتر status='published').
-- نوع 'trail' در کد از رجیستری حذف شده و gameKindOf('trail') به گونوگو برمی‌گردد؛
-- ردیف‌های تاریخی game_packages با kind='trail' در DB می‌مانند (CHECK دیتابیس سالم است).

UPDATE game_packages
SET status = 'retired',
    updated_at = datetime('now')
WHERE id = 'trail1'
  AND status <> 'retired';
