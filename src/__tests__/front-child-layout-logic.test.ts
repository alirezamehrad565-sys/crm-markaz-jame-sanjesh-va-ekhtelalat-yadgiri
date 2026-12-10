import { describe, it, expect, beforeAll } from 'vitest';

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

const DUAL_ROW = { slot: 'main', type: 'arcade', ref: 'sd-dualTask-fa', minutes: [2, 3] };
const READ_ROW = { slot: 'main', type: 'arcade', ref: 'sd-reading-fa', minutes: [2, 3] };
const RES_ROW = { slot: 'main', type: 'arcade', ref: 'sd-resources-fa', minutes: [3, 6] };
const TAP_ROW = { slot: 'main', type: 'arcade', ref: 'sd-tapSeq-fa', minutes: [2, 3] };
const MEM_ROW = { slot: 'main', type: 'arcade', ref: 'sd-memoria-fa', minutes: [2, 4] };

describe('موج ۱.۲۷.۱۵۸ CL-6 — قاعدهٔ خالص «نامناسب ۶ تا ۷ سال» (منبع یگانه rehacom.js)', () => {
  it('isUnsuitableUnder8: هم شناسهٔ لخت کارت باشگاه و هم اسلاگ کامل ردیف جلسه؛ موج ۱۷۶: دوگانهٔ زنده (بساط بازار کلاً بازنشسته شد)', () => {
    for (const id of ['dualTask', 'sd-dualTask-fa', 'reading', 'sd-reading-fa']) {
      expect(R.isUnsuitableUnder8(id)).toBe(true);
    }
    /* بساط بازار: از کاتالوگ حذف شد؛ دیگر در نقشهٔ «نامناسب زیر ۸» نیست چون اصلاً عرضه نمی‌شود */
    expect(R.isUnsuitableUnder8('resources')).toBe(false);
    expect(R.isUnsuitableUnder8('sd-resources-fa')).toBe(false);
    for (const id of ['fluency', 'sd-fluency-fa', 'tapSeq', 'sd-tapSeq-fa', 'odd', 'reaction', 'reflex', 'alertness-fa', '', null, undefined, 'نامعلوم']) {
      expect(R.isUnsuitableUnder8(id)).toBe(false);
    }
  });

  it('نشان صادقانه: چیپ «از ۸ سالگی» + عنوان کمکی «نامناسب ۶ تا ۷ سال» — فارسی و بی‌اموجی', () => {
    for (const id of ['sd-dualTask-fa', 'sd-reading-fa']) {
      const entry = R.unsuitableUnder8EntryOf(id);
      expect(entry.chip).toBe('از ۸ سالگی');
      expect(entry.title).toBe('نامناسب ۶ تا ۷ سال');
      expect(`${entry.chip} ${entry.title}`).not.toMatch(EMOJI);
    }
    expect(R.unsuitableUnder8EntryOf('sd-fluency-fa')).toBeNull();
    expect(R.unsuitableUnder8EntryOf('sd-tapSeq-fa')).toBeNull();
  });

  it('نقشهٔ جانشینی فقط همان‌هایی است که سند گفته: dualTask→tapSeq، reading→fluency (موج ۱۷۶: resources از کاتالوگ حذف شد)', () => {
    expect(R.unsuitableUnder8EntryOf('sd-dualTask-fa').insteadOf).toBe('sd-tapSeq-fa');
    expect(R.unsuitableUnder8EntryOf('sd-reading-fa').insteadOf).toBe('sd-fluency-fa');
    /* موج ۱.۲۷.۱۷۶ — بساط بازار از کاتالوگ حذف شد؛ نه در نقشهٔ جانشینی است و نه در کاتالوگ */
    expect(R.unsuitableUnder8EntryOf('sd-resources-fa')).toBeNull();
    const slugs = new Set(R.ARCADE_GAMES.map((g: any) => g.slug));
    expect(slugs.has('sd-tapSeq-fa')).toBe(true);
    expect(slugs.has('sd-fluency-fa')).toBe(true);
    expect(slugs.has('sd-resources-fa')).toBe(false);
    expect(slugs.has('sd-dualTask-fa')).toBe(true);
    expect(slugs.has('sd-reading-fa')).toBe(true);
  });
});

describe('موج ۱.۲۷.۱۵۸ CL-6 — چیدمان سن‌گوش ageLayoutOf با گیت سن ≤۷', () => {
  it('کودک ۷ ساله: دو اسلاگ کنار می‌روند و جانشین‌ها با همان slot/type/minutes می‌نشینند؛ بساط بازار بازنشسته و ردیفش بی‌اثر عبور می‌کند', () => {
    const out = R.ageLayoutOf([MEM_ROW, DUAL_ROW, READ_ROW, RES_ROW], 7);
    expect(out.map((r: any) => r.ref)).toEqual(['sd-memoria-fa', 'sd-tapSeq-fa', 'sd-fluency-fa', 'sd-resources-fa']);
    expect(out.find((r: any) => r.ref === 'sd-tapSeq-fa')).toMatchObject({ slot: 'main', type: 'arcade', minutes: [2, 3] });
    expect(out.find((r: any) => r.ref === 'sd-fluency-fa')).toMatchObject({ slot: 'main', type: 'arcade', minutes: [2, 3] });
    /* موج ۱۷۶ — ردیف بساط بازار دیگر در نقشهٔ نامناسب نیست و عین خودش عبور می‌کند */
    expect(out.some((r: any) => r.ref === 'sd-resources-fa')).toBe(true);
  });

  it('برای ۸ سال به بالا و سن نامعلوم خروجی همان ورودی است و ورودی هرگز جهش نمی‌کند', () => {
    const rows = [DUAL_ROW, READ_ROW, RES_ROW];
    for (const age of [8, 10, 15, null, undefined]) {
      expect(R.ageLayoutOf(rows, age)).toBe(rows);
    }
    const snapshot = JSON.stringify(rows);
    R.ageLayoutOf(rows, 6);
    expect(JSON.stringify(rows)).toBe(snapshot);
  });

  it('ورودی غیرآرایه بی‌خطر عبور می‌کند و ردیف بی‌ref با کودک ≤۷ حذف می‌شود', () => {
    expect(R.ageLayoutOf(null, 6)).toBeNull();
    expect(R.ageLayoutOf(undefined, 6)).toBeUndefined();
    expect(R.ageLayoutOf([MEM_ROW, {} as any, DUAL_ROW], 6).map((r: any) => r.ref ?? null))
      .toEqual(['sd-memoria-fa', null, 'sd-tapSeq-fa']);
  });

  it('گیت سن: سن دقیق حاکم است؛ بی‌تاریخچه فقط باند ۴تا۶ (سراسر زیر ۸) می‌گذرد', () => {
    expect(R.childLayoutAgeOf(7, '۷تا۹')).toBe(7);
    expect(R.childLayoutAgeOf(6, 'band4_6')).toBe(6);
    expect(R.childLayoutAgeOf(null, '۴تا۶')).toBe(6);
    expect(R.childLayoutAgeOf(null, 'band4_6')).toBe(6);
    expect(R.childLayoutAgeOf(null, '۷تا۹')).toBeNull();
    expect(R.childLayoutAgeOf(null, '۱۰تا۱۲')).toBeNull();
    expect(R.childLayoutAgeOf(null, '۱۳تا۱۵')).toBeNull();
    expect(R.childLayoutAgeOf(null, 'all')).toBeNull();
    expect(R.childLayoutAgeOf(null, 'نامعلوم')).toBeNull();
    expect(R.childLayoutAgeOf(8, '۴تا۶')).toBe(8);
    expect(R.childLayoutAgeOf(9, '۷تا۹')).toBe(9);
  });
});

describe('موج ۱.۲۷.۱۵۸ CL-6 — گیت از راه ورودی واقعی suggestQueueFor', () => {
  it('باند ۷تا۹ با سن ۷: ردیف dualTask مسیر به tapSeq می‌چیند؛ با سن ۸ و بی‌سن دست‌نخورده می‌ماند', () => {
    const rows = R.PATHWAY_SUGGEST.band7_12;
    const original = rows[2].ref;
    rows[2].ref = 'sd-dualTask-fa';
    try {
      const acts = [
        { type: 'arcade', ref: 'sd-dualTask-fa', title: 'تکلیف دوگانهٔ دوطرفه', status: 'published', kinds: [] },
        { type: 'arcade', ref: 'sd-tapSeq-fa', title: 'ضربهٔ دوطرفه', status: 'published', kinds: [] },
        { type: 'arcade', ref: 'spatial-nback-fa', title: 'حافظهٔ مکان', status: 'published', kinds: [] }
      ];
      const child = S.suggestQueueFor('۷تا۹', acts, 7);
      expect(child.queue.filter((i: any) => i.slot === 'main').map((i: any) => i.ref)).toContain('sd-tapSeq-fa');
      expect(child.queue.some((i: any) => i.ref === 'sd-dualTask-fa')).toBe(false);
      for (const age of [8, undefined]) {
        const grown = S.suggestQueueFor('۷تا۹', acts, age);
        expect(grown.queue.some((i: any) => i.ref === 'sd-dualTask-fa')).toBe(true);
        expect(grown.queue.some((i: any) => i.ref === 'sd-tapSeq-fa')).toBe(false);
      }
    } finally {
      rows[1].ref = original;
    }
  });

  it('باند ۴تا۶ بی‌تاریخچه: گیت باندی اعمال می‌شود — ردیف dualTask کنار می‌رود و اسلات از بستهٔ هم‌نقش پر می‌شود (موج ۱۷۶: resources از مسیر پیشنهاد رفت)', () => {
    const rows = R.PATHWAY_SUGGEST.band4_6;
    /* موج ۱۷۶ — با حذف ردیف گرم‌کردن gonogo، نخستین ردیف main این باند rows[1] است */
    const original = rows[1].ref;
    rows[1].ref = 'sd-dualTask-fa';
    try {
      const acts = [
        { type: 'arcade', ref: 'sd-dualTask-fa', title: 'تکلیف دوگانهٔ دوطرفه', status: 'published', kinds: [] },
        { type: 'pkg', ref: 'pkg-corsi', title: 'بستهٔ کورسی', status: 'published', kinds: ['corsi'] }
      ];
      const res = S.suggestQueueFor('۴تا۶', acts);
      expect(res.queue.some((i: any) => i.ref === 'sd-dualTask-fa')).toBe(false);
      expect(res.queue.some((i: any) => i.ref === 'pkg-corsi')).toBe(true);
      const grown = S.suggestQueueFor('۴تا۶', acts, 8);
      expect(grown.queue.some((i: any) => i.ref === 'sd-dualTask-fa')).toBe(true);
    } finally {
      rows[1].ref = original;
    }
  });
});

describe('موج ۱.۲۷.۱۵۸ CL-6 — پاریتی گیت چیدمان کودک بین توصیه‌گر و rehacom.js', () => {
  it('CHILD_LAYOUT_UNDER8_EXCLUDES همان دوگانهٔ UNSUITABLE_UNDER8 است و آستانهٔ سن ۷ (موج ۱۷۶: بساط بازار بازنشسته)', () => {
    expect(REC.CHILD_LAYOUT_MAX_AGE).toBe(7);
    expect([...REC.CHILD_LAYOUT_UNDER8_EXCLUDES].sort()).toEqual(['sd-dualTask-fa', 'sd-reading-fa']);
    for (const slug of REC.CHILD_LAYOUT_UNDER8_EXCLUDES) {
      expect(R.isUnsuitableUnder8(slug)).toBe(true);
    }
    expect(R.isUnsuitableUnder8('sd-tapSeq-fa')).toBe(false);
    expect(R.isUnsuitableUnder8('sd-fluency-fa')).toBe(false);
  });

  it('isChildLayoutAge فقط عدد صحیح ≤۷ را کودکِ چیدمان می‌داند', () => {
    expect(REC.isChildLayoutAge(6)).toBe(true);
    expect(REC.isChildLayoutAge(7)).toBe(true);
    expect(REC.isChildLayoutAge(8)).toBe(false);
    expect(REC.isChildLayoutAge(0)).toBe(true);
    expect(REC.isChildLayoutAge(null)).toBe(false);
    expect(REC.isChildLayoutAge(7.5 as unknown as number)).toBe(false);
  });
});
