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

const PAYLOAD = {
  knowledgeVersion: 'dx-knowledge-v1',
  generatedAt: '2026-12-30T09:00:00Z',
  warnings: [
    { code: 'wrn-03', titleFa: 'شکافت حواس بررسی نشده', stop: 'suspend', triggerFa: 't', referToFa: 'ارجاع به شنوایی‌شناسی', reopenFa: 'r' },
    { code: 'wrn-01', titleFa: 'نشانهٔ خطر', stop: 'halt', triggerFa: 't', referToFa: 'ارجاع فوری به سلامت روان', reopenFa: 'r' }
  ],
  complaints: [{ code: 'in-read', basisFa: 'b' }],
  hypotheses: [
    {
      nodeId: 'dx-c-dyslexia',
      titleFa: 'ناتوانی خواندن',
      targetKey: 'dyslexia',
      tier: 1,
      status: 'candidate',
      activeRule: 'rule-01',
      criteria: [
        { id: 'c1', group: 'g', textFa: 'دقت خواندن', required: true, value: 'present', sourcesFa: [], basisFa: '' },
        { id: 'c2', group: 'g', textFa: 'سرعت خواندن', required: true, value: 'not_assessed', sourcesFa: [], basisFa: '' }
      ],
      supportsFa: ['نمرهٔ رمزگشایی پایین‌تر از انتظار'],
      againstFa: ['هوش کلی در دامنهٔ نرمال'],
      insufficientFa: [],
      noteFa: ''
    }
  ],
  screens: [
    { nodeId: 'dx-s-anxiety', titleFa: 'غربال اضطراب', status: 'under_evaluation', raiseFa: 'عبور از آستانهٔ پرسشنامه', referFa: 'r', referToFa: 'ارجاع به روان‌شناس مدرسه', basisFa: '' }
  ],
  referrals: [{ nodeId: null, reasonFa: 'شکایت خواندن با افت آموزشی همراه است', targetFa: 'کاردرمانی' }],
  coverageFa: ['حیطهٔ خواندن پوشش داده شده است'],
  noteFa: ['نمای درخت تشخیص فقط فرضیه مطرح می‌کند و تشخیص نیست']
};

describe('کارت درخت تشخیص — گیت سطح منبع', () => {
  const card = read('public/assets/js/profile/dx-tree-card.js');
  const profile = read('public/assets/js/views/student-profile.js');

  it('مسیر دقیق فقط‌خواندنی dx-tree واکشی می‌شود', () => {
    expect(card.includes('api.get(`/api/students/${studentId}/dx-tree`)')).toBe(true);
  });

  it('عنوان‌های پنج بخش و برچسب‌های وضعیت فارسی در کارت هستند', () => {
    for (const t of ['هشدارها', 'فرضیه‌های سطح اول', 'غربال‌های سطح دوم', 'ارجاع‌ها', 'پوشش و شکاف‌ها']) {
      expect(card.includes(t)).toBe(true);
    }
    for (const t of ['مطرح‌شده', 'در حال ارزیابی', 'پشتیبانی‌شده', 'ملاک‌ها کامل — منتظر تأیید متخصص', 'پشتیبانی نمی‌شود', 'اطلاعات ناکافی']) {
      expect(card.includes(t)).toBe(true);
    }
    for (const t of ['توقف کامل', 'تعلیق', 'شرطی', 'برآورده', 'برآورده‌نشده', 'نامشخص', 'ارزیابی‌نشده']) {
      expect(card.includes(t)).toBe(true);
    }
    expect(card.includes('هیچ شاخهٔ فعالی در این پرونده ثبت نشده است')).toBe(true);
  });

  it('بدون ایموجی — الگوی مشترک آزمون‌های front', () => {
    const emoji = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u;
    expect(emoji.test(card)).toBe(false);
    expect(emoji.test(profile)).toBe(false);
  });

  it('تب بالینی کارت درخت تشخیص را با ایمپورت پویا ثبت می‌کند — بدون تب تازه', () => {
    expect(profile.includes("import('../profile/dx-tree-card.js')")).toBe(true);
    expect(profile.includes('درخت تشخیص — نمای فرضیه‌ها و ارجاع‌ها')).toBe(true);
    expect(profile.includes('m.renderDxTreeCard(box, student)')).toBe(true);
    expect(profile.includes('if (canSeeClinical) renderDxTreeSegment(dxTreeBox);')).toBe(true);
    expect(profile.includes("tab('dx-tree'")).toBe(false);
  });
});

describe('dxTreeModelOf — مدل خالص بدون DOM', () => {
  it('پیلود خالی → پرچم empty صحیح و فهرست‌های خالی', async () => {
    // @ts-ignore — ماژول کلاینت JS بدون تعریف تایپ (همان الگوی آزمون‌های front)
    const { dxTreeModelOf } = await import('../../public/assets/js/profile/dx-tree-card.js') as any;
    for (const input of [null, undefined, {}, { warnings: 'nope', hypotheses: null, screens: 7 }]) {
      const m = dxTreeModelOf(input);
      expect(m.empty).toBe(true);
      expect(m.warnings).toEqual([]);
      expect(m.hypotheses).toEqual([]);
      expect(m.screens).toEqual([]);
      expect(m.referrals).toEqual([]);
      expect(m.coverageFa).toEqual([]);
    }
  });

  it('هشدار halt پیش از suspend می‌نشیند و برچسب‌های فارسی نگاشت می‌شوند', async () => {
    // @ts-ignore — ماژول کلاینت JS بدون تعریف تایپ (همان الگوی آزمون‌های front)
    const { dxTreeModelOf } = await import('../../public/assets/js/profile/dx-tree-card.js') as any;
    const m = dxTreeModelOf(PAYLOAD);
    expect(m.empty).toBe(false);
    expect(m.warnings).toHaveLength(2);
    expect(m.warnings[0].stop).toBe('halt');
    expect(m.warnings[0].stopFa).toBe('توقف کامل');
    expect(m.warnings[0].tone).toBe('danger');
    expect(m.warnings[1].stop).toBe('suspend');
    expect(m.warnings[1].stopFa).toBe('تعلیق');
    expect(m.hypotheses[0].statusFa).toBe('مطرح‌شده');
    expect(m.hypotheses[0].criteria[0].valueFa).toBe('برآورده');
    expect(m.hypotheses[0].criteria[1].valueFa).toBe('ارزیابی‌نشده');
    expect(m.screens[0].statusFa).toBe('در حال ارزیابی');
    expect(m.referrals[0].targetFa).toBe('کاردرمانی');
  });

  it('وضعیت‌های نامشخص به برچسب خام انگلیسی نمی‌رسند', async () => {
    // @ts-ignore — ماژول کلاینت JS بدون تعریف تایپ (همان الگوی آزمون‌های front)
    const { dxTreeModelOf } = await import('../../public/assets/js/profile/dx-tree-card.js') as any;
    const m = dxTreeModelOf({ hypotheses: [{ titleFa: 'x', status: 'weird_status' }], screens: [{ titleFa: 'y', status: 'weird_status' }] });
    expect(m.hypotheses[0].statusFa).toBe('weird_status');
    expect(m.hypotheses[0].statusTone).toBe('neutral');
    expect(m.screens[0].statusTone).toBe('neutral');
  });
});

describe('nextStepsOf — گام بعدی ارزیابی از پیلود خالص', () => {
  it('ملاک‌های شروع و مدت و اختلال عملکرد ارزیابی‌نشده → سه گام با راهنمای ابزار درست', async () => {
    // @ts-ignore — ماژول کلاینت JS بدون تعریف تایپ (همان الگوی آزمون‌های front)
    const { nextStepsOf } = await import('../../public/assets/js/profile/dx-tree-card.js') as any;
    const payload = {
      hypotheses: [{
        titleFa: 'اختلال نقص توجه و بیش‌فعالی',
        status: 'under_evaluation',
        criteria: [
          { group: 'شروع', textFa: 'چند نشانه پیش از ۱۲ سالگی', value: 'not_assessed' },
          { group: 'مدت', textFa: 'نشانه‌ها حداقل شش ماه', value: 'not_assessed' },
          { group: 'اختلال عملکرد', textFa: 'تداخل با عملکرد تحصیلی یا اجتماعی', value: 'not_assessed' }
        ]
      }]
    };
    const blocks = nextStepsOf(payload);
    expect(blocks).toHaveLength(1);
    expect(blocks[0].titleFa).toBe('اختلال نقص توجه و بیش‌فعالی');
    expect(blocks[0].linesFa).toHaveLength(3);
    expect(blocks[0].linesFa[0]).toContain('ملاک «چند نشانه پیش از ۱۲ سالگی» هنوز ارزیابی نشده');
    expect(blocks[0].linesFa[0]).toContain('شرح‌حال نسخهٔ ۴ (شروع و مدت)');
    expect(blocks[0].linesFa[1]).toContain('شرح‌حال نسخهٔ ۴ (شروع و مدت)');
    expect(blocks[0].linesFa[2]).toContain('بررسی اختلال کارکردی');
  });

  it('پنج ملاک نامشخص → سقف چهار گام برای یک فرضیه', async () => {
    // @ts-ignore — ماژول کلاینت JS بدون تعریف تایپ (همان الگوی آزمون‌های front)
    const { nextStepsOf } = await import('../../public/assets/js/profile/dx-tree-card.js') as any;
    const criteria = ['یک', 'دو', 'سه', 'چهار', 'پنج'].map((n) => ({ group: 'نشانه', textFa: `نشانهٔ ${n}`, value: 'uncertain' }));
    const blocks = nextStepsOf({ hypotheses: [{ titleFa: 'ناتوانی خواندن', criteria }] });
    expect(blocks).toHaveLength(1);
    expect(blocks[0].linesFa).toHaveLength(4);
    expect(blocks[0].linesFa[3]).toContain('چک‌لیست ملاک‌محور همان حوزه از پرکنندهٔ دوم');
  });

  it('همهٔ ملاک‌ها برآورده و تبیین بهتر بسته → بدون گام برای آن فرضیه؛ پیلود خالی → بدون بلوک', async () => {
    // @ts-ignore — ماژول کلاینت JS بدون تعریف تایپ (همان الگوی آزمون‌های front)
    const { nextStepsOf } = await import('../../public/assets/js/profile/dx-tree-card.js') as any;
    const payload = {
      hypotheses: [{
        titleFa: 'ناتوانی خواندن',
        status: 'criteria_met_pending_review',
        criteria: [
          { group: 'نشانه', textFa: 'نشانهٔ خواندن', value: 'present' },
          { group: 'عملکرد', textFa: 'مهارت خواندن زیر انتظار', value: 'present' },
          { group: 'شروع', textFa: 'شروع در سال‌های مدرسه', value: 'present' },
          { group: 'تبیین بهتر', textFa: 'تبیین بهتر ندارد', value: 'present' }
        ]
      }]
    };
    expect(nextStepsOf(payload)).toEqual([]);
    for (const input of [null, undefined, {}, { hypotheses: [{ titleFa: 'x' }] }]) {
      expect(nextStepsOf(input)).toEqual([]);
    }
  });
});

describe('renderDxTreeCard — رفتار رندر با مینی‌DOM', () => {
  it('پنل پر: مسیر API خوانده می‌شود و همهٔ بخش‌ها با برچسب فارسی می‌آیند', async () => {
    const fetchMock = vi.fn(async (_input: unknown) => ({ ok: true, json: async () => ({ data: PAYLOAD }) }));
    (globalThis as any).fetch = fetchMock;
    // @ts-ignore — ماژول کلاینت JS بدون تعریف تایپ (همان الگوی آزمون‌های front)
    const { renderDxTreeCard } = await import('../../public/assets/js/profile/dx-tree-card.js') as any;
    const box = new FakeNode('div');
    await renderDxTreeCard(box, { id: 'kid-dx-1' });
    expect(fetchMock).toHaveBeenCalled();
    expect(String(fetchMock.mock.calls[0][0])).toBe('/api/students/kid-dx-1/dx-tree');
    const text = textOf(box);
    for (const t of ['هشدارها', 'فرضیه‌های سطح اول', 'غربال‌های سطح دوم', 'ارجاع‌ها', 'پوشش و شکاف‌ها', 'توقف کامل', 'تعلیق', 'مطرح‌شده']) {
      expect(text).toContain(t);
    }
    expect(text).toContain('دقت خواندن — برآورده');
    expect(text).toContain('سرعت خواندن — ارزیابی‌نشده');
    expect(text).toContain('ناتوانی خواندن');
    expect(text).toContain('شاهد موافق');
    expect(text).toContain('شاهد مخالف');
    expect(text).toContain('کاردرمانی');
    expect(text.indexOf('هشدارها')).toBeLessThan(text.indexOf('فرضیه‌های سطح اول'));
    expect(text.indexOf('فرضیه‌های سطح اول')).toBeLessThan(text.indexOf('غربال‌های سطح دوم'));
    expect(text.indexOf('غربال‌های سطح دوم')).toBeLessThan(text.indexOf('ارجاع‌ها'));
    expect(box.children).toHaveLength(1);
  });

  it('هشدار بدون فرضیه و غربال: کارت خالی نمی‌آید و هشدارها می‌مانند', async () => {
    (globalThis as any).fetch = vi.fn(async () => ({ ok: true, json: async () => ({ data: { ...PAYLOAD, hypotheses: [], screens: [], referrals: [], coverageFa: [] } }) }));
    // @ts-ignore — ماژول کلاینت JS بدون تعریف تایپ (همان الگوی آزمون‌های front)
    const { renderDxTreeCard } = await import('../../public/assets/js/profile/dx-tree-card.js') as any;
    const box = new FakeNode('div');
    await renderDxTreeCard(box, { id: 'kid-dx-2' });
    const text = textOf(box);
    expect(text).not.toContain('هیچ شاخهٔ فعالی');
    expect(text).toContain('توقف کامل');
    expect(text).toContain('تعلیق');
  });

  it('پیلود کاملاً خالی: حالت خالی صادقانه', async () => {
    (globalThis as any).fetch = vi.fn(async () => ({ ok: true, json: async () => ({ data: { warnings: [], hypotheses: [], screens: [] } }) }));
    // @ts-ignore — ماژول کلاینت JS بدون تعریف تایپ (همان الگوی آزمون‌های front)
    const { renderDxTreeCard } = await import('../../public/assets/js/profile/dx-tree-card.js') as any;
    const box = new FakeNode('div');
    await renderDxTreeCard(box, { id: 'kid-dx-3' });
    const text = textOf(box);
    expect(text).toContain('هیچ شاخهٔ فعالی در این پرونده ثبت نشده است');
    expect(text).not.toContain('هشدارها');
  });

  it('بخش «ب-۲) گام بعدی ارزیابی» بین فرضیه‌ها و غربال‌ها می‌نشیند — حالت خالی صادقانه و بدون ایموجی', async () => {
    (globalThis as any).fetch = vi.fn(async () => ({ ok: true, json: async () => ({ data: PAYLOAD }) }));
    // @ts-ignore — ماژول کلاینت JS بدون تعریف تایپ (همان الگوی آزمون‌های front)
    const { renderDxTreeCard } = await import('../../public/assets/js/profile/dx-tree-card.js') as any;
    const box = new FakeNode('div');
    await renderDxTreeCard(box, { id: 'kid-dx-5' });
    const text = textOf(box);
    expect(text).toContain('ب-۲) گام بعدی ارزیابی');
    expect(text).toContain('ملاک «سرعت خواندن» هنوز ارزیابی نشده — چک‌لیست ملاک‌محور همان حوزه از پرکنندهٔ دوم');
    expect(text.indexOf('فرضیه‌های سطح اول')).toBeLessThan(text.indexOf('ب-۲) گام بعدی ارزیابی'));
    expect(text.indexOf('ب-۲) گام بعدی ارزیابی')).toBeLessThan(text.indexOf('غربال‌های سطح دوم'));
    expect(text.indexOf('ب-۲) گام بعدی ارزیابی')).toBeLessThan(text.indexOf('کاردرمانی'));
    const allPresent = JSON.parse(JSON.stringify(PAYLOAD));
    allPresent.hypotheses[0].criteria.forEach((c: any) => { c.value = 'present'; });
    (globalThis as any).fetch = vi.fn(async () => ({ ok: true, json: async () => ({ data: allPresent }) }));
    const box2 = new FakeNode('div');
    await renderDxTreeCard(box2, { id: 'kid-dx-6' });
    expect(textOf(box2)).toContain('گام ارزیابی مشخصی در این وضعیت نیست');
    const emoji = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u;
    expect(emoji.test(read('public/assets/js/profile/dx-tree-card.js'))).toBe(false);
  });

  it('شکست واکشی: حالت خطا با دکمهٔ تلاش مجدد و بازیابی', async () => {
    (globalThis as any).fetch = vi.fn(async () => { throw new Error('شبکه قطع است'); });
    // @ts-ignore — ماژول کلاینت JS بدون تعریف تایپ (همان الگوی آزمون‌های front)
    const { renderDxTreeCard } = await import('../../public/assets/js/profile/dx-tree-card.js') as any;
    const box = new FakeNode('div');
    await renderDxTreeCard(box, { id: 'kid-dx-4' });
    expect(textOf(box)).toContain('ارتباط با سرور برقرار نشد');
    const retry = box.descendants().find((n) => n.tagName === 'button' && n.textContent.includes('تلاش مجدد'));
    expect(retry).toBeDefined();
    if (!retry) throw new Error('دکمهٔ تلاش مجدد یافت نشد');
    (globalThis as any).fetch = vi.fn(async () => ({ ok: true, json: async () => ({ data: PAYLOAD }) }));
    retry.click();
    await new Promise((r) => setTimeout(r, 0));
    await new Promise((r) => setTimeout(r, 0));
    expect(textOf(box)).toContain('ناتوانی خواندن');
  });
});
