/*
  آزمون موج ۱.۲۷.۱۶۷ — کاتالوگ باشگاه روی پوستهٔ وندور (دو فرمان کارفرما):
    ۱) «تو کاتالوگ باشگاه بخش نرو اسکور و بخش چالش روزانه رو حذف کن» — لنگرهای
       کارت‌های مردهٔ منو (MENU_DEAD_CARDS در sd-fa-ui.js بخش ۶).
    ۲) «باقی تمرین های بانک رو به باشگاه مغز بایند کن» — مانیفست ۱۶ تمرین خودی
       (BANK_GAMES) باید عین جدول ARCADE_GAMES ره‌آکام مرکز باشد (نام/مدت/اسلاگ)
       و هر dom باید یک کلاس حوزهٔ وندور معتبر باشد؛ پوشهٔ هر بازی هم باید موجود
       باشد تا لمس کارت در /arcade/<slug>/ به جایی زنده برسد.
  الگوی sd-fa-results/front-child-levels: خواندن از شیم module.exports — صفر پین سورس خام.
*/
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it, expect } from 'vitest';
// @ts-ignore
import { ARCADE_GAMES } from '../../public/assets/js/rehacom.js';

const ROOT = join(__dirname, '../..');
const uiJs = readFileSync(join(ROOT, 'public/play/sd/assets/sd-fa-ui.js'), 'utf8');

type PinModule = {
  PIN_START_LEVELS: Record<string, number>;
  BANK_GAMES: Array<{ slug: string; title: string; dom: string; min: number; max: number; icon: string }>;
  BANK_DOMAIN_CLASS: Record<string, string>;
  MENU_DEAD_CARDS: Array<{ anchor: string; why: string }>;
  INTRO_SHORT_LINES: Record<string, string>;
};
const moduleShim = { exports: {} as PinModule };
new Function('module', 'exports', uiJs)(moduleShim, moduleShim.exports);
const { BANK_GAMES, BANK_DOMAIN_CLASS, MENU_DEAD_CARDS, INTRO_SHORT_LINES } = moduleShim.exports;

const OWN_SLUGS = [
  'alertness-fa', 'vigilance-fa', 'stop-signal-fa', 'spatial-nback-fa', 'trail-fa',
  'pursuit-rotor-fa', 'pinball-recall-fa', 'train-of-thoughts-fa', 'schulte-table-fa',
  'rotating-schulte-fa', 'baby-animal-fa', 'fish-trace-fa', 'frog-memory-fa',
  'peripheral-speed-fa', 'counting-boxes-fa', 'challenge-10-seconds-fa'
];

const VENDOR_DOMAIN_CLASSES = new Set([
  'domain-speed', 'domain-attention', 'domain-executive', 'domain-wm', 'domain-memory',
  'domain-spatial', 'domain-reasoning', 'domain-language', 'domain-coordination'
]);

describe('موج ۱.۲۷.۱۶۷ — بستن بانک به باشگاه (sd-fa-ui.js بخش ۶)', () => {
  it('مانیفست دقیقاً ۱۶ تمرین خودی دارد — همان اسلاگ‌های ARCADE_GAMES، نه کمتر نه بیشتر', () => {
    expect(BANK_GAMES.length).toBe(16);
    expect(BANK_GAMES.map((g) => g.slug).sort()).toEqual([...OWN_SLUGS].sort());
  });

  it('نام و مدت هر کارت عین ردیف ره‌آکام مرکز است — تک‌منبع نمایشی', () => {
    for (const g of BANK_GAMES) {
      const row = ARCADE_GAMES.find((r: { slug: string }) => r.slug === g.slug);
      expect(row, `ردیف ره‌آکام ${g.slug}`).toBeTruthy();
      expect(g.title, `عنوان ${g.slug}`).toBe(row.titleFa);
      expect(g.min, `مدت کمینه ${g.slug}`).toBe(row.minutes.min);
      expect(g.max, `مدت بیشینه ${g.slug}`).toBe(row.minutes.max);
    }
  });

  it('هر dom یک کلاس حوزهٔ وندور معتبر است و آیکون خالی نیست', () => {
    for (const g of BANK_GAMES) {
      expect(VENDOR_DOMAIN_CLASSES.has(BANK_DOMAIN_CLASS[g.dom] ?? ''), `حوزهٔ ${g.slug} = ${g.dom}`).toBe(true);
      expect(g.icon, `آیکون ${g.slug}`).toContain('<');
      expect(g.icon, `ایموجی در آیکون ${g.slug}`).not.toMatch(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}]/u);
    }
  });

  it('پوشهٔ هر تمرین در /arcade/ موجود است — مقصد لمس کارت زنده می‌ماند', () => {
    for (const g of BANK_GAMES) {
      expect(existsSync(join(ROOT, 'public/arcade', g.slug, 'index.html')), `پوشهٔ ${g.slug}`).toBe(true);
    }
  });

  it('پوشش حوزه‌ها: هر بازی خودی در گروه حوزهٔ درست وندور نشسته است', () => {
    const domOf = Object.fromEntries(BANK_GAMES.map((g) => [g.slug, g.dom]));
    expect(domOf['peripheral-speed-fa']).toBe('speed');
    expect(domOf['alertness-fa']).toBe('attention');
    expect(domOf['vigilance-fa']).toBe('attention');
    expect(domOf['train-of-thoughts-fa']).toBe('attention');
    expect(domOf['schulte-table-fa']).toBe('attention');
    expect(domOf['rotating-schulte-fa']).toBe('attention');
    expect(domOf['stop-signal-fa']).toBe('executive');
    expect(domOf['trail-fa']).toBe('executive');
    expect(domOf['challenge-10-seconds-fa']).toBe('executive');
    expect(domOf['spatial-nback-fa']).toBe('wm');
    expect(domOf['pinball-recall-fa']).toBe('memory');
    expect(domOf['baby-animal-fa']).toBe('memory');
    expect(domOf['frog-memory-fa']).toBe('memory');
    expect(domOf['pursuit-rotor-fa']).toBe('coordination');
    expect(domOf['fish-trace-fa']).toBe('coordination');
    expect(domOf['counting-boxes-fa']).toBe('language');
  });
});

describe('موج ۱.۲۷.۱۶۷ — حذف «نرو اسکور» و «چالش روزانه» از منو', () => {
  it('لنگرهای کارت مرده هر دو بخش را می‌پوشانند — متن امروز و متن فارسی جایگزین', () => {
    const anchors = MENU_DEAD_CARDS.map((c) => c.anchor);
    expect(anchors).toContain('چالش امروز');
    expect(anchors).toContain('چالش روزانه');
    expect(anchors).toContain('Neuro Score');
    expect(anchors).toContain('سنجش عصبی');
    for (const c of MENU_DEAD_CARDS) {
      expect(c.why === 'چالش روزانه' || c.why === 'نرو اسکور').toBe(true);
    }
  });

  it('ردیف binding→۱ در نقشهٔ پین از موج ۱۶۷ هست (هم‌بیت با §۲-۱۳ سند نقد)', () => {
    expect(moduleShim.exports.PIN_START_LEVELS.binding).toBe(1);
  });
});

describe('موج ۱.۲۷.۱۶۷ — معرفی کوتاه خلبان', () => {
  it('تنها تمرین کوتاه‌شده خلبان است با عین جملهٔ فرمان کارفرما', () => {
    expect(Object.keys(INTRO_SHORT_LINES)).toEqual(['pilot']);
    expect(INTRO_SHORT_LINES.pilot).toBe('برای دایره‌های سبز بوق بزن.');
  });
});
