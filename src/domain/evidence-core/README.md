# ماژول هسته شواهد (evidence-core) — اتم شواهد، یکسان‌سازی معنایی و هم‌گرایی منابع

## مالکیت داده
| جدول | مالکیت |
|---|---|
| `evidence_atoms` / `evidence_links` / `case_analysis_runs` / `clinician_decisions` | مایگریشن `0169_evidence_core.sql`؛ این ماژول فقط تابع pure است و مستقیماً DB نمی‌خواند |

## قواعد معماری
- **برگ (leaf)**: هیچ `@domain/*` در این ماژول import نمی‌شود — همه تایپ‌ها و نگاشت‌ها لوکال‌اند (گیت `arch-domain-edges` یال ورودی به دامنه دیگر را نمی‌پذیرد).
- **بدون endpoint و بدون DB**: هیچ مسیر HTTP و هیچ کوئری از این ماژول سرو نمی‌شود؛ همه‌چیز تابع pure و بدون harness تست‌پذیر است.
- **مرز تشخیص**: این ماژول «شواهد خام» را نرمال و جمع می‌کند (polarity/strength/هم‌گرایی/تعارض)؛ هیچ برچسب تشخیصی نمی‌سازد و بازی‌ها به هیچ استنتاج این لایه راه ندارند. `wechsler-engine` کاملاً جدا می‌ماند.
- مصرف‌کننده (ساب‌اینت بعدی) با `buildAtom` اتم می‌سازد، با `markConflicts` تعارض‌ها را علامت می‌زند و با `agreementOf`/`conflictExplanationFa` متن فارسی هم‌گرایی می‌گیرد؛ ذخیره‌سازی در `evidence_atoms`/`evidence_links` و پیوند به `case_analysis_runs` بیرون از این ماژول انجام می‌شود.

## مفاهیم
- **polarity**: `support` (باند danger/warn) / `against` (باند ok) / `sparse` (بدون باند) / `conflict` (خروجی `markConflicts`).
- **diagnosticAllowed**: `true` = داده بالینی قابل شمارش در جمع‌بندی؛ `false` = سرنخ (مثل نشانه شرح‌حال) که سطح را بالا نمی‌برد ولی در دلیل متن می‌آید.
- **source**: نگاشت کلید ابزار به منبع (`family`/`teacher`/`test`/`probe`/`clinician`/`other`) — کپی از `SOURCE_BY_TOOL` و کلیدهای `RULES` (بدون ایمپورت).
- **informantRole**: فقط از ستون واقعی `informant_role` رویداد می‌آید؛ هرگز از audience ابزار حدس زده نمی‌شود (ابزار معلم با `informant_role` تهی → `unknown`).
- **canonicalKey**: یکسان‌ساز معنایی — فعلاً نقشه SNAP↔ODD (`CANONICAL_ODD_ITEMS`: s19–s26 و oA1–oA8 → odd.a1–odd.a8) با تضمین یک‌به‌یک.
- **dependencyGroupId**: گروه وابستگی؛ `dependencyGroupOf(targetKey, informantId)` قطعی است و `ODD_PATTERN_GROUP = 'dg:odd.pattern'` الگوی مقابله‌گری را یکجا گروه می‌کند.

## API (توابع — بدون HTTP)
| تابع | توضیح |
|---|---|
| `atomIdOf(studentId, seed, eventId)` | شناسه قطعی `atom_` + ۱۲ رقم hex (FNV-1a + djb2 روی `studentId|targetKey|ruleKey|eventId|itemIds`) |
| `informantRoleOf(event)` | نگاشت رشته واقعی informant_role به `AtomInformantRole` (ناشناخته → `unknown`) |
| `sourceOf(toolKey)` | نگاشت کلید ابزار به `AtomSource` (v۱ و v۲ با یک قاعده؛ ناشناخته → `other`) |
| `buildAtom(event, seed, ctx)` | ساخت `EvidenceAtom` — polarity از band، strength پیش‌فرض (danger→medium، warn/ok→low)، diagnosticAllowed پیش‌فرض true |
| `markConflicts(atoms)` | canonicalKey (یا dependencyGroupId) یکسان + support/against از منابع متفاوت → polarity هر دو `conflict`؛ کپی برمی‌گرداند و ورودی را تغییر نمی‌دهد |
| `linksOf(atom)` | پیوند `event` همیشه + `target`/`criterion` در صورت وجود کلید |
| `canonicalKeyOf(itemRef)` | کلید یکسان‌شده یا null |
| `dependencyGroupOf(targetKey, informantId)` | رشته گروه قطعی `dg:…` |
| `agreementOf(targetKey, targetTitle, atoms)` | `TargetAgreement` با سطح زیاد/متوسط/کم، state هم‌گرا/تنها/واگرا و `reasonFa` فارسی کامل؛ بدون اتم موافق → null |
| `conflictExplanationFa(atoms)` | یک جمله توضیح تعارض برای اتم‌های `conflict`؛ بدون تعارض → null |

## قواعد سطح هم‌گرایی (agreementOf)
- زیاد: ≥۳ منبع موافق، یا ۲ منبع موافق بدون هیچ مخالف‌داده.
- متوسط: ۲ منبع موافق با مخالف‌داده، یا ۱ موافق + ≥۱ سرنخ.
- کم: بقیه (تک‌منبع بدون سرنخ).
- state: هم‌گرا (≥۲ منبع موافق)، تنها (۱ منبع)، واگرا (موافق + مخالف‌داده بدون هم‌گرایی).
- اتم‌های `conflict` دیگر در شمارش support/against نمی‌آیند — تعارض با `conflictExplanationFa` جدا روایت می‌شود.

## فایل‌ها
- `types.ts` — قرارداد پین‌شده (تایپ‌ها و برچسب‌های فارسی)
- `atoms.ts` — شناسه/نقش/منبع/ساخت اتم/تعارض/پیوند
- `canonical.ts` — نقشه یکسان‌ساز SNAP↔ODD + گروه وابستگی
- `coherence.ts` — هم‌گرایی منابع و جمله تعارض
- `index.ts` — بشکه
- `__tests__/core.test.ts` — تست‌های pure (بدون DB و بدون harness)
