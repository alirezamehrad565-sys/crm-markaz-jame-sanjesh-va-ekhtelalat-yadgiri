import { pathToFileURL } from 'node:url';

function mulberry32(seedNum) {
  let a = seedNum >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const SCHULTE_SEED = 0x53C417;
const WINDOW_MS = 90000;
const STAMP = '2026-12-03T00:00:00.000Z';
const RELEASE = '۱.۲۷.۱۲۱';

const PROMPT_ASC = 'اعداد جدول را از کوچک به بزرگ، یکی‌یکی لمس کن.';
const PROMPT_GORBOV = 'دو رنگ، دو مسیر؛ رنگ گرم را از ۱ به جلو و رنگ سرد را از آخر به عقب، یکی‌درمیان لمس کن.';

const GROUPS = [
  { bank: 'schulte1', group: 'a', phase: 'train', cols: 3, rows: 3, mode: 'ascending', count: 8 },
  { bank: 'schulte1', group: 'b', phase: 'train', cols: 4, rows: 4, mode: 'ascending', count: 8 },
  { bank: 'schulte1', group: 'g', phase: 'train', cols: 4, rows: 4, mode: 'gorbov', count: 4 },
  { bank: 'schulte1', group: 'p', phase: 'probe', cols: 4, rows: 4, mode: 'ascending', count: 4 },
  { bank: 'schulte2', group: 'b2', phase: 'train', cols: 4, rows: 4, mode: 'ascending', count: 8 },
  { bank: 'schulte2', group: 'c', phase: 'train', cols: 5, rows: 5, mode: 'ascending', count: 8 },
  { bank: 'schulte2', group: 'd', phase: 'train', cols: 6, rows: 6, mode: 'ascending', count: 8 },
  { bank: 'schulte2', group: 'g5', phase: 'train', cols: 5, rows: 5, mode: 'gorbov', count: 4 },
  { bank: 'schulte2', group: 'g6', phase: 'train', cols: 6, rows: 6, mode: 'gorbov', count: 4 },
  { bank: 'schulte2', group: 'p', phase: 'probe', cols: 5, rows: 5, mode: 'ascending', count: 6 }
];

function shuffle(cells, rand) {
  for (let i = cells.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [cells[i], cells[j]] = [cells[j], cells[i]];
  }
}

function fixFixedPoints(cells) {
  const N = cells.length;
  let swaps = 0;
  for (let i = 0; i < N; i++) {
    while (cells[i].n === i + 1) {
      let j = (i + 1) % N;
      let steps = 0;
      while (cells[j].n === i + 1) {
        j = (j + 1) % N;
        if (++steps > N) throw new Error('رفع نقطهٔ ثابت شکست خورد');
      }
      [cells[i], cells[j]] = [cells[j], cells[i]];
      if (++swaps > 4 * N) throw new Error('رفع نقطهٔ ثابت شکست خورد');
    }
  }
}

function buildGrid(size, mode, rand) {
  const N = size * size;
  let cells;
  if (mode === 'ascending') {
    cells = Array.from({ length: N }, (_, i) => ({ n: i + 1 }));
  } else {
    const warmCount = Math.ceil(N / 2);
    cells = [];
    for (let n = 1; n <= warmCount; n++) cells.push({ n, c: 'warm' });
    for (let n = 1; n <= N - warmCount; n++) cells.push({ n, c: 'cool' });
  }
  shuffle(cells, rand);
  fixFixedPoints(cells);
  return cells;
}

function correctAscending(cells) {
  const correct = [];
  for (let n = 1; n <= cells.length; n++) {
    const idx = cells.findIndex((c) => c.n === n);
    if (idx < 0) throw new Error('خانهٔ ' + n + ' در جدول نیست');
    correct.push(idx);
  }
  return correct;
}

function correctGorbov(cells) {
  const warm = cells.filter((c) => c.c === 'warm').sort((x, y) => x.n - y.n);
  const cool = cells.filter((c) => c.c === 'cool').sort((x, y) => x.n - y.n);
  const order = [];
  let wi = 0;
  let ci = cool.length - 1;
  let warmTurn = true;
  while (order.length < cells.length) {
    if (warmTurn && wi < warm.length) order.push(warm[wi++]);
    else if (!warmTurn && ci >= 0) order.push(cool[ci--]);
    else if (wi < warm.length) order.push(warm[wi++]);
    else order.push(cool[ci--]);
    warmTurn = !warmTurn;
  }
  return order.map((cell) => cells.indexOf(cell));
}

let salt = 0;

function pack(spec) {
  const N = spec.cols * spec.rows;
  const idPrefix = (spec.bank === 'schulte1' ? 's1' : 's2') + '-' + spec.phase + '-' + spec.group +
    (/\d$/.test(spec.group) ? '-' : '');
  const items = [];
  for (let k = 0; k < spec.count; k++) {
    const rand = mulberry32(SCHULTE_SEED ^ (++salt * 2654435761));
    const cells = buildGrid(spec.cols, spec.mode, rand);
    const correct = spec.mode === 'ascending' ? correctAscending(cells) : correctGorbov(cells);
    const num = String(k + 1).padStart(2, '0');
    items.push({
      id: idPrefix + num,
      phase: spec.phase,
      type: 'schulte',
      prompt: spec.mode === 'ascending' ? PROMPT_ASC : PROMPT_GORBOV,
      correct,
      stim: {
        cols: spec.cols,
        rows: spec.rows,
        grid: cells.map((c) => (c.c ? { n: c.n, c: c.c } : { n: c.n })),
        mode: spec.mode,
        window_ms: WINDOW_MS
      }
    });
  }
  return { spec, items };
}

function assertItem(it) {
  const s = it.stim;
  const N = s.cols * s.rows;
  const shapeOk = Number.isInteger(s.cols) && Number.isInteger(s.rows) &&
    s.cols >= 3 && s.rows >= 3 && s.grid.length === N &&
    (s.mode === 'ascending' || s.mode === 'gorbov') &&
    s.window_ms === WINDOW_MS &&
    Array.isArray(it.correct) && it.correct.length === N &&
    it.correct.every((idx) => Number.isInteger(idx) && idx >= 0 && idx < N) &&
    new Set(it.correct).size === N;
  if (!shapeOk) throw new Error('ناسالم آیتم (شکل): ' + it.id);
  for (let i = 0; i < N; i++) {
    if (s.grid[i].n === i + 1) throw new Error('نقطهٔ ثابت در ' + it.id + ' خانهٔ ' + i);
  }
  if (s.mode === 'ascending') {
    const sorted = s.grid.map((c) => c.n).sort((x, y) => x - y);
    if (sorted.some((v, k) => v !== k + 1)) throw new Error('مقادیر ascending ناقص: ' + it.id);
    for (let k = 0; k < N; k++) {
      if (s.grid[it.correct[k]].n !== k + 1) throw new Error('ترتیب correct ناهم‌خوان: ' + it.id);
    }
  } else {
    const warmCount = Math.ceil(N / 2);
    const coolCount = N - warmCount;
    if (s.grid.some((c) => c.c !== 'warm' && c.c !== 'cool')) throw new Error('رنگ ناشناخته: ' + it.id);
    const warm = s.grid.filter((c) => c.c === 'warm').map((c) => c.n).sort((x, y) => x - y);
    const cool = s.grid.filter((c) => c.c === 'cool').map((c) => c.n).sort((x, y) => x - y);
    if (warm.length !== warmCount || cool.length !== coolCount) throw new Error('تفکیک رنگ گوربوو: ' + it.id);
    if (warm.some((v, k) => v !== k + 1) || cool.some((v, k) => v !== k + 1)) throw new Error('دنبالهٔ رنگی ۱..K: ' + it.id);
    for (let k = 0; k < N; k += 2) {
      const w = s.grid[it.correct[k]];
      if (!(w.c === 'warm' && w.n === k / 2 + 1)) throw new Error('گام ' + k + ' گوربوو: ' + it.id);
    }
    for (let k = 1; k < N; k += 2) {
      const c = s.grid[it.correct[k]];
      if (!(c.c === 'cool' && c.n === coolCount - (k - 1) / 2)) throw new Error('گام ' + k + ' گوربوو: ' + it.id);
    }
  }
  return true;
}

const packed = GROUPS.map(pack);
const allItems = packed.flatMap((p) => p.items);
allItems.forEach(assertItem);

function missionFor(bankId) {
  const isOne = bankId === 'schulte1';
  const missionItems = packed.filter((p) => p.spec.bank === bankId).flatMap((p) => p.items);
  return {
    id: 'schulte_m1',
    game: 'schulte',
    goal: 'sustained_attention',
    metric: 'accuracy_schulte',
    metrics: ['accuracy_schulte', 'total_time_ms', 'error_count_schulte'],
    title: isOne ? 'جدول اعداد شولته' : 'جدول اعداد شولته ۲',
    probe: { items: isOne ? 4 : 6, feedback: false, position: 'end' },
    mastery: { threshold: 78, sessions: 2 },
    items: missionItems
  };
}

function bankFor(bankId) {
  const isOne = bankId === 'schulte1';
  return {
    package_id: bankId,
    version: '1.0.0',
    title_fa: isOne ? 'توجه پایدار — جدول اعداد شولته' : 'توجه پایدار و سرعت پردازش — جدول اعداد شولته ۲',
    evidence_level: 'B',
    status: 'published',
    dose: { days_per_week: 3, minutes: 10, max_missions_per_day: 2, min_weeks: 4 },
    body: {
      package_id: bankId,
      goals: isOne ? ['sustained_attention'] : ['sustained_attention', 'processing_speed'],
      mode: 'training',
      age: isOne ? { min: 4, max: 6 } : { min: 7, max: 12 },
      stages_enabled: true,
      adaptive_enabled: true,
      mastery: { threshold: 78, sessions: 2 },
      tone_rules: ['no_timer', 'no_rank', 'no_streak', 'no_fail_message'],
      missions: [missionFor(bankId)],
      parent_copy: {
        before: 'این بازی تمرین توجه و تمرکز است، نه درمان.',
        after: 'فردا ۱۰ دقیقه کافی است.'
      }
    }
  };
}

export const SCHULTE_BANKS = [bankFor('schulte1'), bankFor('schulte2')];

export function buildSchulteSeedSql() {
  const esc = (s) => s.replace(/'/g, "''");
  const pkgRow = (b) => "  ('" + b.package_id + "', '" + b.version + "', '" + b.title_fa + "', '" + b.evidence_level +
    "', '" + esc(JSON.stringify(b.dose)) + "', '" + b.status + "', '" + esc(JSON.stringify(b.body)) +
    "', NULL, '" + STAMP + "', '" + STAMP + "')";
  return [
    '-- 0144 — ' + RELEASE + ' — seed بانک بازی «جدول اعداد شولته» (schulte1 چهار‌تا‌شش‌سال / schulte2 هفت‌تا‌دوازده‌سال — نسخهٔ ۱.۰.۰) — idempotent',
    '-- سه‌گانهٔ رجیستری بازی: سنجه + هدف + بسته؛ فقط-افزودنی — بستهٔ schulte پیش‌تر وجود نداشته است (بدون بازنشستگی و بدون حذف).',
    '-- تولید قطعی: scripts/make-schulte-seed-sql.mjs (mulberry32 تک‌منبع، seed ثابت + salt per item؛ placement بی‌نقطهٔ ثابت)؛ گیت طلایی هم‌بایتی: src/__tests__/schulte-copy-wave1.test.ts ↔ migrations/0144_schulte_bank.sql',
    '-- نقشهٔ تجویز: schulte1 ← هدف sustained_attention · schulte2 ← هدف processing_speed (ستون package_id ردیف هدف).',
    'INSERT OR IGNORE INTO game_metrics (id, title_fa, unit, higher_is_better, source, formula) VALUES',
    "  ('accuracy_schulte', 'دقت لمس اعداد به ترتیب', 'percent', 1, 'auto', 'accuracy'),",
    "  ('total_time_ms', 'کل زمان مأموریت جدول شولته', 'ms', 0, 'auto', 'none'),",
    "  ('error_count_schulte', 'شمار لمس اشتباه جدول شولته', 'count', 0, 'auto', 'commission');",
    'INSERT OR REPLACE INTO game_goals (id, title_fa, package_id, metric_id, age_min, age_max) VALUES',
    "  ('sustained_attention', 'توجه پایدار — جدول اعداد شولته', 'schulte1', 'accuracy_schulte', 4, 12),",
    "  ('processing_speed', 'سرعت پردازش — جدول اعداد شولته ۲', 'schulte2', 'accuracy_schulte', 7, 12);",
    'INSERT OR REPLACE INTO game_packages (id, version, title_fa, evidence_level, dose_json, status, body_json, reviewed_by, reviewed_at, created_at) VALUES',
    pkgRow(SCHULTE_BANKS[0]) + ',',
    pkgRow(SCHULTE_BANKS[1]) + ';',
    ''
  ].join('\n');
}

function isMain() {
  try {
    return process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
  } catch {
    return false;
  }
}

if (isMain()) {
  const sql = buildSchulteSeedSql();
  const groupSummary = packed.map((p) => p.spec.bank + ':' + p.spec.group + '=' + p.items.length +
    ' (' + p.spec.cols + '×' + p.spec.rows + ' ' + p.spec.mode + ')').join('  ');
  console.log('SQL ready — bytes:', sql.length, 'items:', allItems.length,
    '(train', allItems.filter((i) => i.phase === 'train').length,
    '/ probe', allItems.filter((i) => i.phase === 'probe').length + ')');
  console.log('groups:', groupSummary);
  console.log('window_ms:', [...new Set(allItems.map((i) => i.stim.window_ms))].join(','),
    '| fixed-points:', allItems.filter((it) => it.stim.grid.some((c, i) => c.n === i + 1)).length,
    '| gorbov items:', allItems.filter((i) => i.stim.mode === 'gorbov').length);
}
