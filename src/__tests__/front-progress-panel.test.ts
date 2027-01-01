import { describe, it, expect, beforeAll, beforeEach, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

// @ts-ignore
import { renderProgressPanel, renderRecommendationCard, renderRecBlock } from '../../public/assets/js/progress-panel.js';
// @ts-ignore
import { ROLE_LABELS } from '../../public/assets/js/rehacom.js';
// @ts-ignore
import { normalizeSlot, normalizeType } from '../../public/assets/js/views/session-mode.js';
// @ts-ignore
import { formatJalaliNumeric, tehranYmdOfIso } from '../../public/assets/js/format.js';

/* ---------- مینی‌DOM برای محیط node (بدون jsdom — همان محیط vitest.config) ---------- */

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
  get classList() {
    const self = this;
    return {
      add: (...cs: string[]) => {
        const set = new Set(self.className.split(/\s+/).filter(Boolean));
        cs.forEach((c) => set.add(c));
        self.className = [...set].join(' ');
      },
      remove: (...cs: string[]) => {
        const set = new Set(self.className.split(/\s+/).filter(Boolean));
        cs.forEach((c) => set.delete(c));
        self.className = [...set].join(' ');
      },
      contains: (c: string) => self.className.split(/\s+/).includes(c)
    };
  }
  get isConnected() { return Boolean(this.parentNode); }
  get textContent(): string {
    return this.children.map((c) => (c instanceof FakeText ? c.textContent : c.textContent)).join('');
  }
  setAttribute(k: string, v: string) { this.attrs[k] = v; if (k === 'class') this.className = v; }
  getAttribute(k: string) { return this.attrs[k] ?? null; }
  removeAttribute(k: string) { delete this.attrs[k]; }
  appendChild(child: any) { child.parentNode = this as unknown as FakeNode; this.children.push(child); return child; }
  replaceChildren(...next: any[]) {
    for (const c of this.children) c.parentNode = null;
    this.children = [];
    next.forEach((n) => this.appendChild(typeof n === 'string' ? new FakeText(n) : n));
  }
  addEventListener(type: string, fn: (e?: unknown) => void) { (this.listeners[type] ??= []).push(fn); }
  removeEventListener(type: string, fn: (e?: unknown) => void) { this.listeners[type] = (this.listeners[type] ?? []).filter((f) => f !== fn); }
  click() { for (const fn of this.listeners.click ?? []) fn({ currentTarget: this }); }
  remove() {
    if (!this.parentNode) return;
    const p = this.parentNode as FakeNode;
    p.children = p.children.filter((c) => c !== this);
    this.parentNode = null;
  }
  cloneNode(deep = false): FakeNode {
    const copy = new FakeNode(this.tagName);
    copy.attrs = { ...this.attrs };
    copy.className = this.className;
    copy.innerHTML = this.innerHTML;
    if (deep) for (const c of this.children) copy.appendChild(c instanceof FakeText ? new FakeText(c.textContent) : c.cloneNode(true));
    return copy;
  }
  descendants(): FakeNode[] {
    const out: FakeNode[] = [];
    for (const c of this.children) {
      if (c instanceof FakeNode) { out.push(c); out.push(...c.descendants()); }
    }
    return out;
  }
  querySelectorAll(selector: string): FakeNode[] {
    const tokens = selector.split(',').map((s) => s.trim()).filter(Boolean);
    return this.descendants().filter((n) => tokens.some((t) => t.startsWith('.') && n.className.split(/\s+/).includes(t.slice(1))));
  }
  contains(_n: unknown) { return false; }
}

const body = new FakeNode('body');
const documentStub = {
  createElement: (tag: string) => new FakeNode(tag),
  createTextNode: (text: string) => new FakeText(text),
  getElementById: (id: string) => body.descendants().find((n) => n.attrs.id === id) ?? null,
  querySelector: () => null,
  body,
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

const windowListeners: Record<string, Array<() => void>> = {};
const windowPrint = vi.fn();
const windowStub = {
  addEventListener: (t: string, fn: () => void) => { (windowListeners[t] ??= []).push(fn); },
  removeEventListener: (t: string, fn: () => void) => { windowListeners[t] = (windowListeners[t] ?? []).filter((f) => f !== fn); },
  print: windowPrint,
  matchMedia: () => ({ matches: false, addEventListener: () => {}, removeEventListener: () => {} })
};

beforeAll(() => {
  (globalThis as any).Node = FakeNode;
  (globalThis as any).document = documentStub;
  (globalThis as any).window = windowStub;
  (globalThis as any).location = { hash: '' };
  (globalThis as any).localStorage = storageStub();
  (globalThis as any).sessionStorage = storageStub();
});

/* ---------- فیکسچر قرارداد §۴ موج ۱۹ ---------- */

const D1 = '2025-07-10T09:00:00Z';   // → ۱۴۰۴/۰۴/۱۹
const D2 = '2025-07-17T09:00:00Z';   // ناتمام
const D3 = '2025-08-01T09:00:00Z';
const D4 = '2025-08-20T09:00:00Z';
const D5 = '2025-09-12T10:30:00Z';   // → ۱۴۰۴/۰۶/۲۱

const ALERTNESS_RUNS = [
  { at: D1, duration_ms: 240000, end_state: 'completed', metrics: { srt_median_ms: 980 } },
  { at: D2, duration_ms: 60000, end_state: 'abandoned', metrics: {} },
  { at: D3, duration_ms: 180000, end_state: 'completed', metrics: { srt_median_ms: 900 } },
  { at: D4, duration_ms: 90000, end_state: 'completed', metrics: { srt_median_ms: 850 } },
  { at: D5, duration_ms: 120000, end_state: 'completed', metrics: { srt_median_ms: 820 } }
];

const PROGRESS = {
  child_id: 'px1',
  generated_at: '2025-10-04T08:00:00.000Z',
  weeks: 12,
  totals: { runs: 18, completed: 15, abandoned: 3, minutes_total: 42, runs_per_week_avg: 1.5, last_run_at: '2025-09-12T10:30:00.000Z' },
  by_domain: [],
  games: [
    { slug: 'alertness-fa', runs: 5, completed: 4, abandoned: 1, last_played_at: D5, gap_days: 3, series: ALERTNESS_RUNS, primary: { key: 'srt_median_ms', value_last: 820, value_best: 820, direction: 'lower' } },
    { slug: 'spatial-nback-fa', runs: 3, completed: 3, abandoned: 0, last_played_at: '2025-09-05T11:00:00Z', gap_days: 5, series: [
      { at: '2025-08-05T11:00:00Z', duration_ms: 300000, end_state: 'completed', metrics: { nb_accuracy: 0.62 } },
      { at: '2025-08-25T11:00:00Z', duration_ms: 300000, end_state: 'completed', metrics: { nb_accuracy: 0.7 } },
      { at: '2025-09-05T11:00:00Z', duration_ms: 300000, end_state: 'completed', metrics: { nb_accuracy: 0.78 } }
    ], primary: { key: 'nb_accuracy', value_last: 0.78, value_best: 0.78, direction: 'higher' } },
    { slug: '2048-fa', runs: 1, completed: 0, abandoned: 1, last_played_at: null, gap_days: null, series: [
      { at: '2025-06-01T10:00:00Z', duration_ms: 300000, end_state: 'abandoned', metrics: {} }
    ], primary: null }
  ],
  flags: [
    { kind: 'long_gap', message_fa: '۲ هفته از آخرین تمرین گذشته است' },
    { kind: 'abandoned_streak', message_fa: 'دو اجرای آخر ناتمام مانده‌اند' }
  ],
  version: '19.0.0'
};

const RECS = {
  child_id: 'px1',
  generated_at: '2025-10-04T08:00:00.000Z',
  version: '19.0.0',
  age_years: 8,
  band: 'band7_12',
  inputs: { focus_keys: ['inhibition'], runs_count: 18, distinct_games: 5 },
  session_recipe: [
    { slot: 'closing', ref: 'pursuit-rotor-fa', type: 'arcade', reason_fa: 'دیرهنگام‌ترین حوزه' },
    { slot: 'warmup', ref: 'alertness-fa', type: 'arcade', reason_fa: 'هدف پرونده: توجه انتخابی' },
    { slot: 'main', ref: 'vigilance-fa', type: 'arcade', reason_fa: 'ضعف نسبی در توجه بر پایه ۳ اجرا' }
  ],
  practice_items: [
    { ref: 'stop-signal-fa', type: 'arcade', group: 'executive', reason_fa: 'هدف پرونده: بازداری پاسخ' }
  ],
  disclaimer_fa: 'پیشنهاد سامانه است؛ انتخاب نهایی با درمانگر.'
};

const EMPTY_PROGRESS = {
  child_id: 'px2', generated_at: '2025-10-04T08:00:00.000Z', weeks: 12,
  totals: { runs: 0, completed: 0, abandoned: 0, minutes_total: 0, runs_per_week_avg: 0, last_run_at: null },
  by_domain: [], games: [],
  flags: [{ kind: 'no_history', message_fa: 'هنوز نتیجه‌ای برای این پرونده ثبت نشده است' }],
  version: '19.0.0'
};

const ZERO_RECS = {
  child_id: 'px2', generated_at: '2025-10-04T08:00:00.000Z', version: '19.0.0',
  age_years: 8, band: 'band7_12',
  inputs: { focus_keys: [], runs_count: 0, distinct_games: 0 },
  session_recipe: [
    { slot: 'warmup', ref: 'alertness-fa', type: 'arcade', reason_fa: 'بر پایه باند سنی' },
    { slot: 'main', ref: 'nback', type: 'kind', reason_fa: 'بر پایه باند سنی' },
    { slot: 'main', ref: 'corsi', type: 'kind', reason_fa: 'بر پایه باند سنی' },
    { slot: 'closing', ref: 'pursuit-rotor-fa', type: 'arcade', reason_fa: 'بر پایه باند سنی' }
  ],
  practice_items: [],
  disclaimer_fa: 'پیشنهاد سامانه است؛ انتخاب نهایی با درمانگر.'
};

const ONE_RECS = {
  child_id: 'px3', generated_at: '2025-10-04T08:00:00.000Z', version: '19.0.0',
  age_years: null, band: 'band13_15',
  inputs: { focus_keys: ['memory'], runs_count: 4, distinct_games: 2 },
  session_recipe: [{ slot: 'main', ref: 'spatial-nback-fa', type: 'arcade', reason_fa: 'هدف پرونده: حافظه فعال' }],
  practice_items: [],
  disclaimer_fa: ''
};

const NONE_RECS = { child_id: 'px4', generated_at: '', version: '19.0.0', age_years: 8, band: 'band7_12', inputs: { focus_keys: [], runs_count: 0, distinct_games: 0 }, session_recipe: [], practice_items: [], disclaimer_fa: '' };

/* واکشی بر شبه‌شبکه — هر سناریو با شناسه کودک یکتا تا کش TTL ۱۵ ثانیه‌ای تداخل نکند */
const stub = { progress: PROGRESS as any, recs: RECS as any, failProgress: false, failRecs: false };
let fetchCalls: string[] = [];

beforeEach(() => {
  stub.progress = PROGRESS;
  stub.recs = RECS;
  stub.failProgress = false;
  stub.failRecs = false;
  fetchCalls = [];
  (globalThis as any).fetch = async (path: string) => {
    fetchCalls.push(String(path));
    const url = String(path);
    if (url.includes('/progress?')) {
      if (stub.failProgress) return { ok: false, status: 500, json: async () => ({ error: 'INTERNAL_ERROR' }) };
      return { ok: true, json: async () => stub.progress };
    }
    if (url.includes('/recommendations')) {
      if (stub.failRecs) return { ok: false, status: 500, json: async () => ({ error: 'INTERNAL_ERROR' }) };
      return { ok: true, json: async () => stub.recs };
    }
    return { ok: true, json: async () => ({}) };
  };
  (globalThis as any).location = { hash: '' };
  (globalThis as any).sessionStorage = storageStub();
  body.replaceChildren();
  windowPrint.mockClear();
  for (const k of Object.keys(windowListeners)) delete windowListeners[k];
});

/* ---------- دستیارهای پرس‌وجو ---------- */
const boxOf = () => new FakeNode('div');
const all = (root: FakeNode, cls: string) => [root, ...root.descendants()].filter((n) => n instanceof FakeNode && n.className.split(/\s+/).includes(cls));
const one = (root: FakeNode, cls: string) => all(root, cls)[0] ?? null;
const textOf = (n: any): string => (n instanceof FakeText ? n.textContent : n.children.map(textOf).join(''));
const textAll = (root: FakeNode) => [root, ...root.descendants()].map(textOf).join('\u241F');
const draftRaw = () => (globalThis as any).sessionStorage.getItem('gmk_session_draft');
const clickAll = (root: FakeNode, cls: string) => all(root, cls).forEach((n) => n.click());
const tick = () => new Promise<void>((r) => setTimeout(r, 0));

/* ---------- رفتاری: کارت توصیه‌گر ---------- */

describe('renderRecommendationCard — سربرگ، چیپ سن/باند و حل عنوان (بند الف سند توصیه‌گر)', () => {
  it('عنوان دقیق، کلاس‌ها و چیپ سن بدون رقم لاتین', async () => {
    const box = boxOf();
    await renderRecommendationCard(box, 'rc1');
    const card = one(box, 'gmk-pr-card--rec') as FakeNode;
    expect(card).not.toBeNull();
    expect(card.getAttribute('role')).toBe('region');
    expect(card.getAttribute('aria-labelledby')).toBe('gmk-pr-rec-title');
    const title = one(box, 'gmk-pr-card__title') as FakeNode;
    expect(textOf(title)).toBe('پیشنهاد تمرین بر پایه پرونده');
    const chip = one(box, 'gmk-pr-card__agechip') as FakeNode;
    expect(textOf(chip)).toBe('۸ ساله — باند ۷ تا ۱۲');
    expect(textOf(chip)).not.toMatch(/[0-9]/);
    expect(chip.getAttribute('title')).toBe('سن کودک و باند پیشنهاد');
    expect(textAll(box)).toContain('دستور جلسه پیشنهادی');
    expect(textAll(box)).toContain('هدف پرونده: توجه انتخابی');
  });

  it('چیپ اسلات ∈ مقادیر ROLE_LABELS صادره rehacom.js (پاریتی)', async () => {
    const box = boxOf();
    await renderRecommendationCard(box, 'rc2');
    const labels = all(box, 'gmk-pr-item__slot').map((n) => textOf(n));
    expect(labels.length).toBe(3);
    const values = Object.values(ROLE_LABELS as Record<string, string>);
    for (const l of labels) expect(values).toContain(l);
    const classes = all(box, 'gmk-pr-item__slot').map((n) => n.className);
    expect(classes.some((c) => c.includes('gmk-pr-slot--warm'))).toBe(true);
    expect(classes.some((c) => c.includes('gmk-pr-slot--main'))).toBe(true);
    expect(classes.some((c) => c.includes('gmk-pr-slot--close'))).toBe(true);
  });

  it('حل عنوان: arcade از ARCADE_GAMES؛ kind شناخته با چیپ «بسته»', async () => {
    const box = boxOf();
    await renderRecommendationCard(box, 'rc3');
    const titles = all(box, 'gmk-pr-item__title').map((n) => textOf(n));
    expect(titles).toContain('چراغ واکنش');
    expect(titles).toContain('دنبال‌رو');
    expect(titles).toContain('نگهبان توجه');
    expect(all(box, 'badge--neutral').map((n) => textOf(n))).toEqual([]);
  });

  it('practice_items: چیپ گروه + دلیل عیناً؛ disclaimer عیناً', async () => {
    const box = boxOf();
    await renderRecommendationCard(box, 'rc4');
    expect(textAll(box)).toContain('تمرین‌های مکمل برای دیده‌بانی');
    expect(all(box, 'gmk-chip').length).toBe(1);
    expect(textAll(box)).toContain('هدف پرونده: بازداری پاسخ');
    expect(all(box, 'gmk-pr-disclaimer').length).toBe(1);
    expect(textOf(one(box, 'gmk-pr-disclaimer'))).toBe('پیشنهاد سامانه است؛ انتخاب نهایی با درمانگر.');
  });

  it('قرارداد draft: کلیک «افزودن به جلسه» — دقیقاً سه کلید و پرش هش', async () => {
    const box = boxOf();
    await renderRecommendationCard(box, 'rc5');
    const warmupItem = all(box, 'gmk-pr-item').find((n) => textOf(one(n, 'gmk-pr-item__slot') as FakeNode) === 'گرم‌کردن') as FakeNode;
    const addBtn = all(warmupItem, 'btn').find((n) => textOf(n).includes('افزودن به جلسه')) as FakeNode;
    expect(addBtn).not.toBeUndefined();
    expect(addBtn.getAttribute('aria-label')).toBe('افزودن چراغ واکنش به جلسه');
    addBtn.click();
    await tick();
    expect(draftRaw()).toBe(JSON.stringify([{ slot: 'warmup', type: 'arcade', ref: 'alertness-fa' }]));
    expect((globalThis as any).location.hash).toBe('#/games?session=1');
  });

  it('دکمه انبوه: recipe سه‌آیتمی → مرتب warmup→main→closing؛ هر آیتم فقط سه کلید', async () => {
    const box = boxOf();
    await renderRecommendationCard(box, 'rc6');
    const bulk = (one(box, 'gmk-pr-card__head') as FakeNode).descendants().find((n) => n.tagName === 'button' && textOf(n).includes('چیدن همه پیشنهاد در جلسه')) as FakeNode;
    expect(bulk).not.toBeUndefined();
    expect(bulk.getAttribute('aria-label')).toBe('چیدن همه پیشنهادها در جلسه درمانی');
    bulk.click();
    await tick();
    const draft = JSON.parse(draftRaw() as string) as Array<Record<string, string>>;
    expect(draft.map((d) => d.slot)).toEqual(['warmup', 'main', 'closing']);
    for (const d of draft) expect(Object.keys(d).sort()).toEqual(['ref', 'slot', 'type']);
    /* سازگاری با مصرف‌کننده واقعی: فیلتر takeDraft و شبیه‌سازی prefillDraft بدون skip */
    const capacity: Record<string, number> = { warmup: 1, main: 2, closing: 1 };
    const slots: Record<string, number> = { warmup: 0, main: 0, closing: 0 };
    let skipped = 0;
    for (const d of draft.filter((x) => typeof x.ref === 'string' && x.ref && normalizeSlot(x.slot) && normalizeType(x.type))) {
      const s = normalizeSlot(d.slot) as string;
      if (slots[s] >= capacity[s]) { skipped += 1; continue; }
      slots[s] += 1;
    }
    expect(skipped).toBe(0);
    expect(slots).toEqual({ warmup: 1, main: 1, closing: 1 });
  });

  it('recipe تک‌آیتمی: دکمه انبوه نیست؛ band13_15 برچسب درست؛ سن تهی → فقط «باند …»', async () => {
    stub.recs = ONE_RECS;
    const box = boxOf();
    await renderRecommendationCard(box, 'rc7');
    const head = one(box, 'gmk-pr-card__head') as FakeNode;
    expect(head.descendants().some((n) => n.tagName === 'button')).toBe(false);
    const chip = one(box, 'gmk-pr-card__agechip') as FakeNode;
    expect(textOf(chip)).toBe('باند ۱۳+ — روی نردبان ۷ تا ۱۲');
    expect(textOf(chip)).not.toMatch(/[0-9]/);
  });

  it('zero-data: خط توضیح باندی + دکمه‌ها فعال؛ kind با نقشه بند الف-۲-۲ حل می‌شود', async () => {
    stub.recs = ZERO_RECS;
    const box = boxOf();
    await renderRecommendationCard(box, 'rc8');
    expect(textOf(one(box, 'gmk-pr-note'))).toBe('پرونده هنوز سابقه تمرین ندارد؛ پیشنهادها بر پایه باند سنی چیده شده‌اند.');
    const titles = all(box, 'gmk-pr-item__title').map((n) => textOf(n));
    expect(titles).toContain('حافظه کاری توالی (ان‌بک)');
    expect(titles).toContain('بلوک‌های مکان (کورسی)');
    expect(all(box, 'badge--neutral').map((n) => textOf(n))).toEqual(['بسته', 'بسته']);
    const addButtons = all(box, 'btn').filter((n) => textOf(n).includes('افزودن به جلسه'));
    expect(addButtons.length).toBe(4);
    /* دستور چهارآیتمی §۴ دقیقاً ظرفیت ۱/۲/۱ را پر می‌کند — شبیه‌سازی prefillDraft بدون skip */
    const bulk = (one(box, 'gmk-pr-card__head') as FakeNode).descendants().find((n) => n.tagName === 'button' && textOf(n).includes('چیدن همه پیشنهاد در جلسه')) as FakeNode;
    bulk.click();
    await tick();
    const draft = JSON.parse(draftRaw() as string) as Array<Record<string, string>>;
    expect(draft.map((d) => d.slot)).toEqual(['warmup', 'main', 'main', 'closing']);
    const capacity: Record<string, number> = { warmup: 1, main: 2, closing: 1 };
    const slots: Record<string, number> = { warmup: 0, main: 0, closing: 0 };
    let skipped = 0;
    for (const d of draft.filter((x) => typeof x.ref === 'string' && x.ref && normalizeSlot(x.slot) && normalizeType(x.type))) {
      const s = normalizeSlot(d.slot) as string;
      if (slots[s] >= capacity[s]) { skipped += 1; continue; }
      slots[s] += 1;
    }
    expect(skipped).toBe(0);
    expect(slots).toEqual({ warmup: 1, main: 2, closing: 1 });
  });

  it('recipe=[] → حالت خالی قراردادی؛ بدون دکمه انبوه', async () => {
    stub.recs = NONE_RECS;
    const box = boxOf();
    await renderRecommendationCard(box, 'rc9');
    expect(textAll(box)).toContain('پیشنهادی برای این پرونده ساخته نشده است');
    expect(textAll(box)).toContain('پس از نخستین جلسه تمرین، دستور جلسه پیشنهادی همین‌جا ظاهر می‌شود.');
    expect(all(box, 'gmk-pr-item').length).toBe(0);
  });

  it('disclaimer fallback وقتی فیلد payload تهی است', async () => {
    stub.recs = ONE_RECS;
    const box = boxOf();
    await renderRecommendationCard(box, 'rc10');
    expect(textOf(one(box, 'gmk-pr-disclaimer'))).toBe('پیشنهاد سامانه است؛ انتخاب نهایی با درمانگر.');
  });

  it('خطا → پیام errorState + تلاش مجدد که re-fetch می‌زند', async () => {
    stub.failRecs = true;
    const box = boxOf();
    await renderRecommendationCard(box, 'rc11');
    expect(textAll(box)).toContain('خطای داخلی سرور');
    const retry = all(box, 'btn').find((n) => textOf(n).includes('تلاش مجدد')) as FakeNode;
    expect(retry).not.toBeUndefined();
    const before = fetchCalls.length;
    stub.failRecs = false;
    retry.click();
    await new Promise<void>((r) => setTimeout(r, 10));
    expect(fetchCalls.length).toBeGreaterThan(before);
    expect(textAll(box)).toContain('دستور جلسه پیشنهادی');
  });

  it('کش ماژول‌سطح: دو کارت با یک GET مشترک روی recommendations', async () => {
    await renderRecommendationCard(boxOf(), 'rc12');
    await renderProgressPanel(boxOf(), 'rc12');
    const recCalls = fetchCalls.filter((u) => u.includes('/recommendations'));
    expect(recCalls.length).toBe(1);
  });
});

/* ---------- رفتاری: پنل گزارش پیشرفت ---------- */

describe('renderProgressPanel — پنج بلوک به ترتیب §۲ سند طراحی', () => {
  it('سرکارت: aria، عنوان، چیپ هفته‌ها و دکمه چاپ؛ واکشی موازی با weeks=12', async () => {
    const box = boxOf();
    await renderProgressPanel(box, 'pp1');
    const section = one(box, 'gmk-pr') as FakeNode;
    expect(section.tagName).toBe('section');
    expect(section.className.split(/\s+/)).toContain('card');
    expect(section.getAttribute('role')).toBe('region');
    expect(section.getAttribute('aria-label')).toBe('گزارش پیشرفت تمرین‌ها');
    expect(textAll(box)).toContain('گزارش پیشرفت');
    expect(textAll(box)).toContain('۱۲ هفته اخیر');
    const printBtn = one(box, 'gmk-pr__print') as FakeNode;
    expect(printBtn.getAttribute('aria-label')).toBe('چاپ گزارش پیشرفت');
    expect(fetchCalls.some((u) => u.includes('/progress?weeks=12'))).toBe(true);
    expect(fetchCalls.some((u) => u.includes('/recommendations'))).toBe(true);
  });

  it('بلوک ۱ — جمله‌های روند با aria-live (دامنه گروهی: هر گروه یک بازی رونددار)', async () => {
    const box = boxOf();
    await renderProgressPanel(box, 'pp2');
    const trend = one(box, 'gmk-pr__trend') as FakeNode;
    expect(trend.getAttribute('aria-live')).toBe('polite');
    const lines = all(box, 'gmk-pr__trend-line').map((n) => textOf(n));
    expect(lines.length).toBe(2);
    expect(lines[0]).toBe('در حافظه روند بهبود دیده می‌شود: دقت ان‌بک از ۶۲٪ به ۷۸٪ رسیده است.');
    expect(lines[1]).toBe('در توجه روند بهبود دیده می‌شود: میانه زمان واکنش (RT) از ۹۸۰ به ۸۲۰ میلی‌ثانیه کاهش یافته است.');
  });

  it('بلوک ۲ — خط دوز با رشته دقیق', async () => {
    const box = boxOf();
    await renderProgressPanel(box, 'pp3');
    expect(textOf(one(box, 'gmk-pr__dose'))).toBe('دوز: ۴۲ دقیقه تمرین در ۱۲ هفته اخیر؛ میانگین ۱٫۵ اجرا در هفته؛ آخرین اجرا ۱۴۰۴/۰۶/۲۱'); /* گیت ۶۳ */
  });

  it('بلوک ۳ — پرچم‌ها: متن عین message_fa، آیکن‌ها، کلاس‌ها و نقش‌ها', async () => {
    const box = boxOf();
    await renderProgressPanel(box, 'pp4');
    const flags = one(box, 'gmk-pr__flags') as FakeNode;
    expect(flags.getAttribute('role')).toBe('list');
    expect(flags.getAttribute('aria-label')).toBe('پرچم‌های هشدار پیشرفت');
    const chips = all(box, 'gmk-pr-flag');
    expect(chips.length).toBe(2);
    expect(chips.every((c) => c.getAttribute('role') === 'listitem')).toBe(true);
    expect(textOf(chips[0])).toBe('۲ هفته از آخرین تمرین گذشته است');
    expect(chips[0].className).toContain('gmk-pr-flag--warning');
    expect(textOf(chips[1])).toBe('دو اجرای آخر ناتمام مانده‌اند');
    expect(chips[1].className).toContain('gmk-pr-flag--error');
  });

  it('بلوک ۴ — کارت‌های بازی: ترتیب، شمارش، راهنمای جهت و چیپ روند', async () => {
    const box = boxOf();
    await renderProgressPanel(box, 'pp5');
    const games = all(box, 'gmk-pr-game');
    expect(games.length).toBe(3);
    const titles = games.map((g) => textOf(one(g, 'gmk-pr-game__title')));
    expect(titles).toEqual(['چراغ واکنش', 'حافظه مکان', 'عددخانه (بازنشسته)']);
    const counts = games.map((g) => textOf(one(g, 'gmk-pr-game__count')));
    expect(counts[0]).toBe('۵ اجرا؛ ۴ کامل'); /* گیت ۶۳ hallmark: جداکنندهٔ متادیتا «؛» شد */
    const dirs = games.map((g) => (one(g, 'gmk-pr-game__dir') ? textOf(one(g, 'gmk-pr-game__dir')) : null));
    expect(dirs).toEqual(['کمتر بهتر', 'بیشتر بهتر', null]);
    const deltas = games.map((g) => (one(g, 'gmk-pr-delta') ? textOf(one(g, 'gmk-pr-delta')) : null));
    expect(deltas[0]).toBe('بهبود ۱۶۰ میلی‌ثانیه');
    expect(deltas[1]).toBe('بهبود ۱۶ واحد درصد');
    expect(deltas[2]).toBeNull();
    expect(games[0].descendants().find((n) => n.tagName === 'svg')).not.toBeUndefined();
    expect(games[2].descendants().find((n) => n.tagName === 'svg')).toBeUndefined();
  });

  it('اسپارک: aria-label با قالب §۲.۴.۲ + viewBox 120×28 + نقاط راست‌به‌چپ', async () => {
    const box = boxOf();
    await renderProgressPanel(box, 'pp6');
    const svg = one(box, 'gmk-pr-game__spark') as FakeNode;
    expect(svg.getAttribute('viewBox')).toBe('0 0 120 28');
    expect(svg.getAttribute('preserveAspectRatio')).toBe('none');
    expect(svg.getAttribute('role')).toBe('img');
    expect(svg.getAttribute('aria-label')).toBe(
      `روند چراغ واکنش از ${formatJalaliNumeric(tehranYmdOfIso(D1))} تا ${formatJalaliNumeric(tehranYmdOfIso(D5))} — میانه زمان واکنش (RT): ۹۸۰ به ۸۲۰ میلی‌ثانیه؛ بهبود ۱۶۰ میلی‌ثانیه`
    );
    const line = svg.descendants().find((n) => n.tagName === 'polyline') as FakeNode;
    const xs = String(line.getAttribute('points')).split(' ').map((p) => Number(p.split(',')[0]));
    expect(xs[0]).toBeGreaterThan(xs[xs.length - 1]); /* قدیمی‌ترین راست، تازه‌ترین چپ */
    const circles = svg.descendants().filter((n) => n.tagName === 'circle');
    expect(circles.length).toBe(1);
    expect(Number(circles[0].getAttribute('cx'))).toBeLessThan(xs[0]);
  });

  it('جدول ۵ اجرای آخر: سرستون‌های دقیق، مقدار اصلی، مدت، وضعیت و ناتمام → «—»', async () => {
    const box = boxOf();
    await renderProgressPanel(box, 'pp7');
    const tables = all(box, 'gmk-pr-game__table');
    expect(tables.length).toBe(3);
    const heads = tables.map((t) => t.descendants().filter((n) => n.tagName === 'th').map((n) => textOf(n)));
    for (const h of heads) expect(h).toEqual(['تاریخ', 'مقدار اصلی', 'مدت', 'وضعیت']);
    expect(tables[0].getAttribute('aria-label')).toBe('چراغ واکنش — اجراهای اخیر');
    const firstRows = tables[0].descendants().filter((n) => n.tagName === 'tr');
    const firstBody = firstRows[1];
    const cells = firstBody.children.map((c) => textOf(c));
    expect(cells[0]).toBe(formatJalaliNumeric(tehranYmdOfIso(D5)));
    expect(cells[1]).toBe('۸۲۰ میلی‌ثانیه');
    expect(cells[2]).toBe('۲ دقیقه');
    expect(cells[3]).toBe('کامل');
    const badges = tables[0].descendants().filter((n) => n.className.includes('badge'));
    const badgeTexts = badges.map((n) => textOf(n));
    expect(badgeTexts).toContain('کامل');
    expect(badgeTexts).toContain('ناتمام');
    expect(badges.some((n) => n.className.includes('badge--success'))).toBe(true);
    expect(badges.some((n) => n.className.includes('badge--warning'))).toBe(true);
    /* ردیف ناتمام مقدار «—» و مدت کف یک دقیقه دارد */
    const abCells = firstRows.filter((r) => textOf(r).includes('ناتمام'))[0].children.map((c) => textOf(c));
    expect(abCells[1]).toBe('—');
    expect(abCells[2]).toBe('۱ دقیقه');
    expect(abCells[3]).toBe('ناتمام');
    /* جدول بازی بدون نقشه سنجه: مقدار همیشه «—» و فقط یک ردیف */
    const legacyRows = tables[2].descendants().filter((n) => n.tagName === 'tr');
    expect(legacyRows.length).toBe(2);
    expect(textOf(legacyRows[1].children[1])).toBe('—');
  });

  it('تمرین باشگاه (sd) با score_raw سطح ردیف: اسپارک، مقدار اصلی و خط قدم بعدی', async () => {
    stub.progress = {
      ...PROGRESS,
      totals: { runs: 6, completed: 4, abandoned: 2, minutes_total: 20, runs_per_week_avg: 0.5, last_run_at: '2025-09-12T10:30:00.000Z' },
      games: [
        { slug: 'sd-digits-fa', runs: 4, completed: 4, abandoned: 0, last_played_at: D5, gap_days: 1,
          primary: { key: 'score_raw', value_last: 1200, value_best: 1200, direction: 'higher' },
          series: [
            { at: D1, duration_ms: 240000, end_state: 'completed', score_raw: 1000, level_index: 0, metrics: {} },
            { at: D3, duration_ms: 240000, end_state: 'completed', score_raw: 1100, level_index: 0, metrics: {} },
            { at: D4, duration_ms: 240000, end_state: 'completed', score_raw: 1150, level_index: 0, metrics: {} },
            { at: D5, duration_ms: 240000, end_state: 'completed', score_raw: 1200, level_index: 0, metrics: {} }
          ] },
        { slug: 'alertness-fa', runs: 2, completed: 2, abandoned: 0, last_played_at: D4, gap_days: 2,
          primary: { key: 'srt_median_ms', value_last: 900, value_best: 900, direction: 'lower' },
          series: [
            { at: D1, duration_ms: 240000, end_state: 'completed', score_raw: null, level_index: 0, metrics: { srt_median_ms: 900 } },
            { at: D3, duration_ms: 240000, end_state: 'completed', score_raw: null, level_index: 0, metrics: { srt_median_ms: 900 } }
          ] },
        { slug: '2048-fa', runs: 1, completed: 0, abandoned: 1, last_played_at: null, gap_days: null,
          primary: null,
          series: [{ at: '2025-06-01T10:00:00Z', duration_ms: 300000, end_state: 'abandoned', score_raw: null, level_index: null, metrics: {} }] }
      ],
      flags: []
    };
    const box = boxOf();
    await renderProgressPanel(box, 'pp-sd1');
    const games = all(box, 'gmk-pr-game');
    expect(games.length).toBe(3);
    /* sd: اسپارک و جدول از score_raw سطح ردیف تغذیه می‌شود — مقدار خام دیگر «—» نیست */
    expect(games[0].descendants().find((n) => n.tagName === 'svg')).not.toBeUndefined();
    const sdTable = one(games[0], 'gmk-pr-game__table') as FakeNode;
    const sdFirstRow = sdTable.descendants().filter((n) => n.tagName === 'tr')[1];
    expect(textOf(sdFirstRow.children[1])).toBe('امتیاز ۱۲۰۰');
    const nexts = all(box, 'gmk-pr-game__next').map((n) => textOf(n));
    expect(nexts.length).toBe(3);
    expect(nexts[0]).toBe('قدم بعدی: ادامه همین ریتم تمرین');
    expect(nexts[1]).toBe('قدم بعدی: تمرین در همین سطح با پله آسان‌تر برای شروع');
    expect(nexts[2]).toBe('قدم بعدی: نخستین اجرا — خط پایه خودش ساخته می‌شود');
  });

  it('بلوک ۵ — قاب «پیشنهاد برای جلسه بعد» داخل پنل با دکمه draft', async () => {
    const box = boxOf();
    await renderProgressPanel(box, 'pp8');
    const rec = one(box, 'gmk-pr__rec') as FakeNode;
    expect(rec.getAttribute('data-slot')).toBe('recommender');
    expect(textOf(rec)).toContain('پیشنهاد برای جلسه بعد');
    expect(textOf(rec)).toContain('گرم‌کردن');
    expect(textOf(rec)).toContain('هدف پرونده: توجه انتخابی');
    expect(textOf(one(rec, 'gmk-pr-rec__disclaimer'))).toBe('پیشنهاد سامانه است؛ انتخاب نهایی با درمانگر.');
    clickAll(rec, 'gmk-pr-rec__add');
    await tick();
    const draft = JSON.parse(draftRaw() as string) as Array<Record<string, string>>;
    expect(draft.map((d) => d.slot)).toEqual(['warmup', 'main', 'closing']);
    expect((globalThis as any).location.hash).toBe('#/games?session=1');
  });

  it('شکست endpoint توصیه → جمله خطای §۵ و بقیه پنل سالم', async () => {
    stub.failRecs = true;
    const box = boxOf();
    await renderProgressPanel(box, 'pp9');
    const rec = one(box, 'gmk-pr__rec') as FakeNode;
    expect(textOf(rec)).toBe('پیشنهاد برای جلسه بعد این بار در دسترس نیست.');
    expect(one(box, 'gmk-pr__dose')).not.toBeNull();
    expect(all(box, 'gmk-pr-game').length).toBe(3);
  });

  it('خطای endpoint پیشرفت → errorState با تلاش مجدد؛ پنل جایگزین می‌شود', async () => {
    stub.failProgress = true;
    const box = boxOf();
    await renderProgressPanel(box, 'pp10');
    expect(one(box, 'gmk-pr')).toBeNull();
    expect(all(box, 'state-block').length).toBe(1);
    expect(textAll(box)).toContain('تلاش مجدد');
  });

  it('حالت خالی: فقط جمله خالی؛ بدون پرچم/کارت/چاپ؛ قاب توصیه‌گر باقی است', async () => {
    stub.progress = EMPTY_PROGRESS;
    stub.recs = ZERO_RECS;
    const box = boxOf();
    await renderProgressPanel(box, 'pp11');
    const lines = all(box, 'gmk-pr__trend-line').map((n) => textOf(n));
    expect(lines).toEqual(['هنوز نتیجه‌ای ثبت نشده است؛ اولین جلسه را از «حالت جلسه» اجرا کنید.']);
    expect(all(box, 'gmk-pr-flag').length).toBe(0);
    expect(all(box, 'gmk-pr-game').length).toBe(0);
    expect(all(box, 'gmk-pr__dose').length).toBe(0);
    expect(one(box, 'gmk-pr__print')).toBeNull();
    expect(one(box, 'gmk-fact')).toBeNull();
    const rec = one(box, 'gmk-pr__rec') as FakeNode;
    expect(rec).not.toBeNull();
    /* قاب توصیه‌گر با دستور باندی پر می‌ماند (§۴ موج) — بدون خط دوز و پرچم */
    expect(textOf(rec)).toContain('پیشنهاد برای جلسه بعد');
    expect(textOf(rec)).toContain('بر پایه باند سنی');
  });

  it('چاپ: #print-root با print-doc؛ دکمه‌ها در کلون نیستند؛ پس از afterprint پاک می‌شود', async () => {
    const box = boxOf();
    await renderProgressPanel(box, 'pp12');
    const printBtn = one(box, 'gmk-pr__print') as FakeNode;
    printBtn.click();
    expect(windowPrint).toHaveBeenCalledTimes(1);
    const root = documentStub.getElementById('print-root') as FakeNode;
    expect(root).not.toBeNull();
    const doc = one(root, 'print-doc') as FakeNode;
    expect(doc).not.toBeNull();
    expect(one(root, 'print-doc__title') ? textOf(one(root, 'print-doc__title') as FakeNode) : '').toBe('گزارش پیشرفت');
    const headText = textOf(one(root, 'print-doc__head') as FakeNode);
    expect(headText).toContain('بازه ۱۲ هفته اخیر');
    expect(root.querySelectorAll('.gmk-pr__print').length).toBe(0);
    expect(root.querySelectorAll('.gmk-pr-rec__add').length).toBe(0);
    expect((documentStub.body as FakeNode).classList.contains('gmk-pr-print')).toBe(true);
    expect((documentStub.body as FakeNode).classList.contains('printing-doc')).toBe(true);
    for (const fn of windowListeners.afterprint ?? []) fn();
    expect(root.children.length).toBe(0);
    expect((documentStub.body as FakeNode).classList.contains('gmk-pr-print')).toBe(false);
    expect((documentStub.body as FakeNode).classList.contains('printing-doc')).toBe(false);
  });
});

/* ---------- رفتاری: قاب renderRecBlock به‌تنهایی ---------- */

describe('renderRecBlock — قرارداد §۵ سند طراحی', () => {
  it('session_recipe خالی → قاب کاملاً حذف (بدون سربرگ خالی)', () => {
    const slot = boxOf();
    renderRecBlock(slot, { session_recipe: [], disclaimer_fa: '' }, {});
    expect(slot.children.length).toBe(0);
  });

  it('سربرگ با آیکن target، لیست با برچسب اسلات کوتاه و دکمه افزودن', () => {
    const slot = boxOf();
    renderRecBlock(slot, { session_recipe: RECS.session_recipe, disclaimer_fa: RECS.disclaimer_fa }, {
      gameTitleOf: (s: string) => s
    });
    expect(textOf(one(slot, 'gmk-pr-rec__head') as FakeNode)).toContain('پیشنهاد برای جلسه بعد');
    const slots = all(slot, 'gmk-pr-rec__slot').map((n) => textOf(n));
    expect(slots).toEqual(['خاتمه', 'گرم‌کردن', 'اصلی']);
    expect(textOf(one(slot, 'gmk-pr-rec__disclaimer') as FakeNode)).toBe('پیشنهاد سامانه است؛ انتخاب نهایی با درمانگر.');
    clickAll(slot, 'gmk-pr-rec__add');
    expect((globalThis as any).location.hash).toBe('#/games?session=1');
  });
});

/* ---------- پین ساختاری جایگیری در renderSessionsSegment (frugal — گیت ratchet) ---------- */

const ROOT = join(__dirname, '../..');
const profileSrc = readFileSync(join(ROOT, 'public/assets/js/views/student-profile.js'), 'utf8');

describe('جایگیری سه کارت تحلیلی و انگیزشی در renderSessionsSegment (سند الف-۱ و §۱.۱)', () => {
  it('ترتیب فرزندان کارت «بازی‌های تعاملی»: arcadeBox → recBox → progressBox → effortBox → جداکننده «تمرین‌های درمانی سابقه» (تفکیک دو فلو — موج ۱.۲۷.۱۵۱)', () => {
    expect(profileSrc).toMatch(/arcadeBox,\s*\n\s*recBox,\s*\n\s*progressBox,\s*\n\s*effortBox,\s*\n\s*el\('div', \{ class: 'rx-games-sep' \}, icon\('gamepad', 15\), 'تمرین‌های درمانی سابقه این پرونده'\)/);
  });

  it('مونتاژ با ایمپورت پویا: renderRecommendationCard + renderProgressPanel + renderEffortCard با childName', () => {
    expect(profileSrc).toMatch(/import\('\.\.\/progress-panel\.js'\)[\s\S]*renderRecommendationCard\(recBox, student\.id\);[\s\S]*renderProgressPanel\(progressBox, student\.id, \{ childName: `\$\{student\.firstName\} \$\{student\.lastName\}`\.trim\(\) \}\);[\s\S]*renderEffortCard\(effortBox, student\.id, \{ childName: `\$\{student\.firstName\} \$\{student\.lastName\}`\.trim\(\) \}\);/);
  });

  it('پین منبع سیم‌کشی کارت تلاش: progress-panel.js کارت سوم پروفایل را از child-motivation.js بازصادره می‌کند — و child-motivation.js هیچ ایمپورتی از progress-panel ندارد (یال یک‌سویه، بدون چرخه ایمپورت)', () => {
    const panelSrc = readFileSync(join(ROOT, 'public/assets/js/progress-panel.js'), 'utf8');
    expect(panelSrc).toContain("export { renderEffortCard } from './child-motivation.js';");
    const motSrc = readFileSync(join(ROOT, 'public/assets/js/child-motivation.js'), 'utf8');
    expect(motSrc).not.toMatch(/(?:from\s*['"]|import\s*\(\s*['"])[^'"]*progress-panel\.js['"]/);
  });
});
