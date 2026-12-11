# طراحی موتور محاسبهٔ نتایج بازی‌ها — R1-D2

نسخهٔ سند: ۱٫۰ · تاریخ: ۲۰۲۶-۱۲-۰۴ · مالک: تیم طراحی · ورودی: سند پژوهش ترتیب RehaCom، لایه‌های فعلی scoring و report و stages و evidence و quality

وضعیت: سند طراحی (بدون تغییر کد). پیاده‌سازی در موج بعد با همین قرارداد انجام می‌شود.

---

## ۰) هدف و دامنه

موتور محاسبهٔ نتایج، لایه‌ای خالص و قطعی است که از پاسخ‌های خام هر جلسه، خروجی قابل‌گزارش می‌سازد:

۱. سنجهٔ کانونی برای هر تلاش (per-attempt metrics) با نام‌های ثابت.
۲. تجمیع یک فعالیت و سپس تجمیع جلسهٔ چندفعالیتی تبلت (۲ تا ۴ فعالیت).
۳. نمرهٔ مقیاس‌شدهٔ سنی ۰ تا ۱۰۰ با برچسب کیفی فارسی، بر پایهٔ نردبان سختی موجود (بدون هیچ دادهٔ هنجاری ساخته‌شده).
۴. خطوط گزارش فارسی درمانگر با رقم فارسی و خط روند نسبت به جلسهٔ قبل.
۵. ذخیره‌سازی فقط-افزودنی و یک نقطهٔ API کوچک.

قواعد سخت سند:

- هیچ وابستگی بیرونی جدید؛ هیچ شکستنی در مسیرهای نمره‌دهی فعلی (metrics_json و summary_json و adaptive_json و quality_json دست‌نخورده می‌مانند).
- توابع موتور خالص‌اند: بدون دسترسی به DB، بدون Date.now، بدون Math.random، بدون خواندن متغیر محیطی؛ همهٔ ورودی‌ها پارامتراند.
- رشتهٔ فارسی فقط در توابع رندرِ خطوط گزارش تولید می‌شود؛ ساختار دادهٔ موتور اعداد لاتین دارد و ارقام فارسی فقط در لبهٔ نمایش ساخته می‌شوند.
- مایگریشن فقط-افزودنی؛ بدون DELETE روی هیچ جدول بازی.
- هیچ رشتهٔ کلید پاسخ، هیچ راز و هیچ تفسیر بالینی خودکار در خروجی نیست؛ برچسب‌ها توصیفی نسبت به نردبان همان فعالیت‌اند نه تشخیصی.

---

## ۱) وضع موجود و لایه‌های بازاستفاده

موتور از نو ابداع نمی‌کند؛ این اجزا عیناً بازاستفاده می‌شوند:

| لایهٔ فعلی | آنچه موتور از آن می‌گیرد |
|---|---|
| pure.ts — scoreAttempt | ScoredAttempt هر تلاش با فیلدهای correct و rtMs و rtValid و commission و omission و numlineErrorPct و scanFalse و scanMissed و scanSpies و congruent و match و nbackFa و nbackMissed و spanLen و schulteAcc و schulteErrors و schulteAllTouched |
| pure.ts — computeMetricValue | محاسبهٔ فرمول رجیستری (accuracy و median_rt و scan_fa و span_max و غیره) روی تلاش‌های probe |
| scoring.ts — summarizeAttempts | خلاصهٔ آماری جلسهٔ گو/نوگو-گونه: مجموع‌ها، درصد گو/نوگو، RT میانه/میانگین/انحراف/ضریب تغییرپذیری، بلوک‌ها، رفتار و zero_denominator |
| registry.ts — GAME_KINDS | شناسهٔ سنجه‌های موتور هر kind (engine_metrics)، قاعدهٔ stage_rule با آستانه‌های pass و star2 و star3، سقف نردبان (bank_caps) |
| stages.ts — stageOutcomeFor و stageProgressOfKind | گذر و ستاره و بازکردن مرحله از روی خلاصه |
| evidence.ts — buildEvidenceDossier | نشانه‌های آرامش (پراکندگی RT، افت دقت، پیش‌ضربه، پوشش شواهد) برای آستانه‌های کیفیت |
| quality.ts — assessQuality | حکم کیفیت جلسه؛ موتور آن را بازخوانی می‌کند نه بازمحاسبه |
| protocol.ts — bandForAge | نگاشت سن به باند ۴ تا ۶ و ۷ تا ۱۲ با پیش‌فرض ۷ تا ۱۲ برای سن نامعلوم |
| report.ts — buildComparison | سری زمانی سنجه‌ها بین جلسه‌ها؛ موتور خط روند فارسی را روی همان می‌سازد |

تصمیم بنیادی: خلاصهٔ گو/نوگو-گونهٔ فعلی (SessionSummary در scoring.ts) ساختار واحدی برای همهٔ kind نیست (سقف span و خطای numline و schulte را پوشش کامل نمی‌دهد). موتور نتایج «روی» آن می‌نشیند: برای هر فعالیت یک ActivityAggregate می‌سازد که هم خلاصهٔ فعلی را بازاستفاده می‌کند و هم سنجه‌های kind-خاص را با computeMetricValue و خوانش مستقیم ScoredAttempt تکمیل می‌کند.

---

## ۲) تحویل الف — سنجه‌های هر تلاش

### ۲-۱) قرارداد نام‌گذاری

- نام کانونی هر سنجهٔ تلاش یک رشتهٔ snake_case لاتین ثابت است؛ در AttemptMetricKey شمارش‌پذیر تعریف می‌شود و هرگز تغییر معنا نمی‌گیرد (تغییر معنا فقط با بامپ RESULTS_ENGINE_VERSION).
- نام سنجهٔ سطح جلسه = همان شناسهٔ رجیستری موجود (game_metrics یا engine_metrics در registry.ts). هیچ شناسهٔ جدیدی برای سنجه‌هایی که از قبل وجود دارند ساخته نمی‌شود.
- هر سنجهٔ تلاش یا از فیلد ScoredAttempt می‌آید یا از ستون‌های شواهد موجود game_attempts؛ هیچ ستون خام جدیدی لازم نیست.

### ۲-۲) کلیدهای کانونی تلاش

| کلید کانونی | منبع | واحد | شرح |
|---|---|---|---|
| accuracy | correct در ScoredAttempt | ۰ یا ۱ | درستی آزمون |
| rt_ms | rtMs وقتی rtValid درست است | ms | زمان واکنش معتبر؛ نامعتبرها null |
| commission | commission | ۰ یا ۱ | پاسخ به غیرهدف |
| omission | omission | ۰ یا ۱ | بی‌پاسخ در پنجره |
| is_go | isGo | ۰ یا ۱ | هدف/غیرهدف در گو/نوگو |
| timed_out | timedOut | ۰ یا ۱ | اتمام پنجره بدون انتخاب |
| numline_error_pct | numlineErrorPct | percent | قدرمطلق خطای جای عدد نسبت به بازه |
| scan_false_count | scanFalse | count | لمس هم‌نوع در موج |
| scan_missed_count | scanMissed | count | جاسوس جاافتاده |
| scan_spies_count | scanSpies | count | شمار جاسوس‌های موج |
| scan_distractors_count | scanDistractors | count | شمار مزاحم موج |
| congruent | congruent | ۰ یا ۱ | هم‌خوان بودن آزمون در استروپ/فلانکر |
| match | match | ۰ یا ۱ | همسان بودن آزمون در n-back |
| nback_fa | nbackFa | ۰ یا ۱ | هشدار کاذب (گفتن «همان است» به ناهمسان) |
| nback_missed | nbackMissed | ۰ یا ۱ | جاانداختن همسان |
| span_len | spanLen | score | طول دنبالهٔ کامل درست (فقط وقتی آزمون درست) |
| schulte_acc | schulteAcc | score | نسبت جای‌گذاری درست جدول (۰ تا ۱) |
| schulte_errors | schulteErrors | count | شمار خطای لمس جدول |
| schulte_all_touched | schulteAllTouched | ۰ یا ۱ | کامل لمس‌شدن جدول در زمان |
| used_ms | rtMs (برای schulte از used_ms پاسخ) | ms | زمان مصرف‌شدهٔ جدول |
| presented_at_ms | ستون presented_at_ms | ms | مُهر نمایش واقعی |
| premature_count | ستون premature_count | count | پاسخ پیش‌ضربه |
| multiple_count | ستون multiple_count | count | لمس چندگانه |
| out_of_surface_count | ستون out_of_surface_count | count | لمس بیرون سطح |
| frame_drops | ستون frame_drops | count | افت فریم حین نمایش |
| window_ms | ستون window_ms | ms | پنجرهٔ عملیاتی همان آزمون |

### ۲-۳) نگاشت ده نوع بازی به سنجه‌ها

ستون «سنجهٔ جلسه» شناسه‌های رجیستری موجود است؛ موتور مقدار آن‌ها را با computeMetricValue روی تلاش‌های probe می‌سازد و به‌همراه آمارهٔ RT جلسه در ActivityMetricValue می‌گذارد.

| kind | نوع آیتم | سنجه‌های تلاش این kind | سنجه‌های جلسه (شناسهٔ موجود) |
|---|---|---|---|
| gonogo | touch_report | accuracy، commission، omission، is_go، rt_ms، premature_count | accuracy_gonogo، median_rt_gonogo، commission_gonogo، omission_gonogo، correct_go_pct_gonogo، correct_nogo_pct_gonogo، commission_pct_gonogo، omission_pct_gonogo |
| numline | numline | accuracy، numline_error_pct، rt_ms | pct_error_numline (بانک موجود در game_metrics) و accuracyِ همان بسته |
| scan | scan | accuracy، scan_false_count، scan_missed_count، scan_spies_count، scan_distractors_count، rt_ms (نخستین لمس) | scan_fa_pct، scan_miss_pct |
| stroop | stroop | accuracy، congruent، timed_out، rt_ms | stroop_congruent_acc_pct، stroop_incongruent_acc_pct، stroop_interference_ms |
| flanker | flanker | accuracy، congruent، timed_out، rt_ms | flanker_congruent_acc_pct، flanker_incongruent_acc_pct، flanker_interference_ms |
| nback | nback | accuracy، match، nback_fa، nback_missed، timed_out، rt_ms | nback_match_pct، nback_nonmatch_pct، nback_false_alarm_pct، nback_miss_pct |
| corsi | corsi | accuracy، span_len، omission | corsi_span_max |
| span | span | accuracy، span_len، omission | digitspan_span_max |
| simon | simon | accuracy، span_len، omission | simon_span_max |
| schulte | schulte | schulte_acc، schulte_errors، schulte_all_touched، used_ms، timed_out، accuracy | accuracy_schulte، total_time_ms (میانهٔ زمان جدول‌ها)، error_count_schulte |

آمارهٔ RT سطح فعالیت (میانه و میانگین و انحراف معیار و ضریب تغییرپذیری و کمینه و بیشینه) برای همهٔ kind‌های دارای rt_ms با همان منطق summarizeAttempts ساخته می‌شود (فیلتر correct و rtValid و کف RT همان kind)؛ برای corsi و span و simon و numline آمارهٔ RT اختیاری است و فقدانش صفرمخرجم نیست.

### ۲-۴) قواعد مخرج صفر و فیلترها

- سنجه‌های درصدی رجیستری فقط روی تلاش‌های probe محاسبه می‌شوند (همان قرارداد فعلی finish).
- مجموع‌های رفتاری و شواهد روی همهٔ تلاش‌ها (train و probe) است — بازاستفادهٔ عین summarizeAttempts.
- مخرج صفر: هر سنجه‌ای که مخرجش صفر است (مثل nogo=۰ در گو/نوگو) به‌جای عدد، مقدار null با پرچم defined=false و یادداشت فارسی در zero_denominator می‌گیرد — الگوی فعلی حفظ می‌شود.
- RT زیر کف kind (rtValid=false) از همهٔ آماره‌های زمانی حذف ولی در دقت باقی می‌ماند؛ rt_ms نامعتبر با MAX_RT_MS فعلی (۱۲۰۰۰۰) قبلاً در submitAttempt null شده است.

---

## ۳) تحویل ب — تجمیع جلسه

### ۳-۱) جای فایل و مرز خلوص

فایل پیشنهادی: src/domain/games/results.ts — فقط توابع خالص و ثابت‌های لنگر؛ هیچ import از DB یا Hono. لایهٔ اتصال به DB در service.ts می‌ماند (بارگذاری تلاش‌ها، فراخوانی scoreAttempt، ذخیرهٔ خروجی). این الگو عین جداسازی scoring.ts و quality.ts از service.ts است.

### ۳-۲) نوع‌ها و امضاها

بدون کامنت؛ شرح هر عضو در متن سند آمده است.

```ts
import type { GameKind } from './registry';
import type { AgeBandId } from './protocol';
import type { SessionValidity, MetricUnit } from './types';
import type { ScoredAttempt } from './pure';
import type { AttemptEvidence } from './scoring';
import type { QualityVerdict } from './quality';

export const RESULTS_ENGINE_VERSION = '1.0.0';

export type AttemptMetricKey =
  | 'accuracy' | 'rt_ms' | 'commission' | 'omission' | 'is_go' | 'timed_out'
  | 'numline_error_pct'
  | 'scan_false_count' | 'scan_missed_count' | 'scan_spies_count' | 'scan_distractors_count'
  | 'congruent' | 'match' | 'nback_fa' | 'nback_missed'
  | 'span_len' | 'schulte_acc' | 'schulte_errors' | 'schulte_all_touched' | 'used_ms'
  | 'presented_at_ms' | 'premature_count' | 'multiple_count' | 'out_of_surface_count'
  | 'frame_drops' | 'window_ms';

export interface AttemptMetricRow {
  key: AttemptMetricKey;
  value: number | null;
  unit: MetricUnit | 'ratio';
}

export function attemptMetricsOf(scored: ScoredAttempt, evidence: AttemptEvidence | null): AttemptMetricRow[];

export interface ActivityMetricValue {
  metric_id: string;
  title_fa: string;
  value: number | null;
  unit: MetricUnit;
  higher_is_better: boolean;
  probe_count: number;
  defined: boolean;
}

export interface ActivityStageInfo {
  id: string;
  index: number;
  title_fa: string;
  passed: boolean;
  stars: number;
}

export interface ActivityAggregateInput {
  kind: GameKind;
  mission_ref: string;
  mission_title_fa: string | null;
  scored: ScoredAttempt[];
  evidence: AttemptEvidence[];
  stage: ActivityStageInfo | null;
}

export interface ActivityAggregate {
  kind: GameKind;
  mission_ref: string;
  attempt_count: number;
  probe_count: number;
  metrics: ActivityMetricValue[];
  rt: { median: number | null; mean: number | null; sd: number | null; cv: number | null; count: number };
  stage: ActivityStageInfo | null;
}

export function aggregateActivity(input: ActivityAggregateInput): ActivityAggregate;

export interface AgeScoredActivity extends ActivityAggregate {
  band_score: number | null;
  band_label_fa: string | null;
  age_band: AgeBandId | null;
  age_assumed: boolean;
}

export function scoreActivityForAge(aggregate: ActivityAggregate, age: number | null): AgeScoredActivity;

export interface SessionAggregateInput {
  activities: AgeScoredActivity[];
  purpose: 'training' | 'assessment';
  validity: SessionValidity;
  quality_verdict: QualityVerdict;
  age: number | null;
}

export interface SessionResult {
  activity_count: number;
  attempt_count: number;
  composite_score: number | null;
  composite_label_fa: string | null;
  age_band: AgeBandId | null;
  age_assumed: boolean;
  purpose: 'training' | 'assessment';
  validity: SessionValidity;
  quality_verdict: QualityVerdict;
  activities: AgeScoredActivity[];
}

export function combineSessionActivities(input: SessionAggregateInput): SessionResult;

export type MetricDirection = 'improved' | 'declined' | 'stable';

export interface MetricDelta {
  metric_id: string;
  title_fa: string;
  unit: MetricUnit;
  higher_is_better: boolean;
  previous: number;
  current: number;
  change: number;
  direction: MetricDirection;
}

export function metricDeltaOf(current: number, previous: number, higherIsBetter: boolean, epsilon: number): { change: number; direction: MetricDirection };
export function sessionTrendOf(current: SessionResult, previous: SessionResult | null, epsilon: number): MetricDelta[];

export function activityLineFa(activity: AgeScoredActivity): string;
export function sessionLineFa(result: SessionResult, dateFa: string | null): string;
export function trendLineFa(delta: MetricDelta): string;
```

### ۳-۳) قواعد تجمیع فعالیت

۱. aggregateActivity برای خلاصهٔ آماری و رفتاری از summarizeAttempts(scored, evidence, blockSize) بازاستفاده می‌کند (blockSize از پروتکل باند سنی می‌آید؛ خالص بودن حفظ می‌شود چون blockSize ورودی است).
۲. سنجه‌های رجیستری با computeMetricValue روی probeScored ساخته می‌شوند — همان مسیر فعلی finish بدون تکرار منطق.
۳. span_max برای corsi و span و simon با فرمول span_max موجود روی همهٔ تلاش‌های probe می‌آید (بلندترین دنبالهٔ کامل درست).
۴. stage در ورودی می‌آید؛ محاسبهٔ آن با stageOutcomeFor هنگام اتصال به service انجام می‌شود (همان قرارداد فعلی finish) تا موتور خالص بماند.
۵. attempt_count شمار همهٔ تلاش‌ها و probe_count شمار تلاش‌های probe است؛ هر دو حتی وقتی هیچ سنجه‌ای معرف نیست مقدار عددی دارند.
۶. خروجی به دو رقم اعشار گرد می‌شود (الگوی rounding فعلی scoring).

### ۳-۴) جلسهٔ چندفعالیتی تبلت

حالت تبلت در هر اجرا ۲ تا ۴ فعالیت می‌دواند. قرارداد:

- هر فعالیت همچنان یک game_session با چرخهٔ فعلی خودش است (start و attempts و finish)؛ هیچ چرخهٔ جدیدی ساخته نمی‌شود.
- گروه‌سازی با ستون افزودهٔ session_group_id روی game_sessions انجام می‌شود؛ ترتیب فعالیت‌ها با activity_index (۰ مبنا) که سرور هنگام start از شمار جلساتِ همان گروه می‌سازد.
- شروع گروه: بدنهٔ POST /api/m/:token/start یک فیلد اختیاری additive می‌گیرد (session_group_id اختیاری، رشتهٔ ۸ تا ۶۴ نویسه). کلاینت‌های فعلی بدون این فیلد عین رفتار قبلی دارند؛ کلاینت تبلت همان شناسهٔ گروه را در start همهٔ فعالیت‌های آن اجرا می‌فرستد.
- combineSessionActivities ترتیب فعالیت‌ها را با activity_index مرتب می‌کند و composite_score را میانگین سادهٔ هم‌وزن band_score فعالیت‌هایی می‌گیرد که score غیرتهی دارند؛ فعالیت‌های بی‌امتیاز از میانگین کنار می‌روند اما در activity_count می‌مانند و یادداشت می‌گیرند.
- هم‌وزن بودن عمدی است: وزن‌دهی هدف-محور (مثلاً دو برابر شدن فعالیتِ هدف درمانی) تا درمانگر در نسخهٔ بعد تصمیم بگیرد؛ اینجا پیچیدگی بی‌مصداق اضافه نمی‌شود.
- روند (trend) همیشه در سطح فعالیت و شناسهٔ سنجهٔ همان kind مقایسه می‌شود؛ مقایسهٔ بین kind ممنوع است (دقت گو/نوگو با دقت استروپ یکسان‌انگاشته نمی‌شود).
- جلسهٔ قبلی مرجع روند: آخرین جلسهٔ همان mission_ref با validity نابرابر invalid و پیش از جلسهٔ جاری؛ انتخابش در service است، نه در موتور.

---

## ۴) تحویل ج — معیار سنی

### ۴-۱) اصل طراحی

- هیچ دادهٔ هنجاری ساخته یا ادعا نمی‌شود. همهٔ لنگرهای عددی از سه منبع موجود می‌آیند: آستانه‌های گذر و ستارهٔ stage_rule در registry.ts، آستانه‌های سازگاری در adaptive.ts، و آستانه‌های نشانه‌ها در evidence.ts. هر عددِ لنگر در همین سند در جدول ثبت و در کد به‌صورت ثابتِ نام‌دار با همین مبنا می‌آید؛ وضعیت آن‌ها عین وضعیت مبنایشان است (پیشنهادی تا پیلوت مرکز قطعی‌شان کند).
- نگاشت خطی تکه‌تکه (piecewise-linear) بین لنگرها؛ کاملاً قطعی و بازتولیدپذیر؛ خروجی ۰ تا ۱۰۰ گردشده.
- سقف دامنهٔ سنی از همان bandForAge فعلی می‌آید؛ نردبان هر kind از stageList همان باند سنی می‌آید — هم‌خوان با بند ۵ سند پژوهش (سن مبناست نه بیماری).

### ۴-۲) مجموعه‌های لنگر

مجموعهٔ A — دقت‌گونه (هرچه بالاتر بهتر؛ لنگرها از stage_rule موجود):

| مقدار خام | امتیاز | مبنا |
|---|---|---|
| ۰ | ۰ | کف |
| ۶۵ | ۶۰ | آستانهٔ گذر ACCURACY_STAGE_RULE |
| ۷۸ | ۷۵ | آستانهٔ دوستاره |
| ۸۸ | ۹۰ | آستانهٔ سه‌ستاره |
| ۱۰۰ | ۱۰۰ | سقف |

مجموعهٔ A-گو و A-نوگو برای گو/نوگو (لنگرها از GONOGO_STAGE_RULE موجود):

| خام گو | امتیاز | خام نوگو | امتیاز |
|---|---|---|---|
| ۰ | ۰ | ۰ | ۰ |
| ۷۰ | ۶۰ | ۶۰ | ۶۰ |
| ۸۰ | ۷۵ | ۷۵ | ۷۵ |
| ۹۰ | ۹۰ | ۸۵ | ۹۰ |
| ۱۰۰ | ۱۰۰ | ۱۰۰ | ۱۰۰ |

مجموعهٔ B — کیفیت‌گونه (هرچه پایین‌تر بهتر؛ لنگرها از آستانه‌های adaptive و evidence):

| سنجه | لنگرها (خام → امتیاز) | مبنا |
|---|---|---|
| commission_pct و scan_fa_pct و scan_miss_pct و nback_fa_pct و nback_miss_pct | ۰→۹۰ · ۱۰→۷۵ · ۲۵→۵۰ · ۱۰۰→۰ | آستانه‌های HARDER_COMMISSION_PCT و EASIER_COMMISSION_PCT در adaptive.ts و الگوی نشانه‌های evidence |
| mean_error_pct (numline) | ۰→۹۵ · ۱۰→۷۵ · ۲۵→۵۰ · ۱۰۰→۰ | همان الگوی B؛ مقدار کف ۹۵ برای جداشدن از دقت صفرخطا |
| interference_ms (استروپ/فلانکر) | ۰→۹۰ · ۱۰۰→۷۵ · ۳۰۰→۵۰ · ۱۰۰۰→۰ | پیشنهادی؛ با پیلوت قطعی می‌شود |
| schulte_errors | ۰→۹۰ · ۱→۷۵ · ۳→۵۰ · ۱۰→۰ | پیشنهادی؛ هم‌مقیاس با جدول‌های بانک |
| rt_cv | ۰٫۲۰→۹۰ · ۰٫۳۵→۷۵ · ۰٫۵۰→۵۰ · ۱٫۰۰→۰ | CV_OK و CV_WATCH در evidence.ts |

مجموعهٔ C — نردبان دنباله برای corsi و span و simon (لنگرها از bank_caps موجود stages):

| kind | لنگرها (طول دنباله → امتیاز) |
|---|---|
| corsi و simon (سقف مراحل ۲ و ۳ و ۴ و ۵) | ۰→۲۰ · ۲→۴۰ · ۳→۵۵ · ۴→۷۰ · ۵→۸۵ · ۶→۱۰۰ |
| span (سقف مراحل ۳ و ۴ و ۵ و ۶) | ۰→۲۰ · ۳→۴۰ · ۴→۵۵ · ۵→۷۰ · ۶→۸۵ · ۷→۱۰۰ |

### ۴-۳) ترکیب امتیاز فعالیت

- مؤلفهٔ اصلی (وزن ۰٫۷۰): نگاشت سنجهٔ اصلی هر kind با مجموعهٔ مناسب.
- مؤلفهٔ دوم (وزن ۰٫۲۰): سنجهٔ کیفی ویژهٔ kind.
- مؤلفهٔ پایداری (وزن ۰٫۱۰): rt_cv فقط برای kind‌های زمان‌دار با دست‌کم ۵ زمان واکنش معتبر (همان CV_MIN_RT_COUNT فعلی)؛ برای بقیهٔ kindها تهی.
- بازتوزیع: هر مؤلفهٔ تهی از ترکیب حذف و وزنش میان مؤلفه‌های موجود به‌نسبت بازتوزیع می‌شود؛ مثال: بدون پایداری، امتیاز = (۰٫۷×اصلی + ۰٫۲×دوم) ÷ ۰٫۹. اگر همه تهی باشند امتیاز null است.
- گیت n-back: اگر ملاک تسلط فعلی (nbackMasteryGateOf: دقت ≥ گذر و hit ≥ ۵۰٪) برقرار نباشد، امتیاز مؤلفهٔ اصلی سقف ۵۵ می‌گیرد تا دقت بالای شانس با جاانداختن همسان‌ها جایزه نگیرد.

جدول مؤلفه‌ها به ازای ده نوع:

| kind | اصلی (۰٫۷۰) | دوم (۰٫۲۰) | پایداری (۰٫۱۰) |
|---|---|---|---|
| gonogo | میانگین نگاشت A-گو و A-نوگو | commission_pct (مجموعهٔ B) | rt_cv |
| numline | accuracy با مجموعهٔ A | mean_error_pct با مجموعهٔ B | تهی |
| scan | accuracy با مجموعهٔ A | بیشینهٔ fa و miss با مجموعهٔ B | تهی |
| stroop | accuracy با مجموعهٔ A | interference_ms با مجموعهٔ B | rt_cv |
| flanker | accuracy با مجموعهٔ A | interference_ms با مجموعهٔ B | rt_cv |
| nback | accuracy با مجموعهٔ A + گیت hit | nback_fa_pct با مجموعهٔ B | rt_cv |
| corsi | span_len با مجموعهٔ C | accuracy با مجموعهٔ A | تهی |
| span | span_len با مجموعهٔ C | accuracy با مجموعهٔ A | تهی |
| simon | span_len با مجموعهٔ C | accuracy با مجموعهٔ A | تهی |
| schulte | schulte_acc با مجموعهٔ A | schulte_errors با مجموعهٔ B | تهی (زمان جدول فقط خام گزارش می‌شود) |

### ۴-۴) برچسب کیفی فارسی

برچسب‌ها توصیفیِ وضعیت نسبت به نردبان همان فعالیت‌اند؛ هیچ برچسب تشخیصی، رتبهٔ اجتماعی یا پیام شکست در آن‌ها نیست. این برچسب‌ها فقط به درمانگر می‌روند.

| بازهٔ امتیاز | برچسب فارسی |
|---|---|
| ۸۵ تا ۱۰۰ | تسلط پایدار |
| ۷۰ تا ۸۴ | تثبیت‌شده |
| ۵۵ تا ۶۹ | در حال تثبیت |
| ۴۰ تا ۵۴ | نیازمند تمرین بیشتر |
| زیر ۴۰ | آغاز نردبان |

خط سرصفحهٔ هر گزارش درمانگر این سلب مسئولیت ثابت را می‌آورد: «امتیاز و برچسب، توصیف اجرا نسبت به نردبان همین فعالیت است و ارزش تشخیصی ندارد؛ تفسیر با درمانگر است.»

### ۴-۵) سن نامعلوم

- bandForAge(null) فعلی به باند ۷ تا ۱۲ برمی‌گردد؛ موتور همان رفتار را دارد و در خروجی age_assumed=true و age_band='7-12' می‌گذارد.
- در خطوط گزارش به‌جای ادعای سنی می‌نویسد: «باند سنی ثبت‌نشده — مبنای محاسبه: نردبان ۷ تا ۱۲ سال» و «روند درون‌فررد داده می‌شود اما مقایسهٔ بین‌باندی انجام نشده».
- امتیاز در این حالت محاسبه و ذخیره می‌شود (تا روند نشکند) اما در هر خروجی پرچم age_assumed می‌ماند؛ با ثبت سن در پرونده، محاسبهٔ بعدی خودکار روی باند درست می‌افتد — بدون هیچ مهاجرت داده.
- سنِ بیرون از بازهٔ ۴ تا ۱۲ با همان کلمپ فعلی bandForAge هندل می‌شود و clamped در پرچم می‌ماند.

---

## ۵) تحویل د — گزارش درمانگر

### ۵-۱) قالب خطوط

همهٔ ارقام با faDigits فارسی می‌شوند؛ واحدها فارسی‌اند؛ درصد با نماد ٪ پس از عدد می‌آید؛ میلی‌ثانیه با عبارت «میلی‌ثانیه» نوشته می‌شود نه ms.

خط فعالیت — قالب:

«فعالیت «{title_fa}» ({kind_fa}) — مرحلهٔ «{stage}»: {جملهٔ اصلی} · {جملهٔ کیفی} · {جملهٔ زمان} — {تعداد} ستاره از ۳، {وضعیت گذر}.»

مثال‌های عینی:

- «فعالیت «غار حقه‌باز» (استروپ) — مرحلهٔ «حقهٔ تمام‌عیار»: دقت ۷۸٪ (هم‌خوان ۸۴٪، ناهم‌خوان ۷۲٪) · هزینهٔ تداخل ۱۹۰ میلی‌ثانیه · میانهٔ زمان واکنش ۷۴۰ میلی‌ثانیه — ۲ ستاره از ۳، گذر انجام شد.»
- «فعالیت «نگهبان سیاره» (گو/نوگو) — مرحلهٔ «تندتر»: گوهای درست ۸۴٪، بازداری درست ۷۶٪ · کمیسیون ۱۲٪، اُمیشن ۹٪ · میانهٔ زمان واکنش ۶۲۰ میلی‌ثانیه، پراکندگی نسبی ۰٫۲۸ — ۲ ستاره از ۳، گذر انجام شد.»
- «فعالیت «دفترچهٔ صدف» (کورسی) — مرحلهٔ «خلیج عمیق»: بلندترین دنبالهٔ کامل ۵ · دقت دنبالهٔ کامل ۷۲٪ — ۱ ستاره از ۳، گذر انجام شد.»
- «فعالیت «جادهٔ اعداد» (خط عدد) — مرحلهٔ «جادهٔ بلند»: خطای جای عدد ۸٫۵٪ · دقت ۷۹٪ — ۲ ستاره از ۳، گذر انجام شد.»
- «فعالیت «کاوشگر آسمان» (شولته) — مرحلهٔ «فراز ابرها»: دقت چیدمان ۹۱٪ · ۱ جدول با خطای لمس · میانهٔ زمان جدول ۴۲٬۰۰۰ میلی‌ثانیه — ۳ ستاره از ۳، گذر انجام شد.»

جملهٔ وضعیت گذر فقط دو شکل دارد: «گذر انجام شد» یا «ملاک گذار هنوز کامل نشده». هیچ پیام شکستی وجود ندارد.

### ۵-۲) خط روند نسبت به جلسهٔ قبل

خط روند فقط برای سنجه‌هایی می‌آید که در هر دو جلسه defined=true باشند؛ روند با همان واحد و جهتِ درستِ higher_is_better می‌سازد:

- «دقت از ۷۲٪ به ۸۱٪ رسید (۹ واحد درصد بهتر شد).»
- «کمیسیون از ۱۸٪ به ۱۱٪ رسید (۷ واحد درصد بهتر شد).»
- «میانهٔ زمان واکنش از ۸۱۰ به ۷۴۰ میلی‌ثانیه رسید (۷۰ میلی‌ثانیه سریع‌تر).»
- «بلندترین دنبالهٔ کامل از ۴ به ۵ رسید (یک گام بالاتر).»
- افت: «دقت از ۸۱٪ به ۷۶٪ رسید (۵ واحد درصد کمتر از جلسهٔ قبل) — با پرچم کیفیت جلسه بخوانید.»
- ثبات (تغییر ≤ آستانهٔ ریزی): «دقت تقریباً ثابت ماند (۸۰٪ به ۸۰٪).»

آستانهٔ ریزی (epsilon) به واحد بستگی دارد: درصد و شمارش ۰٫۵، میلی‌ثانیه ۲۵، امتیاز دنباله صفر (هر گام مهم است). این مقدارها ثابتِ نام‌دار می‌شوند.

### ۵-۳) خط سرجلسه

قالب:

«جلسهٔ {تاریخ جلالی} — {تعداد} فعالیت · {شمار} آزمون · اعتبار: {معتبر/ناقص/نامعتبر} · کیفیت: {قابل اتکا/نیازمند احتیاط/ناقص} — امتیاز مقیاس‌شدهٔ جلسه {عدد} از ۱۰۰ ({برچسب}) {بند سنی یا پرچم سن نامعلوم} {روند کلی}.»

مثال:

«جلسهٔ ۲۱ آذر ۱۴۰۵ — ۳ فعالیت · ۶۸ آزمون · اعتبار: معتبر · کیفیت: قابل اتکا — امتیاز مقیاس‌شدهٔ جلسه ۷۴ از ۱۰۰ (تثبیت‌شده) باند سنی ۷ تا ۹ سال · نسبت به جلسهٔ قبل ۶ واحد بالاتر.»

اگر جلسهٔ قبلی برای هیچ فعالیت معادلی نبود، به‌جای روند می‌نویسد: «جلسهٔ نخستِ مقایسه‌پذیر این فعالیت‌ها — روند از جلسهٔ بعد ساخته می‌شود.»

### ۵-۴) جدایی دید درمانگر و کودک

- کودک فقط همین‌ها را می‌بیند: کارت نتیجهٔ مرحلهٔ موجود (PublicStageResult: عنوان مرحله، ستاره‌ها، عنوان مرحلهٔ بعد)، قهرمان و انیمیشن موفقیت، شمار ستارهٔ سبد. هیچ درصد، میلی‌ثانیه، روند، برچسب کیفی یا عدد بزرگ‌تر از ستاره و شمار آزمونِ باقی‌مانده به صفحهٔ کودک نمی‌رود.
- مسیرهای عمومی m/:token چیزی از metrics_json و summary_json و results_json برنمی‌گردانند؛ این قرارداد فعلی است و موتور آن را نمی‌شکند.
- درمانگر: خطوط این بخش به‌همراه جدول جلسه‌های فعلی پنل گزارش (games-console.js) و خروجی چاپی و CSV می‌آید؛ پرچم‌های quality و evidence همان‌جا باقی‌اند.
- در CSV فعلی ستون‌های نمرهٔ مقیاس‌شده و روند فقط به‌صورت ستون‌های جدیدِ انتهایی اضافه می‌شوند (additive؛ ترتیب ستون‌های موجود نمی‌شکند).

---

## ۶) تحویل ه — ذخیره‌سازی و API

### ۶-۱) ستون‌های افزوده

مایگریشن جدید (شماره‌گذاری پس از بیشینهٔ ledger مایگریشن ریموت D1، مطابق قانون ۷ RULES؛ فقط-افزودنی):

```sql
ALTER TABLE game_sessions ADD COLUMN results_json TEXT;
ALTER TABLE game_sessions ADD COLUMN results_version TEXT;
ALTER TABLE game_sessions ADD COLUMN session_group_id TEXT;
ALTER TABLE game_sessions ADD COLUMN activity_index INTEGER;
CREATE INDEX IF NOT EXISTS idx_game_sessions_group ON game_sessions(session_group_id);
```

- results_json: خروجی موتور برای آن جلسه (SessionResult همان فعالیت + خطوط فارسی آماده). از summary_json جداست تا لایهٔ محاسبه‌شدهٔ فعلی دست‌نخورده بماند.
- results_version: مقدار RESULTS_ENGINE_VERSION هنگام تولید؛ هر تغییر معنایی آینده با بامپ نسخه، خوانندهٔ گزارش را راهنما می‌کند.
- session_group_id و activity_index: گروه اجرای چندفعالیتی تبلت و ترتیب فعالیت در گروه؛ برای جلسات تک‌فعالیتیِ فعلی null می‌مانند — سازگاری کامل.
- هیچ ستونی به game_attempts و game_packages اضافه نمی‌شود؛ سنجه‌های هر تلاش از ستون‌ها و response_json فعلی مشتق می‌شوند.
- نوشتن results_json اثر جانبیِ صفر روی مسیرهای فعلی دارد: metrics_json و summary_json و adaptive_json و quality_json همان‌طور که امروز نوشته می‌شوند.

### ۶-۲) نقطهٔ اتصال به سرویس

- در finish فعلی پس از ساختن summary و quality، موتور فراخوانی و خروجی در results_json نوشته می‌شود؛ اگر موتور به هر دلیل خطا داد، finish همان خروجی فعلی را می‌دهد و results_json خالی می‌ماند (موتور مسیر حیاتی نیست).
- computeSessionSummary در GamesService اضافه می‌شود: ورودی شناسهٔ جلسات (۱ تا ۴)، بارگذاری تلاش‌ها، re-score با scoreAttempt، فراخوانی توابع خالص، و در صورت persist، نوشتن results_json و results_version و ثبت audit با action «games_session_summary_compute».
- روند: service آخرین جلسهٔ مقایسه‌پذیر پیشین همان mission_ref را با همان خط لولهٔ موتور بازمحاسبه می‌کند؛ هیچ عددی از نتایج ذخیره‌شدهٔ قدیمی بی‌نسخه خوانده نمی‌شود.

### ۶-۳) نقطهٔ API

قالب درخواست:

```ts
const SessionSummaryRequestSchema = z.object({
  session_ids: z.array(z.string().trim().min(1).max(64)).min(1).max(4)
    .refine((ids) => new Set(ids).size === ids.length, 'شناسهٔ جلسه تکراری است'),
  persist: z.boolean().optional()
});
```

مسیر (در registerGamesRoutes، الگوی موجود):

```ts
app.post('/api/games/sessions/summary', requireRole('manager', 'therapist'), async (c) => {
  const actor = getAuthContext(c);
  const body = SessionSummaryRequestSchema.parse(await c.req.json<unknown>());
  const data = await service.computeSessionSummary(
    { sessionIds: body.session_ids, persist: body.persist ?? true },
    actor
  );
  return c.json({ data }, 200);
});
```

پاسخ:

```ts
{
  data: {
    session_result: SessionResult;
    activity_lines_fa: string[];
    session_line_fa: string;
    trend_lines_fa: string[];
    disclaimer_fa: string;
  }
}
```

اعتبارسنجی سرویسی (پیام فارسی، الگوی ValidationError موجود):

- همهٔ جلسات باید به یک کودک تعلق داشته باشند: «جلسه‌های انتخابی به یک کودک تعلق ندارند».
- شمار جلسات در یک درخواست حداکثر ۴: «بیشتر از ۴ جلسه در یک خلاصه مجاز نیست».
- جلسهٔ child_done نشده: «این جلسه هنوز پایان نیافته است».
- persist روی جلسهٔ دیگر کودک ممنوع؛ audit همیشه ثبت می‌شود.

خطای عمومی با همان publicError و شکل error فعلی برمی‌گردد؛ سرصفحهٔ Cache-Control: no-store.

---

## ۷) تحویل و — برنامهٔ تست

فایل: src/domain/games/__tests__/results.test.ts با vitest، الگوی طلایی scoring.test.ts (ورودی ثابت، خروجی دقیق).

مجموعه‌های آزمون:

۱. تلاش خالی: aggregateActivity با آرایهٔ خالی → attempt_count=۰، همهٔ سنجه‌ها defined=false، rt.count=۰، امتیاز null، بدون استثنا؛ zero_denominator پرچم‌دار.
۲. تک‌تلاش: یک probe گویِ درست با RT معتبر → correct_go_pct=۱۰۰، correct_nogo_pct تهی با یادداشت، امتیاز با بازتوزیع وزن (فقط مؤلفه‌های موجود).
۳. گذر چندمرحله‌ای: سه خلاصهٔ هم‌شکل روی آستانه‌های pass و star2 و star3 → ستاره‌های ۱ و ۲ و ۳؛ لنگرهای دقیق: دقت ۶۵ → ۶۰، دقت ۷۸ → ۷۵، دقت ۸۸ → ۹۰؛ گو/نوگو با جفت لنگرهای خودش.
۴. محاسبهٔ روند (delta): direction درست برای higher_is_better درست/نادرست (دقت ۷۲ به ۸۱ بهبود +۹؛ میانهٔ RT ۸۱۰ به ۷۴۰ بهبود)؛ جلسهٔ قبلی تهی → آرایهٔ روند خالی با یادداشت «جلسهٔ نخست»؛ ثبات با epsilon (۰٫۴ واحد درصد = stable).
۵. سن نامعلوم: age=null → age_band='7-12' و age_assumed=true و برچسب خط جلسه شامل «باند سنی ثبت‌نشده»؛ age=۳ و age=۱۳ → clamped مطابق bandForAge.
۶. تجمیع چندفعالیتی: دو فعالیت با امتیاز ۷۰ و ۸۰ → composite=۷۵؛ سه فعالیت که یکی null دارد → میانگین دو تا و activity_count=۳؛ مرتب‌سازی با activity_index (ترتیب ۲،۰،۱ در ورودی → خروجی مرتب).
۷. بازتوزیع وزن: kind بدون پایداری (numline) → امتیاز = (۰٫۷×اصلی + ۰٫۲×دوم) ÷ ۰٫۹ با عدد دقیق؛ همهٔ مؤلفه‌ها تهی → null.
۸. گیت n-back: دقت ۹۰٪ با hit=۴۰٪ → امتیاز اصلی سقف ۵۵؛ hit=۶۰٪ → بدون سقف.
۹. نردبان دنباله: corsi با span_max=۴ → ۷۰؛ span با span_max=۶ → ۸۵؛ span_max تهی → مؤلفهٔ اصلی تهی و بازتوزیع.
۱۰. فیلترهای RT: rt_valid=false از آمارهٔ زمان حذف ولی در دقت می‌ماند؛ RT زیر کف و بالای MAX همان رفتار submitAttempt.
۱۱. قطعیت و خلوص: دو اجرای پیاپی با ورودی یکسان → خروجی JSON یکسان بایت‌به‌بایت؛ هیچ فراخوانی Date.now یا Math.random در results.ts (بررسی متنی در خود آزمون یا با قاعدهٔ lint).
۱۲. خطوط فارسی: activityLineFa و sessionLineFa و trendLineFa → ارقام فارسی (۷۲٪ نه 72٪)، جهت واژه‌ها درست، هیچ رشتهٔ انگلیسی UI در خطوط، هیچ پیام شکستی.
۱۳. اتصال سرویس (آزمون یکپارچه سبک با db خاکستری موجود در الگوی preview.test.ts): دو جلسهٔ هم‌گروه → خروجی گروه، persist نتایج، audit ثبت، خطای کودک ناهم‌سو → ValidationError.

پوشش رگرسیون: آزمون‌های فعلی scoring.test.ts و stages.test.ts و quality.test.ts و adaptive.test.ts نباید تغییری کنند؛ اگر تغییری خوردند، تغییر غیرمجاز است و طراحی باید بازبینی شود.

---

## ۸) ملاحظات سازگاری و ریسک‌ها

۱. مسیرهای زندهٔ تجویز: هیچ تغییری در امضای scoreAttempt و summarizeAttempts و stageOutcomeFor نیست؛ موتور فقط مصرف‌کننده است. ریسک شکست مسیر زنده فقط در نوشتن ستون جدید results_json است که با try و catch ایزوله می‌شود.
۲. بامپ نسخه: افزودن موتور با بامپ شش‌نقطه‌ای APP_VERSION همراه است (قانون ۸ RULES) و RESULTS_ENGINE_VERSION جدا نگه داشته می‌شود تا تغییر قواعد امتیاز مستقل از انتشار اپ قابل ردیابی باشد.
۳. نتایج ذخیره‌شده با نسخهٔ موتور قدیم: خوانندهٔ گزارش با results_version تصمیم می‌گیرد بازمحاسبه کند یا نمایش دهد؛ هیچ ارتقای داده‌ای لازم نیست.
۴. گروه تبلت بدون session_group_id (کلاینت قدیمی): همه‌چیز تک‌فعالیتی می‌ماند؛ endpoint خلاصه روی تک جلسه هم کار می‌کند.
۵. آستانه‌های پیشنهادی (تداخل، خطای شولته): در ثابت‌های نام‌دار با رشتهٔ rationale فارسی عین الگوی ThresholdParam در registry.ts می‌آیند تا پیلوت مرکز آن‌ها را قطعی کند؛ هیچ عدد سحابی در کد نیست.
۶. لحن: هیچ رشتهٔ کودک‌رو جدیدی در موتور نیست؛ خطوط فارسی فقط درمانگرند و سلب مسئولیت تشخیصی ثابت دارند؛ قواعد FORBIDDEN_TEXT_PATTERNS فعلی بر خطوط درمانگر هم اعمال و در آزمون ۱۲ چک می‌شود.

## ۹) چک‌لیست پیاده‌سازی موج بعد

۱. ساخت results.ts با ثابت‌های لنگر و توابع خالص این سند.
۲. مایگریشن فقط-افزودنی چهار ستون و ایندکس گروه.
۳. اتصال try-ایزوله به finish و computeSessionSummary در service.
۴. نقطهٔ POST /api/games/sessions/summary با zod و audit.
۵. فیلد اختیاری session_group_id در start (additive) و activity_index سمت سرور.
۶. آزمون‌های results.test.ts با سیزده مجموعهٔ بالا.
۷. افزودن ستون‌های امتیاز و روند به انتهای CSV و کارت خطوط فارسی در پنل گزارش درمانگر.
۸. بامپ نسخه، اجرای qa:games، گزارش صادقانهٔ QA بدون fix بدون دستور.
