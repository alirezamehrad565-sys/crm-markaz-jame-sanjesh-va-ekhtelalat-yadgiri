export type ProtocolMode = 'training' | 'assessment';
export type AgeBandId = '4-6' | '7-12';
export type ParamStatus = 'validated' | 'pilot' | 'proposed';

export const PROTOCOL_VERSION = '1.1.0';

export const PROTOCOL_ID = 'gonogo-standard';

export interface ProtocolParam {
  value: number;
  rationale: string;
  status: ParamStatus;
}

export interface ProtocolBehavior {
  feedback_in_main: boolean;
  star_basket: boolean;
  adaptive: boolean;
  progress_visible: boolean;
  instruction_style: 'playful' | 'standard';
}

export interface ProtocolSpec {
  protocol_id: string;
  version: string;
  mode: ProtocolMode;
  age_band: AgeBandId;
  params: {
    response_window_go_ms: ProtocolParam;
    response_window_nogo_ms: ProtocolParam;
    isi_min_ms: ProtocolParam;
    isi_max_ms: ProtocolParam;
    fixation_ms: ProtocolParam;
    go_ratio: ProtocolParam;
    max_consecutive_same: ProtocolParam;
    block_size: ProtocolParam;
    break_min_ms: ProtocolParam;
    assessment_blocks: ProtocolParam;
    stimulus_scale_vmin: ProtocolParam;
    feedback_ms: ProtocolParam;
    preview_step_ms: ProtocolParam;
  };
  behavior: ProtocolBehavior;
}

const PARAM = (value: number, rationale: string, status: ParamStatus): ProtocolParam => ({ value, rationale, status });

/**
 * باند مرجع سنی ۴-۱۲ است (سند نردبان §۳).
 * وصلهٔ P2-3 (موج ۲): سقف بالایی — هر سن ثبت‌شدهٔ ≥۱۳ همچنان روی نردبان ۷-۱۲ می‌رود
 * (نزدیک‌ترین نردبان مرجع، بدون کلمپ) اما با پرچم صریح age_out_of_band تا دادهٔ خطای تولد
 * یا نوجوان بی‌هشدار روی نردبان کودک ننشیند؛ کف پایین (کلمپ <۴) دست‌نخورده ماند.
 * NaN/سن ثبت‌نشده: همان رفتار پیشین (باند ۷-۱۲ با age_assumed) و پرچم false — چون
 * «خارج از باند» فقط برای سنِ واقعیِ ثبت‌شده معنا دارد، نه سنِ ناشناخته.
 */
export function bandForAge(age: number | null | undefined): { band: AgeBandId; clamped: boolean; age_out_of_band: boolean } {
  if (typeof age === 'number' && Number.isFinite(age) && age <= 6) return { band: '4-6', clamped: age < 4, age_out_of_band: false };
  if (typeof age === 'number' && Number.isFinite(age) && age >= 13) return { band: '7-12', clamped: false, age_out_of_band: true };
  return { band: '7-12', clamped: false, age_out_of_band: false };
}

const TRAINING_PARAMS: Record<AgeBandId, ProtocolSpec['params']> = {
  '4-6': {
    response_window_go_ms: PARAM(2000, 'کودک ۴–۶ سال پردازش و تصمیم کندتر دارد؛ پنجرهٔ متعارف گو/نوگو کودک‌محور بلندتر انتخاب شد — با پیلوت مرکز تأیید قطعی می‌گیرد', 'pilot'),
    response_window_nogo_ms: PARAM(2000, 'هم‌طول گو برای خوانایی مقایسهٔ کمیسیون در این سن', 'proposed'),
    isi_min_ms: PARAM(1000, 'ISI کوتاه‌تر از این در ۴–۶ سال نرخ اُمیشن تصادفی می‌سازد؛ حد پایین محافظه‌کارانه', 'proposed'),
    isi_max_ms: PARAM(1500, 'بازهٔ ۱–۱٫۵ ثانیه سند محتوا بستهٔ ۳ — حفظ شد', 'pilot'),
    fixation_ms: PARAM(400, 'مکث خنثی کوتاه پیش از نمایش — جداکنندهٔ ISI از لحظهٔ محرک؛ بدون فلاش و شمارش (§۹)', 'proposed'),
    go_ratio: PARAM(0.75, 'نسبت متعارف گو/نوگو ~۳:۱ در ادبیات گو/نوگو کودکان؛ نسبت بالاتر برای ۴–۶ سال تا مهار بازداری خسته‌کننده نشود', 'pilot'),
    max_consecutive_same: PARAM(3, 'بیش از سه پیاپی، ریتم قابل حفظ‌کردن می‌سازد (حفظ‌کردن به‌جای بازداری)', 'proposed'),
    block_size: PARAM(20, 'بازهٔ توجه فعال ۴–۶ سال؛ بلوک ۲۰ تایی با استراحت، خستگی انتهای جلسه را می‌شکند', 'pilot'),
    break_min_ms: PARAM(4000, 'استراحت کوتاه لمس‌محور؛ کافی برای تنظیم، کوتاه برای حفظ جریان', 'proposed'),
    assessment_blocks: PARAM(2, 'حالت تمرین دو بلوک کوتاه — تجربهٔ کوتاه‌تر از ارزیابی', 'proposed'),
    stimulus_scale_vmin: PARAM(38, 'محرک درشت برای ۴–۶ سال؛ ۳۸٪ قطر کوچک ویوپورت — پاسخ بازخورد میدانی «آیکون بزرگ» با مقیاس سن‌محور نه عدد ثابت', 'pilot'),
    feedback_ms: PARAM(2400, 'حباب بازخورد جای توضیح قاعدهٔ بازی از مراقب به کودک است — ۲۴۰۰ms فرصت حرف‌زدنِ آرام مادر؛ پیلوت مرکز تأیید قطعی می‌گیرد', 'proposed'),
    preview_step_ms: PARAM(2200, 'هر گام آموزش دوضانیه‌ای تا بیشتر از این روی صفحه نمی‌ماند', 'proposed')
  },
  '7-12': {
    response_window_go_ms: PARAM(1500, 'پنجرهٔ متعارف گو/نوگو سنین مدرسه — پاسخ‌های زیر کف ۱۵۰ms جداگانه فیلتر می‌شوند (§۸)', 'pilot'),
    response_window_nogo_ms: PARAM(1500, 'هم‌طول گو — مقایسه‌پذیری بین‌سنی', 'proposed'),
    isi_min_ms: PARAM(800, 'ISI کمی کوتاه‌تر برای سنین بالاتر؛ فشار سرعت متعادل', 'proposed'),
    isi_max_ms: PARAM(1200, 'بازهٔ ۰٫۸–۱٫۲ ثانیه — تنوع برای گسستن انتظار زمانی ثابت', 'proposed'),
    fixation_ms: PARAM(400, 'مکث خنثی پیش از نمایش — هم‌طول دو باند برای مقایسه‌پذیری', 'proposed'),
    go_ratio: PARAM(0.75, 'نسبت ~۳:۱ متعارف؛ با نسخهٔ پروتکل ثابت می‌ماند', 'pilot'),
    max_consecutive_same: PARAM(3, 'همان استدلال ۴–۶ سال', 'proposed'),
    block_size: PARAM(24, 'سنین مدرسه بازهٔ توجه بلندتر — بلوک ۲۴ تایی', 'proposed'),
    break_min_ms: PARAM(3500, 'استراحت لمس‌محور', 'proposed'),
    assessment_blocks: PARAM(3, 'پروتکل ارزیابی استاندارد سه بلوک (~۷۲ آزمون) — دنبالهٔ بلند برای میانه و پراکندگی پایدار', 'proposed'),
    stimulus_scale_vmin: PARAM(30, 'محرک کوچک‌تر برای سنین بالاتر — بازطراحی پاسخ به «آیکون‌ها بزرگ است» با پارامتر سن‌محور', 'pilot'),
    feedback_ms: PARAM(2000, 'حباب بازخورد جای توضیح قاعدهٔ بازی از مراقب به کودک است — ۲۰۰۰ms فرصت حرف‌زدنِ آرام مادر در این سن؛ پیلوت مرکز تأیید می‌گیرد', 'proposed'),
    preview_step_ms: PARAM(2000, 'گام آموزش دوضانیه‌ای', 'proposed')
  }
};

const ASSESSMENT_PARAMS: Record<AgeBandId, ProtocolSpec['params']> = {
  '4-6': {
    ...TRAINING_PARAMS['4-6'],
    response_window_go_ms: PARAM(2000, 'ارزیابی: پنجرهٔ ثابت همان تمرین تا مقایسهٔ روند؛ تغییرش یعنی پروتکل جدید و بامپ نسخه', 'pilot'),
    assessment_blocks: PARAM(2, 'ارزیابی ۴–۶ سال: دو بلوک ۲۰ تایی = ۴۰ آزمون — بلندتر از ظرفیت توجه این سن نیست', 'proposed')
  },
  '7-12': {
    ...TRAINING_PARAMS['7-12'],
    response_window_go_ms: PARAM(1500, 'ارزیابی: پنجرهٔ ثابت؛ سازگاری در ارزیابی ممنوع است (C1)', 'pilot'),
    assessment_blocks: PARAM(3, 'ارزیابی ۷–۱۲ سال: سه بلوک ۲۴ تایی = ۷۲ آزمون استاندارد', 'proposed')
  }
};

const ASSESSMENT_BEHAVIOR: ProtocolBehavior = {
  feedback_in_main: false,
  star_basket: false,
  adaptive: false,
  progress_visible: false,
  instruction_style: 'standard'
};

const TRAINING_BEHAVIOR: ProtocolBehavior = {
  feedback_in_main: true,
  star_basket: true,
  adaptive: true,
  progress_visible: true,
  instruction_style: 'playful'
};

export function protocolFor(mode: ProtocolMode, band: AgeBandId): ProtocolSpec {
  const params = mode === 'assessment' ? ASSESSMENT_PARAMS[band] : TRAINING_PARAMS[band];
  return {
    protocol_id: PROTOCOL_ID,
    version: PROTOCOL_VERSION,
    mode,
    age_band: band,
    params,
    behavior: mode === 'assessment' ? ASSESSMENT_BEHAVIOR : TRAINING_BEHAVIOR
  };
}

export function protocolForAge(mode: ProtocolMode, age: number | null | undefined): ProtocolSpec & { age_clamped: boolean; age_out_of_band: boolean } {
  const { band, clamped, age_out_of_band } = bandForAge(age);
  return { ...protocolFor(mode, band), age_clamped: clamped, age_out_of_band };
}

export function isProtocolVersionSupported(v: string | undefined | null): boolean {
  return typeof v === 'string' && /^\d+\.\d+\.\d+$/.test(v) && v === PROTOCOL_VERSION;
}


export const NBACK_PROTOCOL_ID = 'nback-standard';

export const NBACK_PROTOCOL_VERSION = '1.0.0';

const NBACK_PARAM_KEYS = [
  'isi_min_ms',
  'isi_max_ms',
  'fixation_ms',
  'block_size',
  'match_ratio',
  'max_consecutive_match',
  'response_window_ms'
] as const;

export const NBACK_PARAMS: Record<AgeBandId, Record<(typeof NBACK_PARAM_KEYS)[number], ProtocolParam>> = {
  '4-6': {
    isi_min_ms: PARAM(2200, 'ISI بلندتر برای ۴–۶ سال — بار نگه‌داشت n قدم عقب‌تر در این سن بیشتر است؛ حد پایین محافظه‌کارانه', 'proposed'),
    isi_max_ms: PARAM(2800, 'بازهٔ ۲٫۲–۲٫۸ ثانیه — تنوع برای گسستن انتظار زمانی ثابت', 'proposed'),
    fixation_ms: PARAM(400, 'مکث خنثی پیش از نمایش — هم‌خوان با دیگر نوع‌بازی‌ها', 'proposed'),
    block_size: PARAM(30, 'جریان بی‌استراحت بلوکی ۳۰تایی — انسجام دنبالهٔ n-back از استراحت درون‌دنباله‌ای می‌شکند', 'proposed'),
    match_ratio: PARAM(0.3, 'نسبت متعارف همسان در n-back ~۳۰٪ — بالای حدس و زیر سقف تکرار قابل حفظ‌کردن', 'proposed'),
    max_consecutive_match: PARAM(2, 'بیش از دو همسانِ پیاپی، پاسخ به قاعده را به حفظ کوتاه‌مدت تبدیل می‌کند', 'proposed'),
    response_window_ms: PARAM(3800, 'پنجرهٔ مرجع پاسخ ۴–۶ سال — کودک باید حکم «همان است/فرق دارد» را بی‌فشار بدهد؛ عملیاتی روی stim.window_ms آیتم', 'proposed')
  },
  '7-12': {
    isi_min_ms: PARAM(1800, 'ISI کمی کوتاه‌تر برای سنین مدرسه — فشار حافظهٔ کاری متعادل', 'proposed'),
    isi_max_ms: PARAM(2400, 'بازهٔ ۱٫۸–۲٫۴ ثانیه — تنوع برای گسستن انتظار زمانی ثابت', 'proposed'),
    fixation_ms: PARAM(400, 'مکث خنثی پیش از نمایش — هم‌طول دو باند برای مقایسه‌پذیری', 'proposed'),
    block_size: PARAM(30, 'جریان بی‌استراحت بلوکی ۳۰تایی — هم‌شکل دو باند برای مقایسه', 'proposed'),
    match_ratio: PARAM(0.3, 'نسبت متعارف همسان ~۳۰٪ — با نسخهٔ پروتکل ثابت می‌ماند', 'proposed'),
    max_consecutive_match: PARAM(2, 'همان استدلال ۴–۶ سال', 'proposed'),
    response_window_ms: PARAM(3400, 'پنجرهٔ مرجع پاسخ سنین مدرسه — کمی تنگ‌تر از ۴–۶ سال؛ عملیاتی روی stim.window_ms آیتم', 'proposed')
  }
};

export function nbackParamsOf(band: AgeBandId): Record<string, number> {
  const table = NBACK_PARAMS[band];
  const out: Record<string, number> = {};
  for (const k of NBACK_PARAM_KEYS) out[k] = table[k].value;
  return out;
}

export function applyNbackProtocol(snap: ProtocolSnapshot, band: AgeBandId): ProtocolSnapshot {
  return { ...snap, protocol_id: NBACK_PROTOCOL_ID, version: NBACK_PROTOCOL_VERSION, age_band: band, params: { ...snap.params, ...nbackParamsOf(band) } };
}

export interface ProtocolSnapshot {
  protocol_id: string;
  version: string;
  mode: ProtocolMode;
  age_band: AgeBandId;
  params: Record<string, number>;
  behavior: ProtocolBehavior;
}

export function protocolSnapshotOf(p: ProtocolSpec): ProtocolSnapshot {
  const params: Record<string, number> = {};
  for (const [k, v] of Object.entries(p.params)) params[k] = v.value;
  return {
    protocol_id: p.protocol_id, version: p.version, mode: p.mode, age_band: p.age_band,
    params, behavior: { ...p.behavior }
  };
}
