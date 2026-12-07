import { readFileSync } from 'node:fs';
import { join } from 'node:path';
// @ts-ignore
import { sessionItemLabel } from '../../public/assets/js/views/treatment-plans.js';

const ROOT = join(__dirname, '../..');
const read = (p: string) => readFileSync(join(ROOT, p), 'utf8');

describe('برچسب فارسی کارت‌های جلسه در گزارش دوره و بینش بالینی — بدون کلید فنی (اورالی جلسه)', () => {
  it('رفتار برچسب‌ساز: کلید رویداد → عنوان فارسی ابزار؛ کلید ناشناخته → برچسب عمومی؛ انواع عادی دست‌نخورده', () => {
    expect(sessionItemLabel({ type: 'instruction' })).toBe('دستورالعمل');
    expect(sessionItemLabel({ type: 'probe' })).toBe('پراپ جلسه‌ای');
    expect(sessionItemLabel({ type: 'ce-probe-read-v1' })).toBe('آزمون کوتاه روان‌خوانی');
    expect(sessionItemLabel({ type: 'ce-unknown-key-v9' })).toBe('رویداد (فرم/پرسش‌نامه)');
  });

  it('progress-report خط چاپ کارت‌ها از sessionItemLabel استفاده می‌کند — الگوی خام حذف شده', () => {
    const view = read('public/assets/js/views/progress-report.js');
    expect(view).toContain("import { sessionItemLabel } from './treatment-plans.js';");
    expect(view).toContain('sessionItemLabel(it)');
    expect(view).not.toContain('SESSION_ITEM_LABELS[it.type] ?? it.type');
  });

  it('clinical-insights کارت مسیر درمان از sessionItemLabel استفاده می‌کند — الگوی خام حذف شده', () => {
    const view = read('public/assets/js/clinical-insights.js');
    expect(view).toContain("import { sessionItemLabel } from './views/treatment-plans.js';");
    expect(view).toContain('`${sessionItemLabel(it)}:`');
    expect(view).not.toContain('SESSION_ITEM_LABELS[it.type] ?? it.type');
  });

  it('منبعِ تکِ برچسب‌ساز clinical-content است؛ treatment-plans برای مصرف‌کنندگان فعلی re-export می‌کند', () => {
    const content = read('public/assets/js/clinical-content.js');
    expect(content).toContain('export function sessionItemLabel');
    expect(content).toContain('EVENT_KEY_ITEM_LABELS');
    expect(content).toContain('export const SESSION_ITEM_LABELS');
    const tpl = read('public/assets/js/views/treatment-plans.js');
    expect(tpl).toContain('export { sessionItemLabel };');
  });

  it('plan-cards کارت‌ها را با sessionItemLabel برچسب می‌زند — الگوی خام حذف شده', () => {
    const cards = read('public/assets/js/plan-cards.js');
    expect(cards).toContain("sessionItemLabel } from './clinical-content.js'");
    expect(cards).toContain('sessionItemLabel(c)');
    expect(cards).not.toContain('SESSION_ITEM_LABELS[c.type] ?? c.type');
  });
});
