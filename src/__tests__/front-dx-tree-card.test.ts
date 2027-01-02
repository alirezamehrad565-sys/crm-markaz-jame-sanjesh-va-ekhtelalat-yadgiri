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
  const clx = read('public/assets/js/clinical-insights.js');

  it('مسیر دقیق فقط‌خواندنی dx-tree واکشی می‌شود', () => {
    expect(card.includes('api.get(`/api/students/${studentId}/dx-tree`)')).toBe(true);
  });

  it('عنوان‌های پنج بخش و برچسب‌های وضعیت فارسی در کارت هستند', () => {
    for (const t of ['هشدارهای مهم', 'فرضیه‌های اصلی', 'بررسی‌های تکمیلی', 'ارجاع‌ها', 'وضعیت داده‌ها']) {
      expect(card.includes(t)).toBe(true);
    }
    for (const t of ['مطرح نشده', 'نامزد بررسی', 'در حال بررسی', 'شواهد مثبت', 'ملاک‌ها کامل — منتظر نظر شما', 'تأیید شما', 'شواهد کافی نیست']) {
      expect(card.includes(t)).toBe(true);
    }
    for (const t of ['متوقف', 'نیمه‌کاره', 'مشروط', 'دارد', 'ندارد', 'نامشخص', 'هنوز بررسی نشده']) {
      expect(card.includes(t)).toBe(true);
    }
    expect(card.includes('هنوز چیزی برای مرور نیست — با ثبت شکایت و ابزارها فعال می‌شود')).toBe(true);
  });

  it('بدون ایموجی — الگوی مشترک آزمون‌های front', () => {
    const emoji = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u;
    expect(emoji.test(card)).toBe(false);
    expect(emoji.test(profile)).toBe(false);
  });

  it('تب بالینی کارت درخت تشخیص را با ایمپورت پویا در جایگاه گام ۵ ثبت می‌کند — بدون کارت مستقل و بدون تب تازه', () => {
    expect([
      "import('../profile/dx-tree-card.js')",
      'm.renderDxTreeCard(slot, student, { canDecide })',
      "session.user.role === 'therapist' && Boolean(student.ownerStaffId) && student.ownerStaffId === session.user.staffId",
      'if (canSeeClinical) renderDxTreeSegment(box);',
      "host.querySelector('[data-dx-tree-slot]')"
    ].every((t) => profile.includes(t))).toBe(true);
    expect(profile.includes('درخت تشخیص — نمای فرضیه‌ها و ارجاع‌ها')).toBe(false);
    expect(profile.includes("tab('dx-tree'")).toBe(false);
  });

  it('بدنهٔ گام ۵ (جمع‌بندی تشخیصی) جایگاه درخت دانش را با عنوان فرعی می‌سازد — پس از کارت جمع‌بندی', () => {
    expect(["dataset: { dxTreeSlot: '1' }", "class: 'clx-sub__title' }, icon('brain', 14), 'جمع‌بندی بر پایهٔ درخت دانش'"].every((t) => clx.includes(t))).toBe(true);
    const start = clx.lastIndexOf('needs: () => {');
    const needsBody = clx.slice(start, clx.indexOf('intervention: () => {', start));
    const slotAt = needsBody.indexOf('dxTreeSlot');
    expect(slotAt).toBeGreaterThan(-1);
    expect(needsBody.indexOf('synthesis) body.push(synthesis)')).toBeGreaterThan(-1);
    expect(needsBody.indexOf('diffSection) body.push(diffSection)')).toBeGreaterThan(slotAt);
  });

  it('مسیر POST تصمیم متخصص و شکل پیلود در کارت ثبت شده است — بدون فراخوانی api از رندرر خالص', () => {
    expect(card.includes('api.post(`/api/students/${studentId}/dx-tree/decision`')).toBe(true);
    expect(card.includes('hypothesis_id: nodeId, action, note_fa: noteText || null')).toBe(true);
    expect(card.includes("toast(DECISION_SUCCESS_FA, 'success')")).toBe(true);
    expect(card.includes('export function decisionControlsOf')).toBe(true);
    expect(card.includes("{ hypothesis_id: nodeId, action, note_fa: noteText || null }")).toBe(true);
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
    expect(m.warnings[0].stopFa).toBe('متوقف');
    expect(m.warnings[0].tone).toBe('danger');
    expect(m.warnings[1].stop).toBe('suspend');
    expect(m.warnings[1].stopFa).toBe('نیمه‌کاره');
    expect(m.hypotheses[0].statusFa).toBe('نامزد بررسی');
    expect(m.hypotheses[0].criteria[0].valueFa).toBe('دارد');
    expect(m.hypotheses[0].criteria[1].valueFa).toBe('هنوز بررسی نشده');
    expect(m.screens[0].statusFa).toBe('در حال بررسی');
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
    expect(blocks[0].linesFa[0]).toContain('شرح‌حال (شروع و مدت علائم)');
    expect(blocks[0].linesFa[1]).toContain('شرح‌حال (شروع و مدت علائم)');
    expect(blocks[0].linesFa[2]).toContain('بررسی سازگاری و کارکرد روزمره');
  });

  it('پنج ملاک نامشخص → سقف چهار گام برای یک فرضیه', async () => {
    // @ts-ignore — ماژول کلاینت JS بدون تعریف تایپ (همان الگوی آزمون‌های front)
    const { nextStepsOf } = await import('../../public/assets/js/profile/dx-tree-card.js') as any;
    const criteria = ['یک', 'دو', 'سه', 'چهار', 'پنج'].map((n) => ({ group: 'نشانه', textFa: `نشانهٔ ${n}`, value: 'uncertain' }));
    const blocks = nextStepsOf({ hypotheses: [{ titleFa: 'ناتوانی خواندن', criteria }] });
    expect(blocks).toHaveLength(1);
    expect(blocks[0].linesFa).toHaveLength(4);
    expect(blocks[0].linesFa[3]).toContain('چک‌لیست ملاک‌ها از پرکنندهٔ دوم');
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
    for (const t of ['هشدارهای مهم', 'فرضیه‌های اصلی', 'بررسی‌های تکمیلی', 'ارجاع‌ها', 'وضعیت داده‌ها', 'متوقف', 'نیمه‌کاره', 'نامزد بررسی']) {
      expect(text).toContain(t);
    }
    expect(text).toContain('دقت خواندن — دارد');
    expect(text).toContain('سرعت خواندن — هنوز بررسی نشده');
    expect(text).toContain('ناتوانی خواندن');
    expect(text).toContain('به نفع');
    expect(text).toContain('به ضرر');
    expect(text).toContain('کاردرمانی');
    expect(text).toContain('شکایت یا غربال، شاخه‌های مرتبط را مطرح کرد');
    expect(text).not.toContain('dx-knowledge-v1');
    expect(text).not.toContain('rule-');
    expect(text).not.toContain('in-read');
    expect(text).not.toContain('wrn-');
    expect(text.indexOf('هشدارهای مهم')).toBeLessThan(text.indexOf('فرضیه‌های اصلی'));
    expect(text.indexOf('فرضیه‌های اصلی')).toBeLessThan(text.indexOf('بررسی‌های تکمیلی'));
    expect(text.indexOf('بررسی‌های تکمیلی')).toBeLessThan(text.indexOf('ارجاع‌ها'));
    expect(box.children).toHaveLength(1);
  });

  it('هشدار بدون فرضیه و غربال: کارت خالی نمی‌آید و هشدارها می‌مانند', async () => {
    (globalThis as any).fetch = vi.fn(async () => ({ ok: true, json: async () => ({ data: { ...PAYLOAD, hypotheses: [], screens: [], referrals: [], coverageFa: [] } }) }));
    // @ts-ignore — ماژول کلاینت JS بدون تعریف تایپ (همان الگوی آزمون‌های front)
    const { renderDxTreeCard } = await import('../../public/assets/js/profile/dx-tree-card.js') as any;
    const box = new FakeNode('div');
    await renderDxTreeCard(box, { id: 'kid-dx-2' });
    const text = textOf(box);
    expect(text).not.toContain('هنوز چیزی برای مرور نیست');
    expect(text).toContain('متوقف');
    expect(text).toContain('نیمه‌کاره');
  });

  it('پیلود کاملاً خالی: حالت خالی صادقانه', async () => {
    (globalThis as any).fetch = vi.fn(async () => ({ ok: true, json: async () => ({ data: { warnings: [], hypotheses: [], screens: [] } }) }));
    // @ts-ignore — ماژول کلاینت JS بدون تعریف تایپ (همان الگوی آزمون‌های front)
    const { renderDxTreeCard } = await import('../../public/assets/js/profile/dx-tree-card.js') as any;
    const box = new FakeNode('div');
    await renderDxTreeCard(box, { id: 'kid-dx-3' });
    const text = textOf(box);
    expect(text).toContain('هنوز چیزی برای مرور نیست');
    expect(text).not.toContain('هشدارهای مهم');
  });

  it('بخش «گام بعدی ارزیابی» بین فرضیه‌ها و بررسی‌های تکمیلی می‌نشیند — حالت خالی صادقانه و بدون ایموجی', async () => {
    (globalThis as any).fetch = vi.fn(async () => ({ ok: true, json: async () => ({ data: PAYLOAD }) }));
    // @ts-ignore — ماژول کلاینت JS بدون تعریف تایپ (همان الگوی آزمون‌های front)
    const { renderDxTreeCard } = await import('../../public/assets/js/profile/dx-tree-card.js') as any;
    const box = new FakeNode('div');
    await renderDxTreeCard(box, { id: 'kid-dx-5' });
    const text = textOf(box);
    expect(text).toContain('گام بعدی ارزیابی');
    expect(text).toContain('ملاک «سرعت خواندن» هنوز ارزیابی نشده — چک‌لیست ملاک‌ها از پرکنندهٔ دوم');
    expect(text.indexOf('فرضیه‌های اصلی')).toBeLessThan(text.indexOf('گام بعدی ارزیابی'));
    expect(text.indexOf('گام بعدی ارزیابی')).toBeLessThan(text.indexOf('بررسی‌های تکمیلی'));
    expect(text.indexOf('گام بعدی ارزیابی')).toBeLessThan(text.indexOf('کاردرمانی'));
    const allPresent = JSON.parse(JSON.stringify(PAYLOAD));
    allPresent.hypotheses[0].criteria.forEach((c: any) => { c.value = 'present'; });
    (globalThis as any).fetch = vi.fn(async () => ({ ok: true, json: async () => ({ data: allPresent }) }));
    const box2 = new FakeNode('div');
    await renderDxTreeCard(box2, { id: 'kid-dx-6' });
    expect(textOf(box2)).toContain('در این وضعیت، گام ارزیابی خاصی لازم نیست');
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

describe('تصمیم متخصص روی کارت درخت تشخیص — مدل، بج‌ها، کنترل‌ها و POST', () => {
  const DECISION_PAYLOAD = {
    ...PAYLOAD,
    hypotheses: [{
      ...PAYLOAD.hypotheses[0],
      decision: { action: 'confirm', rule: 'rule-05', stale: true, reasonFa: 'مطابق قاعدهٔ ۰۵ تأیید شد', actorName: 'دکتر رضایی', createdAt: '2026-12-30T09:00:00Z', noteFa: 'نیاز به پیگیری خانواده' }
    }]
  };

  it('dxTreeModelOf فیلدهای تصمیم را با برچسب فارسی نگاشت می‌کند؛ stale غایب → false و تصمیم غایب → null', async () => {
    // @ts-ignore — ماژول کلاینت JS بدون تعریف تایپ (همان الگوی آزمون‌های front)
    const { dxTreeModelOf } = await import('../../public/assets/js/profile/dx-tree-card.js') as any;
    const m = dxTreeModelOf(DECISION_PAYLOAD);
    expect(m.hypotheses[0].nodeId).toBe('dx-c-dyslexia');
    expect(m.hypotheses[0].decision).toEqual({
      action: 'confirm',
      actionFa: 'تأیید متخصص',
      stale: true,
      reasonFa: 'مطابق قاعدهٔ ۰۵ تأیید شد',
      actorName: 'دکتر رضایی',
      createdAt: '2026-12-30T09:00:00Z',
      noteFa: 'نیاز به پیگیری خانواده'
    });
    const noDecision = dxTreeModelOf({ hypotheses: [{ titleFa: 'x' }] });
    expect(noDecision.hypotheses[0].nodeId).toBe('');
    expect(noDecision.hypotheses[0].decision).toBeNull();
    const weird = dxTreeModelOf({ hypotheses: [{ titleFa: 'x', decision: { action: 'nope', reasonFa: 42 } }] });
    expect(weird.hypotheses[0].decision.action).toBeNull();
    expect(weird.hypotheses[0].decision.actionFa).toBeNull();
    expect(weird.hypotheses[0].decision.stale).toBe(false);
    expect(weird.hypotheses[0].decision.reasonFa).toBe('');
  });

  it('بدون canDecide: بج تصمیم «تأیید متخصص» و بج هشدار stale و شرح تصمیم برای همه دیده می‌شود ولی هیچ دکمه‌ای رندر نمی‌شود', async () => {
    // @ts-ignore — ماژول کلاینت JS بدون تعریف تایپ (همان الگوی آزمون‌های front)
    const { dxTreeModelOf, dxTreeCardOf } = await import('../../public/assets/js/profile/dx-tree-card.js') as any;
    const card: FakeNode = dxTreeCardOf(dxTreeModelOf(DECISION_PAYLOAD));
    const text = textOf(card);
    expect(text).toContain('تأیید متخصص');
    expect(text).toContain('نیازمند بازبینی تصمیم');
    expect(text).toContain('شرح تصمیم: مطابق قاعدهٔ ۰۵ تأیید شد');
    expect(text).toContain('یادداشت: نیاز به پیگیری خانواده');
    expect(text).not.toContain('تأیید فرضیه');
    expect(text).not.toContain('رد فرضیه');
    expect(text).not.toContain('ثبت یادداشت');
    const badges = card.descendants().filter((n) => n.tagName === 'span' && String(n.className).includes('badge--'));
    expect(badges.some((n) => String(n.className).includes('badge--success') && n.textContent.includes('تأیید متخصص'))).toBe(true);
    expect(badges.some((n) => String(n.className).includes('badge--warning') && n.textContent.includes('نیازمند بازبینی تصمیم'))).toBe(true);
  });

  it('با canDecide: سه دکمهٔ تصمیم و ورودی یادداشت با maxlength ۵۰۰ و کلاس input برای هر فرضیه', async () => {
    // @ts-ignore — ماژول کلاینت JS بدون تعریف تایپ (همان الگوی آزمون‌های front)
    const { dxTreeModelOf, dxTreeCardOf } = await import('../../public/assets/js/profile/dx-tree-card.js') as any;
    const card: FakeNode = dxTreeCardOf(dxTreeModelOf(DECISION_PAYLOAD), { canDecide: true, onDecide: () => {} });
    const buttons = card.descendants().filter((n) => n.tagName === 'button');
    const labels = buttons.map((b) => b.textContent);
    for (const t of ['تأیید فرضیه', 'رد فرضیه', 'ثبت یادداشت']) expect(labels).toContain(t);
    for (const b of buttons) {
      expect(String(b.className)).toContain('btn btn--soft btn--sm');
      expect(b.getAttribute('type')).toBe('button');
    }
    const input = card.descendants().find((n) => n.tagName === 'input');
    if (!input) throw new Error('ورودی یادداشت یافت نشد');
    expect(input.getAttribute('maxlength')).toBe('500');
    expect(input.getAttribute('placeholder')).toBe('یادداشت اختیاری (حداکثر ۵۰۰ نویسه)');
    expect(input.className).toBe('input');
  });

  it('کلیک «تأیید فرضیه» → onDecide با اکشن confirm و nodeId درست؛ دکمه‌ها حین انتظار غیرفعال و با done فعال می‌شوند', async () => {
    // @ts-ignore — ماژول کلاینت JS بدون تعریف تایپ (همان الگوی آزمون‌های front)
    const { dxTreeModelOf, dxTreeCardOf } = await import('../../public/assets/js/profile/dx-tree-card.js') as any;
    const calls: any[] = [];
    const card: FakeNode = dxTreeCardOf(dxTreeModelOf(DECISION_PAYLOAD), { canDecide: true, onDecide: (...a: any[]) => calls.push(a) });
    const confirmBtn = card.descendants().find((n) => n.tagName === 'button' && n.textContent === 'تأیید فرضیه');
    if (!confirmBtn) throw new Error('دکمهٔ تأیید فرضیه یافت نشد');
    confirmBtn.click();
    expect(calls).toHaveLength(1);
    expect(calls[0][0]).toBe('confirm');
    expect(calls[0][1]).toBe('dx-c-dyslexia');
    expect(calls[0][2]).toBe('');
    expect(typeof calls[0][3]).toBe('function');
    for (const b of card.descendants().filter((n) => n.tagName === 'button')) expect(b.disabled).toBe(true);
    calls[0][3]();
    for (const b of card.descendants().filter((n) => n.tagName === 'button')) expect(b.disabled).toBe(false);
  });

  it('کلیک «رد فرضیه» در renderDxTreeCard → POST با شکل دقیق { hypothesis_id, action, note_fa }', async () => {
    const calls: any[] = [];
    (globalThis as any).fetch = vi.fn(async (input: unknown, init?: any) => {
      calls.push([String(input), init]);
      if (init?.method === 'POST') return { ok: true, json: async () => ({ data: {} }) };
      return { ok: true, json: async () => ({ data: DECISION_PAYLOAD }) };
    });
    // @ts-ignore — ماژول کلاینت JS بدون تعریف تایپ (همان الگوی آزمون‌های front)
    const { renderDxTreeCard } = await import('../../public/assets/js/profile/dx-tree-card.js') as any;
    const box = new FakeNode('div');
    await renderDxTreeCard(box, { id: 'kid-dx-7' }, { canDecide: true });
    const input = box.descendants().find((n) => n.tagName === 'input');
    if (!input) throw new Error('ورودی یادداشت یافت نشد');
    input.value = 'یادداشت آزمایشی';
    const rejectBtn = box.descendants().find((n) => n.tagName === 'button' && n.textContent === 'رد فرضیه');
    if (!rejectBtn) throw new Error('دکمهٔ رد فرضیه یافت نشد');
    rejectBtn.click();
    await new Promise((r) => setTimeout(r, 0));
    await new Promise((r) => setTimeout(r, 0));
    const postCall = calls.find(([p, init]) => init?.method === 'POST');
    expect(postCall).toBeDefined();
    expect(postCall[0]).toBe('/api/students/kid-dx-7/dx-tree/decision');
    expect(JSON.parse(postCall[1].body)).toEqual({ hypothesis_id: 'dx-c-dyslexia', action: 'reject', note_fa: 'یادداشت آزمایشی' });
  });

  it('یادداشت خالی → note_fa به‌صورت null در پیلود POST می‌رود', async () => {
    const calls: any[] = [];
    (globalThis as any).fetch = vi.fn(async (input: unknown, init?: any) => {
      calls.push([String(input), init]);
      if (init?.method === 'POST') return { ok: true, json: async () => ({ data: {} }) };
      return { ok: true, json: async () => ({ data: DECISION_PAYLOAD }) };
    });
    // @ts-ignore — ماژول کلاینت JS بدون تعریف تایپ (همان الگوی آزمون‌های front)
    const { renderDxTreeCard } = await import('../../public/assets/js/profile/dx-tree-card.js') as any;
    const box = new FakeNode('div');
    await renderDxTreeCard(box, { id: 'kid-dx-10' }, { canDecide: true });
    const noteBtn = box.descendants().find((n) => n.tagName === 'button' && n.textContent === 'ثبت یادداشت');
    if (!noteBtn) throw new Error('دکمهٔ ثبت یادداشت یافت نشد');
    noteBtn.click();
    await new Promise((r) => setTimeout(r, 0));
    await new Promise((r) => setTimeout(r, 0));
    const postCall = calls.find(([p, init]) => init?.method === 'POST');
    expect(JSON.parse(postCall[1].body)).toEqual({ hypothesis_id: 'dx-c-dyslexia', action: 'note', note_fa: null });
  });

  it('شکست POST: toast خطا با پیام سرور و نوع error و فعال‌شدن دوبارهٔ دکمه‌ها', async () => {
    (globalThis as any).fetch = vi.fn(async (input: unknown, init?: any) => {
      if (init?.method === 'POST') return { ok: false, status: 403, json: async () => ({ message: 'دسترسی مجاز نیست' }) };
      return { ok: true, json: async () => ({ data: DECISION_PAYLOAD }) };
    });
    // @ts-ignore — ماژول کلاینت JS بدون تعریف تایپ (همان الگوی آزمون‌های front)
    const { renderDxTreeCard } = await import('../../public/assets/js/profile/dx-tree-card.js') as any;
    const box = new FakeNode('div');
    await renderDxTreeCard(box, { id: 'kid-dx-8' }, { canDecide: true });
    const confirmBtn = box.descendants().find((n) => n.tagName === 'button' && n.textContent === 'تأیید فرضیه');
    if (!confirmBtn) throw new Error('دکمهٔ تأیید فرضیه یافت نشد');
    confirmBtn.click();
    await new Promise((r) => setTimeout(r, 0));
    await new Promise((r) => setTimeout(r, 0));
    const toasts = ((globalThis as any).document.body.descendants() as FakeNode[]).filter((n: FakeNode) => String(n.className).includes('toast--error'));
    expect(toasts.length).toBeGreaterThan(0);
    expect(toasts.some((n) => n.textContent.includes('دسترسی مجاز نیست'))).toBe(true);
    expect(confirmBtn.disabled).toBe(false);
    expect(textOf(box)).toContain('ناتوانی خواندن');
  });

  it('موفقیت POST: toast موفقیت فارسی و واکشی دوبارهٔ کارت (رندر مجدد با حفظ canDecide)', async () => {
    let gets = 0;
    (globalThis as any).fetch = vi.fn(async (input: unknown, init?: any) => {
      if (init?.method === 'POST') return { ok: true, json: async () => ({ data: {} }) };
      gets += 1;
      return { ok: true, json: async () => ({ data: DECISION_PAYLOAD }) };
    });
    // @ts-ignore — ماژول کلاینت JS بدون تعریف تایپ (همان الگوی آزمون‌های front)
    const { renderDxTreeCard } = await import('../../public/assets/js/profile/dx-tree-card.js') as any;
    const box = new FakeNode('div');
    await renderDxTreeCard(box, { id: 'kid-dx-9' }, { canDecide: true });
    expect(gets).toBe(1);
    const confirmBtn = box.descendants().find((n) => n.tagName === 'button' && n.textContent === 'تأیید فرضیه');
    if (!confirmBtn) throw new Error('دکمهٔ تأیید فرضیه یافت نشد');
    confirmBtn.click();
    await new Promise((r) => setTimeout(r, 0));
    await new Promise((r) => setTimeout(r, 0));
    await new Promise((r) => setTimeout(r, 0));
    expect(gets).toBe(2);
    const toasts = ((globalThis as any).document.body.descendants() as FakeNode[]).filter((n: FakeNode) => String(n.className).includes('toast--success'));
    expect(toasts.some((n) => n.textContent.includes('تصمیم متخصص ثبت شد'))).toBe(true);
    expect(textOf(box)).toContain('ناتوانی خواندن');
    expect(box.descendants().some((n) => n.tagName === 'button' && n.textContent === 'تأیید فرضیه')).toBe(true);
  });
});

describe('شکایت‌های فعلی — نگاشت مدل و بخش شکایت‌ها', () => {
  it('dxTreeModelOf شکایت‌ها را با COMPLAINT_LABELS_FA برچسب می‌زند و کد ناشناخته خام می‌ماند', async () => {
    // @ts-ignore — ماژول کلاینت JS بدون تعریف تایپ (همان الگوی آزمون‌های front)
    const { dxTreeModelOf, COMPLAINT_LABELS_FA } = await import('../../public/assets/js/profile/dx-tree-card.js') as any;
    const m = dxTreeModelOf(PAYLOAD);
    expect(m.complaints).toHaveLength(1);
    expect(m.complaints[0].code).toBe('in-read');
    expect(m.complaints[0].titleFa).toBe('مشکل خواندن، کندخوانی، غلط‌خوانی، درک مطلب');
    expect(m.complaints[0].basisFa).toBe('b');
    expect(COMPLAINT_LABELS_FA['in-tic']).toBe('حرکت یا صدای ناگهانی تکرارشونده');
    const weird = dxTreeModelOf({ complaints: [{ code: 'in-unknown', basisFa: 'x' }, 'nope', null, 42] });
    expect(weird.complaints).toHaveLength(1);
    expect(weird.complaints[0].titleFa).toBe('in-unknown');
    expect(weird.complaints[0].basisFa).toBe('x');
    for (const input of [null, undefined, {}, { complaints: 'nope' }]) {
      expect(dxTreeModelOf(input).complaints).toEqual([]);
    }
  });

  it('بخش «شکایت‌های فعلی» با head و بج بی‌طرف برچسب فارسی و خط basisFa بین هشدارها و فرضیه‌ها می‌نشیند', async () => {
    // @ts-ignore — ماژول کلاینت JS بدون تعریف تایپ (همان الگوی آزمون‌های front)
    const { dxTreeModelOf, dxTreeCardOf } = await import('../../public/assets/js/profile/dx-tree-card.js') as any;
    const card: FakeNode = dxTreeCardOf(dxTreeModelOf(PAYLOAD));
    const text = textOf(card);
    expect(text).toContain('شکایت‌های فعلی');
    expect(text).toContain('مشکل خواندن، کندخوانی، غلط‌خوانی، درک مطلب');
    expect(text).not.toContain('in-read');
    expect(text).toContain('b');
    expect(text.indexOf('هشدارهای مهم')).toBeLessThan(text.indexOf('شکایت‌های فعلی'));
    expect(text.indexOf('شکایت‌های فعلی')).toBeLessThan(text.indexOf('فرضیه‌های اصلی'));
    const items = card.descendants().filter((n) => String(n.className).includes('clx-plan__item'));
    const complaintItem = items.find((n) => n.textContent.includes('مشکل خواندن'));
    if (!complaintItem) throw new Error('ردیف شکایت یافت نشد');
    expect(complaintItem.descendants().some((n) => String(n.className).includes('badge--neutral') && n.textContent === 'مشکل خواندن، کندخوانی، غلط‌خوانی، درک مطلب')).toBe(true);
    const noComplaints = dxTreeCardOf(dxTreeModelOf({ ...PAYLOAD, complaints: [] }));
    expect(textOf(noComplaints)).not.toContain('شکایت‌های فعلی');
  });
});

describe('nextStepsOf از opportunities — گام‌های ابزارمحور', () => {
  const OPPORTUNITIES = [
    {
      nodeId: 'dx-c-dyslexia',
      titleFa: 'ناتوانی خواندن',
      kind: 'hypothesis',
      status: 'under_evaluation',
      items: [
        { criterionId: 'c1', criterionTextFa: 'دقت خواندن', value: 'uncertain', toolsFa: ['پرسشنامهٔ خواندن v2'], recordedFa: [] },
        { criterionId: 'c2', criterionTextFa: 'سرعت خواندن', value: 'not_assessed', toolsFa: [], recordedFa: ['پرسشنامهٔ مدرسه SCARED v2'] },
        { criterionId: 'c3', criterionTextFa: 'درک مطلب', value: 'not_assessed', toolsFa: [], recordedFa: [] }
      ]
    },
    { nodeId: 'dx-s-anxiety', titleFa: 'غربال اضطراب', kind: 'screen', status: 'under_evaluation', items: [], toolsFa: ['پرسشنامهٔ اضطراب کودک'], recordedFa: [] },
    { nodeId: 'dx-s-sleep', titleFa: 'غربال خواب', kind: 'screen', status: 'under_evaluation', items: [], toolsFa: [], recordedFa: [] }
  ];

  it('فرضیه: خط ابزار ثبت‌شده، خط ابزار پیشنهادی و خط راهنمای عمومی برای بدون‌ابزار', async () => {
    // @ts-ignore — ماژول کلاینت JS بدون تعریف تایپ (همان الگوی آزمون‌های front)
    const { nextStepsOf } = await import('../../public/assets/js/profile/dx-tree-card.js') as any;
    const blocks = nextStepsOf({ opportunities: [OPPORTUNITIES[0]] });
    expect(blocks).toHaveLength(1);
    expect(blocks[0].titleFa).toBe('ناتوانی خواندن');
    expect(blocks[0].linesFa[0]).toBe('ملاک «دقت خواندن» — ابزار پیشنهادی: پرسشنامهٔ خواندن v2');
    expect(blocks[0].linesFa[1]).toBe('ملاک «سرعت خواندن» — ثبت شده و منتظر نتیجه: پرسشنامهٔ مدرسه SCARED v2');
    expect(blocks[0].linesFa[2]).toBe('ملاک «درک مطلب» هنوز ارزیابی نشده — چک‌لیست ملاک‌ها از پرکنندهٔ دوم');
  });

  it('غربال: خط ابزار پیشنهادی و حالت بدون ابزار و بدون ثبت → پیام نیاز به شواهد', async () => {
    // @ts-ignore — ماژول کلاینت JS بدون تعریف تایپ (همان الگوی آزمون‌های front)
    const { nextStepsOf } = await import('../../public/assets/js/profile/dx-tree-card.js') as any;
    const blocks = nextStepsOf({ opportunities: [OPPORTUNITIES[1], OPPORTUNITIES[2]] });
    expect(blocks).toHaveLength(2);
    expect(blocks[0].titleFa).toBe('غربال اضطراب');
    expect(blocks[0].linesFa).toEqual(['برای عبور از غربال «غربال اضطراب» ابزار پیشنهادی: پرسشنامهٔ اضطراب کودک']);
    expect(blocks[1].linesFa).toEqual(['غربال «غربال خواب» نیاز به شواهد ابزار دارد']);
  });

  it('غربال با شکل واقعی سرور — ابزار در items و آستانه به‌عنوان متن ملاک', async () => {
    // @ts-ignore — ماژول کلاینت JS بدون تعریف تایپ (همان الگوی آزمون‌های front)
    const { nextStepsOf } = await import('../../public/assets/js/profile/dx-tree-card.js') as any;
    const serverShape = {
      nodeId: 'dx-s-anxiety',
      titleFa: 'غربال اضطراب',
      kind: 'screen',
      status: 'under_evaluation',
      items: [{ criterionId: '', criterionTextFa: 'عبور از آستانهٔ پرسشنامه', value: 'uncertain', toolsFa: ['پرسشنامهٔ اضطراب کودک v2'], recordedFa: ['فرم خانواده'] }]
    };
    const blocks = nextStepsOf({ opportunities: [serverShape] });
    expect(blocks).toHaveLength(1);
    expect(blocks[0].linesFa).toEqual(['برای عبور از غربال «غربال اضطراب» ثبت شده و منتظر نتیجه: فرم خانواده']);
    const noTools = nextStepsOf({ opportunities: [{ ...serverShape, items: [{ criterionId: '', criterionTextFa: 'عبور از آستانهٔ پرسشنامه', value: 'uncertain', toolsFa: [], recordedFa: [] }] }] });
    expect(noTools[0].linesFa).toEqual(['غربال «غربال اضطراب» نیاز به شواهد ابزار دارد']);
  });

  it('با وجود opportunities، رفتار عمومی مولد گام کنار گذاشته می‌شود و سقف چهار خط می‌ماند', async () => {
    // @ts-ignore — ماژول کلاینت JS بدون تعریف تایپ (همان الگوی آزمون‌های front)
    const { nextStepsOf } = await import('../../public/assets/js/profile/dx-tree-card.js') as any;
    const fiveItems = ['یک', 'دو', 'سه', 'چهار', 'پنج'].map((n, i) => ({
      criterionId: `c${i}`,
      criterionTextFa: `نشانهٔ ${n}`,
      value: 'not_assessed',
      toolsFa: [`ابزار ${n}`],
      recordedFa: []
    }));
    const payload = {
      hypotheses: [{
        titleFa: 'فرضیهٔ عمومی',
        criteria: [{ group: 'شروع', textFa: 'شروع پیش از ۱۲ سالگی', value: 'not_assessed' }]
      }],
      opportunities: [{ titleFa: 'فرضیهٔ ابزارمحور', kind: 'hypothesis', items: fiveItems }]
    };
    const blocks = nextStepsOf(payload);
    expect(blocks).toHaveLength(1);
    expect(blocks[0].titleFa).toBe('فرضیهٔ ابزارمحور');
    expect(blocks[0].linesFa).toHaveLength(4);
    expect(blocks[0].linesFa[0]).toContain('ابزار پیشنهادی: ابزار یک');
    const allText = blocks[0].linesFa.join(' ');
    expect(allText).not.toContain('شرح‌حال (شروع');
  });

  it('opportunities غایب یا خالی → دقیقاً رفتار عمومی قبلی', async () => {
    // @ts-ignore — ماژول کلاینت JS بدون تعریف تایپ (همان الگوی آزمون‌های front)
    const { nextStepsOf } = await import('../../public/assets/js/profile/dx-tree-card.js') as any;
    const genericPayload = {
      hypotheses: [{
        titleFa: 'ناتوانی خواندن',
        criteria: [{ group: 'شروع', textFa: 'شروع در سال‌های مدرسه', value: 'not_assessed' }]
      }]
    };
    for (const src of [genericPayload, { ...genericPayload, opportunities: [] }, { ...genericPayload, opportunities: 'nope' }]) {
      const blocks = nextStepsOf(src);
      expect(blocks).toHaveLength(1);
      expect(blocks[0].titleFa).toBe('ناتوانی خواندن');
      expect(blocks[0].linesFa).toEqual(['ملاک «شروع در سال‌های مدرسه» هنوز ارزیابی نشده — شرح‌حال (شروع و مدت علائم)']);
    }
  });

  it('renderDxTreeCard با opportunities و شکایت: هر دو بخش تازه در کارت می‌آیند', async () => {
    (globalThis as any).fetch = vi.fn(async () => ({ ok: true, json: async () => ({ data: { ...PAYLOAD, opportunities: OPPORTUNITIES } }) }));
    // @ts-ignore — ماژول کلاینت JS بدون تعریف تایپ (همان الگوی آزمون‌های front)
    const { renderDxTreeCard } = await import('../../public/assets/js/profile/dx-tree-card.js') as any;
    const box = new FakeNode('div');
    await renderDxTreeCard(box, { id: 'kid-dx-11' });
    const text = textOf(box);
    expect(text).toContain('شکایت‌های فعلی');
    expect(text).toContain('ملاک «دقت خواندن» — ابزار پیشنهادی: پرسشنامهٔ خواندن v2');
    expect(text).toContain('ملاک «سرعت خواندن» — ثبت شده و منتظر نتیجه: پرسشنامهٔ مدرسه SCARED v2');
    expect(text).toContain('برای عبور از غربال «غربال اضطراب» ابزار پیشنهادی: پرسشنامهٔ اضطراب کودک');
    expect(text).toContain('غربال «غربال خواب» نیاز به شواهد ابزار دارد');
    const badge = box.descendants().find((n) => String(n.className).includes('badge--info') && n.textContent.includes('۳ گام'));
    expect(badge).toBeDefined();
    expect(text.indexOf('شکایت‌های فعلی')).toBeLessThan(text.indexOf('فرضیه‌های اصلی'));
  });
});

describe('اکسپورت‌های تازهٔ کارت درخت — قرارداد مشترک با داشبورد', () => {
  it('STATUS_LABELS_FA و STATUS_TONE اکسپورت شده‌اند', async () => {
    // @ts-ignore — ماژول کلاینت JS بدون تعریف تایپ (همان الگوی آزمون‌های front)
    const mod = await import('../../public/assets/js/profile/dx-tree-card.js') as any;
    expect(mod.STATUS_LABELS_FA.criteria_met_pending_review).toBe('ملاک‌ها کامل — منتظر نظر شما');
    expect(mod.STATUS_LABELS_FA.insufficient_information).toBe('اطلاعات ناکافی');
    expect(mod.STATUS_TONE.criteria_met_pending_review).toBe('warn');
    expect(mod.STATUS_TONE.insufficient_information).toBe('warn');
    expect(mod.COMPLAINT_LABELS_FA['in-read']).toContain('خواندن');
    expect(mod.SECTION_TITLES_FA.complaints).toBe('شکایت‌های فعلی');
  });
});

describe('پوشش پاسخ‌گوها — بخش تازهٔ دور ۹ موتور تحلیل', () => {
  const INFORMANTS = {
    rows: [
      { nodeId: 'dx-a3-adhd', titleFa: 'اختلال نقص توجه و بیش‌فعالی', answeredFa: ['خانواده'], missingFa: ['معلم'], basisFa: 'پاسخ خانواده ثبت شده — پاسخ معلم این فرضیه را کامل می‌کند.' },
      { nodeId: 'dx-a5-read', titleFa: 'ناتوانی خواندن', answeredFa: [], missingFa: ['خانواده'], basisFa: 'برای این فرضیه هنوز پاسخی از خانواده ثبت نشده است.' }
    ]
  };

  it('بخش «پاسخ‌گوها» پس از گام بعدی ارزیابی می‌آید و بج‌های پاسخ‌داده/نداده دارد', async () => {
    // @ts-ignore — ماژول کلاینت JS بدون تعریف تایپ (همان الگوی آزمون‌های front)
    const mod = await import('../../public/assets/js/profile/dx-tree-card.js') as any;
    expect(mod.SECTION_TITLES_FA.informants).toBe('پاسخ‌گوها');
    const card = mod.dxTreeCardOf(mod.dxTreeModelOf({ ...PAYLOAD, informants: INFORMANTS }));
    const text = textOf(card);
    expect(text).toContain('پاسخ‌گوها');
    expect(text).toContain('اختلال نقص توجه و بیش‌فعالی');
    expect(text).toContain('پاسخ خانواده ثبت شده — پاسخ معلم این فرضیه را کامل می‌کند.');
    expect(text).toContain('برای این فرضیه هنوز پاسخی از خانواده ثبت نشده است.');
    const okBadges = card.descendants().filter((n: any) => String(n.className).includes('badge--ok') || String(n.className).includes('badge--success'));
    const warnBadges = card.descendants().filter((n: any) => String(n.className).includes('badge--warn') || String(n.className).includes('badge--warning'));
    expect(okBadges.some((n: any) => n.textContent.includes('خانواده — پاسخ داده'))).toBe(true);
    expect(warnBadges.some((n: any) => n.textContent.includes('معلم — هنوز پاسخ نداده'))).toBe(true);
    const idxSteps = text.indexOf('گام بعدی ارزیابی');
    const idxInformants = text.indexOf('پاسخ‌گوها');
    const idxScreens = text.indexOf('بررسی‌های تکمیلی');
    expect(idxInformants).toBeGreaterThan(idxSteps);
    expect(idxInformants).toBeLessThan(idxScreens);
  });

  it('پیلود بدون informants — بخشی رندر نمی‌شود و رفتار قدیمی می‌ماند', async () => {
    // @ts-ignore — ماژول کلاینت JS بدون تعریف تایپ (همان الگوی آزمون‌های front)
    const mod = await import('../../public/assets/js/profile/dx-tree-card.js') as any;
    const card = mod.dxTreeCardOf(mod.dxTreeModelOf(PAYLOAD));
    expect(textOf(card)).not.toContain('پاسخ‌گوها');
    const cardEmptyRows = mod.dxTreeCardOf(mod.dxTreeModelOf({ ...PAYLOAD, informants: { rows: [] } }));
    expect(textOf(cardEmptyRows)).not.toContain('پاسخ‌گوها');
  });
});
