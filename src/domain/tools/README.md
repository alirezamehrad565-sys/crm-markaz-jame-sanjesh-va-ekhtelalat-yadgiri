# ماژول ابزارها (tools) — کاتالوگ ابزار سنجش + تحلیل‌گر pure پروب v۲

## مالکیت داده
| جدول | مالکیت |
|---|---|
| — | این ماژول هیچ جدولی مالک نیست — فقط کانفیگ، تایپ و تحلیل‌گر pure است |

## قواعد معماری
- **برگ (leaf)**: هیچ `@domain/*` در این ماژول import نمی‌شود — صفر وابستگی به سایر دامنه‌ها (گیت `arch-domain-edges` یال‌های ورودی را نمی‌پذیرد).
- یال‌های خروجیِ مصوب (دفتر §۱۱ سند rust و گیت arch): `clinical-engine→tools` (فقط-خواندنی — هنجارها و رجیستری) و `case-events→tools` (اجرایی — تحلیل‌گر پروب v۲).
- **بدون endpoint**: هیچ مسیر HTTP از این ماژول سرو نمی‌شود؛ همه‌چیز تابع pure است و از سرویس‌های مجاز خوانده می‌شود.

## قرارداد ویرایش کانفیگ
`probe-norms.config.ts` تنها فایل قابل‌ویرایش اعداد است — «تغییر یک عدد در این فایل مستقیم تحلیل پروب v۲ را عوض می‌کند.» متخصص همان‌جا باند (۸۵/۶۵)، جدول‌های پایه‌ای، آستانه دقت/شبه‌واژه/درک، سهم الگوی خطا و نسبت خطر legacy را ویرایش می‌کند.
- بلوک `legacyV1` قرارداد «تغییر آگاهانه» دارد: تست برابری با مقادیر ملاکی نسخه ۱ (`tools-norms.test.ts`) قرمز می‌شود اگر کسی بی‌اجازه عددی دست بزند — چون `infer.ts`، `basis.ts` و `engine.js` هنوز با همین اعداد کار می‌کنند.
- نسخه ۱ (`ce-probe-*-v1`) در رجیستری با lifecycle `legacy_readonly` ثبت است: فقط فراداده و cutoffs، بدون تحلیل‌گر — فراخواننده بر پایه lifecycle شاخه می‌زند.

## ToolDefinition (قرارداد ابزار)
`{ key, familyKey, version, lane: 'clinical_evidence' | 'intervention_monitoring', lifecycle: 'active' | 'legacy_readonly' | 'archived', titleFa, normTag: 'estimated_internal' | 'adapted_standard' | 'none', ageWarnMonths?, cutoffs, canonicalKeys?, analyze? }`

## ToolAnalysisOutput (خروجی تحلیل)
`{ dataStatus: 'complete' | 'partial_draft' | 'out_of_range', score, band: {label, color: ok|warn|danger} | null, answered, total, maxScore, subscaleScores[], flags[], interpretation[], chips[], normFa, limitationFa }`
- `normFa` همیشه «انتظار پایه X: حدود Y … (تخمین داخلی مرکز)» و `limitationFa` همیشه یادآور «تخمین داخلی قابل‌ویرایش؛ رتبه رسمی کشوری نیست» است.
- ورودی فارسی‌رقم (۱۲۳ یا 123) با نرمال‌ساز داخلی `toNumber` پذیرفته می‌شود؛ payload هم شکل تخت و هم شکل `{ value, label }` (PayloadEntry رویداد پرونده) را می‌پذیرد.

## API (توابع — بدون HTTP)
| تابع | توضیح |
|---|---|
| `PROBE_NORM_CONFIG` | کانفیگ هنجار — `legacyV1` + `v2` (تنها منبع اعداد) |
| `TOOL_REGISTRY` | Record کلید ابزار → `ToolDefinition` (سه کلید v۲ فعال + سه کلید v۱ legacy_readonly) |
| `toolOf(key)` | تعریف ابزار یا `undefined` |
| `analyzeToolEvent(key, payload)` | تحلیل pure رویداد ابزار — ابزار بدون تحلیل‌گر → `null` |
| `analyzeProbeReadV2 / analyzeProbeWriteV2 / analyzeProbeCalcV2` | تحلیل‌گرهای پروب v۲ (خواندن/نوشتن/حساب) |
| aliasهای legacy: `WCPM_NORM_50TH`, `ALPHA_15S_NORM`, `DIGITS_2MIN_NORM`, `PROBE_DANGER_RATIO` | همان مقادیر v۱ برای سازگاری واردکننده‌های فعلی (`instruments.ts`, `infer.ts`, `basis.ts`, `engine.js`) |

## کلیدهای ورودی کاننیکال (canonicalKeys)
- خواندن v۲: `grade, text_id, words_total, errors, pseudo_correct, comprehension, dominant_error, condition`
- نوشتن v۲: `grade, dict_words_total, dict_words_correct, err_phonetic, err_homophone, err_visual_motor, err_rule, quality, transcription_15s`
- حساب v۲: `grade, number_sense, calc_correct_2min, number_line_score, word_problem`

## فایل‌ها
- `types.ts` — قرارداد ToolDefinition/ToolAnalysisOutput
- `probe-norms.config.ts` — کانفیگ هنجار (تنها فایل ویرایش اعداد)
- `probe-v2.ts` — تحلیل‌گرهای pure خواندن/نوشتن/حساب v۲
- `registry.ts` — رجیستری ابزارها + `toolOf`/`analyzeToolEvent`
- `index.ts` — بشکه + aliasهای legacy
- `__tests__/` — تست باند ۸۵/۶۵، تفسیرهای شرطی، فارسی‌رقم، خارج از محدوده، پایه اول
