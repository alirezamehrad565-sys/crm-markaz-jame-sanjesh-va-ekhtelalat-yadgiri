import type { AgeBandId, ParamStatus } from './protocol';
import type { StageDef } from './stages';
import type { RegistryMetric } from './types';


export const GAME_KIND_IDS = ['gonogo', 'numline', 'scan', 'stroop', 'flanker', 'nback', 'corsi', 'span', 'simon', 'numcompare', 'mathfacts', 'schulte'] as const;
export type GameKind = (typeof GAME_KIND_IDS)[number];

export function gameKindOf(v: string | null | undefined): GameKind {
  return (GAME_KIND_IDS as readonly string[]).includes(v as string) ? (v as GameKind) : 'gonogo';
}


export interface StageItemLike {
  id?: string | undefined;
  range?: [number, number] | undefined;
  stim?: Record<string, unknown> | null | undefined;
  phase?: 'train' | 'probe' | string | undefined;
}

export interface ThresholdParam {
  value: number;
  rationale: string;
  status: ParamStatus;
}

export interface GoNogoStageRule {
  shape: 'go_nogo';
  pass: { go_pct: ThresholdParam; nogo_pct: ThresholdParam };
  star2: { go_pct: ThresholdParam; nogo_pct: ThresholdParam };
  star3: { go_pct: ThresholdParam; nogo_pct: ThresholdParam };
}

export interface AccuracyStageRule {
  shape: 'accuracy';
  pass: ThresholdParam;
  star2: ThresholdParam;
  star3: ThresholdParam;
}

export type StageRule = GoNogoStageRule | AccuracyStageRule;

export interface KindLevers {
  bank_caps?: Record<string, number | null>;
  bank_bands?: Record<string, string[] | null>;
  display?: Record<string, number | null>;
  band_caps?: Record<AgeBandId, number | null>;
}

export interface GameKindSpecBase {
  rt_floor_ms: number;
  timed_choice: boolean;
  stageList: (band: AgeBandId) => StageDef[];
  levers: KindLevers;
  itemInStage: (item: StageItemLike, stageId: string | null | undefined) => boolean;
  engine_metrics: readonly RegistryMetric[];
}

export type GameKindSpec<K extends GameKind = GameKind> = GameKindSpecBase & {
  stage_rule: K extends 'gonogo' ? GoNogoStageRule : AccuracyStageRule;
};

const P = (value: number, rationale: string, status: ParamStatus = 'proposed'): ThresholdParam => ({
  value,
  rationale,
  status
});


const GONOGO_STAGE_RULE: GoNogoStageRule = {
  shape: 'go_nogo',
  pass: {
    go_pct: P(70, 'گذار با گوِ درست ≥۷۰٪ — بالای نرخ حدس در دنبالهٔ ۷۵٪ گو؛ پیشنهاد کارشناس ۱.۲۵.۲۲'),
    nogo_pct: P(60, 'گذار با بازداری ≥۶۰٪ — بازداری دشوارترین جزء است؛ آستانهٔ پائین‌تر از گو عمدی است')
  },
  star2: {
    go_pct: P(80, 'دوستاره — فاصلهٔ محسوس از گذار تا کودک پیشرفت را حس کند'),
    nogo_pct: P(75, 'دوستاره بازداری — هم‌گام با پلهٔ گو')
  },
  star3: {
    go_pct: P(90, 'سه‌ستاره — اجرای تقریباً بی‌خطا؛ سقف سبد ستاره'),
    nogo_pct: P(85, 'سه‌ستاره بازداری — بازداری عالی ولی بی‌کمال‌گراییِ کودک‌فرسا')
  }
};

const ACCURACY_STAGE_RULE: AccuracyStageRule = {
  shape: 'accuracy',
  pass: P(65, 'گذار با دقت ≥۶۵٪ — بالای شانس حدس بانک فعلی؛ پیشنهاد کارشناس ۱.۲۵.۲۸'),
  star2: P(78, 'دوستاره — فاصلهٔ محسوس از گذار؛ پلهٔ انگیزشی میانی'),
  star3: P(88, 'سه‌ستاره — دقت تقریباً بی‌خطا؛ ارتقای آن با دادهٔ پیلوت مرکز')
};

export const NBACK_THRESHOLDS: AccuracyStageRule = {
  shape: 'accuracy',
  pass: P(65, 'گذار با دقت دوگزینه‌ای ≥۶۵٪ — بالای شانس حدس ۵۰٪ دودویی؛ پیشنهاد کارشناس ۱.۲۵.۴۰'),
  star2: P(78, 'دوستاره — هم‌پلهٔ دقت‌محورهای دیگر تا مقایسهٔ بین‌بازی گول‌زننده نشود'),
  star3: P(88, 'سه‌ستاره — دقت تقریباً بی‌خطا؛ ارتقای آن با دادهٔ پیلوت مرکز')
};

export const SEQ_MEMORY_THRESHOLDS: AccuracyStageRule = {
  shape: 'accuracy',
  pass: P(65, 'گذار با دقت دنبالهٔ کامل ≥۶۵٪ — همان پلهٔ دقت‌محورها؛ پیشنهاد کارشناس G8'),
  star2: P(78, 'دوستاره — هم‌پلهٔ دقت‌محورهای دیگر تا مقایسهٔ بین‌بازی گول‌زننده نشود'),
  star3: P(88, 'سه‌ستاره — دنباله تقریباً همیشه کامل؛ ارتقای آن با دادهٔ پیلوت مرکز')
};


const GONOGO_STAGES_4_6: StageDef[] = [
  {
    id: 's1', index: 1, title_fa: 'گرم‌کردن', goal_fa: 'با ستاره‌ها دوست شو؛ آهسته و خوش‌حال.', difficulty: 1,
    overrides: { response_window_go_ms: 2400, response_window_nogo_ms: 2400, isi_min_ms: 1200, isi_max_ms: 1800, fixation_ms: 400 }
  },
  {
    id: 's2', index: 2, title_fa: 'تمرین', goal_fa: 'همان‌طور که یاد گرفتی ادامه بده.', difficulty: 2,
    overrides: {}
  },
  {
    id: 's3', index: 3, title_fa: 'تندتر', goal_fa: 'حالا کمی تندتر می‌شود؛ حواست کنار نباشه.', difficulty: 3,
    overrides: { response_window_go_ms: 1800, response_window_nogo_ms: 1800, isi_min_ms: 900, isi_max_ms: 1350, fixation_ms: 400 }
  },
  {
    id: 's4', index: 4, title_fa: 'دقت', goal_fa: 'چشم‌هایت تیز است؛ فقط وقتی مطمئنی لمس کن.', difficulty: 4,
    overrides: { response_window_go_ms: 1600, response_window_nogo_ms: 1600, isi_min_ms: 850, isi_max_ms: 1250, fixation_ms: 350 }
  },
  {
    id: 's5', index: 5, title_fa: 'قهرمان', goal_fa: 'سریع‌ترین مرحله! تو آماده‌ای.', difficulty: 5,
    overrides: { response_window_go_ms: 1400, response_window_nogo_ms: 1400, isi_min_ms: 800, isi_max_ms: 1200, fixation_ms: 350 }
  }
];

const GONOGO_STAGES_7_12: StageDef[] = [
  {
    id: 's1', index: 1, title_fa: 'گرم‌کردن', goal_fa: 'با ستاره‌ها دوست شو؛ آهسته و خوش‌حال.', difficulty: 1,
    overrides: { response_window_go_ms: 1900, response_window_nogo_ms: 1900, isi_min_ms: 1000, isi_max_ms: 1400, fixation_ms: 400 }
  },
  {
    id: 's2', index: 2, title_fa: 'تمرین', goal_fa: 'همان‌طور که یاد گرفتی ادامه بده.', difficulty: 2,
    overrides: {}
  },
  {
    id: 's3', index: 3, title_fa: 'تندتر', goal_fa: 'حالا کمی تندتر می‌شود؛ حواست کنار نباشه.', difficulty: 3,
    overrides: { response_window_go_ms: 1300, response_window_nogo_ms: 1300, isi_min_ms: 700, isi_max_ms: 1050, fixation_ms: 400 }
  },
  {
    id: 's4', index: 4, title_fa: 'دقت', goal_fa: 'چشم‌هایت تیز است؛ فقط وقتی مطمئنی لمس کن.', difficulty: 4,
    overrides: { response_window_go_ms: 1150, response_window_nogo_ms: 1150, isi_min_ms: 650, isi_max_ms: 1000, fixation_ms: 350 }
  },
  {
    id: 's5', index: 5, title_fa: 'قهرمان', goal_fa: 'سریع‌ترین مرحله! تو آماده‌ای.', difficulty: 5,
    overrides: { response_window_go_ms: 1000, response_window_nogo_ms: 1000, isi_min_ms: 600, isi_max_ms: 900, fixation_ms: 350 }
  },
  {
    id: 's6', index: 6, title_fa: 'هم‌رنگ‌ها', goal_fa: 'دو دوست تازه هم‌رنگ‌اند؛ حالا فقط شکل را نگاه کن.', difficulty: 6,
    overrides: { response_window_go_ms: 1000, response_window_nogo_ms: 1000, isi_min_ms: 600, isi_max_ms: 900, fixation_ms: 350 }
  }
];

const GONOGO_STAGES: Record<AgeBandId, StageDef[]> = { '4-6': GONOGO_STAGES_4_6, '7-12': GONOGO_STAGES_7_12 };

const NUMLINE_STAGES: StageDef[] = [
  {
    id: 's1', index: 1, title_fa: 'جادهٔ کوچک', goal_fa: 'عددهای ۰ تا ۱۰؛ آهسته و خوش‌حال.', difficulty: 1,
    overrides: {}
  },
  {
    id: 's2', index: 2, title_fa: 'جادهٔ شهر', goal_fa: 'حالا تا ۲۰ ادامه دارد؛ همان‌طور که یاد گرفتی.', difficulty: 2,
    overrides: {}
  },
  {
    id: 's3', index: 3, title_fa: 'جادهٔ بلند', goal_fa: 'جاده تا ۵۰ می‌رسد؛ چشم‌هایت تیز است.', difficulty: 3,
    overrides: {}
  },
  {
    id: 's4', index: 4, title_fa: 'جادهٔ بزرگ', goal_fa: 'جاده تا ۱۰۰! تو خیلی راه رفته‌ای.', difficulty: 4,
    overrides: {}
  },
  {
    id: 's5', index: 5, title_fa: 'جادهٔ قهرمان‌ها', goal_fa: 'همهٔ جاده‌ها با هم — تو آماده‌ای!', difficulty: 5,
    overrides: {}
  },
  {
    id: 's6', index: 6, title_fa: 'جادهٔ هزارها', goal_fa: 'جاده تا ۱۰۰۰ می‌رسد؛ عددهای بزرگ هم دوست تو هستند.', difficulty: 6,
    overrides: {}
  }
];

const SWARM_STAGES: StageDef[] = [
  {
    id: 's1', index: 1, title_fa: 'کاوش شب اول', goal_fa: 'جاسوس‌ها کم‌اند؛ آهسته و خوش‌حال بگیرشان.', difficulty: 1,
    overrides: {}
  },
  {
    id: 's2', index: 2, title_fa: 'گشت دوم', goal_fa: 'موج بزرگ‌تر شده؛ همان قاعده، چشم‌های تیز.', difficulty: 2,
    overrides: {}
  },
  {
    id: 's3', index: 3, title_fa: 'رگبار سوم', goal_fa: 'اسکادران کامل آمده؛ آرام باش و دقیق بگیر.', difficulty: 3,
    overrides: {}
  },
  {
    id: 's4', index: 4, title_fa: 'حملهٔ بزرگ', goal_fa: 'همهٔ جاسوس‌های ۲ آنتن را بگیر؛ هم‌نوع‌ها را دست نزن.', difficulty: 4,
    overrides: {}
  },
  {
    id: 's5', index: 5, title_fa: 'دفاع قهرمان‌ها', goal_fa: 'همهٔ موج‌ها با هم — تو نگهبان سیاره‌ای!', difficulty: 5,
    overrides: {}
  }
];

const STROOP_STAGES: StageDef[] = [
  {
    id: 's1', index: 1, title_fa: 'اولین حقه', goal_fa: 'حقه‌باز بیدار شده؛ واژه دروغ می‌گوید — رنگِ واقعی را لمس کن.', difficulty: 1,
    overrides: {}
  },
  {
    id: 's2', index: 2, title_fa: 'حقه‌های بیشتر', goal_fa: 'حقه‌باز تندتر شده؛ فقط به رنگِ جوهر نگاه کن.', difficulty: 2,
    overrides: {}
  },
  {
    id: 's3', index: 3, title_fa: 'حقهٔ تمام‌عیار', goal_fa: 'واژه‌ها همیشه دروغ می‌گویند؛ رنگِ واقعی را بگیر.', difficulty: 3,
    overrides: {}
  },
  {
    id: 's4', index: 4, title_fa: 'تلهٔ معنی واژه', goal_fa: 'چشم‌هایت تیز است؛ معنی واژه فریبت نمی‌دهد.', difficulty: 4,
    overrides: {}
  },
  {
    id: 's5', index: 5, title_fa: 'قهرمان رنگ‌ها', goal_fa: 'همهٔ حقه‌های غار با هم — تو آماده‌ای!', difficulty: 5,
    overrides: {}
  }
];

const FLANKER_STAGES: StageDef[] = [
  {
    id: 's1', index: 1, title_fa: 'گلهٔ آرام', goal_fa: 'همهٔ گرگ‌ها یک‌سو نگاه می‌کنند؛ آهسته و خوش‌حال.', difficulty: 1,
    overrides: {}
  },
  {
    id: 's2', index: 2, title_fa: 'گرگ‌های اضافه', goal_fa: 'گله شلوغ‌تر شده؛ فقط نگاه گرگِ وسط.', difficulty: 2,
    overrides: {}
  },
  {
    id: 's3', index: 3, title_fa: 'نگاه‌های فریبکار', goal_fa: 'برخی گرگ‌ها قلابی‌اند؛ سرشان به آن‌سو نگاه می‌کند.', difficulty: 3,
    overrides: {}
  },
  {
    id: 's4', index: 4, title_fa: 'گلهٔ فریبکار', goal_fa: 'همه به یک‌سو نگاه می‌کنند جز گرگِ واقعی؛ حواست کنار نره.', difficulty: 4,
    overrides: {}
  },
  {
    id: 's5', index: 5, title_fa: 'قهرمان دشت', goal_fa: 'همهٔ گله‌ها با هم — تو نگهبان دشتی!', difficulty: 5,
    overrides: {}
  }
];

const NBACK_S5_WIDE_46: StageDef = {
  id: 's5w', index: 5, title_fa: 'آلبوم قهرمانی', goal_fa: 'همان دوتا عقب، این بار آرام‌تر؛ تو قهرمان آلبومی!', difficulty: 5,
  overrides: { isi_min_ms: 2000, isi_max_ms: 2600, fixation_ms: 350, response_window_ms: 3200 }
};

const NBACK_STAGES_4_6: StageDef[] = [
  {
    id: 's1', index: 1, title_fa: 'آلبوم گرم می‌شود', goal_fa: 'یک قدم عقب را یاد بگیر؛ آهسته و خوش‌حال.', difficulty: 1,
    overrides: { isi_min_ms: 2600, isi_max_ms: 3200, fixation_ms: 400, response_window_ms: 4000 }
  },
  {
    id: 's2', index: 2, title_fa: 'آلبوم تمرین', goal_fa: 'همان‌طور که یاد گرفتی ادامه بده.', difficulty: 2,
    overrides: {}
  },
  {
    id: 's3', index: 3, title_fa: 'دو قدم عقب‌تر', goal_fa: 'حالا دوتا عقب نگاه کن؛ وقت کم نیست، آرام باش.', difficulty: 3,
    overrides: { isi_min_ms: 2400, isi_max_ms: 3000, fixation_ms: 400, response_window_ms: 3600 }
  },
  {
    id: 's4', index: 4, title_fa: 'آلبوم بزرگ', goal_fa: 'چشم‌هایت تیز است؛ دوتا عقب را گم نکن.', difficulty: 4,
    overrides: { isi_min_ms: 2200, isi_max_ms: 2800, fixation_ms: 400, response_window_ms: 3400 }
  },
  NBACK_S5_WIDE_46
];

const NBACK_STAGES_7_12: StageDef[] = [
  {
    id: 's1', index: 1, title_fa: 'آلبوم گرم می‌شود', goal_fa: 'یک قدم عقب را یاد بگیر؛ آهسته و خوش‌حال.', difficulty: 1,
    overrides: { isi_min_ms: 2200, isi_max_ms: 2800, fixation_ms: 400, response_window_ms: 3600 }
  },
  {
    id: 's2', index: 2, title_fa: 'آلبوم تمرین', goal_fa: 'همان‌طور که یاد گرفتی ادامه بده.', difficulty: 2,
    overrides: {}
  },
  {
    id: 's3', index: 3, title_fa: 'دو قدم عقب‌تر', goal_fa: 'حالا دوتا عقب نگاه کن؛ وقت کم نیست، آرام باش.', difficulty: 3,
    overrides: { isi_min_ms: 2000, isi_max_ms: 2600, fixation_ms: 400, response_window_ms: 3200 }
  },
  {
    id: 's4', index: 4, title_fa: 'آلبوم بزرگ', goal_fa: 'چشم‌هایت تیز است؛ دوتا عقب را گم نکن.', difficulty: 4,
    overrides: { isi_min_ms: 1800, isi_max_ms: 2400, fixation_ms: 400, response_window_ms: 3000 }
  },
  {
    id: 's5', index: 5, title_fa: 'سه قدم عقب‌تر', goal_fa: 'حالا سه‌تا عقب نگاه کن؛ تو قهرمان آلبومی!', difficulty: 5,
    overrides: { isi_min_ms: 1600, isi_max_ms: 2200, fixation_ms: 350, response_window_ms: 2800 }
  },
  NBACK_S5_WIDE_46
];

const NBACK_STAGES: Record<AgeBandId, StageDef[]> = { '4-6': NBACK_STAGES_4_6, '7-12': NBACK_STAGES_7_12 };

export const NBACK_STAGE_LEVELS: Record<string, 1 | 2 | 3> = { s1: 1, s2: 1, s3: 2, s4: 2, s5: 3, s5w: 2 };

export function nbackItemInStage(item: StageItemLike, stageId: string | null | undefined): boolean {
  const level = typeof stageId === 'string' ? NBACK_STAGE_LEVELS[stageId] : undefined;
  if (!level) return true;
  const s = (item.stim ?? {}) as Record<string, unknown>;
  return s.n === level;
}


const NUMLINE_STAGE_MAX: Record<string, number | null> = {
  s1: 10,
  s2: 20,
  s3: 50,
  s4: 100,
  s5: 100,
  s6: 1000
};

const SCAN_STAGE_MAX_TILES: Record<string, number | null> = {
  s1: 6,
  s2: 9,
  s3: 12,
  s4: 15,
  s5: null
};

const SCAN_STAGE_WAVE_MS: Record<string, number | null> = {
  s1: 22000,
  s2: 19000,
  s3: 17000,
  s4: 15000,
  s5: 13000
};

const STROOP_STAGE_BANDS: Record<string, string[] | null> = {
  s1: ['a', 'p'],
  s2: ['a', 'b', 'p'],
  s3: ['a', 'b', 'c', 'p'],
  s4: ['a', 'b', 'c', 'd', 'p'],
  s5: null
};

const FLANKER_STAGE_MAX_DECOYS: Record<string, number | null> = {
  s1: 0,
  s2: 1,
  s3: 3,
  s4: null,
  s5: null
};

const FLANKER_STAGE_BANDS: Record<string, string[] | null> = {
  s1: ['a', 'p'],
  s2: ['a', 'b', 'p'],
  s3: ['a', 'b', 'c', 'p'],
  s4: ['a', 'b', 'c', 'd', 'p'],
  s5: null
};

const CORSI_STAGES: StageDef[] = [
  {
    id: 's1', index: 1, title_fa: 'دفترچهٔ صدف', goal_fa: 'دو صدف روشن می‌شوند؛ به همان ترتیب لمس کن.', difficulty: 1,
    overrides: {}
  },
  {
    id: 's2', index: 2, title_fa: 'سه صدف', goal_fa: 'حالا سه صدف؛ چشم‌هایت با هم بیایند.', difficulty: 2,
    overrides: {}
  },
  {
    id: 's3', index: 3, title_fa: 'چهار صدف', goal_fa: 'دنباله بلندتر شد؛ آهسته و مطمئن.', difficulty: 3,
    overrides: {}
  },
  {
    id: 's4', index: 4, title_fa: 'خلیج عمیق', goal_fa: 'پنج صدف پشت هم؛ حواست در خلیج بماند.', difficulty: 4,
    overrides: {}
  },
  {
    id: 's5', index: 5, title_fa: 'قهرمان خلیج', goal_fa: 'همهٔ دنباله‌ها با هم — تو حافظهٔ خلیجی!', difficulty: 5,
    overrides: {}
  }
];

const SPAN_STAGES: StageDef[] = [
  {
    id: 's1', index: 1, title_fa: 'حباب‌های کوچک', goal_fa: 'عددها یکی‌یکی می‌آیند؛ همان‌ها را به ترتیب بگو.', difficulty: 1,
    overrides: {}
  },
  {
    id: 's2', index: 2, title_fa: 'حباب‌های بیشتر', goal_fa: 'یک حباب بیشتر شد؛ همان قاعده، حواست کنار نره.', difficulty: 2,
    overrides: {}
  },
  {
    id: 's3', index: 3, title_fa: 'بازهٔ پنج', goal_fa: 'حالا پنج عدد پشت هم؛ در ذهنت تکرارشان کن.', difficulty: 3,
    overrides: {}
  },
  {
    id: 's4', index: 4, title_fa: 'بازهٔ شش', goal_fa: 'شش حباب پشت سر هم؛ تو خیلی راه رفته‌ای.', difficulty: 4,
    overrides: {}
  },
  {
    id: 's5', index: 5, title_fa: 'قهرمان فانوس', goal_fa: 'همهٔ دنباله‌ها با هم — تو حافظهٔ عددی!', difficulty: 5,
    overrides: {}
  }
];


const CORSI_STAGE_MAX_SPAN: Record<string, number | null> = {
  s1: 2,
  s2: 3,
  s3: 4,
  s4: 5,
  s5: null
};

const SPAN_STAGE_MAX_DIGITS: Record<string, number | null> = {
  s1: 3,
  s2: 4,
  s3: 5,
  s4: 6,
  s5: null
};

const SIMON_STAGES: StageDef[] = [
  {
    id: 's1', index: 1, title_fa: 'دو هم‌صدا', goal_fa: 'دو دوست نور می‌گیرند؛ به همان ترتیب لمس کن.', difficulty: 1,
    overrides: {}
  },
  {
    id: 's2', index: 2, title_fa: 'سه هم‌صدا', goal_fa: 'سه دوست پشت هم؛ چشم‌هایت با هم بیایند.', difficulty: 2,
    overrides: {}
  },
  {
    id: 's3', index: 3, title_fa: 'چهار هم‌صدا', goal_fa: 'آواز بلندتر شد؛ بعضی دوست‌ها دو بار می‌خوانند — حواست باشد.', difficulty: 3,
    overrides: {}
  },
  {
    id: 's4', index: 4, title_fa: 'ساحل تند', goal_fa: 'پنج دوست با ریتم تندتر؛ تو سریع‌ترین گوشِ ساحل هستی.', difficulty: 4,
    overrides: {}
  },
  {
    id: 's5', index: 5, title_fa: 'قهرمان هم‌نوا', goal_fa: 'همهٔ آوازها با هم — تو هم‌صدای قهرمان!', difficulty: 5,
    overrides: {}
  }
];

const SIMON_STAGE_MAX_SPAN: Record<string, number | null> = {
  s1: 2,
  s2: 3,
  s3: 4,
  s4: 5,
  s5: null
};

const SCHULTE_STAGES_4_6: StageDef[] = [
  {
    id: 's1', index: 1, title_fa: 'شب‌تاب‌های بیدار', goal_fa: 'جدول کوچک ۳×۳؛ عددها را به ترتیب پیدا کن و لمس کن.', difficulty: 1,
    overrides: {}
  },
  {
    id: 's2', index: 2, title_fa: 'شب‌تاب‌های چمنزار', goal_fa: 'جدول ۴×۴ شد؛ چشم‌هایت همهٔ جدول را بگردد.', difficulty: 2,
    overrides: {}
  },
  {
    id: 's3', index: 3, title_fa: 'تالاب شب‌تاب', goal_fa: 'جدول‌های تازه آمده‌اند؛ همان قاعده، حواست کنار نره.', difficulty: 3,
    overrides: {}
  },
  {
    id: 's4', index: 4, title_fa: 'دشت شب‌تاب', goal_fa: 'حالا جدول دورنگ است؛ رنگ گرم از اول و رنگ سرد از آخر، یکی‌درمیان.', difficulty: 4,
    overrides: {}
  },
  {
    id: 's5', index: 5, title_fa: 'قهرمان شب‌تاب', goal_fa: 'همهٔ جدول‌های دورنگ با هم — تو کاوشگر شب‌تابی!', difficulty: 5,
    overrides: {}
  }
];

const SCHULTE_STAGES_7_12: StageDef[] = [
  {
    id: 's1', index: 1, title_fa: 'آسمان شهر', goal_fa: 'جدول ۴×۴؛ عددها را به ترتیب و بدون وقفه لمس کن.', difficulty: 1,
    overrides: {}
  },
  {
    id: 's2', index: 2, title_fa: 'کوکب‌های آسمان', goal_fa: 'جدول ۵×۵؛ نگاهت را روی همهٔ جدول بچرخان.', difficulty: 2,
    overrides: {}
  },
  {
    id: 's3', index: 3, title_fa: 'فراز ابرها', goal_fa: 'جدول‌های تازه ۵×۵؛ ترتیب عددها را نگه دار.', difficulty: 3,
    overrides: {}
  },
  {
    id: 's4', index: 4, title_fa: 'کاوشگر آسمان', goal_fa: 'جدول ۶×۶؛ عددها پراکنده‌تر شده‌اند؛ متمرکز بمان.', difficulty: 4,
    overrides: {}
  },
  {
    id: 's5', index: 5, title_fa: 'قهرمان آسمان', goal_fa: 'جدول‌های دورنگ بزرگ با هم — تو کاوشگر آسمان!', difficulty: 5,
    overrides: {}
  },
  {
    id: 's6', index: 6, title_fa: '۷×۷ و گوربوف بزرگ‌تر', goal_fa: 'جدول بزرگ ۷×۷ و جدول‌های دورنگ بزرگ‌تر؛ نگاهت را روی همهٔ جدول بچرخان.', difficulty: 6,
    overrides: {}
  }
];

export const SCHULTE_STAGES: Record<AgeBandId, StageDef[]> = { '4-6': SCHULTE_STAGES_4_6, '7-12': SCHULTE_STAGES_7_12 };

const SCHULTE_STAGE_MAX_SIZE: Record<string, number | null> = {
  s1: 3,
  s2: 4,
  s3: 5,
  s4: 6,
  s5: null,
  s6: 7
};

const SCHULTE_STAGE_GROUPS_BANK1: Record<string, string[] | null> = {
  s1: ['a'],
  s2: ['b'],
  s3: ['b'],
  s4: ['g'],
  s5: ['g'],
  s6: []
};

const SCHULTE_STAGE_GROUPS_BANK2: Record<string, string[] | null> = {
  s1: ['b2'],
  s2: ['c'],
  s3: ['c'],
  s4: ['d'],
  s5: ['g5', 'g6'],
  s6: ['e7', 'g7']
};

const BAND_CAP_FULL: Record<AgeBandId, number | null> = { '4-6': 5, '7-12': null };
const GONOGO_BAND_CAPS: Record<AgeBandId, number | null> = BAND_CAP_FULL;
const NUMLINE_BAND_CAPS: Record<AgeBandId, number | null> = { '4-6': 3, '7-12': null };
const SCAN_BAND_CAPS: Record<AgeBandId, number | null> = { '4-6': 4, '7-12': null };
const STROOP_BAND_CAPS: Record<AgeBandId, number | null> = { '4-6': 4, '7-12': null };
const FLANKER_BAND_CAPS: Record<AgeBandId, number | null> = { '4-6': 4, '7-12': null };
const NBACK_BAND_CAPS: Record<AgeBandId, number | null> = BAND_CAP_FULL;
const CORSI_BAND_CAPS: Record<AgeBandId, number | null> = { '4-6': 4, '7-12': null };
const SPAN_BAND_CAPS: Record<AgeBandId, number | null> = { '4-6': 3, '7-12': null };
const SIMON_BAND_CAPS: Record<AgeBandId, number | null> = { '4-6': 4, '7-12': null };
const SCHULTE_BAND_CAPS: Record<AgeBandId, number | null> = BAND_CAP_FULL;
const NUMSENSE_BAND_CAPS: Record<AgeBandId, number | null> = { '4-6': 3, '7-12': null };

const NUMCOMPARE_STAGE_BANDS: Record<string, string[] | null> = {
  s1: ['a'],
  s2: ['a', 'b'],
  s3: ['a', 'b', 'c'],
  s4: ['a', 'b', 'c', 'd'],
  s5: null
};

const MATHFACTS_STAGE_BANDS: Record<string, string[] | null> = {
  s1: ['a'],
  s2: ['a', 'b'],
  s3: ['a', 'b', 'c'],
  s4: ['a', 'b', 'c', 'd'],
  s5: null
};

const NUMCOMPARE_STAGES: StageDef[] = [
  { id: 's1', index: 1, title_fa: 'چمنزار آشنا', goal_fa: 'گله‌ها خیلی فرق دارند؛ بزرگ‌تر را لمس کن.', difficulty: 1, overrides: {} },
  { id: 's2', index: 2, title_fa: 'چمنزار سبز', goal_fa: 'گله‌ها کمی نزدیک‌تر شدند؛ همان قاعده، آرام و خوش‌حال.', difficulty: 2, overrides: {} },
  { id: 's3', index: 3, title_fa: 'تپه‌های دور', goal_fa: 'حالا گله‌ها شبیه‌تر شده‌اند؛ چشم‌هایت تیز است.', difficulty: 3, overrides: {} },
  { id: 's4', index: 4, title_fa: 'دشت بزرگ', goal_fa: 'شمارش نکن، فقط نگاه کن؛ حس تو دقیق‌تر می‌شود.', difficulty: 4, overrides: {} },
  { id: 's5', index: 5, title_fa: 'قهرمان گله‌ها', goal_fa: 'نزدیک‌ترین گله‌ها هم با هم — تو آماده‌ای!', difficulty: 5, overrides: {} }
];

const MATHFACTS_STAGES: StageDef[] = [
  { id: 's1', index: 1, title_fa: 'ایستگاه کوچک', goal_fa: 'جمع و تفریق تا ۱۰؛ آهسته و خوش‌حال.', difficulty: 1, overrides: {} },
  { id: 's2', index: 2, title_fa: 'ایستگاه دوم', goal_fa: 'عددها کمی بزرگ‌تر شدند؛ همان قاعده.', difficulty: 2, overrides: {} },
  { id: 's3', index: 3, title_fa: 'ایستگاه دور', goal_fa: 'تا ۲۰ می‌رویم؛ در ذهنت تکرار کن.', difficulty: 3, overrides: {} },
  { id: 's4', index: 4, title_fa: 'ایستگاه ضرب', goal_fa: 'جدول دوست‌داشتنی ۲ تا ۵ هم اضافه شد.', difficulty: 4, overrides: {} },
  { id: 's5', index: 5, title_fa: 'قهرمان قطار', goal_fa: 'همهٔ ایستگاه‌ها با هم — تو ماشینی قهرمان!', difficulty: 5, overrides: {} }
];

function schulteSideOf(item: StageItemLike): number {
  const s = (item.stim ?? {}) as Record<string, unknown>;
  const cols = typeof s.cols === 'number' && Number.isInteger(s.cols) && s.cols > 0 ? s.cols : 0;
  const rows = typeof s.rows === 'number' && Number.isInteger(s.rows) && s.rows > 0 ? s.rows : 0;
  if (cols > 0 && cols === rows) return cols;
  if (Array.isArray(s.grid)) {
    const side = Math.round(Math.sqrt(s.grid.length));
    return side > 0 && side * side === s.grid.length ? side : 0;
  }
  return typeof s.size === 'number' && Number.isInteger(s.size) && s.size > 0 ? s.size : 0;
}

function schulteBankOf(item: StageItemLike): 'schulte1' | 'schulte2' | null {
  const s = (item.stim ?? {}) as Record<string, unknown>;
  if (s.bank === 'schulte1' || s.bank === 'schulte2') return s.bank;
  const id = typeof item.id === 'string' ? item.id : '';
  if (id.startsWith('s1-')) return 'schulte1';
  if (id.startsWith('s2-')) return 'schulte2';
  return null;
}

function schulteGroupOf(item: StageItemLike, bank: 'schulte1' | 'schulte2'): string {
  const s = (item.stim ?? {}) as Record<string, unknown>;
  const band = typeof s.band === 'string' && s.band.trim() !== '' ? s.band.trim() : '';
  if (band !== '') return band;
  const mode = typeof s.mode === 'string' && s.mode.trim() !== '' ? s.mode.trim() : '';
  const side = schulteSideOf(item);
  if (mode === 'gorbov') {
    if (bank === 'schulte2') return side === 5 ? 'g5' : side === 6 ? 'g6' : 'g';
    return 'g';
  }
  if (bank === 'schulte2') return side === 4 ? 'b2' : side === 5 ? 'c' : side === 6 ? 'd' : '';
  return side === 3 ? 'a' : side === 4 ? 'b' : '';
}


function flankerIncongruentCountOf(item: StageItemLike): number {
  const s = (item.stim ?? {}) as Record<string, unknown>;
  const arrows = Array.isArray(s.arrows) ? s.arrows.filter((v) => v === 'L' || v === 'R') : [];
  const mid = Math.floor(arrows.length / 2);
  const center = arrows[mid];
  if (center === undefined) return 0;
  return arrows.filter((a) => a !== center).length;
}


export const ENGINE_ONLY_FORMULAS: readonly string[] = [
  'correct_go_pct',
  'correct_nogo_pct',
  'commission_pct',
  'omission_pct',
  'scan_fa',
  'scan_miss',
  'congruent_acc',
  'incongruent_acc',
  'interference_ms',
  'nback_match',
  'nback_nonmatch',
  'nback_fa',
  'nback_miss',
  'span_max'
];


export const GAME_KINDS: { [K in GameKind]: GameKindSpec<K> } = {
  gonogo: {
    rt_floor_ms: 150,
    timed_choice: false,
    stage_rule: GONOGO_STAGE_RULE,
    stageList: (band) => GONOGO_STAGES[band] ?? GONOGO_STAGES['7-12'],
    levers: { band_caps: GONOGO_BAND_CAPS },
    itemInStage: () => true,
    engine_metrics: [
      { id: 'correct_go_pct_gonogo', title_fa: 'درصد گوهای درست', unit: 'percent', higher_is_better: true, source: 'auto', formula: 'correct_go_pct' },
      { id: 'correct_nogo_pct_gonogo', title_fa: 'درصد بازداری درست نوگو', unit: 'percent', higher_is_better: true, source: 'auto', formula: 'correct_nogo_pct' },
      { id: 'commission_pct_gonogo', title_fa: 'درصد خطای پاسخ به غیرهدف', unit: 'percent', higher_is_better: false, source: 'auto', formula: 'commission_pct' },
      { id: 'omission_pct_gonogo', title_fa: 'درصد از دست‌دادن هدف', unit: 'percent', higher_is_better: false, source: 'auto', formula: 'omission_pct' }
    ]
  },
  numline: {
    rt_floor_ms: 0,
    timed_choice: false,
    stage_rule: ACCURACY_STAGE_RULE,
    stageList: () => NUMLINE_STAGES,
    levers: { bank_caps: NUMLINE_STAGE_MAX, band_caps: NUMLINE_BAND_CAPS },
    itemInStage: (item, stageId) => {
      const max = typeof stageId === 'string' && stageId in NUMLINE_STAGE_MAX ? NUMLINE_STAGE_MAX[stageId] : null;
      if (max === null) return true;
      return Array.isArray(item.range) && item.range[1] <= max;
    },
    engine_metrics: []
  },
  scan: {
    rt_floor_ms: 150,
    timed_choice: false,
    stage_rule: ACCURACY_STAGE_RULE,
    stageList: () => SWARM_STAGES,
    levers: { bank_caps: SCAN_STAGE_MAX_TILES, display: SCAN_STAGE_WAVE_MS, band_caps: SCAN_BAND_CAPS },
    itemInStage: (item, stageId) => {
      if (item.phase === 'probe') return true;
      const max = typeof stageId === 'string' && stageId in SCAN_STAGE_MAX_TILES ? SCAN_STAGE_MAX_TILES[stageId] : null;
      if (max === null) return true;
      const s = (item.stim ?? {}) as Record<string, unknown>;
      const cols = typeof s.cols === 'number' && Number.isInteger(s.cols) && s.cols > 0 ? s.cols : 0;
      const rows = typeof s.rows === 'number' && Number.isInteger(s.rows) && s.rows > 0 ? s.rows : 0;
      const tiles = cols * rows;
      return tiles > 0 && tiles <= max;
    },
    engine_metrics: [
      { id: 'scan_fa_pct', title_fa: 'درصد گرفتن هم‌نوع در موج', unit: 'percent', higher_is_better: false, source: 'auto', formula: 'scan_fa' },
      { id: 'scan_miss_pct', title_fa: 'درصد جاانداختن جاسوس', unit: 'percent', higher_is_better: false, source: 'auto', formula: 'scan_miss' }
    ]
  },
  stroop: {
    rt_floor_ms: 200,
    timed_choice: true,
    stage_rule: ACCURACY_STAGE_RULE,
    stageList: () => STROOP_STAGES,
    levers: { bank_bands: STROOP_STAGE_BANDS, band_caps: STROOP_BAND_CAPS },
    itemInStage: (item, stageId) => {
      const allowed = typeof stageId === 'string' && stageId in STROOP_STAGE_BANDS ? STROOP_STAGE_BANDS[stageId] : null;
      if (allowed === null) return true;
      const s = (item.stim ?? {}) as Record<string, unknown>;
      const band = typeof s.band === 'string' ? s.band : '';
      if (band === '') return true;
      return allowed.includes(band);
    },
    engine_metrics: [
      { id: 'stroop_congruent_acc_pct', title_fa: 'دقت هم‌خوان استروپ (واژه و جوهر یکی)', unit: 'percent', higher_is_better: true, source: 'auto', formula: 'congruent_acc' },
      { id: 'stroop_incongruent_acc_pct', title_fa: 'دقت ناهم‌خوان استروپ (حقهٔ جوهر)', unit: 'percent', higher_is_better: true, source: 'auto', formula: 'incongruent_acc' },
      { id: 'stroop_interference_ms', title_fa: 'هزینهٔ تداخل استروپ (میانهٔ ناهم‌خوان − میانهٔ هم‌خوان)', unit: 'ms', higher_is_better: false, source: 'auto', formula: 'interference_ms' }
    ]
  },
  flanker: {
    rt_floor_ms: 200,
    timed_choice: true,
    stage_rule: ACCURACY_STAGE_RULE,
    stageList: () => FLANKER_STAGES,
    levers: { bank_caps: FLANKER_STAGE_MAX_DECOYS, bank_bands: FLANKER_STAGE_BANDS, band_caps: FLANKER_BAND_CAPS },
    itemInStage: (item, stageId) => {
      const allowed = typeof stageId === 'string' && stageId in FLANKER_STAGE_BANDS ? FLANKER_STAGE_BANDS[stageId] : null;
      if (allowed === null) return true;
      const s = (item.stim ?? {}) as Record<string, unknown>;
      const band = typeof s.band === 'string' ? s.band : '';
      if (band !== '') return allowed.includes(band);
      const max = typeof stageId === 'string' && stageId in FLANKER_STAGE_MAX_DECOYS ? FLANKER_STAGE_MAX_DECOYS[stageId] : null;
      if (max === null) return true;
      const decoys = flankerIncongruentCountOf(item);
      return decoys === 0 || decoys <= max;
    },
    engine_metrics: [
      { id: 'flanker_congruent_acc_pct', title_fa: 'دقت گلهٔ هم‌سو (بدون فریب)', unit: 'percent', higher_is_better: true, source: 'auto', formula: 'congruent_acc' },
      { id: 'flanker_incongruent_acc_pct', title_fa: 'دقت گلهٔ فریبکار (فلانکر مخالف)', unit: 'percent', higher_is_better: true, source: 'auto', formula: 'incongruent_acc' },
      { id: 'flanker_interference_ms', title_fa: 'هزینهٔ تداخل فلانکر (میانهٔ ناهم‌خوان − میانهٔ هم‌خوان)', unit: 'ms', higher_is_better: false, source: 'auto', formula: 'interference_ms' }
    ]
  },
  nback: {
    rt_floor_ms: 200,
    timed_choice: true,
    stage_rule: NBACK_THRESHOLDS,
    stageList: (band) => NBACK_STAGES[band] ?? NBACK_STAGES['7-12'],
    levers: { band_caps: NBACK_BAND_CAPS },
    itemInStage: nbackItemInStage,
    engine_metrics: [
      { id: 'nback_match_pct', title_fa: 'درصد پاسخ درست به همسان‌ها', unit: 'percent', higher_is_better: true, source: 'auto', formula: 'nback_match' },
      { id: 'nback_nonmatch_pct', title_fa: 'درصد پاسخ درست به ناهمسان‌ها', unit: 'percent', higher_is_better: true, source: 'auto', formula: 'nback_nonmatch' },
      { id: 'nback_false_alarm_pct', title_fa: 'درصد هشدار کاذب (گفتن «همان است» برای ناهمسان)', unit: 'percent', higher_is_better: false, source: 'auto', formula: 'nback_fa' },
      { id: 'nback_miss_pct', title_fa: 'درصد جاانداختن همسان', unit: 'percent', higher_is_better: false, source: 'auto', formula: 'nback_miss' }
    ]
  },
  corsi: {
    rt_floor_ms: 150,
    timed_choice: false,
    stage_rule: SEQ_MEMORY_THRESHOLDS,
    stageList: () => CORSI_STAGES,
    levers: { bank_caps: CORSI_STAGE_MAX_SPAN, band_caps: CORSI_BAND_CAPS },
    itemInStage: (item, stageId) => {
      if (item.phase === 'probe') return true;
      const max = typeof stageId === 'string' && stageId in CORSI_STAGE_MAX_SPAN ? CORSI_STAGE_MAX_SPAN[stageId] : null;
      if (max === null) return true;
      const s = (item.stim ?? {}) as Record<string, unknown>;
      const len = Array.isArray(s.seq) ? s.seq.length : 0;
      return len > 0 && len <= max;
    },
    engine_metrics: [
      { id: 'corsi_span_max', title_fa: 'بلندترین دنبالهٔ صدف کامل درست (بازهٔ دیداری-فضایی)', unit: 'score', higher_is_better: true, source: 'auto', formula: 'span_max' }
    ]
  },
  span: {
    rt_floor_ms: 0,
    timed_choice: false,
    stage_rule: SEQ_MEMORY_THRESHOLDS,
    stageList: () => SPAN_STAGES,
    levers: { bank_caps: SPAN_STAGE_MAX_DIGITS, band_caps: SPAN_BAND_CAPS },
    itemInStage: (item, stageId) => {
      if (item.phase === 'probe') return true;
      const max = typeof stageId === 'string' && stageId in SPAN_STAGE_MAX_DIGITS ? SPAN_STAGE_MAX_DIGITS[stageId] : null;
      if (max === null) return true;
      const s = (item.stim ?? {}) as Record<string, unknown>;
      const len = Array.isArray(s.seq) ? s.seq.length : 0;
      return len > 0 && len <= max;
    },
    engine_metrics: [
      { id: 'digitspan_span_max', title_fa: 'بلندترین دنبالهٔ عدد کامل درست (بازهٔ عددی)', unit: 'score', higher_is_better: true, source: 'auto', formula: 'span_max' }
    ]
  },
  simon: {
    rt_floor_ms: 150,
    timed_choice: false,
    stage_rule: SEQ_MEMORY_THRESHOLDS,
    stageList: () => SIMON_STAGES,
    levers: { bank_caps: SIMON_STAGE_MAX_SPAN, band_caps: SIMON_BAND_CAPS },
    itemInStage: (item, stageId) => {
      if (item.phase === 'probe') return true;
      const max = typeof stageId === 'string' && stageId in SIMON_STAGE_MAX_SPAN ? SIMON_STAGE_MAX_SPAN[stageId] : null;
      if (max === null) return true;
      const s = (item.stim ?? {}) as Record<string, unknown>;
      const len = Array.isArray(s.seq) ? s.seq.length : 0;
      return len > 0 && len <= max;
    },
    engine_metrics: [
      { id: 'simon_span_max', title_fa: 'بلندترین آواز کامل درست (بازهٔ تقلید متوالی)', unit: 'score', higher_is_better: true, source: 'auto', formula: 'span_max' }
    ]
  },
  schulte: {
    rt_floor_ms: 150,
    timed_choice: false,
    stage_rule: ACCURACY_STAGE_RULE,
    stageList: (band) => SCHULTE_STAGES[band] ?? SCHULTE_STAGES['7-12'],
    levers: { bank_caps: SCHULTE_STAGE_MAX_SIZE, band_caps: SCHULTE_BAND_CAPS },
    itemInStage: (item, stageId) => {
      if (item.phase === 'probe') return true;
      const bank = schulteBankOf(item);
      if (bank === null) return true;
      const table = bank === 'schulte1' ? SCHULTE_STAGE_GROUPS_BANK1 : SCHULTE_STAGE_GROUPS_BANK2;
      const allowed = typeof stageId === 'string' && stageId in table ? table[stageId] : null;
      if (allowed === null) return true;
      const group = schulteGroupOf(item, bank);
      if (group === '') return true;
      return allowed.includes(group);
    },
    engine_metrics: [
      { id: 'accuracy_schulte', title_fa: 'دقت چیدمان کامل جدول (ترتیب صعودی عددها)', unit: 'percent', higher_is_better: true, source: 'auto', formula: 'accuracy' },
      { id: 'total_time_ms', title_fa: 'میانهٔ زمان تا نخستین انتخاب در جدول', unit: 'ms', higher_is_better: false, source: 'auto', formula: 'median_rt' },
      { id: 'error_count_schulte', title_fa: 'شمار جدول‌های دارای خطای لمس', unit: 'count', higher_is_better: false, source: 'auto', formula: 'commission' }
    ]
  },
  numcompare: {
    rt_floor_ms: 200,
    timed_choice: true,
    stage_rule: ACCURACY_STAGE_RULE,
    stageList: () => NUMCOMPARE_STAGES,
    levers: { bank_bands: NUMCOMPARE_STAGE_BANDS, band_caps: NUMSENSE_BAND_CAPS },
    itemInStage: (item, stageId) => {
      if (item.phase === 'probe') return true;
      const allowed = typeof stageId === 'string' && stageId in NUMCOMPARE_STAGE_BANDS ? NUMCOMPARE_STAGE_BANDS[stageId] : null;
      if (allowed === null) return true;
      const s = (item.stim ?? {}) as Record<string, unknown>;
      const band = typeof s.band === 'string' ? s.band : '';
      if (band === '') return true;
      return allowed.includes(band);
    },
    engine_metrics: []
  },
  mathfacts: {
    rt_floor_ms: 200,
    timed_choice: true,
    stage_rule: ACCURACY_STAGE_RULE,
    stageList: () => MATHFACTS_STAGES,
    levers: { bank_bands: MATHFACTS_STAGE_BANDS, band_caps: NUMSENSE_BAND_CAPS },
    itemInStage: (item, stageId) => {
      if (item.phase === 'probe') return true;
      const allowed = typeof stageId === 'string' && stageId in MATHFACTS_STAGE_BANDS ? MATHFACTS_STAGE_BANDS[stageId] : null;
      if (allowed === null) return true;
      const s = (item.stim ?? {}) as Record<string, unknown>;
      const band = typeof s.band === 'string' ? s.band : '';
      if (band === '') return true;
      return allowed.includes(band);
    },
    engine_metrics: []
  }
};
