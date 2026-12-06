import { describe, it, expect, beforeAll } from 'vitest';

const REHACOM_SPEC = ['../../public/assets/js/rehacom.js'].join('');
const SESSION_SPEC = ['../../public/assets/js/views/session-mode.js'].join('');
const GAMES_SPEC = ['../../public/assets/js/views/games.js'].join('');

type AnyModule = Record<string, any>;

let R: AnyModule;
let S: AnyModule;
let G: AnyModule;

beforeAll(async () => {
  R = await import(REHACOM_SPEC);
  S = await import(SESSION_SPEC);
  G = await import(GAMES_SPEC);
});

function catalogActivities(rehacom: AnyModule): any[] {
  return [
    ...rehacom.ARCADE_GAMES.map((g: any) => ({ type: 'arcade', ref: g.slug, title: g.titleFa, status: 'published', kinds: [] })),
    { type: 'pkg', ref: 'pkg-gonogo', title: 'بستهٔ گونوگو', status: 'published', kinds: ['gonogo'] },
    { type: 'pkg', ref: 'pkg-simon', title: 'بستهٔ سیمون', status: 'published', kinds: ['simon'] },
    { type: 'pkg', ref: 'pkg-corsi', title: 'بستهٔ کورسی', status: 'published', kinds: ['corsi'] },
    { type: 'pkg', ref: 'pkg-draft', title: 'بستهٔ پیش‌نویس گونوگو', status: 'draft', kinds: ['gonogo'] }
  ];
}

describe('تک‌منبع‌سازی توصیهٔ مسیر جلسه (P2-3) — دو نما از یک ثابت rehacom.js', () => {
  it('کلیدهای باند لاتین قراردادی: band4_6 / band7_12 / band13_15 / all', () => {
    expect(Object.keys(R.PATHWAY_SUGGEST)).toEqual(['band4_6', 'band7_12', 'band13_15', 'all']);
    expect(R.pathwaySuggestOf('۴تا۶')).toBe(R.PATHWAY_SUGGEST.band4_6);
    expect(R.pathwaySuggestOf('۷تا۹')).toBe(R.PATHWAY_SUGGEST.band7_12);
    expect(R.pathwaySuggestOf('۱۰تا۱۲')).toBe(R.PATHWAY_SUGGEST.band7_12);
    expect(R.pathwaySuggestOf('۱۳تا۱۵')).toBe(R.PATHWAY_SUGGEST.band13_15);
    expect(R.pathwaySuggestOf('all')).toBe(R.PATHWAY_SUGGEST.all);
    expect(R.pathwaySuggestOf('band13_15')).toBe(R.PATHWAY_SUGGEST.band13_15);
    expect(R.pathwaySuggestOf('نامعلوم')).toBe(R.PATHWAY_SUGGEST.all);
  });

  it('هر باند سه اسلات کامل با ردیف‌های slot/type/ref/minutes و ارجاع‌های قابل‌حل', () => {
    const slugs = new Set(R.ARCADE_GAMES.map((g: any) => g.slug));
    for (const key of ['band4_6', 'band7_12', 'band13_15', 'all']) {
      const rows = R.PATHWAY_SUGGEST[key];
      expect(rows.length).toBeGreaterThanOrEqual(6);
      for (const rec of rows) {
        expect(['warmup', 'main', 'closing']).toContain(rec.slot);
        expect(['arcade', 'kind']).toContain(rec.type);
        expect(Array.isArray(rec.minutes) && rec.minutes.length === 2).toBe(true);
        expect(rec.minutes[0]).toBeLessThanOrEqual(rec.minutes[1]);
        if (rec.type === 'arcade') expect(slugs.has(rec.ref)).toBe(true);
        else expect(rec.ref in R.KIND_TIER_ROLE).toBe(true);
      }
      for (const slot of ['warmup', 'main', 'closing']) {
        expect(rows.some((r: any) => r.slot === slot)).toBe(true);
      }
      expect(rows.find((r: any) => r.slot === 'warmup').ref).toBe('alertness-fa');
    }
    expect(R.PATHWAY_SUGGEST.band13_15.find((r: any) => r.slot === 'main').ref).toBe('spatial-nback-fa');
    /* موج بازنشستگی منطقی: ردیف اصلی ۴تا۶ از memory-match-fa به هم‌پارادایم sd-memoria-fa بازنگاشت شد */
    expect(R.PATHWAY_SUGGEST.band4_6.filter((r: any) => r.slot === 'main').map((r: any) => r.ref))
      .toEqual(['sd-memoria-fa', 'nback', 'corsi']);
  });

  it('تغییر یک ردیف در rehacom.js هر دو نما را همزمان عوض می‌کند (نمای جلسه + پنل مسیر بانک)', () => {
    const acts = catalogActivities(R);
    const rows = R.PATHWAY_SUGGEST.band7_12;
    const original = rows[0].ref;
    /* هم‌گام موج ۱.۲۷.۱۴۱: «tower-fa» از کاتالوگ حذف شد؛ جهش ردیف به اسلاگ زندهٔ هم‌گروه (نگهبان توجه) می‌رود */
    rows[0].ref = 'vigilance-fa';
    try {
      expect(S.suggestQueueFor('۷تا۹', acts).queue[0]).toMatchObject({ slot: 'warmup', type: 'arcade', ref: 'vigilance-fa' });
      expect(G.pathwaySlotsOf('۱۰تا۱۲')[0].rows[0]).toMatchObject({ slot: 'warmup', type: 'arcade', ref: 'vigilance-fa' });
      expect(G.pathwaySlotsOf('all')[0].rows[0].ref).toBe('vigilance-fa');
      expect(R.pathwaySuggestOf('band7_12')[0].ref).toBe('vigilance-fa');
    } finally {
      rows[0].ref = original;
    }
    expect(S.suggestQueueFor('۷تا۹', acts).queue[0].ref).toBe(original);
    expect(G.pathwaySlotsOf('۱۰تا۱۲')[0].rows[0].ref).toBe(original);
  });

  it('مدت اسلات‌ها از ردیف‌های مسیر می‌آید و قالب فارسیِ پنل بانک همان است', () => {
    expect(G.slotMinutesFa([2, 4])).toBe('۲ تا ۴ دقیقه');
    expect(G.slotMinutesFa([10, 20])).toBe('۱۰ تا ۲۰ دقیقه');
    expect(G.slotMinutesFa(null)).toBe('');
    const panel = G.pathwaySlotsOf('band7_12');
    expect(panel.map((s: any) => s.slot)).toEqual(['warmup', 'main', 'closing']);
    expect(panel.map((s: any) => s.title)).toEqual(['گرم‌کردن', 'بلوک اصلی', 'خاتمه‌کننده']);
    expect(panel[0].minutes).toEqual([2, 4]);
    expect(panel[1].minutes).toEqual([10, 20]);
    expect(panel[2].minutes).toEqual([2, 4]);
    expect(panel[0].cap).toBe(1);
    expect(panel[1].cap).toBe(2);
  });
});

describe('پیشنهاد خودکار حالت جلسه — چینش با ظرفیت اسلات‌ها از منبع یگانه', () => {
  it('چینش باند ۴تا۶: ظرفیت ۱/۲/۱ رعایت می‌شود و بستهٔ پیش‌نویس هرگز چیده نمی‌شود', () => {
    const res = S.suggestQueueFor('۴تا۶', catalogActivities(R));
    expect(res.missing).toEqual([]);
    expect(res.queue.map((i: any) => [i.slot, i.type, i.ref])).toEqual([
      ['warmup', 'arcade', 'alertness-fa'],
      /* بازنگاشت موج بازنشستگی: جای جفت‌یابِ بازنشسته، کارت‌های حافظهٔ باشگاه سیناپس‌دوجو */
      ['main', 'arcade', 'sd-memoria-fa'],
      ['main', 'pkg', 'pkg-corsi'],
      ['closing', 'arcade', 'pursuit-rotor-fa']
    ]);
    expect(res.queue.every((i: any) => i.ref !== 'pkg-draft')).toBe(true);
  });

  it('بدون فعالیت در بانک: صف تهی و سه اسلات صادقانه به‌عنوان بی‌توصیه گزارش می‌شود', () => {
    const res = S.suggestQueueFor('۴تا۶', []);
    expect(res.queue).toEqual([]);
    expect(res.missing).toEqual(['گرم‌کردن', 'بلوک اصلی', 'خاتمه‌کننده']);
  });

  it('تکرار فعالیت در دو اسلات ممنوع: کارت‌های حافظه در بلوک اصلی، خاتمه‌کنندهٔ جایگزین می‌نشیند', () => {
    /* قصد کهن گیت حفظ شده: مسیر ۴تا۶ sd-memoria-fa را هم در بلوک اصلی و هم در خاتمه
       پیشنهاد می‌کند، اما جفت‌یابِ اسلات فعالیتِ دواسلاتی را فقط یک‌بار می‌چیند
       و اسلات خاتمه به خاتمه‌کنندهٔ جایگزین (دنبال‌رو) می‌رسد */
    const acts = [
      { type: 'arcade', ref: 'sd-memoria-fa', title: 'کارت‌های حافظه', status: 'published', kinds: [] },
      { type: 'arcade', ref: 'pursuit-rotor-fa', title: 'دنبال‌رو', status: 'published', kinds: [] }
    ];
    const res = S.suggestQueueFor('۴تا۶', acts);
    const refs = res.queue.map((i: any) => i.ref);
    expect(new Set(refs).size).toBe(refs.length);
    expect(refs.filter((r: string) => r === 'sd-memoria-fa')).toHaveLength(1);
    expect(res.queue.find((i: any) => i.slot === 'closing').ref).toBe('pursuit-rotor-fa');
  });
});

describe('صداقت برچسب باند نوجوان (P2-4) — منبع یگانهٔ برچسب‌ها rehacom.js است', () => {
  it('برچسب باند ۱۳+ روی نردبان ۷ تا ۱۲ است و هیچ برچسبی «۱۳ تا ۱۵» نمی‌گوید', () => {
    expect(R.AGE_BANDS[4]).toMatchObject({ id: '۱۳تا۱۵', min: 13, max: 15 });
    expect(R.AGE_BANDS[4].label).toBe('۱۳+ — روی نردبان ۷ تا ۱۲');
    for (const band of R.AGE_BANDS) {
      expect(band.label).not.toContain('۱۳ تا ۱۵');
      expect(band.label).not.toContain('بیرون بازه');
    }
    expect(R.AGE_BANDS[1].label).toBe('۴ تا ۶ سال');
    expect(R.AGE_BANDS[2].label).toBe('۷ تا ۹ سال');
    expect(R.AGE_BANDS[3].label).toBe('۱۰ تا ۱۲ سال');
    expect(R.AGE_BANDS[0].label).toBe('همهٔ سن‌ها');
  });

  it('پنل مسیر بانک برای باند نوجوان سه اسلات از همان نردبان می‌سازد', () => {
    const teen = G.pathwaySlotsOf('۱۳تا۱۵');
    expect(teen.map((s: any) => s.slot)).toEqual(['warmup', 'main', 'closing']);
    expect(teen[1].rows[0].ref).toBe('spatial-nback-fa');
  });
});
