import { writeFileSync } from 'node:fs';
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

const PROMPT = 'جاسوس‌ها ربات‌هایی با ۲ آنتن‌اند — همه را بگیر، هم‌نوع‌ها را دست نزن.';

const WAVES = {
  a: { cols: 3, rows: 2, spies: 2, dis: [1, 4], wave: 20000 },
  b: { cols: 3, rows: 3, spies: 2, dis: [1, 3, 4], wave: 18000 },
  c: { cols: 4, rows: 3, spies: 3, dis: [1, 3, 4], wave: 16000 },
  d: { cols: 5, rows: 3, spies: 4, dis: [1, 3, 4], wave: 15000 },
  p: { cols: 4, rows: 3, spies: 3, dis: [1, 3, 4], wave: 16000 }
};

// ---------------------------------------------------------------------------
// بانک «آهستهٔ کودک» نسخهٔ ۱٫۱٫۰ (موج افزایش زمان تمرین‌ها — 0158):
// موج هر باند ۸/۶/۶/۶ → ۱۰/۹/۹/۹ و پروب ۸ → ۱۰ (۳۴ → ۴۷ موج)؛ پنجرهٔ موج
// (wave_ms) تا سقف پنجرهٔ مرحله‌ای رجیستری (SCAN_STAGE_WAVE_MS در
// src/domain/games/registry.ts — موتور min(item, cap) می‌گیرد) بلندتر می‌شود:
// a ۲۰۰۰۰→۲۲۰۰۰ · b ۱۸۰۰۰→۱۹۰۰۰ · c ۱۶۰۰۰→۱۷۰۰۰ · d ۱۵۰۰۰ (هم‌سقف) · p ۱۶۰۰۰→۱۷۰۰۰.
// آیتم‌های پایه با همان salt بازتولید می‌شوند و آیتم‌های تازه با saltهای ۶۱+.
// ---------------------------------------------------------------------------
const DUR_WAVES = {
  a: { cols: 3, rows: 2, spies: 2, dis: [1, 4], wave: 22000 },
  b: { cols: 3, rows: 3, spies: 2, dis: [1, 3, 4], wave: 19000 },
  c: { cols: 4, rows: 3, spies: 3, dis: [1, 3, 4], wave: 17000 },
  d: { cols: 5, rows: 3, spies: 4, dis: [1, 3, 4], wave: 15000 },
  p: { cols: 4, rows: 3, spies: 3, dis: [1, 3, 4], wave: 17000 }
};

const DUR_TRAIN_TOTAL = { a: 10, b: 9, c: 9, d: 9 };
const DUR_PROBE_TOTAL = 10;
const DUR_SALT_BASE = 61;

function wave(id, phase, band, salt, waves = WAVES) {
  const w = waves[band];
  const rand = mulberry32(0x53C4A1 ^ (salt * 2654435761));
  const tiles = w.cols * w.rows;
  const idxs = Array.from({ length: tiles }, (_, i) => i);
  for (let i = tiles - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [idxs[i], idxs[j]] = [idxs[j], idxs[i]];
  }
  const spyIdx = idxs.slice(0, w.spies).sort((x, y) => x - y);
  const t = [];
  for (let i = 0; i < tiles; i++) t.push(w.dis[Math.floor(rand() * w.dis.length)]);
  for (const i of spyIdx) t[i] = 2;
  return {
    id, phase, type: 'scan', prompt: PROMPT,
    correct: spyIdx,
    stim: { cols: w.cols, rows: w.rows, wave_ms: w.wave, signature: 2, tiles: t }
  };
}

const items = [
  wave('wa1', 'train', 'a', 1), wave('wa2', 'train', 'a', 2), wave('wa3', 'train', 'a', 3), wave('wa4', 'train', 'a', 4),
  wave('wa5', 'train', 'a', 5), wave('wa6', 'train', 'a', 6), wave('wa7', 'train', 'a', 7), wave('wa8', 'train', 'a', 8),
  wave('wb1', 'train', 'b', 11), wave('wb2', 'train', 'b', 12), wave('wb3', 'train', 'b', 13),
  wave('wb4', 'train', 'b', 14), wave('wb5', 'train', 'b', 15), wave('wb6', 'train', 'b', 16),
  wave('wc1', 'train', 'c', 21), wave('wc2', 'train', 'c', 22), wave('wc3', 'train', 'c', 23),
  wave('wc4', 'train', 'c', 24), wave('wc5', 'train', 'c', 25), wave('wc6', 'train', 'c', 26),
  wave('wd1', 'train', 'd', 31), wave('wd2', 'train', 'd', 32), wave('wd3', 'train', 'd', 33),
  wave('wd4', 'train', 'd', 34), wave('wd5', 'train', 'd', 35), wave('wd6', 'train', 'd', 36),
  wave('wp1', 'probe', 'p', 41), wave('wp2', 'probe', 'p', 42), wave('wp3', 'probe', 'p', 43), wave('wp4', 'probe', 'p', 44),
  wave('wp5', 'probe', 'p', 45), wave('wp6', 'probe', 'p', 46), wave('wp7', 'probe', 'p', 47), wave('wp8', 'probe', 'p', 48)
];

// ---------------------------------------------------------------------------
// ساخت بانک آهسته: بازتولید پایه با جدول موج نسخه (همان salt) + موج‌های تازه.
// ---------------------------------------------------------------------------
const DUR_SALTS = { a: 1, b: 11, c: 21, d: 31, p: 41 };
const BASE_TRAIN_COUNT = { a: 8, b: 6, c: 6, d: 6 };
const BASE_PROBE_COUNT = 8;

function durItemsOf() {
  const rebuilt = [
    ...['a', 'b', 'c', 'd'].flatMap((band) =>
      Array.from({ length: BASE_TRAIN_COUNT[band] }, (_, k) =>
        wave('w' + band + (k + 1), 'train', band, DUR_SALTS[band] + k, DUR_WAVES))),
    ...Array.from({ length: BASE_PROBE_COUNT }, (_, k) =>
      wave('wp' + (k + 1), 'probe', 'p', DUR_SALTS.p + k, DUR_WAVES))
  ];
  for (let i = 0; i < items.length; i++) {
    const base = items[i];
    const reb = rebuilt[i];
    if (reb.id !== base.id || JSON.stringify(reb.correct) !== JSON.stringify(base.correct) ||
      JSON.stringify(reb.stim.tiles) !== JSON.stringify(base.stim.tiles)) {
      throw new Error('موج پایه در بازتولید نسخهٔ آهسته تغییر کرده: ' + base.id);
    }
    if (reb.stim.wave_ms < base.stim.wave_ms) {
      throw new Error('پنجرهٔ موج آهسته کوتاه‌تر شده: ' + base.id);
    }
  }
  const extras = [];
  for (const band of ['a', 'b', 'c', 'd']) {
    for (let k = BASE_TRAIN_COUNT[band]; k < DUR_TRAIN_TOTAL[band]; k++) {
      extras.push(wave('w' + band + (k + 1), 'train', band, DUR_SALT_BASE + extras.length, DUR_WAVES));
    }
  }
  for (let k = BASE_PROBE_COUNT; k < DUR_PROBE_TOTAL; k++) {
    extras.push(wave('wp' + (k + 1), 'probe', 'p', DUR_SALT_BASE + extras.length, DUR_WAVES));
  }
  const dur = [
    ...['a', 'b', 'c', 'd'].flatMap((band) => [
      ...rebuilt.filter((it) => it.id[1] === band && it.phase === 'train'),
      ...extras.filter((it) => it.id[1] === band && it.phase === 'train')
    ]),
    ...rebuilt.filter((it) => it.phase === 'probe'),
    ...extras.filter((it) => it.phase === 'probe')
  ];
  if (new Set(dur.map((it) => it.id)).size !== dur.length) throw new Error('شناسهٔ تکراری موج بانک آهسته');
  if (!dur.slice(-10).every((it) => it.phase === 'probe')) throw new Error('پروب‌های بانک آهسته در انتها نیستند');
  return dur;
}

const DUR_ITEMS = durItemsOf();

function bodyOf(missionItems, afterCopy) {
  return {
    package_id: 'swarm1',
    goals: ['scan_attention'],
    mastery: { threshold: 78, sessions: 2 },
    tone_rules: ['no_timer', 'no_rank', 'no_streak', 'no_fail_message'],
    missions: [{
      id: 'scan_v1', game: 'scan', goal: 'scan_attention', metric: 'accuracy_scan',
      metrics: ['accuracy_scan', 'scan_fa_pct', 'scan_miss_pct', 'median_rt_scan'],
      title: 'حملهٔ جاسوس‌ها',
      mastery: { threshold: 78, sessions: 2 },
      items: missionItems
    }],
    parent_copy: { before: 'این بازی تمرین دقت و تمرکز است، نه درمان.', after: afterCopy }
  };
}

const body = bodyOf(items, 'فردا ۱۰ دقیقه کافی است.');
const dose = { days_per_week: 3, minutes: 10, max_missions_per_day: 2, min_weeks: 4 };
const now = '2026-01-01T00:00:00.000Z';
const DUR_STAMP = '2026-12-11T00:00:00.000Z';

export const SWARM_BANKS = [{
  package_id: 'swarm1',
  version: '1.0.0',
  title_fa: 'توجه و تمرکز — حملهٔ جاسوس‌ها',
  evidence_level: 'B',
  status: 'published',
  dose,
  body
}];

export const SWARM_DURATION_BANK = {
  package_id: 'swarm1',
  version: '1.1.0',
  title_fa: 'توجه و تمرکز — حملهٔ جاسوس‌ها',
  evidence_level: 'B',
  status: 'published',
  dose: { days_per_week: 3, minutes: 15, max_missions_per_day: 2, min_weeks: 4 },
  body: bodyOf(DUR_ITEMS, 'فردا ۱۵ دقیقه کافی است.')
};

const esc = (s) => s.replace(/'/g, "''");

function pkgRowOf(b, stamp) {
  return "  ('" + b.package_id + "', '" + b.version + "', '" + b.title_fa + "', '" + b.evidence_level +
    "', '" + esc(JSON.stringify(b.dose)) + "', '" + b.status + "', '" + esc(JSON.stringify(b.body)) +
    "', NULL, '" + stamp + "', '" + stamp + "')";
}

export function buildScanSeedSql() {
  return `-- seed swarm1 ۱.۰.۰ «توجه و تمرکز — حملهٔ جاسوس‌ها» (idempotent) — ۱.۲۵.۳۰
INSERT OR IGNORE INTO game_metrics (id, title_fa, unit, higher_is_better, source, formula) VALUES
  ('accuracy_scan', 'دقت گرفتن جاسوس‌ها', 'percent', 1, 'auto', 'accuracy'),
  ('median_rt_scan', 'میانهٔ زمان نخستین لمس موج', 'ms', 0, 'auto', 'median_rt');
INSERT OR REPLACE INTO game_goals (id, title_fa, package_id, metric_id, age_min, age_max) VALUES
  ('scan_attention', 'توجه و تمرکز — کشف جاسوس‌ها', 'swarm1', 'accuracy_scan', 4, 12);
INSERT OR REPLACE INTO game_packages (id, version, title_fa, evidence_level, dose_json, status, body_json, reviewed_by, reviewed_at, created_at) VALUES
${pkgRowOf(SWARM_BANKS[0], now)};
`;
}

export function buildScanDurationSeedSql() {
  return [
    '-- 0158 — موج افزایش زمان تمرین‌ها — seed نسخهٔ ۱٫۱٫۰ بانک swarm1 «آهستهٔ کودک» — idempotent',
    '-- دستور کارفرما: «زمان تمرین‌ها کمه، مناسب بچه‌ها مخاطب ما نیست؛ زمان میتونه بیشتر بشه» — موج هر باند ۸/۶/۶/۶ → ۱۰/۹/۹/۹ و پروب ۸ → ۱۰ — بار هر مرحله: s1 شانزده→بیست، s2 بیست‌ودو→بیست‌ونُه، s3 بیست‌وهشت→سی‌وهشت، s4/s5 سی‌وچهار→چهل‌وهفت.',
    '-- پنجرهٔ موج (wave_ms) تا سقف پنجرهٔ مرحله‌ای رجیستری بلندتر شد تا کودک نقص‌توجه برای جست‌وجوی صحنه فرصت کافی داشته باشد: a ۲۰۰۰۰→۲۲۰۰۰ · b ۱۸۰۰۰→۱۹۰۰۰ · c ۱۶۰۰۰→۱۷۰۰۰ · d ۱۵۰۰۰ (هم‌سقف مرحلهٔ s4) · p ۱۶۰۰۰→۱۷۰۰۰؛ موتور min(item, cap مرحله) می‌گیرد (engine/session.js شاخهٔ scan) و سقف‌های رجیستری برای نسخه‌های قدیمی هم برقرارند.',
    '-- بانک ۴۷ موجی — شناسه‌های پایه (wa1..8، wb1..6، wc1..6، wd1..6، wp1..8) حفظ شده و تازه‌ها wa9..10، wb7..9، wc7..9، wd7..9، wp9..10 با saltهای ۶۱+ ساخته می‌شوند؛ چیدمان جاسوس‌ها هر موج پایه با همان salt عیناً برقرار است.',
    '-- تولید قطعی: scripts/make-scan-seed-sql.mjs --duration-v110 (mulberry32 تک‌منبع، seed ثابت + salt per item)؛ گیت طلایی: src/__tests__/duration-banks-golden.test.ts ↔ migrations/0158_swarm_bank_duration.sql',
    '-- کلید یکتای game_packages زوج (id,version) است — نسخهٔ 1.0.0 سرجایش می‌ماند و تجویزهای قفل‌برنسخه باز می‌مانند؛ بدون حذف و بدون بازنشستگی (الگوی D7).',
    'INSERT OR REPLACE INTO game_packages (id, version, title_fa, evidence_level, dose_json, status, body_json, reviewed_by, reviewed_at, created_at) VALUES',
    pkgRowOf(SWARM_DURATION_BANK, DUR_STAMP) + ';',
    "-- پیوند هدف با بسته (UPDATE گارددار، no-op روی نصب موجود):",
    "UPDATE game_goals SET package_id = 'swarm1'",
    "  WHERE id = 'scan_attention' AND package_id <> 'swarm1';",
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

if (isMain() && process.argv.includes('--duration-v110')) {
  const sql = buildScanDurationSeedSql();
  process.stdout.write(sql);
  console.error('SQL ready — bytes:', sql.length, 'waves:', DUR_ITEMS.length,
    'spies/wave:', DUR_ITEMS.map((i) => i.correct.length).join(','),
    'waves_ms:', [...new Set(DUR_ITEMS.map((i) => i.stim.wave_ms))].join(','));
} else if (isMain()) {
  const sql = buildScanSeedSql();
  writeFileSync('/tmp/seed-scan.sql', sql, 'utf8');
  console.log('SQL ready — bytes:', sql.length, 'items:', items.length, 'spies/wave:', items.map((i) => i.correct.length).join(','));
}
