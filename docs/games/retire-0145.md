# موج ۰ — ممیزی retire نسخه‌های قدیمی بانک بازی‌ها (0145)

تاریخ ممیزی: ۲۰۲۶-۱۲-۰۴ · شاخه: `chore/retire-old-packages` · مایگریشن: `0145_retire_old_packages.sql` · مولد قطعی: `scripts/make-retire-0145.mjs` · گیت طلایی: `src/__tests__/retire-0145-golden.test.ts`

## ۱) روش ممیزی

عکس کامل ردیف‌های `game_packages` تولیدی (Cloudflare D1، دیتابیس `center-system-db`) با:

```bash
npx wrangler d1 execute center-system-db --remote --json \
  --command "SELECT id, version, status, title_fa, substr(updated_at,1,10) AS upd FROM game_packages ORDER BY id, version"
```

شماره‌گذاری طبق بند ۷ `RULES.md`: بیشینهٔ دفتر مایگریشن ریموت در لحظهٔ ممیزی `0144_schulte_bank.sql` بود؛ پس مایگریشن بعدی دقیقاً `0145` است (شکاف `0139..0143` رزروشدهٔ نشست‌های گمشدهٔ سندباکس و موج کپی گو/نوگو-فلانکر است و پُرکردن آن ممنوع — `docs/MIGRATIONS.md`).

## ۲) جدول keep/retire — عکس واقعی D1 (۱۰ ردیف، ردیف دیگری وجود ندارد)

| بسته (id) | kind جاری رجیستری | نسخه | وضعیت قبل | آخرین به‌روزرسانی | تصمیم | دلیل |
|---|---|---|---|---|---|---|
| `attention2` | gonogo (گو/نوگو) | 1.2.0 | published | 2026-11-06 | **نگه‌داشتن** | تنها نسخهٔ منتشر فعلی گو/نوگو؛ جاافتاده با هیچ نسخهٔ تازه‌ای ندارد. نگاشت بسته→kind: سند نقد `docs/research/cognitive-games-critique.md` («گو/نوگو (attention2)») و e2e (`accuracy_gonogo`) |
| `flanker1` | flanker (گلهٔ فریبکار) | 1.0.0 | published | 2026-11-07 | **نگه‌داشتن** | تنها نسخهٔ منتشر فعلی فلانکر |
| `numline1` | numline (جادهٔ عددها) | 1.0.0 | published | 2026-11-07 | **نگه‌داشتن** | تنها نسخهٔ منتشر فعلی خط اعداد |
| `schulte1` | schulte | 1.0.0 | published | 2026-12-03 | **نگه‌داشتن** | نسخهٔ منتشر فعلی بانک 0144 (مولد `make-schulte-seed-sql`) |
| `schulte2` | schulte | 1.0.0 | published | 2026-12-03 | **نگه‌داشتن** | نسخهٔ منتشر فعلی بانک 0144 |
| `simon1` | simon (هم‌صداها) | 1.0.0 | published | 2026-11-10 | **نگه‌داشتن** | تنها نسخهٔ منتشر فعلی سیمون |
| `stroop1` | stroop (حقه‌باز رنگ‌ها) | 1.0.0 | published | 2026-11-07 | **قطع** | جاافتاده با 1.1.0 — سخت‌سازی میدانی ۱.۲۵.۵۱ (`make-stroop-seed-sql` نسخهٔ 1.1.0 را تولید می‌کند)؛ دو نسخهٔ منتشر موازی برای یک بازی مجاز نیست |
| `stroop1` | stroop | 1.1.0 | published | 2026-11-10 | **نگه‌داشتن** | نسخهٔ منتشر فعلی استروپ؛ بعد از 0145 تنها نسخهٔ منتشر آن است |
| `swarm1` | scan (حملهٔ جاسوس‌ها) | 1.0.0 | published | 2026-11-07 | **نگه‌داشتن** | تنها نسخهٔ منتشر جست‌وجوی صحنه؛ نگاشت بسته→kind: مولد `make-scan-seed-sql` (`package_id: 'swarm1'`) |
| `trail1` | (حذف‌شده از رجیستری) | 1.0.0 | retired | 2026-11-10 | قبلاً بازنشسته | بازهٔ `0101_trail_retire_m271.sql` — بدون تغییر |

## ۳) بانک‌های بی‌بستهٔ فعلی (بدون ردیف در D1 — خارج از دامنهٔ 0145)

`nback`، `corsi`، `span` هنوز بستهٔ منتشری در D1 ندارند (بانک مولد n-back در موج ۱ باقی‌مانده و بانک‌های بعدی با شمارهٔ تازه از coordinator می‌آیند)؛ `gonogo`/`flanker` هم پورت پژوهشی موج ۲ را با نسخهٔ تازه می‌گیرند. اینها با retire 0145 کاری ندارند.

## ۴) قرارداد retire (بند ۷ RULES.md — در مولد و گیت طلایی پین شده)

- فقط `UPDATE game_packages SET status='retired'` — هیچ DELETE، هیچ REPLACE ناقص، هیچ ALTER.
- هدف دقیق: `stroop1@1.0.0` با شرط سه‌بندی `id + version + status='published'` — اجرای دوباره بی‌اثر است.
- تاریخچهٔ جلسه‌ها و پاسخ‌های ثبت‌شده دست‌نخورده می‌ماند؛ تجویزهای قفل‌برنسخهٔ موجود باز می‌مانند و فقط تجویز تازه بسته می‌شود (فیلتر وضعیت در مسیر تجویز — الگوی §۱۳ retire قبلی 0101).
- گیت طلایی هم‌بایتی: خروجی مولد ↔ فایل مایگریشن، به‌علاوه اجرای واقعی مایگریشن روی SQLite درون‌حافظه‌ای با عکس ۱۰ ردیفی (قطع هدف، سالم‌ماندن ۸ ردیف نگه‌داشتن و trail1، اثر صفر اجرای دوباره).

## ۵) راه اندازه‌سازی

1. ادغام شاخه به main با گیت‌های کامل (typecheck · vitest کامل · qa:games · smoke · check:migrations-doc · check:d1 · check:migrations-manifest).
2. بامپ نسخه → پوش → CI (`cf-deploy.yml`) خودش پشتیبان‌گیری D1، اعمال مایگریشن ریموت، انتشار و health را انجام می‌دهد.
3. کنترل پس از انتشار: `SELECT id,version,status FROM game_packages WHERE id='stroop1'` — انتظار: فقط `1.1.0 published` و `1.0.0 retired`.
