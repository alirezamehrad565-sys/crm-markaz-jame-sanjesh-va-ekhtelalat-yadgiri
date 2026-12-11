# قرارداد سرور و نمایش بازی «برج» (tower-fa) روی پل نتیجهٔ arcade

نسخهٔ سند: ۱٫۰ · تاریخ: ۲۰۲۶-۱۲-۰۵ · مالک: عامل طراحی سرور/قرارداد (موج برج، عامل ۳-ب) · وضعیت: قرارداد قطعی برای پیاده‌سازی
مکمل: ARCADE-BRIDGE-DESIGN.md (قرارداد الزام‌آور بندهای ۰ تا ۶) · قالب: ADADKHANEH-SERVER-CONTRACT.md (بازی دوم) · docs/games/arcade/tower-fa/DESIGN.md (عامل ۳-ا؛ فرمول نهایی score_raw و payload سمت بازی — رأی ناظر در بند ۲ سطر ۱۵۵) · بازی مبنا: برج زنده در نسخهٔ 1.27.131 (CHANGELOG.md:1)
قاعدهٔ تغییرناپذیر: هر سنجهٔ تازه فقط کلید افزوده؛ هرگز تغییر معنای کلید موجود.

## ۱) وضعیت امروز سرور — نقشهٔ دقیق

سرور و نمایش بعد از موج عددخانه بازی-شاخه‌ای است؛ این‌ها لبه‌هایی است که این چرخه لمس می‌کند:

- schema بارنامه — `src/domain/games/routes.ts:122-137`: `ArcadeResultMetricsSchema` تخت با یازده کلید موجود (هفت کلید ترمز ssrt_ms و ssrt_valid و stop_rate و go_count و stop_count و final_ssd_ms و median_go_rt_ms + دو کلید مشترک stars و passed + دو کلید عددخانه best_tile و moves_count)؛ `ArcadeCompletedMetricKeys` در ۱۳۹-۱۴۲؛ `AdadkhanehCompletedMetricKeys` در ۱۴۴ (نام پیاده‌شده بدون پیشوند Arcade، برخلاف قطعهٔ مرجع سند عددخانه)؛ `ArcadeResultReportSchema` در ۱۴۶-۲۰۰ با superRefine دو-شاخه‌ای (۱۵۶-۱۸۷) و transform حذف کلید بیگانه (۱۸۸-۲۰۰ — قرارداد §5-۱۲).
- وضعیت برج در schema امروز: superRefine فقط شاخهٔ ترمز (۱۵۷-۱۷۱) و شاخهٔ عددخانه (۱۷۲-۱۸۶) دارد؛ برج به مسیر «اسلاگ ناشناخته» (کامنت ۱۸۷) می‌افتد. نتیجهٔ واقعی: گزارش completed برج امروز ۴۰۰ نمی‌خورد، اما سه کلید بازی‌محورش (moves_total و perfect_problems و levels_done) عضو `ArcadeResultMetricsSchema` نیستند و zod در parse بی‌صدا حذفشان می‌کند — فقط stars و passed در metrics_json ذخیره می‌شود. برج «دور خبریِ بدون خطا» است، نه دور مسدود.
- endpoint — `routes.ts:607-615`: `POST /api/arcade/:token/results` با `ArcadeResultReportSchema.parse` و فراخوانی `service.arcadeResultReport`؛ خطاها از `publicError` (routes.ts:618-633) و پیام‌های فارسی از `faZodIssueMessage` (routes.ts:210-235 — پیام‌های custom عیناً پاس می‌شوند؛ پیام‌های دامنه‌ای too_big/too_small برای کلیدهای بدون نگاشت، متن پیش‌فرض zod را می‌دهند).
- سرویس — `src/domain/games/service.ts`: صدور توکن پل در شاخهٔ arcade `createSessionGroup` (۱۸۶۹-۱۸۹۳: درج arcade_bridge_tokens با هش SHA-256 و افزودن bridge/ai به url؛ انتخاب آیتم arcade از `sessionArcadeOf` در ۱۸۴۳-۱۸۴۵)؛ خواندن نتیجه در `sessionGroupResults` (۲۰۱۳-۲۰۳۴: SELECT از arcade_results با (group_id, ref) و برگرداندن در فیلد `result`؛ title از titleFa در ۲۰۲۵)؛ ابطال توکن‌ها در `revokeSessionGroup` (۲۰۷۱-۲۱۰۲، شاخهٔ پل ۲۰۸۷-۲۰۹۳)؛ گزارش نتیجه در `arcadeResultReport` (۲۱۰۴-۲۱۴۷: چک اسلاگ ۲۱۱۵-۲۱۱۷، ذخیره و metrics_version '1' در ۲۱۲۱-۲۱۲۸، audit ۲۱۳۴-۲۱۴۵)؛ خواندن پروفایل در `arcadeResultsOfChild` (۲۱۴۹-۲۱۵۸: SELECT بدون شرط اسلاگ).
- types — `src/domain/games/types.ts`: `SESSION_ARCADE_GAMES` ده عضو کامل است (۳۴۷-۳۵۸) و tower-fa از قبل در سطر ۳۵۳ با `{ slug: 'tower-fa', titleFa: 'برج برنامه‌ریزی' }` ثبت است — توکن برج امروز هم صادر می‌شود؛ `ArcadeResultReportPayload` با metrics یازده‌کلیدی Partial (۴۱۵-۴۳۶، بلوک metrics در ۴۲۳-۴۳۵)؛ `ArcadeResultRow` (۴۳۸-۴۵۲: metrics_json رشته، metrics_version رشته)؛ `SessionGroupResultItem.result` در ۴۱۲.
- ذخیره‌سازی — `migrations/0147_arcade_results.sql:14-26`: arcade_results با UNIQUE(group_id, game_slug) در سطر ۲۴ و metrics_json TEXT و metrics_version DEFAULT '1'؛ ثبت در docs/MIGRATIONS.md سطر ۱۹۷؛ شمارهٔ بعدی مایگریشن ۰۱۴۸ است (docs/MIGRATIONS.md:237) و این چرخه مایگریشن تازه نمی‌خواهد.
- نمایش خلاصهٔ جلسه — `public/assets/js/views/session-mode.js`: `ARCADE_FALLBACK` در ۴۸-۵۹ با tower-fa در سطر ۵۳ (roles ['main']، سنین ۷-۱۵، ۵ تا ۱۰ دقیقه)؛ `arcadeMetricsOf` (۵۴۶-۵۵۶)؛ `arcadeResultLineOf` (۵۵۸-۵۷۴: شاخهٔ abandoned بازی-ناخنژاد در ۵۶۰؛ شاخه‌بندی با «حضور best_tile» در ۵۶۵-۵۷۱ برخلاف قطعهٔ مرجع سند عددخانه که slug-محور بود؛ خط ستارهٔ مشترک در ۵۷۲)؛ محل رندر در ۱۱۸۶-۱۲۱۲ (نشان «فعالیت مستقل» ۱۱۹۴ و خط نتیجه یا «بدون ثبت نتیجه — فقط اجرا» در ۱۱۹۶)؛ export در ۱۳۰۷.
- نمایش پروفایل — `public/assets/js/views/student-profile.js`: `arcadeGameTitleOf` (۹۵-۱۰۲: فقط ترمز در ۹۸ هاردکد است؛ بقیهٔ اسلاگ‌ها با import پویای ARCADE_GAMES از rehacom.js)؛ `arcadeMetricsOfRow` (۱۰۴-۱۱۳)؛ `arcadeDateFa` (۱۱۵-۱۱۹)؛ `arcadeRowLineFa` (۱۲۱-۱۳۴: abandoned در ۱۲۳؛ شاخهٔ عددخانه با حضور best_tile در ۱۲۶-۱۳۰؛ ترمز در ۱۳۱-۱۳۲)؛ `arcadeSectionOf` (۱۳۶-۱۴۶). `arcadeRowLineFa` برای آزمون رفتاری export شده (front-student-profile-logic.test.ts:42-70).
- ثبت بازی — `public/assets/js/rehacom.js:182-303`: ARCADE_GAMES و tower-fa از قبل در ۲۴۳-۲۵۴ ثبت است: titleFa «برج برنامه‌ریزی» (۲۴۵)، گروه executive (۲۴۶)، reha «Planning — برج لندن» (۲۴۷)، roles ['main'] (۲۵۱)، سنین {min: 7, max: 15} (۲۵۲)، ۵ تا ۱۰ دقیقه (۲۵۳)؛ سطر پیشنهاد مسیر در باند ۷-۱۲ در ۳۱۰ و باند ۱۳-۱۵ در ۳۳۵.
- خودِ بازی — `public/arcade/tower-fa/js/tower.js`: `LEVELS` (۲۶-۷۵) شش سطح × دو مسأله = ۱۲ مسأله با min مسأله ۲ و ۳ و ۴ و ۵ و ۶ و ۷ (جمع کف دور کامل = ۵۴ حرکت) و cap سطح ۴/۵/۶/۸/۹/۱۰؛ `session.runMoves` (۱۱۸) که در `problemSolved` پر می‌شود (۳۹۰-۴۰۱، push در ۳۹۱-۳۹۲)؛ قاعدهٔ ستارهٔ مسأله `problemStars(moves, min, cap)` (۴۰۳-۴۰۸: ≤min سه‌ستاره، ≤min+1 دو، ≤cap یک، وگرنه صفر)؛ `showLevelDone` (۴۱۰-۴۳۶: ستارهٔ سطح = کمینهٔ دو مسأله)؛ `showFinish` (۴۴۸-۴۵۷: مجموع runMoves)؛ آغاز دور از `min(loadProgress(), 5)` با دکمهٔ شروع (۵۱۲-۵۱۴) یا از صفر با «دوباره» (۵۱۵-۵۱۷) — پس دورِ completed می‌تواند با شمار سطح کمتر از ۶ تمام شود؛ هنوز هیچ ارجاعی به ArcadeBridge در public/arcade/tower-fa نیست (grep خالی) — اتصال پل کار عامل ۳-ا/توسعه است.
- مالکیت پل — `public/assets/arcade/bridge/arcade-bridge.js`: duration_ms را پل می‌سازد (measureDuration در ۱۷۷-۱۸۸ و گزارش در ۳۶۷) و شاخهٔ abandoned را پل می‌فرستد (buildAbandonedBody در ۳۲۶-۳۴۲: مشتق از lastPayload یا بدنهٔ حداقلی با score_raw null و metrics {}) و پس از ارسال موفق seq_done می‌دهد (۲۹۰) — همه بازی-ناخنژاد و بدون تغییر.
- آزمون سرور — `src/__tests__/arcade-bridge-server.test.ts`: صدور ۱۲۵-۱۵۵؛ طلایی ترمز ۱۵۷-۱۹۲؛ انقضا ۱۹۴-۲۱۲؛ ناهم‌خوانی اسلاگ ۲۱۴-۲۲۶؛ upsert ترمز ۲۲۸-۲۵۱؛ ابطال ۲۵۳-۲۶۷؛ S1 سطح ۸ ترمز ۲۶۹-۲۸۲؛ abandoned حداقلی ۲۸۴-۳۰۲؛ completed ناقص ۳۰۴-۳۲۵؛ duration ۳۲۷-۳۳۹؛ طلایی عددخانه ۳۴۱-۳۵۹؛ ردهای عددخانه ۳۶۱-۳۹۱؛ abandoned عددخانه ۳۹۳-۴۰۳؛ رگرسیون ترمز ۴۰۵-۴۲۲؛ زنجیرهٔ عددخانه ۴۲۴-۴۵۰؛ مرز ۶ عددخانه ۴۵۲-۴۶۰؛ upsert عددخانه ۴۶۲-۴۸۲؛ score_raw ترمز در abandoned ۴۸۴-۴۹۱؛ دامنهٔ abandoned عددخانه ۴۹۳-۴۹۸؛ نشت سنجه ۵۰۰-۵۱۱؛ خواندن پروفایل ۵۱۴-۶۱۴. توجه: `issueBridgeToken` (۱۰۵-۱۱۶) و آزمون‌های ۱۹۴-۲۱۲ و ۴۲۴-۴۵۰ و ۵۹۳-۶۱۳ آیتم دوم را tower-fa می‌گذارند — توکن برج صادر می‌شود و همهٔ این‌ها بدون ویرایش سبز می‌مانند.
- آزمون هستهٔ پل و فرانت — `src/__tests__/arcade-bridge-core.test.ts` (payloadOf در ۶۳-۷۲؛ abandoned با score_raw null و metrics {} در ۳۱۰-۳۱۶)؛ `src/__tests__/front-session-mode.test.ts` (export pin ۵۸؛ پین رندر ۲۷۲؛ پین‌های سورس ۳۰۴-۳۰۷ و ۳۱۴ و ۳۳۱؛ رفتاری ترمز ۲۹۸-۳۳۲؛ رفتاری عددخانه ۳۳۵-۳۷۲)؛ `src/__tests__/front-student-profile-logic.test.ts:42-70`؛ ratchet سقف ۱۰۰۳ پین فرانت در front-gate-hygiene.test.ts:32-38.
- e2e مرورگر — `e2e/browser/arcade-session.spec.ts` (جریان درون‌جلسه از ۷۲؛ آزمون مرورگری برج در ۱۸۴)؛ `e2e/browser/adadkhaneh-session.spec.ts` (دور مستقل بدون تماس arcade در ۱۶۵-۲۱۱؛ دور درون‌جلسه با POST و seq_done و خلاصه در ۲۱۴-۳۵۹).

نتیجهٔ وضعیت امروز: توکن برج امروز صادر می‌شود (SESSION_ARCADE_GAMES) اما schema سه کلید برج را نمی‌شناسد و superRefine شاخهٔ برج ندارد — گزارش completed برج با «ذخیرهٔ بی‌صدهای ناقص» روبه‌روست. این چرخه فقط سه کلید افزوده، یک شاخهٔ superRefine، سه شاخهٔ transform و دو لبهٔ نمایش را باز می‌کند؛ سرویس و مایگریشن دست‌نخورده می‌مانند.

## ۲) طرح schema تک‌بازی — رأی: تأیید گزینهٔ ب (schema تخت + superRefine به‌ازای بازی) برای بازی سوم

دلیل رأی (عیناً همان استدلال سند عددخانه، با ارجاع‌های امروزی):
۱. مرجع درستیِ اسلاگ، سرویس است نه schema (service.ts:2115-2117)؛ schema امروز عمداً game_slug را رشتهٔ آزاد می‌گیرد و آزمون‌های موجود به عبور schema برای اسلاگ‌های غیرترمزی وابسته‌اند — آزمون انقضا با اسلاگ memory-match-fa منتظر 409 سرویس است (arcade-bridge-server.test.ts:194-212) و آزمون ناهم‌خوانی با اسلاگ vigilance-fa منتظر 400 پیام «هم‌خوان» از سرویس است (۲۱۴-۲۲۶)؛ discriminatedUnion هر دو را پیش از سرویس با خطای union می‌شکند.
۲. قواعد مشترک (schema_version، age_years، duration_ms، دامنهٔ پایهٔ سنجه‌ها) یک‌جا می‌ماند و هر بازی فقط یک بلوک superRefine می‌گیرد؛ افزودن بازی سوم = یک شاخهٔ تازه و سه کلید افزوده، بدون تغییر معنای کلید موجود.
۳. آلودگی متقابل کلیدها با دو لایه بسته است: کلید ناشناختهٔ schema در parse حذف می‌شود (z.object پیش‌فرض non-strict) و کلیدِ «شناخته‌شده اما بیگانه» با شاخهٔ بازی‌محور transform (routes.ts:188-۲۰۰) پیش از stringify سرویس حذف می‌شود — درس نقد راند دوم سند عددخانه؛ پس بارنامهٔ برج با کلید ssrt_ms یا best_tile هرگز به DB نمی‌رسد و برعکس.
۴. اثر جانبی پذیرفته‌شده و مُستند سند عددخانه (بند ۲ رأی ۴) پابرجاست: برای اسلاگ ناشناخته، الزام «completed با سنجه‌های کامل» از schema به چک اسلاگ سرویس جابه‌جا می‌شود؛ نتیجهٔ نهایی همچنان 400 VALIDATION_ERROR است.

### کد نهایی zod (کامل و جای‌گذاری‌شده در routes.ts:122-200)

```ts
const ArcadeResultMetricsSchema = z.object({
  // ترمز (stop-signal-fa) — معنا و دامنهٔ هیچ کلید موجودی عوض نمی‌شود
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
  // عددخانه (2048-fa) — کلیدهای افزودهٔ موج دوم
  best_tile: z.number().int().min(4).max(2048),
  moves_count: z.number().int().min(1).max(100_000),
  // برج (tower-fa) — فقط کلیدهای افزودهٔ تازهٔ این چرخه
  moves_total: z.number().int().min(1).max(10_000),
  perfect_problems: z.number().int().min(0).max(12),
  levels_done: z.number().int().min(1).max(6)
});

const ArcadeCompletedMetricKeys = [
  'ssrt_ms', 'ssrt_valid', 'stop_rate', 'go_count', 'stop_count',
  'final_ssd_ms', 'median_go_rt_ms', 'stars', 'passed'
] as const;

const AdadkhanehCompletedMetricKeys = ['best_tile', 'moves_count', 'stars', 'passed'] as const;

const TowerCompletedMetricKeys = ['moves_total', 'perfect_problems', 'levels_done', 'stars', 'passed'] as const;

export const ArcadeResultReportSchema = z.object({
  schema_version: z.literal(1),
  game_slug: z.string().trim().min(1).max(64),
  level_index: z.number().int().min(1).max(16).nullable(),
  end_state: z.enum(['completed', 'abandoned']),
  score_raw: z.number().int().min(0).max(3_000_000).nullable(),
  age_years: z.number().int().min(3).max(15).nullable(),
  duration_ms: z.number().int().min(0).max(3_600_000),
  // پارشیال تخت تک‌اسکیما؛ حذف کلیدهای بیگانهٔ هر بازی پیش از ذخیره در transform پایین (قرارداد §5-۱۲)
  metrics: ArcadeResultMetricsSchema.partial()
}).superRefine((v, ctx) => {
  if (v.game_slug === 'stop-signal-fa') {
    if (v.score_raw !== null && v.score_raw > 3) {
      ctx.addIssue({ code: 'custom', message: 'امتیاز خام برای ترمز باید ستارهٔ ۰ تا ۳ باشد', path: ['score_raw'] });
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
      ctx.addIssue({ code: 'custom', message: 'شمارهٔ مرحلهٔ عددخانه باید ۱ تا ۶ باشد', path: ['level_index'] });
    }
    if (v.end_state !== 'completed') return;
    if (v.level_index === null) {
      ctx.addIssue({ code: 'custom', message: 'شمارهٔ مرحله برای پایان موفق اجباری است', path: ['level_index'] });
    }
    for (const key of AdadkhanehCompletedMetricKeys) {
      if (v.metrics[key] === undefined) {
        ctx.addIssue({ code: 'custom', message: `سنجهٔ ${key} برای پایان موفق اجباری است`, path: ['metrics', key] });
      }
    }
    return;
  }
  if (v.game_slug === 'tower-fa') {
    if (v.score_raw !== null && v.score_raw > 18) {
      ctx.addIssue({ code: 'custom', message: 'امتیاز خام برج باید ۰ تا ۱۸ باشد', path: ['score_raw'] });
    }
    if (v.level_index !== null && v.level_index > 6) {
      ctx.addIssue({ code: 'custom', message: 'شمارهٔ مرحلهٔ برج باید ۱ تا ۶ باشد', path: ['level_index'] });
    }
    if (v.end_state !== 'completed') return;
    if (v.level_index === null) {
      ctx.addIssue({ code: 'custom', message: 'شمارهٔ مرحله برای پایان موفق اجباری است', path: ['level_index'] });
    }
    for (const key of TowerCompletedMetricKeys) {
      if (v.metrics[key] === undefined) {
        ctx.addIssue({ code: 'custom', message: `سنجهٔ ${key} برای پایان موفق اجباری است`, path: ['metrics', key] });
      }
    }
    return;
  }
  // اسلاگ ناشناخته: قواعد مرحله‌محور اعمال نمی‌شود؛ مرجع درستیِ اسلاگ سرویس است
}).transform((v) => {
  // کلید سنجهٔ بازی دیگر حتی اگر معتبر باشد در parse زنده می‌ماند (پارشیال تخت هر سه دسته را می‌شناسد)؛
  // حذف بازی‌محور پیش از stringify سرویس — قرارداد §2 رأی ۳ و §5-۱۲
  if (v.game_slug === '2048-fa') {
    const { ssrt_ms, ssrt_valid, stop_rate, go_count, stop_count, final_ssd_ms, median_go_rt_ms, moves_total, perfect_problems, levels_done, ...adadkhanehMetrics } = v.metrics;
    return { ...v, metrics: adadkhanehMetrics };
  }
  if (v.game_slug === 'stop-signal-fa') {
    const { best_tile, moves_count, moves_total, perfect_problems, levels_done, ...stopSignalMetrics } = v.metrics;
    return { ...v, metrics: stopSignalMetrics };
  }
  if (v.game_slug === 'tower-fa') {
    const { ssrt_ms, ssrt_valid, stop_rate, go_count, stop_count, final_ssd_ms, median_go_rt_ms, best_tile, moves_count, ...towerMetrics } = v.metrics;
    return { ...v, metrics: towerMetrics };
  }
  return v;
});
```

### تصمیم‌های مُستند این schema

- سه کلید افزودهٔ برج و دامنه‌ها:
  - `moves_total` (صحیح ۱ تا ۱۰٬۰۰۰): جمع حرکت‌های مؤثر همهٔ مسأله‌های دور؛ کف ۱ چون دورِ تمام‌شده دست‌کم یک حرکت دارد (push در tower.js:391-392)؛ سقف ۱۰٬۰۰۰ چند مرتبه بالاتر از بدترین دور واقعی است (۱۲ مسأله با سقف cap) و هم‌خانوادهٔ سقف moves_count عددخانه (۱۰٬۰۰۰) است.
  - `perfect_problems` (صحیح ۰ تا ۱۲): مسأله‌های حل‌شده با دقیقاً min حرکت (سنجش با min سطرهای LEVELS، tower.js:26-75)؛ سقف ۱۲ = طول کامل دور (شش سطح × دو مسأله)؛ کف ۰ مجاز چون دورِ آغاز‌شده از مرحلهٔ ذخیره‌شده ممکن است هیچ مسأله‌ای با min دقیق نداشته باشد.
  - `levels_done` (صحیح ۱ تا ۶): شمار سطح‌های تمام‌شدهٔ همین دور؛ completed همیشه دست‌کم یک سطح دارد؛ سقف ۶ = طول LEVELS.
- `level_index` برای برج = همان شمار سطح‌های تمام‌شدهٔ دور (۱ تا ۶) — معنای عمومی فیلد پوشه‌ای عوض نمی‌شود (ترمز همان ۱-۱۶ خود را دارد؛ سقف پایهٔ ۱۶ و رفع S1 در arcade-bridge-server.test.ts:269-282 دست‌نخورده) و برج در شاخهٔ خودش به ۱-۶ بسته می‌شود، هم‌الگوی شاخهٔ عددخانه (routes.ts:172-۱۷۵). دو کلید levels_done و level_index در completed برج هم‌ارزش‌اند؛ این هم‌ارزی در TOWER-DESIGN.md عامل ۳-ا مبدأ و مقصد واحدی دارد و اینجا فقط دامنه بسته می‌شود.
- `score_raw` برج — رأی نهایی ناظر (همگرایی سندهای ۳-ا و ۳-b): فرمول = **جمع ستاره‌های سطح‌های دور** (هر سطح ۰ تا ۳؛ بیشینهٔ دور کامل ۶×۳ = **۱۸**)؛ رأی ۳-b (levels_done × stars + perfect_problems، سقف ۳۰) و رأی اولیهٔ «کارایی حرکت» رد شدند — فرمول کارایی مخرج وابسته به باند دارد و برنامه‌ریزِ تأملی را جریمه می‌کند (نقض لحن «با آرامش و دقت» خود بازی) و ضرب levels_done × stars با هم‌ارزی سطحیِ levels_done و level_index اطلاعات تازه‌ای نمی‌آورد. schema فرمول را داوری نمی‌کند و فقط سقف **۱۸** را در هر دو end_state با پیام فارسی می‌بندد — هم‌الگوی تنگ‌کردن ترمز به ۰-۳ (routes.ts:158-۱۶۰). score_raw در completed برج اجباری نمی‌شود — هم‌تراز هر دو بازی موجود؛ تولیدکننده باید بفرستد و نمایش تحمل غیبتش را دارد. در abandoned پل خودش null می‌دهد (arcade-bridge.js:۳۳۴).
- `schema_version` همان `z.literal(1)` می‌ماند (routes.ts:۱۴۷) و `metrics_version` در DB همان `'1'` (service.ts:2128) — رأی صریح سند عددخانه پابرجاست: این شماره نسخهٔ پوشهٔ JSON است نه نسخهٔ هر بازی؛ همهٔ تغییرهای این چرخه کلید افزوده‌اند. بامپ '1' فقط روزی که معنای یک کلید موجود عوض شود، با مایگریشن و طرح جداگانه.
- شاخهٔ abandoned برج حداقلی می‌ماند: فقط دامنهٔ پایه روی کلیدهای حاضر اعمال می‌شود (امروز: metrics با moves_total: 0 در abandoned رد می‌شود؛ هم‌الگوی stop_rate: 5 در arcade-bridge-server.test.ts:299-۳۰۱) و هیچ کلیدی اجباری نیست.
- دامنه‌های پایهٔ کلیدهای تازه (مثل moves_total: 20000) پیام پیش‌فرض zod می‌دهند — هم‌تراز رفتار عددخانه برای best_tile (آزمون ۳۶۱-۳۹۱)؛ فقط پیام‌های superRefine فارسی‌اند.
- نام ثابت‌ها: الگوی پیاده‌شدهٔ موجود `AdadkhanehCompletedMetricKeys` است (routes.ts:144) نه شکل «Arcade…» قطعهٔ مرجع سند عددخانه؛ برج هم بدون پیشوند: `TowerCompletedMetricKeys`. `ArcadeCompletedMetricKeys` و `AdadkhanehCompletedMetricKeys` عیناً دست‌نخورده می‌مانند.
- transform سه-شاخه‌ای می‌شود: دو شاخهٔ موجود فقط فهرست حذفشان با سه کلید برج گسترش می‌یابد و شاخهٔ برج نُه کلید غیرمشترک (هفت کلید ترمز + دو کلید عددخانه) را حذف می‌کند — stars و passed مشترک‌اند و می‌مانند. شاخهٔ «اسلاگ ناشناخته» مثل امروز v را عیناً برمی‌گرداند و چک اسلاگ سرویس همان را می‌بندد (بند ۲ رأی ۴).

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
  moves_total: number;
  perfect_problems: number;
  levels_done: number;
}>;
```

و هیچ عضوی به SESSION_ARCADE_GAMES اضافه نمی‌شود — tower-fa از قبل در سطر ۳۵۳ همان فایل ثبت است و هیچ تغییر رشته‌ای در آن لازم نیست.

## ۳) سرویس — تأیید: صفر تغییر

- `arcadeResultReport` (service.ts:2104-2147) بازی-ناخنژاد است: توکن با SHA-256 (۲۱۰۵-۲۱۰۷)، ابطال (۲۱۱۲)، انقضا (۲۱۱۳-۲۱۱۴)، چک اسلاگ (۲۱۱۵-۲۱۱۷)، سپس `JSON.stringify(payload.metrics)` عیناً ذخیره می‌شود با metrics_version '1' (۲۱۲۰-۲۱۲۸). سنجه‌های تازهٔ برج بدون هیچ تغییر سرویس ذخیره می‌شوند.
- چک ناهم‌خوانی اسلاگ با توکن موجود است و دقیقاً جای درستی نشسته: `if (payload.game_slug !== bridge.game_slug) throw new ValidationError('اسلاگ بازی بارنامه با اسلاگ توکن پل هم‌خوان نیست')` (service.ts:2115-2117) — یعنی توکن برج هرگز نمی‌تواند اسلاگ دیگری بفرستد و برعکس؛ پوشش آزمون موجود: arcade-bridge-server.test.ts:214-226 (400، پیام «هم‌خوان»، شمارش ردیف‌ها ثابت). وصله‌ای لازم نیست.
- upsert آخرین‌نویس‌برنده از قبل هست: `ON CONFLICT(group_id, game_slug) DO UPDATE` (service.ts:2123-2126) روی UNIQUE مایگریشن ۰۱۴۷ (0147_arcade_results.sql:24) — گزارش دوم همان گروه+بازی همان ردیف را به‌روز می‌کند (آزمون‌های موجود ۲۲۸-۲۵۱ و ۴۶۲-۴۸۲).
- مسیرهای خواندن بازی-ناخنژادند: `sessionGroupResults` ردیف را در `result` برمی‌گرداند (service.ts:2013-2034) و `arcadeResultsOfChild` بدون شرط اسلاگ SELECT می‌کند (service.ts:2149-2158) — ردیف‌های برج خودکار در خلاصه و پروفایل ظاهر می‌شوند.
- صدور توکن برای برج از قبل فعال است: `sessionArcadeOf` (service.ts:1843-1845) روی SESSION_ARCADE_GAMES (types.ts:353) و شاخهٔ arcade در `createSessionGroup` (service.ts:1869-1893) — چند آزمون موجود همین امروز آیتم دوم را tower-fa می‌گذارند و توکنش را می‌گیرند.
- ابطال و audit هم بازی-ناخنژادند: `revokeSessionGroup` توکن‌های پل گروه را ابطال می‌کند (service.ts:2087-2093) و هر گزارش با action «game_arcade_result_report» ثبت می‌شود (service.ts:2134-2145) — بدون تغییر.
- جمع‌بندی: هیچ تغییری در service.ts، هیچ endpoint تازه‌ای (routes.ts:607-615 پابرجا)، و هیچ مایگریشن تازه‌ای — شمارهٔ ۰۱۴۸ برای موج بعد آزاد می‌ماند (docs/MIGRATIONS.md:237).

## ۴) نمایش — خطوط فارسی دقیق و کد نهایی

قواعد قطعی نمایش برج:
- خلاصهٔ جلسه، پایان موفق: «برج برنامه‌ریزی — ۶ سطح · ۵۴ حرکت · ستاره‌ها ۳ از ۳» — levels_done به «X سطح» با ارقام فارسی fa()، سپس moves_total با واژهٔ «حرکت»، سپس ستاره‌ها با خط مشترک موجود (session-mode.js:572). ستاره‌ها همیشه برای completed نشان داده می‌شود، حتی ۰: «ستاره‌ها ۰ از ۳» — رأی: یکنواختی با ترمز و عددخانه (قاعدهٔ Number.isInteger مشترک) و صادق‌بودن عدد؛ completed قرارداداً stars را دارد پس قطعه هرگز مبهم نیست. قطعه‌های مستقل با گارد دفاعی Number.isInteger چک می‌شوند تا metrics ناقص ذخیره‌شدهٔ قدیمی خط نسازد.
- عنوان خط = titleFa سرویس است («برج برنامه‌ریزی» — types.ts:353 از طریق service.ts:2025 و session-mode.js:1191) و نمایش عنوانِ کوتاه‌تر در این چرخه نیست. یادداشت برای supervisor: اگر عنوان کوتاه «برج» ترجیح داده شود، فقط دو رشتهٔ titleFa (types.ts:353 و rehacom.js:245) عوض می‌شود و قالب خط‌ها و پین‌های این سند جز جابه‌جایی آن دو واژه ثابت می‌ماند؛ رأی این سند: حفظ عنوان موجود — تغییر رشتهٔ کاربر-دیدن، افزوده‌فقط نیست و با h1 خود بازی (tower-fa/index.html:19) و مستندات ناسازگار می‌شود.
- خلاصهٔ جلسه، ناتمام: «برج برنامه‌ریزی — ناتمام؛ در این جلسه فقط اجرا شد» — شاخهٔ موجود بازی-ناخنژاد است (session-mode.js:560) و صفر تغییر می‌خواهد.
- بدون ردیف نتیجه: «بدون ثبت نتیجه — فقط اجرا» (session-mode.js:1196) — بدون تغییر.
- پروفایل، پایان موفق: «۱۴۰۵/۰۹/۱۴ · برج برنامه‌ریزی · ۶ سطح · ۵۴ حرکت» — ستاره‌ها در پروفایل نمی‌آید؛ رأی: هم‌تراز سنت خط پروفایل هر دو بازی موجود (student-profile.js:121-134) — پروفایل نمای روند است و خلاصهٔ جلسه نمای نتیجه.
- پروفایل، ناتمام: «۱۴۰۵/۰۹/۱۴ · برج برنامه‌ریزی — ناتمام» — شاخهٔ موجود بازی-ناخنژاد است (student-profile.js:123) و بدون تغییر می‌ماند.
- تخریب نرم حفظ می‌شود: ردیف برجِ بدون levels_done فقط قطعهٔ «حرکت» و ستاره‌ها را نشان می‌دهد و ردیف degraded امروزِ برج (فقط stars/passed) به «ستاره‌ها X از ۳» می‌رسد — هرگز خط خراب.
- هیچ رشتهٔ فارسی یا ارقام فارسی به payload یا DB نمی‌رود؛ فقط در لبهٔ نمایش (همان قاعدهٔ ARCADE-BRIDGE-DESIGN.md:132).

کد نهایی session-mode.js (جایگزین ۵۵۸-۵۷۴؛ بدون کامنت به‌دلیل گیت صفر-کامنت و ratchet front-gate-hygiene.test.ts:32-38؛ همهٔ پین‌های سورس ۳۰۴-۳۰۷ و ۳۱۴ و ۳۳۱ و رفتاری‌های ۲۹۸-۳۷۲ در front-session-mode.test.ts حفظ می‌شوند):

```js
function arcadeResultLineOf(title, r) {
  const end = r?.result?.end_state;
  if (end === 'abandoned') return `${title} — ناتمام؛ در این جلسه فقط اجرا شد`;
  if (end !== 'completed') return null;
  const m = arcadeMetricsOf(r);
  if (!m) return null;
  const parts = [];
  if (Number.isInteger(m.levels_done) || Number.isInteger(m.moves_total)) {
    if (Number.isInteger(m.levels_done)) parts.push(`${fa(m.levels_done)} سطح`);
    if (Number.isInteger(m.moves_total)) parts.push(`${fa(m.moves_total)} حرکت`);
  } else if (Number.isInteger(m.best_tile)) {
    parts.push(`کاشی ${fa(m.best_tile)}`);
    if (Number.isInteger(m.moves_count)) parts.push(`${fa(m.moves_count)} حرکت`);
  } else {
    if (m.ssrt_valid === 1 && typeof m.ssrt_ms === 'number') parts.push(`زمان ایست ${fa(m.ssrt_ms)} میلی‌ثانیه`);
    if (typeof m.stop_rate === 'number' && Number.isFinite(m.stop_rate)) parts.push(`نرخ ایست ${fa(Math.round(m.stop_rate * 100))} درصد`);
  }
  if (Number.isInteger(m.stars)) parts.push(`ستاره‌ها ${fa(m.stars)} از ۳`);
  return `${title} — ${parts.join(' · ')}`;
}
```

کد نهایی student-profile.js (جایگزین ۱۲۱-۱۳۴؛ export تابع پابرجا برای آزمون رفتاری موجود front-student-profile-logic.test.ts:42-70):

```js
export function arcadeRowLineFa(row, gameTitle) {
  const date = arcadeDateFa(row);
  if (row?.end_state === 'abandoned') return `${date} · ${gameTitle} — ناتمام`;
  const m = arcadeMetricsOfRow(row);
  const parts = [date, gameTitle];
  if (m && (Number.isInteger(m.levels_done) || Number.isInteger(m.moves_total))) {
    if (Number.isInteger(m.levels_done)) parts.push(`${fa(m.levels_done)} سطح`);
    if (Number.isInteger(m.moves_total)) parts.push(`${fa(m.moves_total)} حرکت`);
    return parts.join(' · ');
  }
  if (m && Number.isInteger(m.best_tile)) {
    parts.push(`کاشی ${fa(m.best_tile)}`);
    if (Number.isInteger(m.moves_count)) parts.push(`${fa(m.moves_count)} حرکت`);
    return parts.join(' · ');
  }
  if (m && m.ssrt_valid === 1 && typeof m.ssrt_ms === 'number') parts.push(`زمان ایست ${fa(m.ssrt_ms)} میلی‌ثانیه`);
  if (m && typeof m.stop_rate === 'number' && Number.isFinite(m.stop_rate)) parts.push(`نرخ ایست ${fa(Math.round(m.stop_rate * 100))} درصد`);
  return parts.join(' · ');
}
```

تصمیمِ «هلپر مشترک در برابر درون‌هر دو نما»: همان رأی سند عددخانه (بند ۴) پابرجاست — ماژول تازهٔ مشترک در این چرخه ساخته نمی‌شود و شاخهٔ برج درون همین دو تابع نما پیاده می‌شود؛ ratchet پین‌های فرانت (سقف ۱۰۰۳، فقط کاهشی)، بودجهٔ چانک‌ها و واگرایی عمدی دو نما (پروفایل تاریخ جلو می‌آورد و ستاره ندارد) همان سه دلیل سند عددخانه‌اند. راه فرار مستند سند عددخانه (استخراج arcadeLinePartsOf در چرخهٔ بعد) با بازی چهارم دوباره ارزیابی می‌شود.
یادداشت پیاده‌سازی (ادامهٔ نقد راند ۲ سند عددخانه): شاخه‌بندی نمایش در هر دو نما با «حضور levels_done یا moves_total» پیاده می‌شود نه با game_slug (قطعه‌های کد بالا همین را می‌گویند). با اجرای حذف §5-۱۲ سه شاخه هم‌ارزند: ردیف completed برج همیشه دست‌کم یکی از دو کلید برج را دارد و ردیف ترمز و عددخانه هرگز ندارند؛ و اگر metrics برجِ ذخیره‌شده هر دو کلید را از دست داده باشد، خط به‌جای قطعه‌های سطح و حرکت فقط ستاره‌ها را نشان می‌دهد — تخریب نرم، نه خط خراب.

## ۵) آزمون‌های قرارداد — فهرست شماره‌دار برای عامل توسعه/آزمون (۱۳ آینهٔ سند عددخانه + ۲ e2e)

۱. رگرسیون بدون ویرایش: همهٔ موارد موجود arcade-bridge-server.test.ts سبز بمانند — طلایی ترمز (۱۵۷-۱۹۲ و ۴۰۵-۴۲۲)، طلایی عددخانه (۳۴۱-۳۵۹)، upsertها (۲۲۸-۲۵۱ و ۴۶۲-۴۸۲)، نشت سنجه (۵۰۰-۵۱۱)، خواندن پروفایل (۵۱۴-۶۱۴)؛ و هستهٔ پل arcade-bridge-core.test.ts:63-۷۲ و ۳۱۰-۳۱۶. گیت رگرسیون کل قرارداد.
۲. پذیرش طلایی برج completed: slug 'tower-fa'، level_index 6، score_raw 18، duration_ms 240000، age_years 8، metrics {moves_total: 54, perfect_problems: 12, levels_done: 6, stars: 3, passed: 1} → 200، ردیف با group_id گروه و activity_index توکن، audit با actor صادرکننده، metrics_version '1' و metrics_json کامل — آینهٔ طلایی عددخانه (۳۴۱-۳۵۹).
۳. رد برج completed با غیبت تک‌تک کلیدها: سه بارنامه با حذف moves_total، سپس perfect_problems، سپس levels_done → هرکدام 400 VALIDATION_ERROR با path «metrics.*» و پیام فارسی «اجباری»، بدون نوشتن ردیف — آینهٔ ۳۶۱-۳۹۱ (سه حالت به‌جای یکی).
۴. رد score_raw = 19 برای tower-fa در هر دو end_state → 400 با path «score_raw» و پیام فارسی «۰ تا ۱۸»؛ score_raw = 18 پذیرفته شود؛ و score_raw = 4 ترمز همچنان 400 بماند (پین ۴۸۴-۴۹۱).
۵. رد level_index = 7 برای tower-fa → 400 با path «level_index» و پیام «۱ تا ۶»؛ و level_index = 6 و level_index = 3 پذیرفته شوند — سطح schema؛ تولیدکننده در دور completed همیشه اندازهٔ باند را می‌فرستد (بند ۲ سند بازی، D1/D2) و مقدار ۱ فقط برای سازگاری defensive می‌ماند — آینهٔ ۳۶۱-۳۹۱ و ۴۵۲-۴۶۰.
۶. رد ناهم‌خوانی اسلاگ/توکن: توکن tower-fa با slug 'stop-signal-fa' و '2048-fa'، و توکن 2048 با slug 'tower-fa' → 400 پیام «هم‌خوان» از سرویس (service.ts:2115-2117) و شمارش arcade_results ثابت — تعمیم آزمون ۲۱۴-۲۲۶.
۷. upsert آخرین‌نویس‌برنده برای برج: دو POST پیاپی با همان توکن → id ثابت، metrics_json نسخهٔ دوم، updated_at نزول‌ناپذیر — آینهٔ ۴۶۲-۴۸۲.
۸. برج abandoned حداقلی پل (level_index null و score_raw null و metrics {}) پذیرفته شود (آینهٔ ۳۹۳-۴۰۳)؛ برج abandoned با کلید بیرون از دامنه — moves_total: 0 و moves_total: 10001 و perfect_problems: 13 و perfect_problems: -1 و levels_done: 0 و levels_done: 7 — هرکدام 400 VALIDATION_ERROR (دامنهٔ پایه روی abandoned هم، هم‌الگوی ۲۹۹-۳۰۱ و ۴۹۳-۴۹۸)؛ برج abandoned با metrics {stars: 2, passed: 1} پذیرفته شود (الگوی ۲۹۴-۲۹۸).
۹. نمایش خلاصه — طلایی رفتاری تازه در front-session-mode.test.ts (import واقعی arcadeResultLineOf): completed با metrics_json {levels_done: 3, moves_total: 14, stars: 2, passed: 1} عیناً «برج برنامه‌ریزی — ۳ سطح · ۱۴ حرکت · ستاره‌ها ۲ از ۳»؛ stars = 0 → «ستاره‌ها ۰ از ۳»؛ بدون levels_done → «برج برنامه‌ریزی — ۱۴ حرکت · ستاره‌ها ۲ از ۳» (تخریب نرم)؛ abandoned → «برج برنامه‌ریزی — ناتمام؛ در این جلسه فقط اجرا شد»؛ بدون رقم لاتین در خروجی؛ و هر پین ترمز/عددخانه فعلی (۲۹۸-۳۷۲) بدون تغییر سبز بماند.
۱۰. نمایش پروفایل — طلایی رفتاری تازه در front-student-profile-logic.test.ts: completed ردیف با metrics_json {levels_done: 3, moves_total: 14, stars: 2, passed: 1} → «۱۴۰۵/۰۹/۱۴ · برج برنامه‌ریزی · ۳ سطح · ۱۴ حرکت» بدون «ستاره» و بدون رقم لاتین؛ abandoned → «۱۴۰۵/۰۹/۱۴ · برج برنامه‌ریزی — ناتمام»؛ خطوط ترمز/عددخانه فعلی (۴۹-۶۹) پایدار بمانند.
۱۱. پیام‌های فارسی همهٔ جزئیات 400 برای شاخهٔ superRefine برج (الگوی assert فارسی بودن arcade-bridge-server.test.ts:324) — شامل موارد ۳، ۴، ۵.
۱۲. نشت سنجه بین سه بازی (قرارداد §5-۱۲): (الف) بارنامهٔ tower-fa با metrics {ssrt_ms: 100, best_tile: 64, moves_count: 10, moves_total: 54, perfect_problems: 12, levels_done: 6, stars: 3, passed: 1} → 200 اما metrics_json ذخیره‌شده عیناً {moves_total: 54, perfect_problems: 12, levels_done: 6, stars: 3, passed: 1}؛ (ب) بارنامهٔ 2048-fa با moves_total در metrics → حذف پیش از ذخیره؛ (ج) بارنامهٔ ترمز با perfect_problems → حذف پیش از ذخیره — تعمیم آزمون ۵۰۰-۵۱۱ به سه‌ضلعی.
۱۳. سطح جلسه و پروفایل و دانلود: پس از POST برج، `GET /api/games/session-links/:id/results` برای آن آیتم `no_record: false` و `result.metrics_json` با moves_total برگرداند (زنجیرهٔ ۴۲۴-۴۵۰ این بار با tower-fa آیتم اول) و خواندن پروفایل arcadeResultsOfChild ردیف را ببیند (الگوی ۵۹۳-۶۱۳). گارد دانلود: هیچ — خروجی CSV گزارش بازی (routes.ts:470-481) فقط از game_sessions/game_attempts می‌خواند و arcade_results در آن نیست؛ آزمون تازه‌ای برای دانلود تعریف نمی‌شود.
۱۴. e2e مرورگر — فایل تازهٔ e2e/browser/tower-session.spec.ts آینهٔ adadkhaneh-session.spec.ts: دور درون‌جلسهٔ برج با سرور واقعی — ساخت نشست با tower-fa آیتم اول و pursuit-rotor-fa خاتمه، iframe با src `/arcade/tower-fa/?bridge=…&ai=0` (بدون سن — شکاف P3 سطر ۳۰۰ سند همین بند)، حل واقعی هر شش مسألهٔ باند محافظه‌کار (سطح‌های ۱ تا ۳ — بدون سن، D1 باند ۴-۶) با ضربهٔ انتخاب-رهاکردن روی .peg-zone، **یک POST completed در پایان باند** (گزارش میان‌راهی ممنوع — D2 سند بازی و رأی ناظر) با game_slug 'tower-fa' و level_index=3 و score_raw=9 و metrics {moves_total: 18, perfect_problems: 6, levels_done: 3, stars: 3, passed: 1}، seq_done با index=0، خلاصهٔ جلسه با خط کامل «برج برنامه‌ریزی — ۳ سطح · ۱۸ حرکت · ستاره‌ها ۳ از ۳» — مجموع کمینهٔ باند ۳سطحی ۴+۶+۸=۱۸ است — الگوی مرورگری موجود برج در arcade-session.spec.ts:184 و تشخیص دو-شاخه‌ای به‌سبک ۳۴۶-۳۵۵ سند عددخانه.
۱۵. e2e مرورگر — در همان فایل تازه: دور مستقل برج بدون هیچ تماس /api/arcade و با صف معلق خالی __arcade_bridge_pending (الگوی adadkhaneh-session.spec.ts:165-211)؛ و آزمون مرورگری موجود برج (arcade-session.spec.ts:184) بدون ویرایش سبز بماند.

## ۶) اثر بر مصرف‌کننده‌های موجود — فهرست کامل

| # | مصرف‌کننده | ارجاع امروز | رأی |
|---|---|---|---|
| ۱ | schema بارنامه | routes.ts:122-200 | تغییر در همین چرخه (بند ۲) |
| ۲ | نوع payload | types.ts:415-436 | تغییر افزوده‌ای (بند ۲) |
| ۳ | درج/به‌روزرسانی و چک اسلاگ | service.ts:2115-2128 | امن — صفر تغییر (بند ۳) |
| ۴ | صدور توکن و خواندن‌ها | service.ts:1843-1845، 1869-1893، 2013-2034، 2149-2158 | امن — tower-fa از قبل ثبت است (types.ts:353) |
| ۵ | تولیدکنندهٔ ترمز | stop-signal.js:650، 856 | امن — transform فقط کلیدهای برج را از بارنامهٔ ترمز حذف می‌کند؛ بارنامهٔ ترمز عیناً قبول می‌شود |
| ۶ | تولیدکنندهٔ عددخانه | 2048-fa (shell.js و گزارش کاشی) | امن — همان |
| ۷ | خودِ برج | tower.js:26-75، 118، 390-457، 485-517 | تغییر در همین چرخه — اتصال پل و payload سمت بازی؛ کار عامل ۳-ا/توسعه، خارج از دامنهٔ سروری این سند |
| ۸ | پل نتیجه | arcade-bridge.js:177-188، 326-342، 359-391 | امن — بازی-ناخنژاد |
| ۹ | نمایش خلاصهٔ جلسه | session-mode.js:48-59، 546-574، 1186-1212، 1307 | تغییر در همین چرخه (بند ۴، شاخهٔ برج) |
| ۱۰ | نمایش پروفایل | student-profile.js:95-146 | تغییر در همین چرخه (بند ۴) |
| ۱۱ | رجیستری بازی | rehacom.js:243-254، 310، 335 | امن — ثبت برج از قبل هست؛ صفر تغییر |
| ۱۲ | آزمون هستهٔ پل | arcade-bridge-core.test.ts:63-72، 310-316 | امن — سطح تولیدکننده |
| ۱۳ | آزمون سرور پل | arcade-bridge-server.test.ts (همهٔ بندهای فهرست‌شده در بند ۵-۱) | امن بدون ویرایش؛ موارد تازه در بند ۵ |
| ۱۴ | آزمون نمایش خلاصه | front-session-mode.test.ts (پین‌های ۵۸، ۲۷۲، ۳۰۴-۳۰۷، ۳۱۴، ۳۳۱ و رفتاری ۲۹۸-۳۷۲) | امن با شرط حفظ پین‌ها؛ موارد برج تازه (بند ۵-۹) |
| ۱۵ | آزمون منطق پروفایل | front-student-profile-logic.test.ts:42-70 | نیازمند افزودن — مورد برج تازه (بند ۵-۱۰) |
| ۱۶ | e2e مرورگر | arcade-session.spec.ts:72، 184؛ adadkhaneh-session.spec.ts | امن — فایل تازه در بند ۵-۱۴ و ۵-۱۵ |
| ۱۷ | باندل‌های ساخته‌شده | worker/bundle.js؛ worker/games-bundle.js | امن — با build بازتولید می‌شوند |
| ۱۸ | مایگریشن | migrations/0147_arcade_results.sql:14-26؛ docs/MIGRATIONS.md:197 | امن — metrics_json TEXT؛ مایگریشن تازه در این چرخه ممنوع (بعدی ۰۱۴۸) |
| ۱۹ | مستندات | ARCADE-BRIDGE-DESIGN.md:34-75؛ STATUS.fa.md:18؛ UI-REWRITE-DESIGN.md:80؛ CHANGELOG.md:1 | امن — مستند |
| ۲۰ | سن والد → قاب arcade | session-mode.js:256-261 (frameSrcFor)؛ ADADKHANEH-DESIGN.md:148 | امن — بدون تغییر؛ محدودیت مشترک همهٔ arcadeها (سن درون‌جلسه از localStorage می‌آید، نه پارامتر قاب) پابرجاست |

نکتهٔ تولیدکننده برای عامل توسعهٔ بازی: **یک گزارش در هر دور، در پایان باند** — لحظهٔ گزارش = نمایان‌شدن پنل «برج ساخته شد» آخرین سطح باند (showLevelDone با level+1 ≥ اندازهٔ باند)؛ پیش از پنهان‌شدن پنل یا تغییر متن دکمهٔ بعدی، تا «پایان» هرگز لمس نشود گزارش از دست نرود. گزارش میان‌راهی (پس از هر سطح) ممنوع: buildAbandonedBody پل (arcade-bridge.js:326-342) از lastPayload مشتق می‌کند و payloadِ completedِ میانه با passed:1 در ردیف abandoned می‌نشست — نقض بند ۲ سند پل. فرمول score_raw قطعی است: **جمع ستاره‌های سطح‌ها، ۰ تا ۱۸** (رأی ناظر، سطر ۱۵۵)؛ در abandoned پل خودش null می‌دهد. کلیدها با همین نام‌ها (moves_total و perfect_problems و levels_done) بین سند سرور و سند بازی پین شده‌اند.
