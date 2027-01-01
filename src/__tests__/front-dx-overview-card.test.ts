import { describe, it, expect, beforeAll, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const read = (p: string) => readFileSync(join(process.cwd(), p), 'utf8');

class FakeText {
  nodeType = 3;
  constructor(public textContent: string) {}
}
class FakeNode {
  nodeType = 1;
  attrs: Record<string, string> = {};
  children: any[] = [];
  className = '';
  style: Record<string, string> = {};
  dataset: Record<string, string> = {};
  listeners: Record<string, Array<(e?: unknown) => void>> = {};
  parentNode: FakeNode | null = null;
  isConnected = true;
  innerHTML = '';
  value = '';
  disabled = false;
  constructor(public tagName: string) {}
  setAttribute(k: string, v: string) { this.attrs[k] = v; if (k === 'class') this.className = v; }
  getAttribute(k: string) { return this.attrs[k] ?? null; }
  appendChild(child: any) { child.parentNode = this as unknown as FakeNode; this.children.push(child); return child; }
  replaceChildren(...next: any[]) {
    for (const c of this.children) c.parentNode = null;
    this.children = [];
    next.forEach((n) => this.appendChild(typeof n === 'string' ? new FakeText(n) : n));
  }
  replaceWith(...next: any[]) {
    this.isConnected = false;
    const p = this.parentNode;
    if (!p) return;
    const i = p.children.indexOf(this);
    if (i >= 0) p.children.splice(i, 1, ...next);
    this.parentNode = null;
    for (const n of next) if (n instanceof FakeNode) n.parentNode = p;
  }
  remove() {
    this.isConnected = false;
    const p = this.parentNode;
    if (!p) return;
    const i = p.children.indexOf(this);
    if (i >= 0) p.children.splice(i, 1);
    this.parentNode = null;
  }
  addEventListener(type: string, fn: (e?: unknown) => void) { (this.listeners[type] ??= []).push(fn); }
  click() { for (const fn of this.listeners.click ?? []) fn({ currentTarget: this }); }
  get textContent(): string {
    return this.children.map((c) => (c instanceof FakeText ? c.textContent : c.textContent)).join('');
  }
  descendants(): FakeNode[] {
    const out: FakeNode[] = [];
    for (const c of this.children) {
      if (c instanceof FakeNode) { out.push(c); out.push(...c.descendants()); }
    }
    return out;
  }
  get classListText(): string { return this.className; }
  get classList() {
    const self = this;
    const parts = () => self.className.split(/\s+/).filter(Boolean);
    return {
      add: (...names: string[]) => { const set = new Set(parts()); for (const n of names) set.add(n); self.className = [...set].join(' '); },
      remove: (...names: string[]) => { self.className = parts().filter((n) => !names.includes(n)).join(' '); },
      contains: (name: string) => parts().includes(name)
    };
  }
}

const documentStub = {
  createElement: (tag: string) => new FakeNode(tag),
  createTextNode: (text: string) => new FakeText(text),
  getElementById: () => null,
  querySelector: () => null,
  body: new FakeNode('body'),
  head: new FakeNode('head'),
  addEventListener: () => {},
  removeEventListener: () => {}
};

function storageStub() {
  const m = new Map<string, string>();
  return {
    getItem: (k: string) => (m.has(k) ? (m.get(k) as string) : null),
    setItem: (k: string, v: string) => { m.set(k, String(v)); },
    removeItem: (k: string) => { m.delete(k); },
    clear: () => m.clear()
  };
}

beforeAll(() => {
  (globalThis as any).Node = FakeNode;
  (globalThis as any).document = documentStub;
  (globalThis as any).window = {
    matchMedia: () => ({ matches: false, addEventListener: () => {}, removeEventListener: () => {} }),
    addEventListener: () => {},
    removeEventListener: () => {}
  };
  (globalThis as any).location = { hash: '' };
  (globalThis as any).localStorage = storageStub();
  (globalThis as any).sessionStorage = storageStub();
});

function textOf(node: any): string {
  return [node.textContent, ...node.descendants().map((d: any) => d.textContent)].join(' ');
}

const OVERVIEW = {
  generatedAt: '2026-12-30T09:00:00Z',
  knowledgeVersion: 'dx-knowledge-v2',
  studentCount: 12,
  hypothesisCount: 7,
  statusCounts: { criteria_met_pending_review: 1, candidate: 1 },
  pendingReview: [
    { studentId: 'st-1', studentNameFa: 'آرمان رضایی', nodeId: 'n1', titleFa: 'ناتوانی خواندن', status: 'criteria_met_pending_review', decisionStale: true },
    { studentId: 'st-2', studentNameFa: 'سارا محمدی', nodeId: 'n2', titleFa: 'اختلال نقص توجه', status: 'candidate', decisionStale: false }
  ],
  insufficientTopFa: [
    { titleFa: 'شروع و مدت', count: 4 },
    { titleFa: 'اختلال کارکردی', count: 2 },
    { titleFa: 'گزارش بیرونی', count: 1 },
    { titleFa: 'حوزهٔ چهارم', count: 9 }
  ],
  warningCount: 1,
  referralCount: 2
};

describe('کارت مرور تشخیص کلینیک — گیت سطح منبع داشبورد', () => {
  it('مسیر /api/dx-overview و زون تنبل مدیر و اکسپورت‌های کارت در داشبورد سیم‌کشی شده', () => {
    const dash = read('public/assets/js/views/dashboard.js');
    expect(dash.includes("api.get('/api/dx-overview')")).toBe(true);
    expect(dash.includes("parts.push(el('div', { class: 'dz-reserve', dataset: { dxOverviewZone: '1' } }));")).toBe(true);
    expect(dash.includes("container.querySelector('[data-dx-overview-zone]')")).toBe(true);
    expect(dash.includes("await import('../profile/dx-tree-card.js')")).toBe(true);
    expect(dash.includes("import { STATUS_LABELS_FA, STATUS_TONE } from '../profile/dx-tree-card.js';")).toBe(false);
    expect(dash.includes('export function dxOverviewCard')).toBe(true);
    expect(dash.includes('export async function loadDxOverviewZone')).toBe(true);
    expect(dash.includes("'مرور تشخیص کلینیک'")).toBe(true);
    expect(dash.includes("'هنوز موردی برای مرور نیست'")).toBe(true);
    expect(dash.includes("'با ثبت شکایت و نتیجهٔ ابزارها اینجا ساخته می‌شود'")).toBe(true);
    expect(dash.includes('نسخهٔ دانش')).toBe(false);
    const emoji = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u;
    expect(emoji.test(dash)).toBe(false);
    expect(emoji.test(read('public/assets/js/profile/dx-tree-card.js'))).toBe(false);
  });
});

describe('dxOverviewCard — ساخت کارت با مینی‌DOM', () => {
  // @ts-ignore — ماژول کلاینت JS بدون تعریف تایپ (همان الگوی آزمون‌های front)
  let mod: any;
  let STATUS_LABELS_FA: Record<string, string>;
  let STATUS_TONE: Record<string, string>;
  beforeAll(async () => {
    // @ts-ignore — ماژول کلاینت JS بدون تعریف تایپ (همان الگوی آزمون‌های front)
    mod = await import('../../public/assets/js/views/dashboard.js') as any;
    // @ts-ignore — همان الگو برای ماژول برچسب‌های وضعیت
    const statusMod = await import('../../public/assets/js/profile/dx-tree-card.js') as any;
    STATUS_LABELS_FA = statusMod.STATUS_LABELS_FA;
    STATUS_TONE = statusMod.STATUS_TONE;
  });
  const cardOf = (data: unknown) => mod.dxOverviewCard(data, STATUS_LABELS_FA, STATUS_TONE);

  it('سه KPI: بج هشدار منتظر تأیید، جمع اطلاعات ناکافی، پرونده‌ها با زیرنویس فرضیهٔ فعال', () => {
    const cardNode: FakeNode = cardOf(OVERVIEW);
    expect(String(cardNode.className)).toBe('card');
    const kpis = cardNode.descendants().filter((n) => String(n.className) === 'pr-kpi');
    expect(kpis).toHaveLength(3);
    const text = textOf(cardNode);
    expect(text).toContain('منتظر تأیید متخصص');
    expect(text).toContain('اطلاعات ناکافی');
    expect(text).toContain('پرونده‌های بررسی‌شده');
    expect(text).toContain('۷ فرضیهٔ فعال');
    expect(text).toContain('۱۶');
    expect(text).toContain('۱۲');
    const warnNum = kpis[0].descendants().find((n) => String(n.className).includes('badge--warning'));
    expect(warnNum).toBeDefined();
    expect(warnNum?.textContent).toBe('۲');
    expect(cardNode.descendants().some((n) => String(n.className) === 'card__title' && n.textContent.includes('مرور تشخیص کلینیک'))).toBe(true);
  });

  it('کارتابل منتظر تصمیم: بج برچسب فارسی وضعیت، بج stale و ناوبری به تب بالینی پرونده', () => {
    const cardNode: FakeNode = cardOf(OVERVIEW);
    const text = textOf(cardNode);
    expect(text).toContain('در انتظار تصمیم متخصص');
    expect(text).toContain('آرمان رضایی — ناتوانی خواندن');
    expect(text).toContain('ملاک‌ها کامل — منتظر نظر شما');
    expect(text).toContain('نیازمند بازبینی تصمیم');
    expect(text).toContain('نامزد بررسی');
    const staleBadge = cardNode.descendants().find((n) => String(n.className).includes('badge--warning') && n.textContent === 'نیازمند بازبینی تصمیم');
    expect(staleBadge).toBeDefined();
    const row = cardNode.descendants().find((n) => String(n.className).includes('clx-plan__item') && n.textContent.includes('آرمان رضایی'));
    if (!row) throw new Error('ردیف کارتابل یافت نشد');
    expect(row.getAttribute('role')).toBe('link');
    row.click();
    expect((globalThis as any).location.hash).toBe('#/students/st-1?tab=clinical');
  });

  it('اطلاعات ناکافی: فقط سه خط اول بدون بازترتیب؛ پانوشت تاریخ فارسی و بدون نسخهٔ دانش', () => {
    const cardNode: FakeNode = cardOf(OVERVIEW);
    const text = textOf(cardNode);
    expect(text).toContain('بیشترین اطلاعات ناکافی');
    expect(text).toContain('شروع و مدت — ۴ پرونده');
    expect(text).toContain('اختلال کارکردی — ۲ پرونده');
    expect(text).toContain('گزارش بیرونی — ۱ پرونده');
    expect(text).not.toContain('حوزهٔ چهارم');
    expect(text).not.toContain('نسخهٔ دانش');
    expect(text).not.toContain('dx-knowledge-v2');
    expect(text).toContain('مرور:');
  });

  it('studentCount صفر → کارت با حالت خالی صادقانه', () => {
    const cardNode: FakeNode = cardOf({ ...OVERVIEW, studentCount: 0, pendingReview: [], insufficientTopFa: [] });
    const text = textOf(cardNode);
    expect(text).toContain('هنوز موردی برای مرور نیست');
    expect(text).toContain('با ثبت شکایت و نتیجهٔ ابزارها اینجا ساخته می‌شود');
    expect(text).not.toContain('منتظر تأیید متخصص');
  });

  it('بدون کارتابل و بدون ناکافی: فقط KPIها و پانوشت می‌آیند و عدد صفر بج هشدار نمی‌گیرد', () => {
    const cardNode: FakeNode = cardOf({
      generatedAt: '2026-12-30T09:00:00Z',
      knowledgeVersion: 'dx-knowledge-v2',
      studentCount: 5,
      hypothesisCount: 0
    });
    const text = textOf(cardNode);
    expect(text).toContain('۰');
    expect(text).not.toContain('در انتظار تصمیم متخصص');
    expect(text).not.toContain('بیشترین اطلاعات ناکافی');
    expect(text).toContain('۰ فرضیهٔ فعال');
    const firstKpiNum = cardNode.descendants().find((n) => String(n.className) === 'pr-kpi__num');
    expect(firstKpiNum?.children.some((c: any) => String(c.className ?? '').includes('badge--warning'))).toBe(false);
  });
});

describe('loadDxOverviewZone — جایگزینی تنبل زون', () => {
  // @ts-ignore — ماژول کلاینت JS بدون تعریف تایپ (همان الگوی آزمون‌های front)
  let mod: any;
  beforeAll(async () => {
    // @ts-ignore — ماژول کلاینت JS بدون تعریف تایپ (همان الگوی آزمون‌های front)
    mod = await import('../../public/assets/js/views/dashboard.js') as any;
  });

  it('موفق: GET /api/dx-overview خوانده می‌شود و زون متصل با کارت جایگزین می‌شود', async () => {
    const fetchMock = vi.fn(async (_input: unknown) => ({ ok: true, json: async () => ({ data: OVERVIEW }) }));
    (globalThis as any).fetch = fetchMock;
    const container = new FakeNode('div');
    const zone = new FakeNode('div');
    container.appendChild(zone);
    await mod.loadDxOverviewZone(zone);
    expect(String(fetchMock.mock.calls[0][0])).toBe('/api/dx-overview');
    const cards = container.descendants().filter((n) => String(n.className) === 'card' && n.textContent.includes('مرور تشخیص کلینیک'));
    expect(cards).toHaveLength(1);
    expect(container.children.some((c) => c === zone)).toBe(false);
  });

  it('شکست واکشی: زون بی‌صدا حذف می‌شود', async () => {
    (globalThis as any).fetch = vi.fn(async () => { throw new Error('شبکه قطع است'); });
    const container = new FakeNode('div');
    const zone = new FakeNode('div');
    container.appendChild(zone);
    await mod.loadDxOverviewZone(zone);
    expect(container.children).toHaveLength(0);
    expect(zone.isConnected).toBe(false);
  });

  it('زون جدا شده از DOM: بدون واکشی دوباره کاری رندر نمی‌شود', async () => {
    const fetchMock = vi.fn(async (_input: unknown) => ({ ok: true, json: async () => ({ data: OVERVIEW }) }));
    (globalThis as any).fetch = fetchMock;
    const zone = new FakeNode('div');
    zone.isConnected = false;
    await mod.loadDxOverviewZone(zone);
    expect(fetchMock).toHaveBeenCalled();
    expect(zone.parentNode).toBeNull();
    expect(zone.children).toHaveLength(0);
  });
});
