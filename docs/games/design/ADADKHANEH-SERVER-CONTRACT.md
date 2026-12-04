# قرارداد سرور و نمایش بازی «عددخانه» (2048-fa) روی پل نتیجهٔ arcade

نسخهٔ سند: ۱٫۰ · تاریخ: ۲۰۲۶-۱۲-۰۵ · مالک: عامل طراحی سرور/قرارداد (موج طراحی، عامل ۱-ب) · وضعیت: قرارداد قطعی برای پیاده‌سازی
مکمل: ARCADE-BRIDGE-DESIGN.md (قرارداد الزام‌آور بندهای ۰ تا ۶) · بازی مبنا: «ترمز» زنده در نسخهٔ 1.27.130 (CHANGELOG.md:12)
قاعدهٔ تغییرناپذیر: هر سنجهٔ تازه فقط کلید افزوده؛ هرگز تغییر معنای کلید موجود.

## ۱) وضعیت امروز سرور — نقشهٔ دقیق

سرور و نمایش امروز کاملاً stop-signal-specific است؛ این‌ها لبه‌هایی است که این چرخه لمس می‌کند:

- schema بارنامه — `src/domain/games/routes.ts:122-158`: `ArcadeResultMetricsSchema` با نه کلید ترمز (ssrt_ms، ssrt_valid، stop_rate، go_count، stop_count، final_ssd_ms، median_go_rt_ms، stars، passed)، `ArcadeCompletedMetricKeys` در ۱۳۴-۱۳۷، و `ArcadeResultReportSchema` در ۱۳۹-۱۵۸: کلیدهای پوشه‌ای (schema_version: z.literal(1)، game_slug رشتهٔ آزاد ۱-۶۴، level_index ۱-۱۶ nullable، end_state enum، score_raw ۰-۳ nullable، age_years ۳-۱۵ nullable، duration_ms ۰-۳٬۶۰۰٬۰۰۰) با `metrics: ArcadeResultMetricsSchema.partial()` و یک superRefine که فقط برای end_state «completed»، level_index و همهٔ کلیدهای ArcadeCompletedMetricKeys را اجباری می‌کند.
- endpoint — `routes.ts:565-573`: `POST /api/arcade/:token/results` با `ArcadeResultReportSchema.parse` و فراخوانی `service.arcadeResultReport`؛ خطاها از `publicError` (routes.ts:576-591) و پیام‌های فارسی از `faZodIssueMessage` (routes.ts:168-193 — پیام‌های custom عیناً پاس می‌شوند؛ پیام‌های دامنه‌ای too_big/too_small برای کلیدهای بدون نگاشت، متن پیش‌فرض zod را می‌دهند).
- سرویس — `src/domain/games/service.ts`: صدور توکن پل در شاخهٔ arcade `createSessionGroup` (۱۸۶۹-۱۸۹۳: درج arcade_bridge_tokens با هش SHA-256 و افزودن bridge/ai به url)؛ خواندن نتیجه در `sessionGroupResults` (۲۰۱۳-۲۰۳۴: SELECT از arcade_results با (group_id, ref) و برگرداندن در فیلد `result`)؛ ابطال توکن‌ها در `revokeSessionGroup` (۲۰۷۱-۲۱۰۲)؛ گزارش نتیجه در `arcadeResultReport` (۲۱۰۴-۲۱۴۷)؛ خواندن پروفایل در `arcadeResultsOfChild` (۲۱۴۹-۲۱۵۸: SELECT بدون شرط اسلاگ).
- types — `src/domain/games/types.ts`: `SESSION_ARCADE_GAMES` شامل `{ slug: '2048-fa', titleFa: 'عددخانه' }` (۳۴۷-۳۵۸، سطر ۳۵۷)؛ `ArcadeResultReportPayload` با metrics نه‌کلیدی ترمز (۴۱۵-۴۳۴)؛ `ArcadeResultRow` (۴۳۶-۴۵۰: metrics_json رشته، metrics_version رشته)؛ `SessionGroupResultItem.result` (۴۱۲).
- ذخیره‌سازی — `migrations/0147_arcade_results.sql:14-26`: arcade_results با UNIQUE(group_id, game_slug) و metrics_json TEXT و metrics_version DEFAULT '1'؛ ثبت در MIGRATIONS.md سطر ۱۹۷.
- نمایش خلاصهٔ جلسه — `public/assets/js/views/session-mode.js`: `arcadeMetricsOf` (۵۴۶-۵۵۶)، `arcadeResultLineOf` (۵۵۸-۵۶۹: abandoned بازی-ناخنژاد در ۵۶۰؛ قطعه‌های ترمز در ۵۶۵-۵۶۷)، محل رندر در ۱۱۹۰-۱۲۰۱ («فعالیت مستقل» + خط نتیجه یا «بدون ثبت نتیجه — فقط اجرا»)، export در ۱۳۰۲، fallback '2048-fa' در ۴۸-۵۸.
- نمایش پروفایل — `public/assets/js/views/student-profile.js`: `arcadeGameTitleOf` (۹۵-۱۰۲)، `arcadeMetricsOfRow` (۱۰۴-۱۱۳)، `arcadeDateFa` (۱۱۵-۱۱۹)، `arcadeRowLineFa` (۱۲۱-۱۲۹: تاریخ + عنوان + قطعه‌های ترمز؛ بدون ستاره)، `arcadeSectionOf` (۱۳۱-۱۴۱). این توابع export نیستند و هیچ آزمون رفتاری arcade در front-student-profile-logic.test.ts نیست.
- ثبت بازی — `public/assets/js/rehacom.js:291-303`: ARCADE_GAMES شامل 2048-fa با titleFa «عددخانه»، گروه numeric، سنین ۸-۱۵؛ ردیف پیشنهاد closing در ۳۱۶.
- خودِ بازی — `public/arcade/2048-fa/js/shell.js:4`: `LEVEL_GOALS = [64, 128, 256, 512, 1024, 2048]` (شش مرحله)؛ هنوز هیچ ارجاعی به ArcadeBridge در public/arcade/2048-fa نیست (grep خالی) — اتصال پل کار عامل ۱-الف/توسعه است.
- مالکیت پل — `public/assets/arcade/bridge/arcade-bridge.js`: duration_ms را پل می‌سازد (۱۷۷-۱۸۸، ۳۶۷) و شاخهٔ abandoned را پل می‌فرستد (۳۲۶-۳۵۰: مشتق از lastPayload یا بدنهٔ حداقلی با score_raw null و metrics {}) — هر دو بازی-ناخنژاد.

نتیجهٔ وضعیت امروز: توکن ۲۰۴۸ امروز صادر می‌شود (SESSION_ARCADE_GAMES) اما schema هر completed را با کلیدهای ترمز اجباری می‌بندد؛ گزارش completed عددخانه امروز 400 می‌خورد. این چرخه فقط schema، دو لبهٔ نمایش و نوع payload را باز می‌کند؛ سرویس و مایگریشن دست‌نخورده می‌مانند.

## ۲) طرح schema تک‌بازی — رأی: گزینهٔ ب (schema تخت + superRefine به‌ازای بازی)

دلیل رأی (در برابر discriminatedUnion روی game_slug):
۱. مرجع درستیِ اسلاگ، سرویس است نه schema (service.ts:2115-2117)؛ schema امروز عمداً game_slug را رشتهٔ آزاد می‌گیرد و دو آزمون موجود به عبور schema برای اسلاگ ناشناخته وابسته‌اند — آزمون انقضا با اسلاگ memory-match-fa منتظر 409 سرویس است (arcade-bridge-server.test.ts:177-195) و آزمون ناهم‌خوانی با اسلاگ vigilance-fa منتظر 400 پیام «هم‌خوان» از سرویس (۱۹۷-۲۰۹)؛ discriminatedUnion هر دو را پیش از سرویس با خطای union می‌شکند.
۲. قواعد مشترک (schema_version، age_years، duration_ms، دامنهٔ پایهٔ سنجه‌ها) یک‌جا می‌ماند و هر بازی فقط یک بلوک superRefine می‌گیرد؛ افزودن بازی بعدی = یک شاخهٔ تازه و چند کلید افزوده، بدون تغییر معنای کلید موجود.
۳. آلودگی متقابل کلیدها از قبل ناممکن است: z.object پیش‌فرض non-strict است و کلید ناشناختهٔ metrics در parse حذف می‌شود؛ پس بارنامهٔ ۲۰۴۸ با کلید ssrt_ms هرگز به DB نمی‌رسد.
۴. اثر جانبی پذیرفته‌شده و مُستند: برای اسلاگ ناشناخته، الزام «completed با سنجه‌های کامل» از schema به چک اسلاگ سرویس جابه‌جا می‌شود؛ نتیجهٔ نهایی همچنان 400 VALIDATION_ERROR است و هیچ آزمون موجود این ترکیب (completed با metrics ناقص + اسلاگ ناشناخته) را نمی‌پوشاند.

### کد نهایی zod (کامل و جای‌گذاری‌شده در routes.ts:122-158)

```ts
const ArcadeResultMetricsSchema = z.object({
  // ترمز (stop-signal-fa) — بند ۲ سند پل؛ معنا و دامنهٔ هیچ کلیدی عوض نمی‌شود
  ssrt_ms: z.number().int().nullable(),
  ssrt_valid: z.union([z.literal(0), z.literal(1)]),
  stop_rate: z.number().min(0).max(1),
  go_count: z.number().int().min(0),
  stop_count: z.number().int().min(0),
  final_ssd_ms: z.number().int().min(50).max(1000),
  median_go_rt_ms: z.number().int().nullable(),
  // مشترک با همان معنای موجود
  stars: z.number().int().min(0).max(3),
  passed: z.union([z.literal(0), z.literal(1)]),
  // عددخانه (2048-fa) — فقط کلیدهای افزودهٔ تازه
  best_tile: z.number().int().min(4).max(2048),
  moves_count: z.number().int().min(1).max(100_000)
});

const ArcadeCompletedMetricKeys = [
  'ssrt_ms', 'ssrt_valid', 'stop_rate', 'go_count', 'stop_count',
  'final_ssd_ms', 'median_go_rt_ms', 'stars', 'passed'
] as const;

const ArcadeAdadkhanehCompletedMetricKeys = ['best_tile', 'moves_count', 'stars', 'passed'] as const;

export const ArcadeResultReportSchema = z.object({
  schema_version: z.literal(1),
  game_slug: z.string().trim().min(1).max(64),
  level_index: z.number().int().min(1).max(16).nullable(),
  end_state: z.enum(['completed', 'abandoned']),
  score_raw: z.number().int().min(0).max(3_000_000).nullable(),
  age_years: z.number().int().min(3).max(15).nullable(),
  duration_ms: z.number().int().min(0).max(3_600_000),
  metrics: ArcadeResultMetricsSchema.partial()
}).superRefine((v, ctx) => {
  if (v.game_slug === 'stop-signal-fa') {
    if (v.score_raw !== null && v.score_raw > 3) {
      ctx.addIssue({ code: 'custom', message: 'امتیاز خام ترمز ستارهٔ ۰ تا ۳ است', path: ['score_raw'] });
    }
    if (v.end_state !== 'completed') return;
    if (v.level_index === null) {
      ctx.addIssue({ code: 'custom', message: 'شمارهٔ مرحله برای پایان موفق اجباری است', path: ['level_index'] });
    }
    for (const key of ArcadeCompletedMetricKeys) {
      if (v.metrics[key] === undefined) {
        ctx.addIssue({ code: 'custom', message: `سنجهٔ ${key} برای پایان موفق اجباری است`, path: ['metrics', key] });
      }
    }
    return;
  }
  if (v.game_slug === '2048-fa') {
    if (v.level_index !== null && v.level_index > 6) {
      ctx.addIssue({ code: 'custom', message: 'شمارهٔ مرحلهٔ عددخانه ۱ تا ۶ است', path: ['level_index'] });
    }
    if (v.end_state !== 'completed') return;
    if (v.level_index === null) {
      ctx.addIssue({ code: 'custom', message: 'شمارهٔ مرحله برای پایان موفق اجباری است', path: ['level_index'] });
    }
    for (const key of ArcadeAdadkhanehCompletedMetricKeys) {
      if (v.metrics[key] === undefined) {
        ctx.addIssue({ code: 'custom', message: `سنجهٔ ${key} برای پایان موفق اجباری است`, path: ['metrics', key] });
      }
    }
    return;
  }
  // اسلاگ ناشناخته: قاعدهٔ مرحله‌محور اعمال نمی‌شود؛ مرجع درستی اسلاگ سرویس است
});
```

### تصمیم‌های مُستند این schema

- `schema_version` همان `z.literal(1)` می‌ماند (routes.ts:140) — پوشهٔ بارنامه و مدت/سن/پایان تغییر نکرده است.
- `metrics_version` در DB همان `'1'` می‌ماند (service.ts:2128) — رأی صریح: این شماره، نسخهٔ پوشهٔ JSON است نه نسخهٔ هر بازی؛ همهٔ تغییرات این چرخه «کلید افزوده» است و معنای هیچ کلید موجودی عوض نمی‌شود، پس بامپ آن فقط ردیف‌های قبل/بعد از انتشار را ناهم‌نسخه می‌کرد و مصرف‌کنندهٔ موجود (arcade-bridge-server.test.ts:153) را می‌شکست. بامپ '1' به '2' فقط روزی که معنای یک کلید موجود باید عوض شود، با مایگریشن و طرح جداگانه.
- `score_raw` در completed اجباری نمی‌شود (برای هیچ‌کدام از دو بازی) — هم‌تراز رفتار امروز (superRefine فعلی score_raw را چک نمی‌کند، routes.ts:148-158)؛ تولیدکنندهٔ عددخانه باید آن را بفرستد و نمایش تحمل غیبتش را دارد.
- سقف پایهٔ `score_raw` از ۳ به ۳٬۰۰۰٬۰۰۰ می‌رود و تنگ‌کردن ترمز به ۰-۳ به superRefine منتقل می‌شود (پیام فارسی تازه)؛ رفتار «رد شدن» عیناً می‌ماند، فقط متن خطا از پیش‌فرض انگلیسی zod به فارسی بهبود می‌یابد و هیچ آزمونی متن قدیم را پین نکرده است.
- سقف پایهٔ `level_index` همان ۱۶ می‌ماند (ترمز ۱-۱۶ — رفع S1 در arcade-bridge-server.test.ts:252-265) و عددخانه در شاخهٔ خودش به ۱-۶ می‌بندد (LEVEL_GOALS شش‌عضوی، shell.js:4).
- شاخهٔ abandoned هر دو بازی حداقلی می‌ماند: فقط دامنهٔ پایه روی کلیدهای حاضر اعمال می‌شود (امروز: metrics با stop_rate: 5 در abandoned رد می‌شود — arcade-bridge-server.test.ts:282-284) و هیچ کلیدی اجباری نیست.
- قواعد دامنهٔ پایه برای کلیدهای تازه (مثل best_tile خارج از ۴-۲۰۴۸) پیام پیش‌فرض zod می‌دهند — هم‌تراز رفتار امروز برای دامنه‌های پایه؛ فقط پیام‌های superRefine فارسی‌اند.

### تنها تغییر افزوده‌ای در types.ts (کامپایل‌تایم، رفتار عوض نمی‌کند)

```ts
metrics: Partial<{
  ssrt_ms: number | null;
  ssrt_valid: 0 | 1;
  stop_rate: number;
  go_count: number;
  stop_count: number;
  final_ssd_ms: number;
  median_go_rt_ms: number | null;
  stars: number;
  passed: 0 | 1;
  best_tile: number;
  moves_count: number;
}>;
```

## ۳) سرویس — تأیید: صفر تغییر

- `arcadeResultReport` (service.ts:2104-2147) بازی-ناخنژاد است: توکن با SHA-256 (۲۱۰۷-۲۱۱۰)، ابطال (۲۱۱۲)، انقضا (۲۱۱۳-۲۱۱۴)، سپس `JSON.stringify(payload.metrics)` عیناً ذخیره می‌شود با metrics_version '1' (۲۱۲۰-۲۱۲۸). سنجه‌های تازهٔ عددخانه بدون هیچ تغییر سرویس ذخیره می‌شوند.
- چک ناهم‌خوانی اسلاگ با توکن موجود است و دقیقاً جای درستی نشسته: `if (payload.game_slug !== bridge.game_slug) throw new ValidationError('اسلاگ بازی بارنامه با اسلاگ توکن پل هم‌خوان نیست')` (service.ts:2115-2117) — یعنی توکن ۲۰۴۸ هرگز نمی‌تواند اسلاگ stop-signal-fa بفرستد و برعکس؛ پوشش آزمون موجود: arcade-bridge-server.test.ts:197-209 (400، پیام «هم‌خوان»، شمارش ردیف‌ها ثابت). وصله‌ای لازم نیست.
- upsert آخرین‌نویس‌برنده از قبل هست: `ON CONFLICT(group_id, game_slug) DO UPDATE` (service.ts:2123-2126) روی UNIQUE مایگریشن ۰۱۴۷ (0147_arcade_results.sql:24) — گزارش دوم همان گروه+بازی همان ردیف را به‌روز می‌کند (آزمون موجود ۲۱۱-۲۳۴).
- مسیرهای خواندن بازی-ناخنژادند: `sessionGroupResults` ردیف را در `result` برمی‌گرداند (service.ts:2015-2033) و `arcadeResultsOfChild` بدون شرط اسلاگ SELECT می‌کند (service.ts:2154-2157) — ردیف‌های ۲۰۴۸ خودکار در خلاصه و پروفایل ظاهر می‌شوند.
- ابطال و audit هم بازی-ناخنژادند: revokeSessionGroup توکن‌های پل گروه را ابطال می‌کند (service.ts:2087-۲۰۹۲) و هر گزارش با action «game_arcade_result_report» ثبت می‌شود (service.ts:2134-2145) — بدون تغییر.

## ۴) نمایش — خطوط فارسی دقیق و کد نهایی

قواعد قطعی نمایش عددخانه:
- خلاصهٔ جلسه، پایان موفق: «عددخانه — کاشی ۶۴ · ۳۱۲ حرکت · ستاره‌ها ۲ از ۳» — best_tile به «کاشی X» با ارقام فارسی fa()، سپس شمار حرکت با واژهٔ «حرکت»، سپس ستاره‌ها. ستاره‌ها همیشه برای completed نشان داده می‌شود، حتی ۰: «ستاره‌ها ۰ از ۳» — رأی: یکنواختی با ترمز (قاعدهٔ Number.isInteger در session-mode.js:567) و صادق‌بودن عدد؛ completed قرارداداً stars را دارد پس قطعه هرگز مبهم نیست. قطعه‌های مستقل با گارد دفاعی چک می‌شوند تا metrics ناقصِ ذخیره‌شدهٔ قدیمی خط نسازد.
- خلاصهٔ جلسه، ناتمام: «عددخانه — ناتمام؛ در این جلسه فقط اجرا شد» — شاخهٔ موجود بازی-ناخنژاد است (session-mode.js:560) و صفر تغییر می‌خواهد.
- بدون ردیف نتیجه: «بدون ثبت نتیجه — فقط اجرا» (session-mode.js:1191) — بدون تغییر.
- پروفایل، پایان موفق: «۱۴۰۵/۰۹/۱۴ · عددخانه · کاشی ۶۴ · ۳۱۲ حرکت» — ستاره‌ها در پروفایل نمی‌آید؛ رأی: هم‌تراز سنت خط پروفایل ترمز که ستاره ندارد (student-profile.js:121-۱۲۹) — پروفایل نمای روند است و خلاصهٔ جلسه نمای نتیجه.
- پروفایل، ناتمام: «۱۴۰۵/۰۹/۱۴ · عددخانه — ناتمام» — شاخهٔ موجود بازی-ناخنژاد است (student-profile.js:123) و بدون تغییر می‌ماند.
- هیچ رشتهٔ فارسی یا ارقام فارسی به payload یا DB نمی‌رود؛ فقط در لبهٔ نمایش (همان قاعدهٔ ARCADE-BRIDGE-DESIGN.md:132).

کد نهایی session-mode.js (جایگزین ۵۵۸-۵۶۹؛ بدون کامنت به‌دلیل گیت صفر-کامنت front-session-mode.test.ts:37-41؛ همهٔ پین‌های موجود در front-session-mode.test.ts:272 و ۳۰۴-۳۱۴ حفظ می‌شوند):

```js
function arcadeStopSignalPartsOf(m) {
  const parts = [];
  if (m.ssrt_valid === 1 && typeof m.ssrt_ms === 'number') parts.push(`زمان ایست ${fa(m.ssrt_ms)} میلی‌ثانیه`);
  if (typeof m.stop_rate === 'number' && Number.isFinite(m.stop_rate)) parts.push(`نرخ ایست ${fa(Math.round(m.stop_rate * 100))} درصد`);
  if (Number.isInteger(m.stars)) parts.push(`ستاره‌ها ${fa(m.stars)} از ۳`);
  return parts;
}

function arcadeAdadkhanehPartsOf(m) {
  const parts = [];
  if (Number.isInteger(m.best_tile)) parts.push(`کاشی ${fa(m.best_tile)}`);
  if (Number.isInteger(m.moves_count)) parts.push(`${fa(m.moves_count)} حرکت`);
  if (Number.isInteger(m.stars)) parts.push(`ستاره‌ها ${fa(m.stars)} از ۳`);
  return parts;
}

function arcadeResultLineOf(title, r) {
  const end = r?.result?.end_state;
  if (end === 'abandoned') return `${title} — ناتمام؛ در این جلسه فقط اجرا شد`;
  if (end !== 'completed') return null;
  const m = arcadeMetricsOf(r);
  if (!m) return null;
  const slug = r?.result?.game_slug ?? r?.ref ?? null;
  const parts = slug === '2048-fa' ? arcadeAdadkhanehPartsOf(m) : arcadeStopSignalPartsOf(m);
  return `${title} — ${parts.join(' · ')}`;
}
```

کد نهایی student-profile.js (جایگزین ۱۲۱-۱۲۹؛ export تابع برای آزمون رفتاری به الگوی «export صفر-رفتار» که خود گیت توصیه می‌کند — front-gate-hygiene.test.ts:37):

```js
export function arcadeRowLineFa(row, gameTitle) {
  const date = arcadeDateFa(row);
  if (row?.end_state === 'abandoned') return `${date} · ${gameTitle} — ناتمام`;
  const m = arcadeMetricsOfRow(row);
  const parts = [date, gameTitle];
  if (m && row?.game_slug === '2048-fa') {
    if (Number.isInteger(m.best_tile)) parts.push(`کاشی ${fa(m.best_tile)}`);
    if (Number.isInteger(m.moves_count)) parts.push(`${fa(m.moves_count)} حرکت`);
    return parts.join(' · ');
  }
  if (m && m.ssrt_valid === 1 && typeof m.ssrt_ms === 'number') parts.push(`زمان ایست ${fa(m.ssrt_ms)} میلی‌ثانیه`);
  if (m && typeof m.stop_rate === 'number' && Number.isFinite(m.stop_rate)) parts.push(`نرخ ایست ${fa(Math.round(m.stop_rate * 100))} درصد`);
  return parts.join(' · ');
}
```

تصمیمِ «هلپر مشترک در برابر درون‌هر دو نما»: این چرخه ماژول تازهٔ مشترک نمی‌سازد و شاخهٔ هر بازی درون همین دو تابع نما پیاده می‌شود. دلایل:
- گیت ratchet پین‌های فرانت (front-gate-hygiene.test.ts:32-38، سقف ۱۰۰۳ فقط کاهشی) درونیِ arcadeResultLineOf امروز را پین کرده (front-session-mode.test.ts:304-۳۱۴)؛ استخراج به ماژول تازه جراحی پین می‌خواهد و «پین تازهٔ سورس» ممنوع است.
- ماژول تازه بین دو چانک سطح-روت (session-mode از games.js پویا، student-profile چانک روت) چانک مشترک تازه در گراف بیلد می‌سازد و گیت‌های بودجه/مانیفست (scripts/perf-budget.json، الگوی ratchet) محافظه‌کار دنبالش می‌کنند — در برابر ~۱۰ خط تکرار سود واقعی صفر است.
- دو نما عمداً واگرند (پروفایل تاریخ جلو می‌آورد و ستاره ندارد)؛ هلپر یک‌کاسه به فلگ‌های نمایش می‌رسد که پیچیدگی‌اش از تکرار بیشتر است.
- راه فرار مستند برای بازی سوم: در چرخهٔ بعد `arcadeLinePartsOf(game_slug, metrics, fa)` استخراج و رفتاری آزموده شود (الگویی که خود گیت توصیه می‌کند) با ثبت کاهش پین و بامپ مستدل بودجه.
شکل مرجع هلپر مشترک (برای آن چرخه، نه امروز):

```js
function arcadeLinePartsOf(game_slug, metrics, fa) {
  if (game_slug === '2048-fa') {
    const parts = [];
    if (Number.isInteger(metrics.best_tile)) parts.push(`کاشی ${fa(metrics.best_tile)}`);
    if (Number.isInteger(metrics.moves_count)) parts.push(`${fa(metrics.moves_count)} حرکت`);
    if (Number.isInteger(metrics.stars)) parts.push(`ستاره‌ها ${fa(metrics.stars)} از ۳`);
    return parts;
  }
  const parts = [];
  if (metrics.ssrt_valid === 1 && typeof metrics.ssrt_ms === 'number') parts.push(`زمان ایست ${fa(metrics.ssrt_ms)} میلی‌ثانیه`);
  if (typeof metrics.stop_rate === 'number' && Number.isFinite(metrics.stop_rate)) parts.push(`نرخ ایست ${fa(Math.round(metrics.stop_rate * 100))} درصد`);
  if (Number.isInteger(metrics.stars)) parts.push(`ستاره‌ها ${fa(metrics.stars)} از ۳`);
  return parts;
}
```

یادداشت پیاده‌سازی (نقد راند ۲): شاخه‌بندی نمایش در هر دو نما با «حضور best_tile» پیاده شده است نه با game_slug (قطعه‌های کد این بند همچنان شکل مرجع می‌مانند). با اجرای حذف §5-۱۲ دو شاخه هم‌ارزند: ردیف completed عددخانه همیشه best_tile دارد و ردیف ترمز هرگز ندارد؛ و اگر metrics عددخانه بدون best_tile ذخیره شده باشد، خط نمایش به‌جای قطعه‌های کاشی و حرکت فقط ستاره‌ها را نشان می‌دهد — تخریب نرم، نه خط خراب.

## ۵) آزمون‌های قرارداد — فهرست شماره‌دار برای عامل توسعه/آزمون

۱. پذیرش طلایی ترمز بدون تغییر: بارنامهٔ کامل arcade-bridge-server.test.ts:31-47 همان 200 با metrics_version '1' و metrics_json کامل بدهد؛ همهٔ موارد موجود arcade-bridge-server.test.ts بدون ویرایش سبز بمانند (گیت رگرسیون).
۲. پذیرش طلایی عددخانه completed: slug '2048-fa'، level_index 3، score_raw 1200، duration_ms 183000، age_years 8، metrics {best_tile: 256, moves_count: 312, stars: 3, passed: 1} → 200، ردیف با group_id گروه و activity_index توکن، audit ثبت، metrics_version '1'.
۳. رد عددخانه completed با نبود best_tile → 400 VALIDATION_ERROR با path «metrics.best_tile» و پیام فارسی («اجباری»)، بدون نوشتن ردیف.
۴. رد score_raw = 4 برای stop-signal (در هر دو end_state) → 400 با path «score_raw» و پیام فارسی تازه.
۵. رد level_index = 7 برای 2048-fa → 400 با path «level_index» و پیام «۱ تا ۶»؛ و level_index = 6 پذیرفته شود.
۶. رد ناهم‌خوانی اسلاگ/توکن: توکن stop-signal با slug '2048-fa' و برعکس → 400 پیام «هم‌خوان» از سرویس (service.ts:2115) و شمارش arcade_results ثابت — تعمیم آزمون ۱۹۷-۲۰۹.
۷. upsert آخرین‌نویس‌برنده برای عددخانه: دو POST پیاپی با همان توکن → id ثابت، metrics_json نسخهٔ دوم، updated_at نزول‌ناپذیر — آینهٔ آزمون ۲۱۱-۲۳۴.
۸. عددخانه abandoned حداقلی پل (metrics {} و level_index null) پذیرفته شود؛ عددخانه abandoned با best_tile 8192 → 400 VALIDATION_ERROR (دامنهٔ پایه، هم‌الگوی آزمون ۲۸۲-۲۸۴).
۹. نمایش خلاصه — طلایی رفتاری در front-session-mode.test.ts (import واقعی ماژول): completed با metrics_json {best_tile: 64, moves_count: 312, stars: 2, passed: 1} و result.game_slug '2048-fa' عیناً «عددخانه — کاشی ۶۴ · ۳۱۲ حرکت · ستاره‌ها ۲ از ۳»؛ stars = 0 → «ستاره‌ها ۰ از ۳»؛ بدون best_tile → قطعه کاشی حذف؛ abandoned → «عددخانه — ناتمام؛ در این جلسه فقط اجرا شد»؛ بدون ارقام لاتین در خروجی.
۱۰. نمایش پروفایل — export تازهٔ arcadeRowLineFa با آزمون رفتاری تازه در front-student-profile-logic.test.ts: completed ردیف با game_slug '2048-fa' و created_at → «۱۴۰۵/۰۹/۱۴ · عددخانه · کاشی ۶۴ · ۳۱۲ حرکت»؛ abandoned → «۱۴۰۵/۰۹/۱۴ · عددخانه — ناتمام»؛ ترمز خط فعلی را حفظ کند.
۱۱. پیام‌های فارسی همهٔ جزئیات 400 برای شاخه‌های superRefine (الگوی assert فارسی بودن arcade-bridge-server.test.ts:307) — شامل موارد ۳، ۴، ۵.
۱۲. نشت سنجه بین بازی‌ها: بارنامهٔ 2048-fa با metrics {ssrt_ms: 100, best_tile: 64, moves_count: 10, stars: 1, passed: 1} → 200 اما metrics_json ذخیره‌شده ssrt_ms نداشته باشد (حذف کلید ناشناخته در parse — بند ۲ رأی ۳).
۱۳. سطح جلسه: پس از POST عددخانه، `GET /api/games/session-links/:id/results` برای آن آیتم `no_record: false` و `result.metrics_json` با best_tile برگرداند (ادامهٔ زنجیرهٔ arcade-bridge-server.test.ts:162-174) و خواندن پروفایل arcadeResultsOfChild هم ردیف را ببیند (الگوی ۴۰۴-۴۲۴).

## ۶) اثر بر مصرف‌کننده‌های موجود — فهرست کامل از grepهای score_raw و ssrt_ms (بدون node_modules)

| # | مصرف‌کننده | ارجاع | رأی |
|---|---|---|---|
| ۱ | schema بارنامه | routes.ts:122-۱۵۸ | تغییر در همین چرخه (بند ۲) |
| ۲ | نوع payload | types.ts:415-۴۳۴ | تغییر افزوده‌ای (بند ۲) |
| ۳ | درج/به‌روزرسانی و چک اسلاگ | service.ts:2115-۲۱۲۸ | امن — صفر تغییر (بند ۳) |
| ۴ | تولیدکنندهٔ ترمز | stop-signal.js:217-۲۳۷، ۶۵۰، ۸۵۶ | امن — بارنامهٔ ترمز عیناً قبول می‌شود |
| ۵ | پل نتیجه | arcade-bridge.js:177-۱۸۸، ۳۲۶-۳۵۰، ۳۵۹-۳۹۳ | امن — بازی-ناخنژاد |
| ۶ | نمایش خلاصهٔ جلسه | session-mode.js:546-۵۶۹، ۱۱۹۰-۱۲۰۱، ۱۳۰۲، ۴۸-۵۸ | تغییر در همین چرخه (بند ۴، شاخهٔ 2048) |
| ۷ | نمایش پروفایل | student-profile.js:95-۱۴۱ | تغییر در همین چرخه (بند ۴ + export) |
| ۸ | رجیستری بازی | rehacom.js:291-۳۰۳، ۳۱۶ | امن — ثبت 2048-fa از قبل هست |
| ۹ | آزمون پل | arcade-bridge-core.test.ts:63-۷۲، ۳۱۵-۳۱۶ | امن — سطح تولیدکننده |
| ۱۰ | آزمون سرور پل | arcade-bridge-server.test.ts (همهٔ بندهای فهرست‌شده در بند ۵-۱) | امن بدون ویرایش؛ موارد تازه در بند ۵ |
| ۱۱ | آزمون نردبان ترمز | arcade-stop-signal-ladder.test.ts | امن — منطق بازی |
| ۱۲ | آزمون نمایش خلاصه | front-session-mode.test.ts:286-۳۳۳ و پین‌های ۵۸، ۲۷۲، ۳۰۴-۳۱۴ | امن با شرط حفظ پین‌ها؛ موارد ۲۰۴۸ تازه |
| ۱۳ | آزمون قرارداد نشست | e2e-games-session-contract.test.ts:98-۱۱۴، ۱۹۰-۲۰۲ | امن — فقط url/no_record |
| ۱۴ | آزمون منطق پروفایل | front-student-profile-logic.test.ts | نیازمند افزودن — امروز پوشش arcade صفر (بند ۵-۱۰) |
| ۱۵ | باندل‌های ساخته‌شده | worker/bundle.js:54719، ۵۵۱۱۳؛ worker/games-bundle.js:29۹۰۸، ۳۰۳۰۲ | امن — با build بازتولید می‌شوند |
| ۱۶ | مایگریشن | migrations/0147_arcade_results.sql:14-۲۶؛ MIGRATIONS.md:197 | امن — metrics_json TEXT، بدون تغییر |
| ۱۷ | مستندات | ARCADE-BRIDGE-DESIGN.md:34-۷۵؛ QA-REPORT.md:16؛ CRITIQUE.md:98، ۱۱۴؛ ROADMAP.md:13؛ CHANGELOG.md:12 | امن — مستند |
| ۱۸ | خط لولهٔ کیفیت | scripts/qa-games-pipeline.mjs | امن — ارجاعی به arcade/score_raw ندارد |

نکتهٔ تولیدکننده برای عامل ۱-الف: در abandoned مشتق‌شده از lastPayload، score_raw باید null شود تا جدول بند ۲ سند پل رعایت گردد (همان یافتهٔ F6 در QA-REPORT.md:16 برای ترمز) — برای عددخانه که معمولاً هرگز report نمی‌فرستد، بدنهٔ حداقلی پل (arcade-bridge.js:328-۳۳۷) به‌طور خودکار score_raw null می‌دهد.
