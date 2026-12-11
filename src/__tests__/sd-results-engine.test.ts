/*
  آزمون موج ۱.۲۷.۱۳۷ — اتصال ۴۰ تمرین سیناپس‌دوجو به موتور ثبت نتایج arcade
  سه لایه: کور buildPayload ناظر وندور، شاخه sd در ArcadeResultReportSchema (افزودنی خالص)،
  و درستیِ جای‌دهی علمی (گروه‌های مرکز + درجه شواهد + صفحات ریدایرکت).
*/
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { describe, test, expect, beforeAll } from 'vitest';
import { ArcadeResultReportSchema } from '../domain/games/arcade-schema';
import { SESSION_ARCADE_GAMES } from '../domain/games/types';

const ROOT = join(__dirname, '../..');
const REHACOM_SPEC = ['../../public/assets/js/rehacom.js'].join('');
const resultsJs = readFileSync(join(ROOT, 'public/play/sd/assets/sd-fa-results.js'), 'utf8');
const sdExercisesSrc = readFileSync(join(ROOT, 'public/assets/js/sd-exercises.js'), 'utf8');

type SdResultsModule = { buildPayload: (input: unknown) => Record<string, unknown> | null };
/* خواندن کور buildPayload از فایل ناظر (الگوی criterion هفت‌بازی: تزریق exports به IIFE) */
const moduleShim = { exports: {} as SdResultsModule };
new Function('module', 'exports', resultsJs)(moduleShim, moduleShim.exports);
const { buildPayload } = moduleShim.exports;

let R_GROUPS: { REHACOM_GROUP_BY_ID: Record<string, { title: string }> } | null = null;
beforeAll(async () => {
  R_GROUPS = await import(REHACOM_SPEC);
});

const BASE = {
  schema_version: 1,
  end_state: 'completed',
  age_years: null
};

describe('sd-fa-results.buildPayload', () => {
  test('run کامل وندور → بارنامه استاندارد arcade با اسلاگ sd-<ex>-fa', () => {
    const p = buildPayload({ ex: 'span', score: 7, detail: '۸ از ۱۰ درست · فراخنای ۷', level: 7 });
    expect(p).not.toBeNull();
    expect(p!.game_slug).toBe('sd-span-fa');
    expect(p!.schema_version).toBe(1);
    expect(p!.end_state).toBe('completed');
    expect(p!.score_raw).toBe(7);
    expect(p!.level_index).toBe(7);
    expect((p!.metrics as Record<string, unknown>).sd_detail).toBe('۸ از ۱۰ درست · فراخنای ۷');
    expect((p!.metrics as Record<string, unknown>).sd_level).toBe(7);
  });

  test('بدون سطح → level_index نال و بدون sd_level', () => {
    const p = buildPayload({ ex: 'glance', score: 12, detail: '۱٫۲ ثانیه' });
    expect(p).not.toBeNull();
    expect(p!.level_index).toBeNull();
    expect((p!.metrics as Record<string, unknown>).sd_level).toBeUndefined();
  });

  test('بدون detail یا score نامعتبر → null (گزارش نمی‌کند)', () => {
    expect(buildPayload({ ex: 'span', score: 5 })).toBeNull();
    expect(buildPayload({ ex: 'span', detail: 'x' })).toBeNull();
    expect(buildPayload({ ex: 'span', score: -3, detail: 'x' })).toBeNull();
    expect(buildPayload({ ex: 'x!', score: 1, detail: 'x' })).toBeNull();
    expect(buildPayload({})).toBeNull();
  });

  test('کلمپ سطح و جزئیات', () => {
    const p = buildPayload({ ex: 'math', score: 3.6, detail: 'a'.repeat(300), level: 99 });
    expect(p).not.toBeNull();
    expect(p!.score_raw).toBe(4);
    expect((p!.metrics as Record<string, unknown>).sd_detail).toHaveLength(160);
    expect(p!.level_index).toBeNull(); // 99 بیرون سقف 16 → نال، نه کلمپ
  });

  test('موج ۱۷۷ — سن از بافت پل در age_years می‌نشیند؛ بیرون باند ۳..۱۵ امن افت می‌کند', () => {
    expect(buildPayload({ ex: 'span', score: 7, detail: 'x', age: 8 })!.age_years).toBe(8);
    expect(buildPayload({ ex: 'span', score: 7, detail: 'x', age: '9' })!.age_years).toBe(9);
    expect(buildPayload({ ex: 'span', score: 7, detail: 'x', age: 2 })!.age_years).toBeNull();
    expect(buildPayload({ ex: 'span', score: 7, detail: 'x', age: 16 })!.age_years).toBeNull();
    expect(buildPayload({ ex: 'span', score: 7, detail: 'x', age: 'نامعلوم' })!.age_years).toBeNull();
    expect(buildPayload({ ex: 'span', score: 7, detail: 'x' })!.age_years).toBeNull();
  });

  test('موج ۱۷۷ — sd_protocol_version همیشه ۱ است و sd_relaxed فقط با ورودی بولی ثبت می‌شود', () => {
    const withRelaxed = buildPayload({ ex: 'dots', score: 5, detail: 'x', relaxed: false })!;
    expect((withRelaxed.metrics as Record<string, unknown>).sd_protocol_version).toBe(1);
    expect((withRelaxed.metrics as Record<string, unknown>).sd_relaxed).toBe(false);
    const withRelaxedTrue = buildPayload({ ex: 'dots', score: 5, detail: 'x', relaxed: true })!;
    expect((withRelaxedTrue.metrics as Record<string, unknown>).sd_relaxed).toBe(true);
    const withoutRelaxed = buildPayload({ ex: 'dots', score: 5, detail: 'x' })!;
    expect((withoutRelaxed.metrics as Record<string, unknown>).sd_protocol_version).toBe(1);
    expect((withoutRelaxed.metrics as Record<string, unknown>).sd_relaxed).toBeUndefined();
  });
});

describe('شاخه sd در ArcadeResultReportSchema', () => {
  function parse(p: Record<string, unknown>) {
    return ArcadeResultReportSchema.safeParse(p);
  }

  test('بارنامه معتبر sd — کلیدهای بیگانه در transform حذف می‌شوند', () => {
    const res = parse({
      ...BASE,
      game_slug: 'sd-clash-fa',
      level_index: 4,
      score_raw: 120,
      duration_ms: 65_000,
      metrics: { sd_detail: 'آبی برای همه؛ ۹۵٪ درست', sd_level: 4, stars: 2, best_tile: 512 }
    });
    expect(res.success).toBe(true);
    if (res.success) {
      expect(res.data.metrics).toEqual({ sd_detail: 'آبی برای همه؛ ۹۵٪ درست', sd_level: 4 });
    }
  });

  test('پایان موفق بدون sd_detail رد می‌شود', () => {
    const res = parse({
      ...BASE, game_slug: 'sd-span-fa', level_index: null, score_raw: 3,
      duration_ms: 40_000, metrics: {}
    });
    expect(res.success).toBe(false);
  });

  test('پایان موفق بدون score_raw رد می‌شود', () => {
    const res = parse({
      ...BASE, game_slug: 'sd-span-fa', level_index: null, score_raw: null,
      duration_ms: 40_000, metrics: { sd_detail: 'پایان' }
    });
    expect(res.success).toBe(false);
  });

  test('ناتمام sd بدون سنجه می‌پذیرد (پل در pagehandle می‌فرستد)', () => {
    const res = parse({
      ...BASE, end_state: 'abandoned', game_slug: 'sd-radar-fa', level_index: null,
      score_raw: null, duration_ms: 12_000, metrics: {}
    });
    expect(res.success).toBe(true);
  });

  test('بازی‌های زنده پارادایم قدیمی: کلیدهای sd_* حذف می‌شوند — رفتار شش بازی دست‌نخورده', () => {
    const res = parse({
      ...BASE, game_slug: 'trail-fa', level_index: 2, score_raw: 2,
      duration_ms: 90_000,
      metrics: { tr_wrong_taps: 2, tr_long_pauses: 1, tr_steps_total: 8, stars: 2, passed: 1, sd_detail: 'نشنیده', sd_level: 3 }
    });
    expect(res.success).toBe(true);
    if (res.success) {
      expect(res.data.metrics).toEqual({ tr_wrong_taps: 2, tr_long_pauses: 1, tr_steps_total: 8, stars: 2, passed: 1 });
    }
  });

  test('چهار تکراری بازنشسته شاخه اختصاصی ندارند — اسلاگ ناشناخته قواعد مرحله‌محور نمی‌گیرد و درستی اسلاگ با توکن پل کنترل می‌شود', () => {
    const legacy = parse({
      ...BASE, game_slug: 'tangram-fa', level_index: 2, score_raw: 2,
      duration_ms: 90_000, metrics: {}
    });
    expect(legacy.success).toBe(true);
  });

  test('سقف سطح ۱۶ و طول detail ۱۶۰ در اسکیما نگه داشته می‌شود', () => {
    const res = parse({
      ...BASE, game_slug: 'sd-dots-fa', level_index: 17, score_raw: 1,
      duration_ms: 10_000, metrics: { sd_detail: 'x'.repeat(161) }
    });
    expect(res.success).toBe(false);
  });

  test('موج ۱۷۷ — کلیدهای نسخه و بافت در شاخه sd زنده می‌مانند', () => {
    const res = parse({
      ...BASE, game_slug: 'sd-span-fa', level_index: 3, score_raw: 9, duration_ms: 50_000,
      metrics: {
        sd_detail: 'جزئیات', sd_level: 3, sd_protocol_version: 1, sd_relaxed: true,
        sd_ctx_device: 'touch', sd_ctx_hour_local: 18
      }
    });
    expect(res.success).toBe(true);
    if (res.success) {
      expect(res.data.metrics).toEqual({
        sd_detail: 'جزئیات', sd_level: 3, sd_protocol_version: 1, sd_relaxed: true,
        sd_ctx_device: 'touch', sd_ctx_hour_local: 18
      });
    }
  });

  test('موج ۱۷۷ — برچسب بافت در بازی خودی هم زنده می‌ماند (ctx_* در هیچ فهرست حذف نیست)', () => {
    const res = parse({
      ...BASE, game_slug: 'alertness-fa', level_index: 1, score_raw: 2, duration_ms: 30_000,
      metrics: {
        stars: 2, passed: 1, srt_median_ms: 900, srt_fastest_ms: 500,
        srt_omissions: 0, srt_trials: 10, srt_omission_rate: 0,
        srt_rounds: [],
        ctx_device: 'touch', ctx_hour_local: 9
      }
    });
    expect(res.success).toBe(true);
    if (res.success) {
      expect(res.data.metrics.ctx_device).toBe('touch');
      expect(res.data.metrics.ctx_hour_local).toBe(9);
    }
  });
});

describe('whitelist سشن و صفحات ریدایرکت', () => {
  test('فهرست زنده دقیقاً ۵۲ اسلاگ است و بازنشسته‌ها (چهار تکراری + چهار حکم کارفرمای موج ۱۷۶) در آن نیست', () => {
    expect(SESSION_ARCADE_GAMES.length).toBe(52);
    const retired = ['2048-fa', 'tangram-fa', 'tower-fa', 'memory-match-fa', 'stop-signal-fa', 'sd-resources-fa', 'fish-trace-fa', 'peripheral-speed-fa'];
    for (const slug of retired) {
      expect(SESSION_ARCADE_GAMES.some((g) => g.slug === slug)).toBe(false);
    }
  });

  test('۳۹ اسلاگ sd در SESSION_ARCADE_GAMES با عنوان فارسی (موج ۱۷۶: بساط بازار بازنشسته شد)', () => {
    const sd = SESSION_ARCADE_GAMES.filter((g) => g.slug.startsWith('sd-'));
    expect(sd.length).toBe(39);
    expect(sd.every((g) => /^sd-[a-zA-Z0-9]+-fa$/.test(g.slug) && g.titleFa.length > 0)).toBe(true);
    expect(sd.find((g) => g.slug === 'sd-span-fa')?.titleFa).toBe('فراخنای ارقام');
    expect(sd.find((g) => g.slug === 'sd-echo-fa')?.titleFa).toBe('پژواک مکان');
  });
});

describe('جای‌دهی علمی در دسته‌بندی‌های مرکز', () => {
  const rows = [...sdExercisesSrc.matchAll(/\{ id: '([a-zA-Z0-9]+)', name: '([^']+)', domain: '([a-z]+)', minutes: \[(\d+), (\d+)\], group: '([a-z]+)', tier: '([ABC])',/g)];
  function groupIds(): Set<string> {
    return new Set(Object.keys(R_GROUPS?.REHACOM_GROUP_BY_ID ?? {}));
  }

  test('هر ۳۹ تمرین گروه مرکز معتبر + درجه شواهد A/B/C دارند (موج ۱۷۶: بساط بازار از بانک رفت)', () => {
    expect(rows.length).toBe(39);
    const ids = groupIds();
    for (const [, , , , , , group, tier] of rows) {
      expect(ids.has(group)).toBe(true);
      expect(['A', 'B', 'C']).toContain(tier);
    }
  });

  test('هشت گروه علمی مرکز پوشش داده شده‌اند — سرعت پردازش تازه موج هم هست', () => {
    const groups = new Set(rows.map((r) => r[6]));
    for (const g of ['attention', 'speed', 'memory', 'executive', 'spatial', 'numeric', 'reading', 'visualmotor']) {
      expect(groups.has(g)).toBe(true);
    }
    expect(R_GROUPS?.REHACOM_GROUP_BY_ID?.speed?.title).toBe('سرعت پردازش');
  });

  test('۳۹ صفحه ریدایرکت /arcade/sd-<id>-fa/ با data-ex درست موجودند (بساط بازار بازنشسته — صفحه‌اش عیناً حذف شد)', () => {
    const ids = rows.map((r) => r[1]).filter((id) => id !== 'resources');
    for (const id of ids) {
      const file = join(ROOT, 'public/arcade', `sd-${id}-fa`, 'index.html');
      expect(existsSync(file), file).toBe(true);
      if (existsSync(file)) {
        expect(readFileSync(file, 'utf8')).toContain(`data-ex="${id}"`);
      }
    }
    expect(existsSync(join(ROOT, 'public/arcade/sd-resources-fa/index.html'))).toBe(false);
  });
});
