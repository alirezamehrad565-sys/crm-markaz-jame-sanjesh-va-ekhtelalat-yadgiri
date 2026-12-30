import { describe, it, expect, beforeAll, vi } from 'vitest';

import {
  KIND_TITLES_FA,
  LANE_NOTE_FA,
  HELPER_BADGE_FA,
  signalValueFa,
  gameEvidenceModelOf,
  gameEvidenceCardOf,
  renderGameEvidenceCard
  // @ts-ignore
} from '../../public/assets/js/profile/game-evidence.js';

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

const DOSSIER = {
  rules_version: '1.1.0',
  kind: 'gonogo',
  signals: [
    { id: 'rt_cv', title_fa: 'پراکندگی نسبی زمان واکنش', value: 0.42, unit: 'ratio', flag: 'ok', note_fa: null },
    { id: 'accuracy_drift_pp', title_fa: 'افت دقت انتهای جلسه نسبت به آغاز', value: -24, unit: 'pp', flag: 'poor', note_fa: null },
    { id: 'premature_pct', title_fa: 'نسبت پاسخ‌های پیش‌ضربه', value: null, unit: 'percent', flag: null, note_fa: 'بدون شواهد' }
  ],
  flags: { fatigue: true, instability: false, impulsivity: true, disengagement: false },
  recommendation: { action: 'hold', reason_fa: 'نشانه‌های افت دقت دیده می‌شود؛ تکرار آرام همین مرحله بهتر است.' }
};

const PAYLOAD = {
  child_id: 'k1',
  generated_at: '2026-12-30T09:00:00Z',
  lane: 'B',
  diagnostic_allowed: false,
  note_fa: LANE_NOTE_FA,
  kinds: [
    { kind: 'gonogo', session_id: 's1', started_at: '2026-12-29T10:00:00Z', ended_at: null, validity: 'valid', dossier: DOSSIER },
    { kind: 'stroop', session_id: 's2', started_at: '2026-12-28T10:00:00Z', ended_at: null, validity: 'valid', dossier: { ...DOSSIER, kind: 'stroop', flags: { fatigue: false, instability: false, impulsivity: false, disengagement: false } } },
    { kind: 'broken', session_id: 's3', started_at: null, dossier: null }
  ]
};

describe('ماژول شواهد بازی — مدل و مقدارنما (رفتاری)', () => {
  it('signalValueFa — درصد/واحد درصد/میلی‌ثانیه با رقم فارسی و بی‌داده با خط تیره', () => {
    expect(signalValueFa({ value: 42, unit: 'percent' })).toBe('۴۲٪');
    expect(signalValueFa({ value: -24, unit: 'pp' })).toBe('-۲۴ واحد درصد');
    expect(signalValueFa({ value: 575, unit: 'ms' })).toBe('۵۷۵ میلی‌ثانیه');
    expect(signalValueFa({ value: 0.42, unit: 'ratio' })).toBe('۰.۴۲');
    expect(signalValueFa({ value: null, unit: 'percent' })).toBe('—');
    expect(signalValueFa({ value: undefined, unit: 'ms' })).toBe('—');
  });

  it('gameEvidenceModelOf — فیلتر دایجست ناسالم و نگاشت عنوان فارسی', () => {
    const models = gameEvidenceModelOf(PAYLOAD);
    expect(models).toHaveLength(2);
    expect(models[0].kind).toBe('gonogo');
    expect(models[0].kindFa).toBe(KIND_TITLES_FA.gonogo);
    expect(models[1].kindFa).toBe(KIND_TITLES_FA.stroop);
    expect(models[0].sessionDateFa).not.toBeNull();
    expect(gameEvidenceModelOf(null)).toEqual([]);
    expect(gameEvidenceModelOf({ kinds: 'nope' })).toEqual([]);
  });

  it('عنوان فارسی برای همهٔ kindهای شناخته‌شده ثبت است', () => {
    for (const k of ['gonogo', 'numline', 'scan', 'stroop', 'flanker', 'nback', 'corsi', 'span', 'simon', 'numcompare', 'mathfacts']) {
      expect(typeof KIND_TITLES_FA[k]).toBe('string');
      expect((KIND_TITLES_FA[k] as string).length).toBeGreaterThan(0);
    }
  });
});

describe('کارت شواهد بازی — چهار پرچم، رنگ سیگنال‌ها و دو بج (رفتاری)', () => {
  it('کارت kind — بج لاین بیرون تشخیص و بج پیشنهاد کمکی با دلیل', () => {
    const models = gameEvidenceModelOf(PAYLOAD);
    const card = gameEvidenceCardOf(models[0]);
    const text = textOf(card);
    expect(text).toContain(KIND_TITLES_FA.gonogo);
    expect(text).toContain(LANE_NOTE_FA);
    expect(text).toContain(HELPER_BADGE_FA);
    expect(text).toContain('تکرار آرام همین مرحله');
    expect(text).toContain('آخرین جلسه:');
  });

  it('چهار پرچم همیشه می‌آیند — برپا با بج هشدار، برپانشده با برچسب دیده نشد', () => {
    const models = gameEvidenceModelOf(PAYLOAD);
    const card = gameEvidenceCardOf(models[0]);
    const text = textOf(card);
    for (const label of ['خستگی', 'بی‌ثباتی', 'تکانش', 'جداشدگی']) expect(text).toContain(label);
    expect(text).toContain('بی‌ثباتی — دیده نشد');
    expect(text).toContain('جداشدگی — دیده نشد');
    const warnBadges = card.descendants().filter((n: any) => n.classListText.includes('badge--warning'));
    expect(warnBadges.length).toBeGreaterThanOrEqual(2);
    const neutralBadges = card.descendants().filter((n: any) => n.classListText.includes('badge--neutral'));
    expect(neutralBadges.length).toBeGreaterThanOrEqual(3);
  });

  it('سیگنال‌ها با رنگ ok/watch/poor و مقدار — poor قرمز و بی‌داده خنثی', () => {
    const models = gameEvidenceModelOf(PAYLOAD);
    const card = gameEvidenceCardOf(models[0]);
    const text = textOf(card);
    expect(text).toContain('پراکندگی نسبی زمان واکنش');
    expect(text).toContain('۰.۴۲');
    expect(text).toContain('سالم');
    expect(text).toContain('نیازمند توجه');
    expect(text).toContain('—');
    const dangerBadges = card.descendants().filter((n: any) => n.classListText.includes('badge--error'));
    expect(dangerBadges.length).toBeGreaterThanOrEqual(1);
    const successBadges = card.descendants().filter((n: any) => n.classListText.includes('badge--success'));
    expect(successBadges.length).toBeGreaterThanOrEqual(1);
  });

  it('کارت بدون پرچم فعال — همهٔ چهار پرچم دیده نشد و بج پیشنهاد کمکی می‌ماند', () => {
    const models = gameEvidenceModelOf(PAYLOAD);
    const card = gameEvidenceCardOf(models[1]);
    const text = textOf(card);
    for (const label of ['خستگی — دیده نشد', 'بی‌ثباتی — دیده نشد', 'تکانش — دیده نشد', 'جداشدگی — دیده نشد']) {
      expect(text).toContain(label);
    }
    expect(text).toContain(HELPER_BADGE_FA);
  });
});

describe('renderGameEvidenceCard — واکشی تنبل از مسیر فقط‌خواندنی', () => {
  it('پنل پر: دو کارت kind با بج لاین بیرون تشخیص — مسیر API پرونده خوانده می‌شود', async () => {
    const fetchMock = vi.fn(async (_input: unknown) => ({ ok: true, json: async () => ({ data: PAYLOAD }) }));
    (globalThis as any).fetch = fetchMock;
    const box = new FakeNode('div');
    await renderGameEvidenceCard(box, { id: 'kid-render-1' });
    expect(fetchMock).toHaveBeenCalled();
    const path = String(fetchMock.mock.calls[0][0]);
    expect(path).toBe('/api/students/kid-render-1/game-evidence');
    const text = textOf(box);
    expect(text).toContain(KIND_TITLES_FA.gonogo);
    expect(text).toContain(KIND_TITLES_FA.stroop);
    expect(text).toContain(LANE_NOTE_FA);
    expect(box.children).toHaveLength(1);
  });

  it('پنل خالی: حالت خالی با عنوان صادقانه — نه پیام خطا', async () => {
    (globalThis as any).fetch = vi.fn(async () => ({ ok: true, json: async () => ({ data: { kinds: [] } }) }));
    const box = new FakeNode('div');
    await renderGameEvidenceCard(box, { id: 'kid-render-2' });
    const text = textOf(box);
    expect(text).toContain('شواهد بازی ثبت نشده');
    expect(text).not.toContain(HELPER_BADGE_FA);
  });

  it('شکست واکشی: حالت خطا با دکمهٔ تلاش مجدد — و پس از بازیابی مسیر، کارت می‌آید', async () => {
    const box = new FakeNode('div');
    (globalThis as any).fetch = vi.fn(async () => { throw new Error('شبکه قطع است'); });
    await renderGameEvidenceCard(box, { id: 'kid-render-3' });
    expect(textOf(box)).toContain('ارتباط با سرور برقرار نشد');
    const retry = box.descendants().find((n) => n.tagName === 'button' && n.textContent.includes('تلاش مجدد'));
    expect(retry).toBeDefined();
    if (!retry) throw new Error('دکمهٔ تلاش مجدد یافت نشد');
    (globalThis as any).fetch = vi.fn(async () => ({ ok: true, json: async () => ({ data: PAYLOAD }) }));
    retry.click();
    await new Promise((r) => setTimeout(r, 0));
    await new Promise((r) => setTimeout(r, 0));
    expect(textOf(box)).toContain(KIND_TITLES_FA.gonogo);
  });
});
