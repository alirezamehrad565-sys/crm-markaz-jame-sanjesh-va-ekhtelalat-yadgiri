import { describe, it, expect } from 'vitest';
import {
  BAND_RECIPE,
  CHILD_LAYOUT_UNDER8_EXCLUDES,
  FOCUS_GROUP_MAP,
  FOCUS_TITLES_FA,
  GROUP_TITLES_FA,
  RECOMMENDER_DISCLAIMER_FA,
  RECOMMENDER_VERSION,
  RECO_CATALOG,
  rankScored,
  recommendGames
} from '../recommender';
import { SLUG_GROUP } from '../progress';
import { SESSION_ARCADE_GAMES } from '../types';
import { isValidFocusKey } from '../../exercise-bank/focus';

const OLD_GAME_SLUGS = ['alertness-fa', 'vigilance-fa', 'stop-signal-fa', 'spatial-nback-fa', 'trail-fa', 'pursuit-rotor-fa', 'pinball-recall-fa', 'train-of-thoughts-fa'];

function row(slug: string, at: string, opts: Partial<Parameters<typeof recommendGames>[0]['arcadeRows'][number]> = {}) {
  return {
    game_slug: slug,
    end_state: 'completed' as const,
    duration_ms: 120_000,
    score_raw: null as number | null,
    metrics_json: {} as string | object | null,
    created_at: at,
    ...opts
  };
}

function refsOf(set: ReturnType<typeof recommendGames>): string[] {
  return [...set.session_recipe.map((i) => i.ref), ...set.practice_items.map((i) => i.ref)];
}

describe('توصیه‌گر — حالت بی‌داده و دستور جلسه باندی', () => {
  it('باند ۷-۱۲: گرم‌کردن چراغ واکنش، دو اصلی، خاتمه دنبال‌رو؛ دلیل هر آیتم «بر پایه باند سنی»', () => {
    const set = recommendGames({ ageYears: 8, band: 'band7_12', focusKeys: [], arcadeRows: [], prescriptions: [] });
    expect(set.version).toBe(RECOMMENDER_VERSION);
    expect(set.disclaimer_fa).toBe(RECOMMENDER_DISCLAIMER_FA);
    expect(set.inputs).toEqual({ focus_keys: [], runs_count: 0, distinct_games: 0 });
    expect(set.band).toBe('band7_12');
    expect(set.age_years).toBe(8);
    expect(set.practice_items).toEqual([]);
    expect(set.session_recipe.map((i) => [i.slot, i.type, i.ref])).toEqual([
      ['warmup', 'arcade', 'alertness-fa'],
      ['main', 'arcade', 'vigilance-fa'],
      ['main', 'arcade', 'spatial-nback-fa'],
      ['closing', 'arcade', 'pursuit-rotor-fa']
    ]);
    expect(set.session_recipe.every((i) => i.reason_fa === 'بر پایه باند سنی')).toBe(true);
  });

  it('باند ۴-۶ ردیف kind (ن‌پشت) را نگه می‌دارد و باند نامعلوم به مسیر all می‌رود', () => {
    const band4 = recommendGames({ ageYears: 5, band: 'band4_6', focusKeys: [], arcadeRows: [], prescriptions: [] });
    expect(band4.session_recipe.map((i) => [i.slot, i.type, i.ref])).toEqual([
      ['warmup', 'arcade', 'alertness-fa'],
      ['main', 'arcade', 'sd-memoria-fa'],
      ['main', 'kind', 'nback'],
      ['closing', 'arcade', 'pursuit-rotor-fa']
    ]);
    const fallback = recommendGames({ ageYears: null, band: null, focusKeys: [], arcadeRows: [], prescriptions: [] });
    expect(fallback.session_recipe).toEqual(BAND_RECIPE.all.map((r) => ({ ...r, reason_fa: 'بر پایه باند سنی' })));
    expect(fallback.band).toBeNull();
    expect(fallback.age_years).toBeNull();
  });

  it('باند ۱۳-۱۵: خاتمه با 2048، اصلی‌ها حافظه مکان و برج‌ها', () => {
    const teen = recommendGames({ ageYears: 14, band: 'band13_15', focusKeys: [], arcadeRows: [], prescriptions: [] });
    expect(teen.session_recipe.map((i) => i.ref)).toEqual(['alertness-fa', 'spatial-nback-fa', 'sd-towers-fa', 'sd-game2048-fa']);
  });

  it('گیت پنجرهٔ سنی بی‌داده (موج ۲۸.۱۹): سن ۴ در باند نامعلوم حافظه مکان (۷+) به جفت‌یابی هم‌گروه می‌چسبد؛ نگهبان و دنبال‌رو با کف نردبان می‌مانند', () => {
    const four = recommendGames({ ageYears: 4, band: 'all', focusKeys: [], arcadeRows: [], prescriptions: [] });
    const refs = four.session_recipe.map((i) => i.ref);
    expect(refs).not.toContain('spatial-nback-fa');
    expect(refs).toContain('baby-animal-fa');
    expect(refs).toContain('vigilance-fa');
    expect(refs).toContain('pursuit-rotor-fa');
    /* جانشین جای همان اسلات می‌نشیند و دلیل باندی عین خودش می‌ماند */
    const sub = four.session_recipe.find((i) => i.ref === 'baby-animal-fa');
    expect(sub && sub.slot).toBe('main');
    expect(sub && sub.reason_fa).toBe('بر پایه باند سنی');
  });

  it('گیت پنجرهٔ سنی بی‌داده: نوجوان ۱۶ ساله چراغ و نگهبان (سقف ۱۵) را با هم‌گروهِ سازگار جابه‌جا می‌کند؛ سن نامعلوم بدون گیت', () => {
    const teen = recommendGames({ ageYears: 16, band: 'band13_15', focusKeys: [], arcadeRows: [], prescriptions: [] });
    expect(teen.session_recipe.map((i) => i.ref)).toEqual(['sd-binding-fa', 'sd-digits-fa', 'sd-towers-fa', 'sd-game2048-fa']);
    const unknown = recommendGames({ ageYears: null, band: 'band13_15', focusKeys: [], arcadeRows: [], prescriptions: [] });
    expect(unknown.session_recipe.map((i) => i.ref)).toEqual(['alertness-fa', 'spatial-nback-fa', 'sd-towers-fa', 'sd-game2048-fa']);
  });
});

describe('توصیه‌گر — امتیازدهی داده‌دار', () => {
  it('هدف پرونده: کلید حافظه → گروه حافظه در صدر دستور جلسه با «هدف پرونده: حافظه کاری»', () => {
    const set = recommendGames({ ageYears: 8, band: 'band7_12', focusKeys: ['memory_working'], arcadeRows: [], prescriptions: [] });
    const firstMain = set.session_recipe.find((i) => i.slot === 'main')!;
    expect(SLUG_GROUP[firstMain.ref]).toBe('memory');
    expect(firstMain.reason_fa).toBe('هدف پرونده: حافظه کاری');
    expect(set.session_recipe[0].ref).toBe('alertness-fa'); // گرم‌کردن بی‌هدف باندی می‌ماند
    const memoryInPractice = set.practice_items.filter((p) => SLUG_GROUP[p.ref] === 'memory');
    expect(memoryInPractice.length).toBeGreaterThanOrEqual(1);
    expect(set.inputs.focus_keys).toEqual(['memory_working']);
  });

  it('ضعف با روند خودش: افت nb_accuracy نسبت به نخستین اجرا → جمله «نسبت به روند خودش، …» در صدر', () => {
    const rows = [
      row('spatial-nback-fa', '2026-01-05T10:00:00.000Z', { metrics_json: { nb_accuracy: 0.6 } }),
      row('spatial-nback-fa', '2026-01-10T10:00:00.000Z', { metrics_json: { nb_accuracy: 0.5 } }),
      row('spatial-nback-fa', '2026-01-15T10:00:00.000Z', { metrics_json: { nb_accuracy: 0.45 } })
    ];
    const set = recommendGames({ ageYears: 9, band: 'band7_12', focusKeys: [], arcadeRows: rows, prescriptions: [] });
    const firstMain = set.session_recipe.find((i) => i.slot === 'main')!;
    expect(SLUG_GROUP[firstMain.ref]).toBe('memory');
    expect(firstMain.reason_fa).toBe('نسبت به روند خودش، حافظه افت نشان می‌دهد — بر پایه ۳ اجرا');
    expect(set.practice_items.length).toBeGreaterThan(0);
    expect(set.practice_items.every((p) => typeof p.reason_fa === 'string' && p.reason_fa.length > 0)).toBe(true);
  });

  it('ضعف با روند خودش: بهبود nb_accuracy نسبت به نخستین اجرا → هیچ گروهی ضعیف پنداشته نمی‌شود', () => {
    const rows = [
      row('spatial-nback-fa', '2026-01-05T10:00:00.000Z', { metrics_json: { nb_accuracy: 0.3 } }),
      row('spatial-nback-fa', '2026-01-10T10:00:00.000Z', { metrics_json: { nb_accuracy: 0.35 } }),
      row('spatial-nback-fa', '2026-01-15T10:00:00.000Z', { metrics_json: { nb_accuracy: 0.4 } })
    ];
    const set = recommendGames({ ageYears: 9, band: 'band7_12', focusKeys: [], arcadeRows: rows, prescriptions: [] });
    const allReasons = [...set.session_recipe, ...set.practice_items].map((i) => i.reason_fa);
    expect(allReasons.some((r) => r.includes('نسبت به روند خودش'))).toBe(false);
    expect(allReasons.some((r) => r.includes('ضعف نسبی'))).toBe(false);
    const firstMain = set.session_recipe.find((i) => i.slot === 'main')!;
    expect(SLUG_GROUP[firstMain.ref]).not.toBe('memory');
  });

  it('ضعف با روند خودش: دو اجرا با سنجه «کوچک‌تر بهتر» — تازه‌ترینِ کندتر از نخستین اجرا → ضعف توجه', () => {
    const rows = [
      row('alertness-fa', '2026-01-05T10:00:00.000Z', { metrics_json: { srt_median_ms: 600 } }),
      row('alertness-fa', '2026-01-10T10:00:00.000Z', { metrics_json: { srt_median_ms: 900 } })
    ];
    const set = recommendGames({ ageYears: 8, band: 'band7_12', focusKeys: [], arcadeRows: rows, prescriptions: [] });
    const attentionReason = [...set.session_recipe, ...set.practice_items]
      .filter((i) => SLUG_GROUP[i.ref] === 'attention')
      .map((i) => i.reason_fa)
      .find((r) => r.includes('نسبت به روند خودش'));
    expect(attentionReason).toBe('نسبت به روند خودش، توجه افت نشان می‌دهد — بر پایه ۲ اجرا');
  });

  it('تازگی: دو اجرای آخر حذف می‌شوند و به دستور جلسه یا تمرین‌های مکمل نمی‌رسند', () => {
    const rows = [
      row('alertness-fa', '2026-01-08T10:00:00.000Z', { metrics_json: { srt_median_ms: 700 } }),
      row('sd-glance-fa', '2026-01-14T10:00:00.000Z', { score_raw: 800 }),
      row('sd-glance-fa', '2026-01-18T10:00:00.000Z', { score_raw: 850 })
    ];
    const set = recommendGames({ ageYears: 8, band: 'band7_12', focusKeys: [], arcadeRows: rows, prescriptions: [] });
    expect(refsOf(set)).not.toContain('sd-glance-fa');
    expect(set.inputs.runs_count).toBe(3);
    expect(set.inputs.distinct_games).toBe(2);
  });

  it('تناسب سنی از خود نردبان (موج ۲۸.۱۹): سن ۵ حافظه مکان و آینه‌ها و قطار افکار (۷+) را بیرون می‌گذارد؛ نگهبان و دنبال‌رو با کف پنجرهٔ نردبان می‌مانند', () => {
    const rows = [row('alertness-fa', '2026-01-10T10:00:00.000Z', { metrics_json: { srt_median_ms: 700 } })];
    const five = recommendGames({ ageYears: 5, band: 'band4_6', focusKeys: [], arcadeRows: rows, prescriptions: [] });
    for (const late of ['spatial-nback-fa', 'pinball-recall-fa', 'train-of-thoughts-fa']) {
      expect(refsOf(five)).not.toContain(late);
    }
    expect(five.session_recipe[0].ref).toBe('alertness-fa');
    /* موج ۲۸.۱۹ — دنبال‌رو کف پنجره‌اش ۴ شد؛ خاتمهٔ ۵ ساله همان دنبال‌رو می‌ماند */
    expect(five.session_recipe[five.session_recipe.length - 1].ref).toBe('pursuit-rotor-fa');

    // سن ۴: هم‌قرارداد — سه بازی ۷+ بیرون؛ خاتمهٔ ۴ ساله هم دنبال‌رو است (پنجرهٔ ۴-۱۲)
    const four = recommendGames({ ageYears: 4, band: 'band4_6', focusKeys: [], arcadeRows: rows, prescriptions: [] });
    for (const late of ['spatial-nback-fa', 'pinball-recall-fa', 'train-of-thoughts-fa']) {
      expect(refsOf(four)).not.toContain(late);
    }
    expect(four.session_recipe[four.session_recipe.length - 1].ref).toBe('pursuit-rotor-fa');

    const teen = recommendGames({ ageYears: 16, band: 'band13_15', focusKeys: [], arcadeRows: rows, prescriptions: [] });
    expect(refsOf(teen)).not.toContain('vigilance-fa');
    expect(refsOf(teen)).not.toContain('alertness-fa');
    expect(teen.session_recipe[0].ref).toBe('sd-reaction-fa');
  });

  it('سن نامعلوم: همه بازی‌های قدیمی سازگار می‌مانند (نگهبان توجه قابل پیشنهاد است)', () => {
    const rows = [
      row('sd-glance-fa', '2026-01-08T10:00:00.000Z', { score_raw: 800 }),
      row('sd-glance-fa', '2026-01-14T10:00:00.000Z', { score_raw: 820 }),
      row('sd-glance-fa', '2026-01-18T10:00:00.000Z', { score_raw: 850 })
    ];
    const set = recommendGames({ ageYears: null, band: null, focusKeys: ['attention_sustained'], arcadeRows: rows, prescriptions: [] });
    expect(refsOf(set)).toContain('vigilance-fa');
    // دلیل گرم‌کردن با هدف توجه: «هدف پرونده: توجه پایدار»
    expect(set.session_recipe[0].reason_fa).toBe('هدف پرونده: توجه پایدار');
  });

  it('دیرهنگام‌ترین حوزه: گروهِ با کهنه‌ترین آخرین اجرا (حافظه) جمله مخصوص می‌گیرد', () => {
    // هشت گروه همه تمرین‌شده و سالم تا هیچ +۲ هیچ‌گروهِ بی‌سابقه‌ای بر تازگی غلبه نکند؛ حافظه کهنه‌ترین است.
    const rows = [
      row('sd-digits-fa', '2025-09-01T10:00:00.000Z', { score_raw: 800 }),
      row('sd-glance-fa', '2026-01-10T10:00:00.000Z', { score_raw: 800 }),
      row('sd-path-fa', '2026-01-11T10:00:00.000Z', { score_raw: 800 }),
      row('sd-flanker-fa', '2026-01-12T10:00:00.000Z', { score_raw: 800 }),
      row('sd-matrix-fa', '2026-01-13T10:00:00.000Z', { score_raw: 800 }),
      row('sd-crossMove-fa', '2026-01-14T10:00:00.000Z', { score_raw: 800 }),
      row('sd-math-fa', '2026-01-15T10:00:00.000Z', { score_raw: 800 }),
      row('sd-fluency-fa', '2026-01-16T10:00:00.000Z', { score_raw: 800 }),
      row('sd-dualTask-fa', '2026-01-17T10:00:00.000Z', { score_raw: 800 })
    ];
    const set = recommendGames({ ageYears: 8, band: 'band7_12', focusKeys: [], arcadeRows: rows, prescriptions: [] });
    const recencyItems = set.practice_items.filter((p) => p.reason_fa === 'دیرهنگام‌ترین حوزه');
    expect(recencyItems.length).toBeGreaterThanOrEqual(2);
    expect(recencyItems.every((p) => SLUG_GROUP[p.ref] === 'memory')).toBe(true);
    const nonRecencyReasons = set.practice_items.filter((p) => p.reason_fa !== 'دیرهنگام‌ترین حوزه');
    expect(nonRecencyReasons.every((p) => SLUG_GROUP[p.ref] !== 'memory')).toBe(true);
  });

  it('echo ورودی‌ها و سقف شش تمرین مکمل؛ نسخه فعال درمانگر امتیاز می‌گیرد بدون خطا', () => {
    const rows = SESSION_ARCADE_GAMES.map((g, i) =>
      row(g.slug, `2026-01-01T00:00:${String(i % 60).padStart(2, '0')}.000Z`, { score_raw: 50 })
    ).reverse();
    const set = recommendGames({
      ageYears: 8,
      band: 'band7_12',
      focusKeys: ['number_sense'],
      arcadeRows: rows,
      prescriptions: [{ ref: 'pkg-math', status: 'active' }]
    });
    expect(set.inputs.runs_count).toBe(52);
    expect(set.inputs.distinct_games).toBe(52);
    expect(set.practice_items.length).toBeLessThanOrEqual(6);
    expect(set.practice_items.every((p) => p.type === 'arcade' && GROUP_TITLES_FA[p.group] !== undefined)).toBe(true);
    expect(new Set(set.practice_items.map((p) => p.ref)).size).toBe(set.practice_items.length);
  });
});

describe('توصیه‌گر — پاریتی کاتالوگ با rehacom.js (منبع یگانه)', () => {
  it('طول ۵۲ و تطبیق یک‌به‌یک با SESSION_ARCADE_GAMES (موج ۱۷۶: −ترمز/بساط/ماهی/پیرامون)', () => {
    expect(RECO_CATALOG).toHaveLength(52);
    expect(new Set(RECO_CATALOG.map((e) => e.ref)).size).toBe(52);
    expect(new Set(RECO_CATALOG.map((e) => e.ref))).toEqual(new Set(SESSION_ARCADE_GAMES.map((g) => g.slug)));
  });

  it('SLUG_GROUP برای هر ۵۲ اسلاگ با ستون group در rehacom.js برابر است', async () => {
    const R = await import(['../../../../public/assets/js/rehacom.js'].join('')) as {
      ARCADE_GAMES: Array<{ slug: string; group: string }>;
    };
    expect(R.ARCADE_GAMES).toHaveLength(52);
    for (const g of R.ARCADE_GAMES) {
      expect(SLUG_GROUP[g.slug]).toBe(g.group);
    }
  });

  it('RECO_CATALOG: group/ages/minutes هم‌بایت با rehacom.js و tier قدیمی‌ها null، sd برابر درجه شواهد', async () => {
    const R = await import(['../../../../public/assets/js/rehacom.js'].join('')) as {
      ARCADE_GAMES: Array<{ slug: string; group: string; tier: number | null; ages: { min: number; max: number } | null; minutes: { min: number; max: number } }>;
    };
    const byRef = new Map(RECO_CATALOG.map((e) => [e.ref, e]));
    for (const g of R.ARCADE_GAMES) {
      const e = byRef.get(g.slug)!;
      expect(e).toBeDefined();
      expect(e.group).toBe(g.group);
      expect(e.minutes).toBe(g.minutes.min);
      expect(e.ages).toEqual(g.ages);
      if (OLD_GAME_SLUGS.includes(g.slug)) {
        expect(e.tier).toBeNull();
      } else {
        expect(e.tier).toBe(g.tier);
        expect([1, 2, 3]).toContain(e.tier);
      }
    }
  });

  it('GROUP_TITLES_FA ده گروه را با rehacom.js پوشش می‌دهد', async () => {
    const R = await import(['../../../../public/assets/js/rehacom.js'].join('')) as {
      REHACOM_GROUPS: Array<{ id: string; title: string }>;
    };
    expect(R.REHACOM_GROUPS).toHaveLength(10);
    for (const g of R.REHACOM_GROUPS) {
      expect(GROUP_TITLES_FA[g.id]).toBe(g.title);
    }
    expect(Object.keys(GROUP_TITLES_FA)).toHaveLength(10);
  });

  it('BAND_RECIPE عین نخستین ردیف‌های PATHWAY_SUGGEST تا ظرفیت ۱/۲/۱ است', async () => {
    const R = await import(['../../../../public/assets/js/rehacom.js'].join('')) as {
      PATHWAY_SUGGEST: Record<string, Array<{ slot: string; type: string; ref: string }>>;
    };
    const bandRowsOf = (rows: Array<{ slot: string; type: string; ref: string }>) => {
      const take = (slot: string, count: number) =>
        rows.filter((r) => r.slot === slot).slice(0, count).map((r) => ({ slot: r.slot, ref: r.ref, type: r.type }));
      return [...take('warmup', 1), ...take('main', 2), ...take('closing', 1)];
    };
    for (const band of ['band4_6', 'band7_12', 'band13_15', 'all']) {
      expect(BAND_RECIPE[band]).toEqual(bandRowsOf(R.PATHWAY_SUGGEST[band]));
    }
  });
});

describe('توصیه‌گر — نگاشت هدف پرونده', () => {
  it('همه کلیدهای FOCUS_GROUP_MAP کلید معتبر درخت focus اند و عنوان فارسی دارند', () => {
    const keys = Object.keys(FOCUS_GROUP_MAP);
    expect(keys.length).toBeGreaterThanOrEqual(40);
    for (const key of keys) {
      expect(isValidFocusKey(key), `کلید نامعتبر: ${key}`).toBe(true);
      expect(FOCUS_TITLES_FA[key], `عنوان بی‌نگاشت: ${key}`).toBeTruthy();
    }
  });

  it('مقادیر نگاشت فقط گروه‌های شناخته‌شده REHACOM می‌دهند', () => {
    const groupIds = Object.keys(GROUP_TITLES_FA);
    for (const g of Object.values(FOCUS_GROUP_MAP)) {
      expect(groupIds).toContain(g);
    }
  });
});

describe('توصیه‌گر — موج ۱.۲۷.۱۵۸ CL-6: چیدمان کودک ≤۷ بدون سه تمرین نامناسب (§۴-۹/§۵-۲/§۵-۶ سند نقد)', () => {
  const attentionRows = () => [
    row('alertness-fa', '2026-01-01T08:00:00.000Z'),
    row('alertness-fa', '2026-01-02T08:00:00.000Z')
  ];

  it('کودک ۶ ساله با هدف دیداری‌حرکتی: تکلیف دوگانه نمی‌آید و ضربه دوطرفه هم‌گروه جای آن می‌نشیند؛ برای ۸ ساله تکلیف دوگانه می‌ماند', () => {
    const input = { ageYears: 6, band: 'band7_12', focusKeys: ['perception_visomotor'], arcadeRows: attentionRows(), prescriptions: [] };
    const child = recommendGames(input);
    expect(refsOf(child)).not.toContain('sd-dualTask-fa');
    expect(refsOf(child)).toContain('sd-tapSeq-fa');
    const grown = recommendGames({ ...input, ageYears: 8 });
    expect(refsOf(grown)).toContain('sd-dualTask-fa');
  });

  it('کودک ۶ ساله با هدف خواندن: تندخوانی نمی‌آید و شکار واژه جای آن می‌نشیند؛ برای ۸ ساله تندخوانی می‌ماند', () => {
    const input = { ageYears: 6, band: 'band7_12', focusKeys: ['reading'], arcadeRows: attentionRows(), prescriptions: [] };
    const child = recommendGames(input);
    expect(refsOf(child)).not.toContain('sd-reading-fa');
    expect(refsOf(child)).toContain('sd-fluency-fa');
    const grown = recommendGames({ ...input, ageYears: 8 });
    expect(refsOf(grown)).toContain('sd-reading-fa');
  });

  it('کودک ۶ ساله با ضعف روندی کارکردهای اجرایی: بساط بازار بازنشسته (موج ۱۷۶) برای هیچ سنی نمی‌آید و جانشین ساختگی ممنوع است', () => {
    const input = {
      ageYears: 8,
      band: 'band7_12',
      focusKeys: ['ef_planning'],
      arcadeRows: [
        row('sd-path-fa', '2026-01-01T08:00:00.000Z', { score_raw: 900 }),
        row('sd-path-fa', '2026-01-02T08:00:00.000Z', { score_raw: 300 })
      ],
      prescriptions: []
    };
    const grown = recommendGames(input);
    expect(refsOf(grown)).not.toContain('sd-resources-fa');
    const child = recommendGames({ ...input, ageYears: 6 });
    expect(refsOf(child)).not.toContain('sd-resources-fa');
    expect(refsOf(child)).not.toContain('sd-dualTask-fa');
    expect(refsOf(child)).not.toContain('sd-reading-fa');
    expect(child.session_recipe.every((i) => !CHILD_LAYOUT_UNDER8_EXCLUDES.has(i.ref))).toBe(true);
    expect(child.practice_items.every((i) => !CHILD_LAYOUT_UNDER8_EXCLUDES.has(i.ref))).toBe(true);
  });

  it('دستور جلسه بی‌داده باندی (BAND_RECIPE) با گیت چیدمان کودک بی‌برخورد است — هیچ ردیف نامناسبی ندارد', () => {
    for (const band of ['band4_6', 'band7_12', 'band13_15', 'all']) {
      for (const ageYears of [6, 7, 8, null]) {
        const set = recommendGames({ ageYears, band, focusKeys: [], arcadeRows: [], prescriptions: [] });
        for (const item of set.session_recipe) {
          expect(CHILD_LAYOUT_UNDER8_EXCLUDES.has(item.ref)).toBe(false);
        }
      }
    }
  });
});

describe('قرارداد تازگی rankScored (قفل L1 — یک‌سو با mergeCandidates موتور جلسه)', () => {
  const scored = (ref: string, lastTs: number | null, order: number) => ({
    ref, group: 'memory', score: 2, lastTs, order,
    focusTitle: null, weaknessRuns: null, ownTrend: false, recency: false, prescription: false
  });

  it('هرگز-اجرا (lastTs=null) = کهنه‌ترین = اولِ صف در هم‌امتیازی؛ بعد اجراشده کهنه‌تر', () => {
    const ranked = rankScored([
      scored('run-fresh', Date.UTC(2026, 10, 1), 1),
      scored('never-run', null, 2),
      scored('run-stale', Date.UTC(2026, 8, 1), 3)
    ]);
    expect(ranked.map((s) => s.ref)).toEqual(['never-run', 'run-stale', 'run-fresh']);
  });

  it('دو هرگز-اجرا با ترتیب کاتالوگ می‌نشینند', () => {
    const ranked = rankScored([scored('b', null, 8), scored('a', null, 3), scored('c', Date.UTC(2026, 9, 1), 5)]);
    expect(ranked.map((s) => s.ref)).toEqual(['a', 'b', 'c']);
  });
});
