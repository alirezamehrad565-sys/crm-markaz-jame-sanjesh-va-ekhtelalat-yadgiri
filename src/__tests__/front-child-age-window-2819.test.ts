import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it, expect, beforeAll } from 'vitest';

const ROOT = join(__dirname, '../..');
const REHACOM_SPEC = ['../../public/assets/js/rehacom.js'].join('');
const SESSION_SPEC = ['../../public/assets/js/views/session-mode.js'].join('');
const RECO_SPEC = ['../../src/domain/games/recommender'].join('');

type AnyModule = Record<string, any>;

let R: AnyModule;
let S: AnyModule;
let REC: AnyModule;

beforeAll(async () => {
  R = await import(REHACOM_SPEC);
  S = await import(SESSION_SPEC);
  REC = await import(RECO_SPEC);
});

const EMOJI = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u;

/* موج ۱.۲۸.۱۹ — «تکمیل نردبان بر اساس سن پروفایل»: پنجرهٔ سنی هر بازی آرکید از خودِ
 * نردبانش مشتق می‌شود (کفِ جدول LEVELS = minAge نخستین پله) و هر سه منبع (سورس بازی،
 * ARCADE_GAMES درمانگر، RECO_CATALOG توصیه‌گر) باید یک عدد را بگویند. راستی‌آزمایی
 * ماشینی است — کف با عبارت باقاعده از سورسِ واقعی بازی خوانده می‌شود، نه از جدول دستی.
 * بازی‌های بی‌جدول minAge (حافظه مکان · آینه‌های پنهان · قطار افکار) و پرش قورباغه
 * (نردبان فرمولی با سقف سنی باندی) مشمول مشتق‌سازی نیستند و پنجرهٔ سند خود را دارند. */
const LADDER_FLOOR_SOURCES: Array<{ slug: string; file: string }> = [
  { slug: 'alertness-fa', file: 'public/arcade/alertness-fa/js/alertness.js' },
  { slug: 'vigilance-fa', file: 'public/arcade/vigilance-fa/js/vigilance.js' },
  { slug: 'schulte-table-fa', file: 'public/arcade/schulte-table-fa/js/schulte-table.js' },
  { slug: 'rotating-schulte-fa', file: 'public/arcade/rotating-schulte-fa/js/rotating-schulte.js' },
  { slug: 'challenge-10-seconds-fa', file: 'public/arcade/challenge-10-seconds-fa/js/challenge-10-seconds.js' },
  { slug: 'counting-boxes-fa', file: 'public/arcade/counting-boxes-fa/js/counting-boxes.js' },
  { slug: 'baby-animal-fa', file: 'public/arcade/baby-animal-fa/js/baby-animal.js' },
  { slug: 'trail-fa', file: 'public/arcade/trail-fa/js/trail.js' },
  { slug: 'pursuit-rotor-fa', file: 'public/arcade/pursuit-rotor-fa/js/pursuit-rotor.js' }
];

describe('موج ۱.۲۸.۱۹ — پنجرهٔ سنی کاتالوگ = کفِ نردبان خودِ بازی (سه‌منبعی)', () => {
  it('کف پنجرهٔ سنی هر بازی نردبان‌دار با minAge نخستین پلهٔ سورس برابر است — هم در ARCADE_GAMES و هم در RECO_CATALOG', () => {
    const recoByRef = Object.fromEntries(REC.RECO_CATALOG.map((c: any) => [c.ref, c]));
    for (const { slug, file } of LADDER_FLOOR_SOURCES) {
      const src = readFileSync(join(ROOT, file), 'utf8');
      const mins = [...src.matchAll(/minAge:\s*(\d+)/g)].map((m) => Number(m[1]));
      expect(mins.length).toBeGreaterThan(0);
      const floor = Math.min(...mins);
      const game = R.ARCADE_GAMES.find((g: any) => g.slug === slug);
      expect(game, slug).toBeTruthy();
      expect(game.ages.min).toBe(floor);
      expect(recoByRef[slug].ages.min).toBe(floor);
    }
  });

  it('سه بازی بی‌جدول سنی و پرش قورباغهٔ فرمولی پنجرهٔ سند خود را نگه می‌دارند (حافظه مکان/آینه‌ها/قطار افکار ۷+، قورباغه ۴+)', () => {
    const recoByRef = Object.fromEntries(REC.RECO_CATALOG.map((c: any) => [c.ref, c]));
    for (const slug of ['spatial-nback-fa', 'pinball-recall-fa', 'train-of-thoughts-fa']) {
      expect(R.ARCADE_GAMES.find((g: any) => g.slug === slug).ages).toEqual({ min: 7, max: 15 });
      expect(recoByRef[slug].ages).toEqual({ min: 7, max: 15 });
    }
    expect(R.ARCADE_GAMES.find((g: any) => g.slug === 'frog-memory-fa').ages).toEqual({ min: 4, max: 15 });
    /* هر دو کاتالوگ روی کف هفت بازی مشتق‌شده هم‌عددند */
    for (const slug of ['vigilance-fa', 'trail-fa', 'schulte-table-fa', 'rotating-schulte-fa', 'challenge-10-seconds-fa', 'counting-boxes-fa']) {
      expect(R.ARCADE_GAMES.find((g: any) => g.slug === slug).ages.min).toBe(4);
      expect(recoByRef[slug].ages.min).toBe(4);
    }
  });

  it('ageWindowOf خوانش خالص پنجره است — اسلاگ ناشناخته و تمرین باشگاه بدون پنجره null می‌دهد', () => {
    expect(R.ageWindowOf('alertness-fa')).toEqual({ min: 4, max: 15 });
    expect(R.ageWindowOf('spatial-nback-fa')).toEqual({ min: 7, max: 15 });
    expect(R.ageWindowOf('sd-glance-fa')).toBeNull();
    expect(R.ageWindowOf('نامعلوم')).toBeNull();
    expect(R.ageWindowOf('')).toBeNull();
    expect(R.ageWindowOf(null)).toBeNull();
  });
});

describe('موج ۱.۲۸.۱۹ — گیت پنجرهٔ سنی در چیدمان پیشنهاد (ageLayoutOf عمومی)', () => {
  const KIND_ROW = { slot: 'main', type: 'kind', ref: 'nback', minutes: [10, 20] };

  it('کودک ۴ ساله در مسیر all: حافظه مکان (۷+) به جفت‌یابی هم‌گروه می‌چسبد؛ نگهبان و مسیر پیوند و دنبال‌رو با کف نردبانِ ۴ می‌مانند', () => {
    const rows = R.PATHWAY_SUGGEST.all;
    const out = R.ageLayoutOf(rows, 4);
    const refs = out.map((r: any) => r.ref);
    expect(refs).not.toContain('spatial-nback-fa');
    expect(refs).toContain('baby-animal-fa');
    expect(refs).toContain('vigilance-fa');
    expect(refs).toContain('trail-fa');
    expect(refs).toContain('pursuit-rotor-fa');
    /* جانشین با همان slot/type/minutes جای ردیف اصلی می‌نشیند */
    const sub = out.find((r: any) => r.ref === 'baby-animal-fa');
    expect(sub).toMatchObject({ slot: 'main', type: 'arcade' });
  });

  it('کودک ۵ ساله در باند ۷-۱۲: حافظه مکان به جفت‌یابی می‌چسبد (آینه‌ها هم ۷+ است و از جانشینی می‌گذرد)', () => {
    const rows = R.PATHWAY_SUGGEST.band7_12;
    const out = R.ageLayoutOf(rows, 5);
    const refs = out.map((r: any) => r.ref);
    expect(refs).not.toContain('spatial-nback-fa');
    expect(refs).not.toContain('pinball-recall-fa');
    expect(refs).toContain('baby-animal-fa');
    expect(refs).toContain('vigilance-fa');
  });

  it('نوجوان ۱۳ ساله: دنبال‌رو (سقف ۱۲) با ضربه دوطرفه هم‌گروه جانشین می‌شود — گیت فقط دوطرفه نیست، سقف هم حاکم است', () => {
    const rows = [
      { slot: 'closing', type: 'arcade', ref: 'pursuit-rotor-fa', minutes: [2, 4] },
      KIND_ROW
    ];
    const out = R.ageLayoutOf(rows, 13);
    expect(out.map((r: any) => r.ref)).toEqual(['sd-crossMove-fa', 'nback']);
    expect(out[0]).toMatchObject({ slot: 'closing', type: 'arcade', minutes: [2, 4] });
  });

  it('سن معلوم با همهٔ پنجره‌های سازگار: خروجی همان ورودی است (بی‌کپی) — ردیف kind و بی‌ref هم عبور می‌کنند', () => {
    const rows = [
      { slot: 'warmup', type: 'arcade', ref: 'alertness-fa', minutes: [2, 4] },
      { slot: 'main', type: 'arcade', ref: 'sd-memoria-fa', minutes: [10, 20] },
      KIND_ROW,
      {} as any
    ];
    for (const age of [4, 6, 8, 10, 15]) {
      expect(R.ageLayoutOf(rows, age)).toBe(rows);
    }
    const snapshot = JSON.stringify(rows);
    R.ageLayoutOf(rows, 5);
    expect(JSON.stringify(rows)).toBe(snapshot);
  });

  it('قرارداد CL-6 پابرجا: کودک ≤۷ دو تمرین «نامناسب ۶ تا ۷ سال» با جانشین سند می‌نشینند و بساط بازارِ بازنشسته عین خودش عبور می‌کند', () => {
    const rows = [
      { slot: 'main', type: 'arcade', ref: 'sd-memoria-fa', minutes: [2, 4] },
      { slot: 'main', type: 'arcade', ref: 'sd-dualTask-fa', minutes: [2, 3] },
      { slot: 'main', type: 'arcade', ref: 'sd-reading-fa', minutes: [2, 3] }
    ];
    const out = R.ageLayoutOf(rows, 7);
    expect(out.map((r: any) => r.ref)).toEqual(['sd-memoria-fa', 'sd-tapSeq-fa', 'sd-fluency-fa']);
    /* برای ۸+ پنجرهٔ سنی سه تمرین باشگاه null است — بدون تغییر */
    expect(R.ageLayoutOf(rows, 8)).toBe(rows);
  });

  it('جانشین هرگز تمرین «نامناسب ۶ تا ۷ سال» نیست و تکرار نمی‌شود؛ بی‌هم‌گروهِ سازگار ردیف کنار می‌رود', () => {
    /* حافظه مکان در ۴ سالگی → جفت‌یابی؛ اگر جفت‌یابی از پیش در چیدمان باشد → پرش قورباغه */
    const rows = [
      { slot: 'main', type: 'arcade', ref: 'baby-animal-fa', minutes: [2, 4] },
      { slot: 'main', type: 'arcade', ref: 'spatial-nback-fa', minutes: [10, 20] }
    ];
    const out = R.ageLayoutOf(rows, 4);
    expect(out.map((r: any) => r.ref)).toEqual(['baby-animal-fa', 'frog-memory-fa']);
    /* متن‌های پارسی، بی‌اموجی */
    for (const ref of out.map((r: any) => r.ref)) expect(String(ref)).not.toMatch(EMOJI);
  });

  it('گیت از راه ورودی واقعی suggestQueueFor: باند ۷تا۹ با سن ۵ حافظه مکان را به جفت‌یابی می‌چسباند', () => {
    const acts = [
      { type: 'arcade', ref: 'vigilance-fa', title: 'نگهبان توجه', status: 'published', kinds: [] },
      { type: 'arcade', ref: 'spatial-nback-fa', title: 'حافظه مکان', status: 'published', kinds: [] },
      { type: 'arcade', ref: 'baby-animal-fa', title: 'جفت‌یابی بچه‌جانوران', status: 'published', kinds: [] }
    ];
    const child = S.suggestQueueFor('۷تا۹', acts, 5);
    const mainRefs = child.queue.filter((i: any) => i.slot === 'main').map((i: any) => i.ref);
    expect(mainRefs).not.toContain('spatial-nback-fa');
    expect(mainRefs).toContain('baby-animal-fa');
    const grown = S.suggestQueueFor('۷تا۹', acts, 10);
    expect(grown.queue.some((i: any) => i.ref === 'spatial-nback-fa')).toBe(true);
  });
});
