/**
 * آزمون رفتاری منطق خالص تجربهٔ میدان (library-feedback.js) — الگوی front-library-pick-logic.test.ts.
 * خالص‌تابع‌ها با رکورد نمونهٔ API بسته می‌شوند؛ پین متن سورس ندارد (سقف ratchet front-gate-hygiene فقط
 * کاهش می‌پذیرد) و رندر مودال خارج از دامنهٔ این تست است (محیط node بدون DOM — امضای سطح فایل گارد می‌شود).
 */
import { describe, it, expect } from 'vitest';
// @ts-ignore — ماژول وانیل فرانت خارج از tsconfig است
import { FEEDBACK_KINDS, VERDICT_LABELS, summarizeExperiences, experienceRowMeta, openExperienceModal } from '../../public/assets/js/library-feedback.js';

describe('منطق خالص تجربهٔ میدان (library-feedback.js — رفتاری)', () => {
  it('قرارداد ثابت ماژول — پنج kind محتوا و سه حکم با برچسب فارسی غیرتهی', () => {
    expect(FEEDBACK_KINDS).toEqual(['entry', 'exercise', 'game', 'family', 'skill']);
    expect(Object.keys(VERDICT_LABELS).sort()).toEqual(['adjusted', 'weak', 'worked']);
    for (const [v, label] of Object.entries(VERDICT_LABELS) as [string, string][]) {
      expect(typeof label, v).toBe('string');
      expect(label.length, v).toBeGreaterThan(0);
    }
    // مودال کارا در محیط node فقط گارد امضا می‌شود — رندر واقعی در بررسی دستی/e2e مرورگر است
    expect(typeof openExperienceModal).toBe('function');
  });

  it('summarizeExperiences — شمار هر حکم + کل + آخرین یادداشت غیرتهی به ترتیب فهرست', () => {
    const sum = summarizeExperiences([
      { verdict: 'worked', note: 'اولین یادداشت' },
      { verdict: 'adjusted', note: '' }, // یادداشت تهی در مسیر lastNote نادیده
      { verdict: 'weak', note: '   ' }, // یادداشت فقط-فاصله هم نادیده
      { verdict: 'adjusted' }, // بدون یادداشت
      { verdict: 'worked', note: 'آخرین یادداشت' }
    ]);
    expect(sum.counts).toEqual({ worked: 2, adjusted: 2, weak: 1 });
    expect(sum.total).toBe(5);
    expect(sum.lastNote).toBe('آخرین یادداشت');
  });

  it('summarizeExperiences — حکم نامعتبر شمرده نمی‌شود ولی total کل فهرست می‌ماند؛ جمع شمارش‌ها = ردیف‌های معتبر', () => {
    const items = [
      { verdict: 'worked' },
      { verdict: 'nope' }, // حکم ناشناخته
      {}, // بدون حکم
      { verdict: 42 } // حکم غیر رشته‌ای — به رشتهٔ '42' تبدیل و ناشناخته می‌ماند
    ];
    const sum = summarizeExperiences(items);
    expect(sum.counts).toEqual({ worked: 1, adjusted: 0, weak: 0 });
    expect(sum.total).toBe(4);
    const counted = (Object.values(sum.counts) as number[]).reduce((a: number, b: number) => a + b, 0);
    expect(counted).toBe(1);
    expect(sum.lastNote).toBe('');
  });

  it('summarizeExperiences — ورودی تهی/خراب: خلاصهٔ صفر بدون استثنا', () => {
    expect(summarizeExperiences()).toEqual({ counts: { worked: 0, adjusted: 0, weak: 0 }, total: 0, lastNote: '' });
    expect(summarizeExperiences([])).toEqual({ counts: { worked: 0, adjusted: 0, weak: 0 }, total: 0, lastNote: '' });
    expect(summarizeExperiences(null)).toEqual({ counts: { worked: 0, adjusted: 0, weak: 0 }, total: 0, lastNote: '' });
    expect(summarizeExperiences('ناساز')).toEqual({ counts: { worked: 0, adjusted: 0, weak: 0 }, total: 0, lastNote: '' });
    // ردیف‌های ناساز هم نرم رد می‌شوند — نه استثنا، نه شمارش
    expect(summarizeExperiences([null, 'x', 3, undefined])).toEqual({ counts: { worked: 0, adjusted: 0, weak: 0 }, total: 4, lastNote: '' });
  });

  it('summarizeExperiences — یادداشت غیر رشته‌ای به رشته تبدیل و تَرم می‌شود', () => {
    const sum = summarizeExperiences([{ verdict: 'worked', note: '  میان‌فاصلهٔ پایدار  ' }, { note: 0 }]);
    expect(sum.lastNote).toBe('0'); // آخرین ردیف یادداشت‌دار؛ '0' تهی نیست
  });

  it('experienceRowMeta — هر دو شکل رکورد (author_name سیم سرور و authorName) خوانده می‌شوند', () => {
    // شکل سیم قرارداد سرور: {verdict, note, author_name, created_at}
    expect(experienceRowMeta({ verdict: 'worked', note: 'یادداشت', author_name: 'مریم رضایی', created_at: '2026-01-01 00:00:00' }))
      .toEqual({ verdictLabel: VERDICT_LABELS.worked, note: 'یادداشت', authorName: 'مریم رضایی' });
    // شکل رکورد camelCase — هم‌نتیجه
    expect(experienceRowMeta({ verdict: 'weak', note: 'ضعیف', authorName: 'علی محمدی' }))
      .toEqual({ verdictLabel: VERDICT_LABELS.weak, note: 'ضعیف', authorName: 'علی محمدی' });
  });

  it('experienceRowMeta — یادداشت تهی/غایب = بدون یادداشت؛ حکم ناشناخته = بدون برچسب؛ تَرم دو سر', () => {
    expect(experienceRowMeta({ verdict: 'adjusted', note: '   ', author_name: '  مریم  ' }))
      .toEqual({ verdictLabel: VERDICT_LABELS.adjusted, note: '', authorName: 'مریم' });
    expect(experienceRowMeta({ verdict: 'nope', note: '' })).toEqual({ verdictLabel: '', note: '', authorName: '' });
    // ورودی تهی/خراب — بدون استثنا با مقادیر بی‌طرف
    expect(experienceRowMeta(null)).toEqual({ verdictLabel: '', note: '', authorName: '' });
    expect(experienceRowMeta(undefined)).toEqual({ verdictLabel: '', note: '', authorName: '' });
    expect(experienceRowMeta({})).toEqual({ verdictLabel: '', note: '', authorName: '' });
    // غیر رشته‌ای → String
    expect(experienceRowMeta({ verdict: 'worked', note: 7, author_name: 12 })).toEqual({
      verdictLabel: VERDICT_LABELS.worked, note: '7', authorName: '12'
    });
    // هر دو شکل خوانده می‌شوند — برتری با authorName (قرارداد export استاب؛ سیم سرور author_name می‌فرستد و هر دو می‌رسند)
    expect(experienceRowMeta({ verdict: 'worked', author_name: 'سیم', authorName: 'داخلی' }).authorName).toBe('داخلی');
  });
});
