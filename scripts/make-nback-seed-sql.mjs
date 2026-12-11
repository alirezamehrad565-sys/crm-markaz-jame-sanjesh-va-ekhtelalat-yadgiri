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

const NB_SEED = 0x4E42434B;
const STAMP = '2026-12-03T00:00:00.000Z';
const RELEASE = '۱.۲۷.۱۲۲';

const FISH_KEYS = ['red', 'blue', 'green', 'yellow', 'orange', 'purple', 'teal', 'pink', 'lime', 'indigo'];

const LEVELS = [1, 2, 3];
const TRAIN_PER_LEVEL = 3;
const CHAINS_PER_LEVEL = 3;
const CHAIN_LETTERS = ['a', 'b', 'c'];
const N_WORD = { 1: 'یک قدم', 2: 'دو قدم', 3: 'سه قدم' };

const BANK_SPECS = [
  {
    bankId: 'nback1', band: '4-6', salt: 0x4E31, chainLens: { 1: 8, 2: 8, 3: 9 }, matchCount: 2, lureCount: 1,
    windows: { 1: 3400, 2: 3600, 3: 3800 },
    titleFa: 'حافظهٔ کاری — آلبوم خرچنگ (۴ تا ۶ سال)',
    goalId: 'nback_wm_4_6',
    goalTitle: 'حافظهٔ کاری — ن‌پشت برای ۴ تا ۶ سال',
    missionId: 'nback_46_v1'
  },
  {
    bankId: 'nback2', band: '7-12', salt: 0x4E32, chainLens: { 1: 10, 2: 10, 3: 10 }, matchCount: 3, lureCount: 1,
    windows: { 1: 3000, 2: 3200, 3: 3400 },
    titleFa: 'حافظهٔ کاری — آلبوم خرچنگ (۷ تا ۱۲ سال)',
    goalId: 'nback_wm_7_12',
    goalTitle: 'حافظهٔ کاری — ن‌پشت برای ۷ تا ۱۲ سال',
    missionId: 'nback_712_v1'
  }
];

const OPTIONS = [{ label: 'همان است' }, { label: 'فرق دارد' }];

function shuffled(list, rand) {
  const out = Array.from(list);
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

function pickLeastUsed(valid, counts, order) {
  let best = null;
  let bestKey = null;
  for (let k = 0; k < order.length; k++) {
    const f = order[k];
    if (!valid.includes(f)) continue;
    const key = counts[f] * 100 + k;
    if (bestKey === null || key < bestKey) {
      bestKey = key;
      best = f;
    }
  }
  return best;
}

function chainPlan(chainLen, n, matchCount, lureCount, rand) {
  const nonTail = [];
  const tail = [];
  for (let k = n; k < chainLen; k++) {
    (k < chainLen - n ? nonTail : tail).push(k);
  }
  const candidates = shuffled(nonTail, rand).concat(shuffled(tail, rand));
  const roles = new Array(chainLen).fill('plain');
  for (let i = 0; i < n; i++) roles[i] = 'head';
  const lureSlots = [];
  if (n >= 2) {
    for (const slot of candidates) {
      if (lureSlots.length >= lureCount) break;
      if (roles[slot] !== 'plain') continue;
      if (slot >= chainLen - n) continue;
      roles[slot] = 'lure';
      lureSlots.push(slot);
    }
  }
  const matchSlots = [];
  let matches = 0;
  for (const slot of candidates) {
    if (matches >= matchCount) break;
    if (roles[slot] !== 'plain') continue;
    if (lureSlots.includes(slot - 1)) continue;
    if (n === 1 && matchSlots.some((t) => Math.abs(t - slot) < 2)) continue;
    roles[slot] = 'match';
    matchSlots.push(slot);
    matches += 1;
  }
  return roles;
}

function buildHeads(n, rand, counts, order) {
  const heads = [];
  for (let c = 0; c < CHAINS_PER_LEVEL; c++) {
    const head = new Array(n);
    for (let i = 0; i < n; i++) {
      const prev = i > 0 ? head[i - 1] : null;
      const valid = FISH_KEYS.filter((f) => f !== prev);
      head[i] = pickLeastUsed(valid, counts, order);
      counts[head[i]] += 1;
    }
    heads.push(head);
  }
  void rand;
  return heads;
}

function buildChainBody(roles, head, level, chainLen, chainIdx, heads, counts, order) {
  const n = level;
  const fish = head.concat(new Array(chainLen - n));
  const runLenAt = (i) => {
    let r = 1;
    while (i - r >= 0 && fish[i - r] === fish[i] && r < 4) r += 1;
    return r;
  };
  const tailConflict = (v, i) => {
    if (i < chainLen - n) return false;
    for (let p = 0; p < CHAINS_PER_LEVEL; p++) {
      if (p !== chainIdx && heads[p][i - (chainLen - n)] === v) return true;
    }
    return false;
  };
  for (let i = n; i < chainLen; i++) {
    const prev = fish[i - 1];
    const back = fish[i - n];
    if (roles[i] === 'match') {
      const newRun = back === prev ? runLenAt(i - 1) + 1 : 1;
      if (newRun <= 2 && !tailConflict(back, i)) {
        fish[i] = back;
        counts[back] += 1;
        continue;
      }
      roles[i] = 'plain';
    }
    if (roles[i] === 'lure') {
      const newRun = runLenAt(i - 1) + 1;
      if (newRun <= 2 && prev !== back && !tailConflict(prev, i)) {
        fish[i] = prev;
        counts[prev] += 1;
        continue;
      }
      roles[i] = 'plain';
    }
    const excluded = new Set([prev, back]);
    if (i >= chainLen - n) {
      for (let p = 0; p < CHAINS_PER_LEVEL; p++) {
        if (p !== chainIdx) excluded.add(heads[p][i - (chainLen - n)]);
      }
    }
    const valid = FISH_KEYS.filter((f) => !excluded.has(f));
    const pick = pickLeastUsed(valid, counts, order);
    fish[i] = pick !== null ? pick : FISH_KEYS.find((f) => !excluded.has(f)) || FISH_KEYS[0];
    counts[fish[i]] += 1;
  }
  return fish;
}

function buildTrain(level, counts, order, headValues) {
  const n = level;
  const fish = new Array(TRAIN_PER_LEVEL);
  for (let i = 0; i < TRAIN_PER_LEVEL; i++) {
    const prev = i > 0 ? fish[i - 1] : null;
    const excluded = new Set(prev ? [prev] : []);
    if (i >= n) excluded.add(fish[i - n]);
    if (i >= TRAIN_PER_LEVEL - n) {
      for (const hv of headValues) excluded.add(hv[i - (TRAIN_PER_LEVEL - n)]);
    }
    const valid = FISH_KEYS.filter((f) => !excluded.has(f));
    const pick = pickLeastUsed(valid, counts, order);
    fish[i] = pick !== null ? pick : FISH_KEYS.find((f) => !excluded.has(f)) || FISH_KEYS[0];
    counts[fish[i]] += 1;
  }
  return fish;
}

function buildLevelItems(spec, level, rand, counts, order) {
  const n = level;
  const L = spec.chainLens[level];
  const win = spec.windows[level];
  const prompt = 'اگر ماهیِ امروزی همانِ ماهیِ ' + N_WORD[n] + ' عقب‌تر بود «همان است» را لمس کن؛ وگرنه «فرق دارد».';
  const rolesList = [];
  for (let c = 0; c < CHAINS_PER_LEVEL; c++) {
    rolesList.push(chainPlan(L, n, spec.matchCount, spec.lureCount, rand));
  }
  const heads = buildHeads(n, rand, counts, order);
  const fishList = [];
  for (let c = 0; c < CHAINS_PER_LEVEL; c++) {
    fishList.push(buildChainBody(rolesList[c], heads[c], level, L, c, heads, counts, order));
  }
  const headValues = heads;
  const trainFish = buildTrain(level, counts, order, headValues);
  const items = [];
  for (let k = 0; k < TRAIN_PER_LEVEL; k++) {
    items.push({
      id: spec.bankId + '-t' + level + String(k + 1),
      phase: 'train',
      type: 'nback',
      prompt,
      options: OPTIONS,
      correct: 1,
      stim: { fish: trainFish[k], n, match: false, window_ms: win }
    });
  }
  for (let c = 0; c < CHAINS_PER_LEVEL; c++) {
    fishList[c].forEach((f, i) => {
      const match = rolesList[c][i] === 'match';
      const stim = { fish: f, n, match, window_ms: win };
      if (i === 0) stim.rot_start = true;
      items.push({
        id: spec.bankId + '-p' + level + CHAIN_LETTERS[c] + String(i + 1),
        phase: 'probe',
        type: 'nback',
        prompt,
        options: OPTIONS,
        correct: match ? 0 : 1,
        stim
      });
    });
  }
  return items;
}

function assertItem(it) {
  const s = it.stim;
  const ok = typeof s.fish === 'string' && FISH_KEYS.includes(s.fish) &&
    [1, 2, 3].includes(s.n) && typeof s.match === 'boolean' &&
    Number.isInteger(s.window_ms) && s.window_ms >= 1000 && s.window_ms <= 8000 &&
    it.correct === (s.match ? 0 : 1) &&
    Array.isArray(it.options) && it.options.length === 2 &&
    it.type === 'nback' && (it.phase === 'train' || it.phase === 'probe');
  if (!ok) throw new Error('ناسالم آیتم: ' + it.id);
}

function maxRun(seq) {
  let run = 1;
  let max = 1;
  for (let i = 1; i < seq.length; i++) {
    run = seq[i] === seq[i - 1] ? run + 1 : 1;
    if (run > max) max = run;
  }
  return seq.length === 0 ? 0 : max;
}

function assertBankConstraints(items) {
  const seen = new Set();
  for (const it of items) {
    if (seen.has(it.id)) throw new Error('آیتم تکراری: ' + it.id);
    seen.add(it.id);
  }
  for (const level of LEVELS) {
    const n = level;
    const probes = items.filter((it) => it.phase === 'probe' && it.stim.n === level);
    const trains = items.filter((it) => it.phase === 'train' && it.stim.n === level);
    const chains = [];
    let cur = [];
    for (const it of probes) {
      if (it.stim.rot_start === true) {
        if (cur.length > 0) chains.push(cur);
        cur = [it];
      } else {
        cur.push(it);
      }
    }
    if (cur.length > 0) chains.push(cur);
    if (chains.length !== CHAINS_PER_LEVEL) throw new Error('شمار زنجیره‌های سطح ' + level);
    const L = chains[0].length;
    for (const ch of chains) {
      if (ch.length !== L) throw new Error('زنجیرهٔ ناهم‌طول در سطح ' + level);
      if (ch[0].stim.rot_start !== true) throw new Error('سر زنجیره بی‌rot_start');
      for (let i = 1; i < ch.length; i++) {
        if (ch[i].stim.rot_start === true) throw new Error('rot_start در میانهٔ زنجیره: ' + ch[i].id);
      }
      for (let i = 0; i < ch.length; i++) {
        const s = ch[i].stim;
        if (i >= n) {
          const back = ch[i - n].stim;
          if (s.match === true && back.fish !== s.fish) throw new Error('کلید همسانی ناسالم: ' + ch[i].id);
          if (s.match === false && back.fish === s.fish) throw new Error('ناهمسان با همسانِ دیداری: ' + ch[i].id);
        } else if (s.match !== false) {
          throw new Error('سر زنجیره همسان است: ' + ch[i].id);
        }
      }
      if (maxRun(ch.map((x) => x.stim.fish)) > 2) throw new Error('بیش از دو ماهی پیاپی در زنجیره');
    }
    for (const p of chains) {
      for (const c of chains) {
        if (p === c) continue;
        for (let i = 0; i < n; i++) {
          if (c[i].stim.fish === p[L - n + i].stim.fish) {
            throw new Error('سر زنجیره با دُم زنجیرهٔ دیگر هم‌ماهی: ' + c[i].id);
          }
        }
      }
    }
    if (trains.length >= n) {
      for (const c of chains) {
        for (let i = 0; i < n; i++) {
          if (c[i].stim.fish === trains[trains.length - n + i].stim.fish) {
            throw new Error('سر زنجیره با دُم تمرین هم‌ماهی: ' + c[i].id);
          }
        }
      }
    }
    for (let i = 1; i < trains.length; i++) {
      const lure = trains[i].stim.fish === trains[i - 1].stim.fish;
      if (lure) throw new Error('پیاپی تمرین: ' + trains[i].id);
      if (i >= n && trains[i].stim.fish === trains[i - n].stim.fish) throw new Error('تمرین همسان بی‌کلید: ' + trains[i].id);
    }
    const junctions = [];
    for (const p of chains) {
      for (const c of chains) {
        if (p === c) continue;
        junctions.push([...p.slice(-2), ...c.slice(0, 2)].map((x) => x.stim.fish));
      }
      junctions.push([...trains.slice(-2), ...p.slice(0, 2)].map((x) => x.stim.fish));
    }
    for (const seq of junctions) {
      if (maxRun(seq) > 2) throw new Error('سه ماهی پیاپی در مرز زنجیره‌ها');
    }
  }
}

function buildBank(spec) {
  const rand = mulberry32(NB_SEED ^ (spec.salt * 2654435761));
  const counts = {};
  for (const f of FISH_KEYS) counts[f] = 0;
  const order = shuffled(FISH_KEYS, rand);
  const items = [];
  for (const level of LEVELS) {
    items.push(...buildLevelItems(spec, level, rand, counts, order));
  }
  items.forEach(assertItem);
  return items;
}

function missionFor(spec, items) {
  return {
    id: spec.missionId,
    game: 'nback',
    goal: spec.goalId,
    metric: 'accuracy_nback',
    metrics: ['accuracy_nback', 'median_rt_nback'],
    title: 'آلبوم خرچنگ',
    mastery: { threshold: 65, sessions: 1 },
    items
  };
}

function bankFor(spec) {
  const items = buildBank(spec);
  assertBankConstraints(items);
  return {
    package_id: spec.bankId,
    version: '1.0.0',
    title_fa: spec.titleFa,
    evidence_level: 'B',
    status: 'published',
    dose: { days_per_week: 3, minutes: 10, max_missions_per_day: 2, min_weeks: 4 },
    items,
    body: {
      package_id: spec.bankId,
      goals: [spec.goalId],
      mode: 'training',
      age: spec.band === '4-6' ? { min: 4, max: 6 } : { min: 7, max: 12 },
      stages_enabled: true,
      adaptive_enabled: true,
      mastery: { threshold: 65, sessions: 1 },
      tone_rules: ['no_timer', 'no_rank', 'no_streak', 'no_fail_message'],
      missions: [missionFor(spec, items)],
      parent_copy: {
        before: 'این بازی تمرین نگه‌داشتن و یادآوری است، نه درمان.',
        after: 'فردا ۱۰ دقیقه کافی است.'
      }
    }
  };
}

export const NBACK_BANKS = BANK_SPECS.map(bankFor);

export function buildNbackSeedSql() {
  const esc = (s) => s.replace(/'/g, "''");
  const pkgRow = (b) => "  ('" + b.package_id + "', '" + b.version + "', '" + b.title_fa + "', '" + b.evidence_level +
    "', '" + esc(JSON.stringify(b.dose)) + "', '" + b.status + "', '" + esc(JSON.stringify(b.body)) +
    "', NULL, '" + STAMP + "', '" + STAMP + "')";
  return [
    '-- seed بانک بازی ن‌پشت «آلبوم خرچنگ» (nback1 چهار‌تا‌شش‌سال / nback2 هفت‌تا‌دوازده‌سال — نسخهٔ ۱.۰.۰) — idempotent — ' + RELEASE,
    '-- سه‌گانهٔ رجیستری بازی: سنجه + هدف + بسته؛ فقط-افزودنی — بستهٔ ن‌پشت پیش‌تر وجود نداشته است (بدون بازنشستگی و بدون حذف).',
    '-- تولید قطعی: scripts/make-nback-seed-sql.mjs (mulberry32 تک‌منبع، seed ثابت؛ نسبت همسان ~۳۰٪/۲۵٪، lure ن±۱، بیشینهٔ دو پیاپی، توزیع متوازن ده ماهی، پنجرهٔ پله‌ای درون بازهٔ پروتکل).',
    '-- مایگریشن بانک با شمارهٔ اختصاصی از coordinator در موج بعد بازتولید می‌شود؛ تا آن زمان خروجی این مولد فقط در /tmp می‌نشیند.',
    'INSERT OR IGNORE INTO game_metrics (id, title_fa, unit, higher_is_better, source, formula) VALUES',
    "  ('accuracy_nback', 'دقت حکم همسانی ن‌پشت', 'percent', 1, 'auto', 'accuracy'),",
    "  ('median_rt_nback', 'میانهٔ زمان حکم همسانی ن‌پشت', 'ms', 0, 'auto', 'median_rt');",
    'INSERT OR REPLACE INTO game_goals (id, title_fa, package_id, metric_id, age_min, age_max) VALUES',
    "  ('nback_wm_4_6', '" + BANK_SPECS[0].goalTitle + "', 'nback1', 'accuracy_nback', 4, 6),",
    "  ('nback_wm_7_12', '" + BANK_SPECS[1].goalTitle + "', 'nback2', 'accuracy_nback', 7, 12);",
    'INSERT OR REPLACE INTO game_packages (id, version, title_fa, evidence_level, dose_json, status, body_json, reviewed_by, reviewed_at, created_at) VALUES',
    pkgRow(NBACK_BANKS[0]) + ',',
    pkgRow(NBACK_BANKS[1]) + ';',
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
  const { writeFileSync } = await import('node:fs');
  const sql = buildNbackSeedSql();
  for (const bank of NBACK_BANKS) {
    const items = bank.items;
    const probe = items.filter((it) => it.phase === 'probe');
    const m = probe.filter((it) => it.stim.match === true).length;
    const dist = FISH_KEYS.map((f) => items.filter((it) => it.stim.fish === f).length);
    console.log(bank.package_id, 'items:', items.length,
      '(train', items.filter((it) => it.phase === 'train').length,
      '/ probe', probe.length + ')',
      'match_ratio:', (m / probe.length * 100).toFixed(1) + '٪',
      'fish min/max:', Math.min(...dist) + '/' + Math.max(...dist));
  }
  writeFileSync('/tmp/seed-nback.sql', sql, 'utf8');
  console.log('SQL ready — bytes:', sql.length, 'items:', NBACK_BANKS.reduce((a, b) => a + b.items.length, 0));
}
