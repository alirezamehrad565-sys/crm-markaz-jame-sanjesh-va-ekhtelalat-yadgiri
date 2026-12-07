import { describe, it, expect, beforeAll, beforeEach, vi } from 'vitest';

// @ts-ignore
import { faNumOf, effortSummaryFa, titleResolverOf, renderEffortCard } from '../../public/assets/js/child-motivation.js';

/* ---------- فیکسچر — عین شکل ChildProgressReportPayload در src/domain/games/progress.ts ---------- */

type Any = Record<string, any>;

const D1 = '2025-07-10T09:00:00Z';
const D2 = '2025-07-17T09:00:00Z';
const D3 = '2025-08-01T09:00:00Z';

/* نقطهٔ سری — ProgressSeriesPoint: { at, duration_ms, end_state, score_raw, level_index, metrics } */
const point = (at: string, metrics: Any = {}, o: Any = {}) => ({
  at,
  duration_ms: o.duration_ms ?? 180000,
  end_state: o.end_state ?? 'completed',
  score_raw: o.score_raw ?? null,
  level_index: o.level_index ?? null,
  metrics
});

/* ورودی بازی — ProgressGameEntry: { slug, runs, completed, abandoned, last_played_at, gap_days, series, primary } */
const game = (slug: string, runs: number, series: any[], primary: Any | null, lastPlayed: string | null = null) => ({
  slug,
  runs,
  completed: series.filter((p) => p.end_state === 'completed').length,
  abandoned: series.filter((p) => p.end_state === 'abandoned').length,
  last_played_at: lastPlayed,
  gap_days: null,
  series,
  primary
});

/* کل گزارش — ProgressTotals + child_id/generated_at (service)؛ flags و weeks و minutes قابل تنظیم */
const report = (runs: number, games: any[], o: Any = {}) => ({
  child_id: 'ch1',
  generated_at: '2025-10-04T08:00:00.000Z',
  weeks: o.weeks ?? 12,
  totals: {
    runs,
    completed: runs,
    abandoned: 0,
    abandoned_rate_pct: 0,
    minutes_total: o.minutes ?? 30,
    first_run_at: null,
    last_run_at: null,
    gap_days_since_last: null,
    runs_per_week_avg: 1
  },
  by_domain: [],
  games,
  flags: o.flags ?? [],
  version: '19.0.0'
});

const LOWER = { key: 'srt_median_ms', value_last: 820, value_best: 820, direction: 'lower' };
const HIGHER = { key: 'nb_accuracy', value_last: 0.78, value_best: 0.78, direction: 'higher' };
const BOUNDARY = 'این کارنامه برای انگیزه است؛ گزارش بالینی با درمانگر است.';
const IMPROVED = '؛ روندش رو به بهبود است';

describe('faNumOf — ارقام فارسی جای ارقام لاتین', () => {
  it('عدد صحیح، رشتهٔ رقم‌دار، اعشار و ورودی تهی', () => {
    expect(faNumOf(0)).toBe('۰');
    expect(faNumOf(12)).toBe('۱۲');
    expect(faNumOf(42)).toBe('۴۲');
    expect(faNumOf(100)).toBe('۱۰۰');
    expect(faNumOf('7')).toBe('۷');
    expect(faNumOf(1.5)).toBe('۱.۵');
    expect(faNumOf(null)).toBe('۰');
    expect(faNumOf(undefined)).toBe('۰');
  });
});

describe('effortSummaryFa — حالت بی‌سابقه', () => {
  it('اجرای صفر: تک‌جملهٔ خوش‌آمد، بدون خط مرزی، بی‌اعتنا به پرچم‌ها', () => {
    const r = report(0, [], { flags: [{ kind: 'no_history', message_fa: 'هنوز نتیجه‌ای برای این پرونده ثبت نشده است' }] });
    const out = effortSummaryFa(r);
    expect(out.hasData).toBe(false);
    expect(out.lines).toEqual(['هنوز تمرینی ثبت نشده است؛ اولین جلسه در راه است.']);
    expect(out.lines.join(' ')).not.toContain('این کارنامه برای انگیزه است');
    expect(out.lines.join(' ')).not.toContain('نتیجه‌ای برای این پرونده');
  });

  it('گزارش تهی و گزارش ناقص هم بی‌خطر عبور می‌کنند', () => {
    for (const r of [null, undefined, {}, { totals: { runs: null } }]) {
      const out = effortSummaryFa(r as any);
      expect(out.hasData).toBe(false);
      expect(out.lines.length).toBe(1);
    }
  });
});

describe('effortSummaryFa — جملهٔ آغازین و تک‌بازی بدون سری', () => {
  it('خط آغازین با شمار خود گزارش و خط بازی با عنوان خام اسلاگ (بی‌پله، بی‌جملهٔ بهبود)', () => {
    const out = effortSummaryFa(report(3, [game('sd-memoria-fa', 3, [], null)]));
    expect(out.hasData).toBe(true);
    expect(out.lines[0]).toBe('در ۱۲ هفتهٔ اخیر، ۳ جلسهٔ تمرین با حدود ۳۰ دقیقه انجام شد.');
    expect(out.lines[1]).toBe('sd-memoria-fa — ۳ جلسه');
    expect(out.lines.length).toBe(3);
    expect(out.lines[2]).toBe(BOUNDARY);
  });

  it('هفته و دقیقه از خود گزارش خوانده می‌شود، نه از پیش‌فرض', () => {
    const out = effortSummaryFa(report(3, [game('sd-memoria-fa', 3, [], null)], { weeks: 8, minutes: 45 }));
    expect(out.lines[0]).toBe('در ۸ هفتهٔ اخیر، ۳ جلسهٔ تمرین با حدود ۴۵ دقیقه انجام شد.');
  });
});

describe('effortSummaryFa — چندبازی: ترتیب بیشترین‌جلسه و سقف ۶ خط', () => {
  it('شش بازی پرجلسه نشان داده می‌شوند و بقیه در «و n تمرین دیگر» جمع می‌شوند', () => {
    const games = [
      game('game-ten', 10, [], null), game('game-nine', 9, [], null),
      game('game-eight', 8, [], null), game('game-seven', 7, [], null),
      game('game-six', 6, [], null), game('game-five', 5, [], null),
      game('game-four', 4, [], null), game('game-three', 3, [], null)
    ];
    const out = effortSummaryFa(report(52, games));
    expect(out.hasData).toBe(true);
    expect(out.lines.length).toBe(9);
    expect(out.lines[1]).toBe('game-ten — ۱۰ جلسه');
    expect(out.lines[6]).toBe('game-five — ۵ جلسه');
    expect(out.lines[7]).toBe('و ۲ تمرین دیگر');
    expect(out.lines[8]).toBe(BOUNDARY);
    expect(out.lines.join(' ')).not.toContain('game-four');
    expect(out.lines.join(' ')).not.toContain('game-three');
  });
});

describe('effortSummaryFa — جملهٔ بهبود خودبا-خود', () => {
  it('جهت lower: آخرین اجرای کودک کمتر از اولین اجرای خودش → جملهٔ بهبود', () => {
    const g = game('alertness-fa', 2, [
      point(D1, { srt_median_ms: 900 }),
      point(D2, { srt_median_ms: 820 })
    ], { ...LOWER, value_last: 820, value_best: 820 });
    expect(effortSummaryFa(report(2, [g])).lines[1]).toBe(`alertness-fa — ۲ جلسه${IMPROVED}`);
  });

  it('جهت lower: آخرین اجرا بیشتر از اولین → هیچ جمله‌ای نمی‌آید؛ کارت هرگز واژهٔ افت نمی‌گوید', () => {
    const g = game('alertness-fa', 2, [
      point(D1, { srt_median_ms: 820 }),
      point(D2, { srt_median_ms: 900 })
    ], { ...LOWER, value_last: 900, value_best: 820 });
    expect(effortSummaryFa(report(2, [g])).lines[1]).toBe('alertness-fa — ۲ جلسه');
  });

  it('جهت higher: آخرین اجرا بیشتر از اولین → جملهٔ بهبود', () => {
    const g = game('spatial-nback-fa', 3, [
      point(D1, { nb_accuracy: 0.62 }),
      point(D2, { nb_accuracy: 0.7 }),
      point(D3, { nb_accuracy: 0.78 })
    ], { ...HIGHER, value_last: 0.78, value_best: 0.78 });
    expect(effortSummaryFa(report(3, [g])).lines[1]).toBe(`spatial-nback-fa — ۳ جلسه${IMPROVED}`);
  });

  it('جهت higher: برابری آخرین و اولین → بی‌جمله؛ رکورد میانی (value_best بهتر از اولین) هم بی‌جمله است — قضاوت فقط «آخرین نسبت به اولینِ خودش»', () => {
    const g = game('spatial-nback-fa', 3, [
      point(D1, { nb_accuracy: 0.6 }),
      point(D2, { nb_accuracy: 0.8 }),
      point(D3, { nb_accuracy: 0.55 })
    ], { ...HIGHER, value_last: 0.55, value_best: 0.8 });
    expect(effortSummaryFa(report(3, [g])).lines[1]).toBe('spatial-nback-fa — ۳ جلسه');
  });

  it('کمتر از دو اجرای کاملِ صاحب‌مقدار → بی‌جمله؛ اجرای ناتمام در مقایسه نمی‌آید', () => {
    const g = game('alertness-fa', 2, [
      point(D1, { srt_median_ms: 900 }, { end_state: 'abandoned' }),
      point(D2, { srt_median_ms: 820 })
    ], { ...LOWER, value_last: 820, value_best: 820 });
    expect(effortSummaryFa(report(2, [g])).lines[1]).toBe('alertness-fa — ۲ جلسه');
  });
});

describe('effortSummaryFa — پلهٔ فعلی بازی', () => {
  it('آخرین نقطهٔ سری با level_index → پسوند « (پلهٔ n)»', () => {
    const g = game('sd-digits-fa', 2, [
      point(D1, {}, { level_index: 2 }),
      point(D2, {}, { level_index: 4 })
    ], null);
    expect(effortSummaryFa(report(2, [g])).lines[1]).toBe('sd-digits-fa — ۲ جلسه (پلهٔ ۴)');
  });

  it('پله فقط از آخرین نقطه خوانده می‌شود؛ پلهٔ پیشین پنهان می‌ماند و پلهٔ صفر هم نشان داده می‌شود', () => {
    const g = game('sd-digits-fa', 2, [
      point(D1, {}, { level_index: 3 }),
      point(D2, {}, { level_index: null })
    ], null);
    expect(effortSummaryFa(report(2, [g])).lines[1]).toBe('sd-digits-fa — ۲ جلسه');
    const g0 = game('sd-digits-fa', 1, [point(D1, {}, { level_index: 0 })], null);
    expect(effortSummaryFa(report(1, [g0])).lines[1]).toBe('sd-digits-fa — ۱ جلسه (پلهٔ ۰)');
  });

  it('ترتیب پسوندها: پله پیش از جملهٔ بهبود می‌آید', () => {
    const g = game('alertness-fa', 2, [
      point(D1, { srt_median_ms: 900 }, { level_index: 1 }),
      point(D2, { srt_median_ms: 820 }, { level_index: 2 })
    ], { ...LOWER, value_last: 820, value_best: 820 });
    expect(effortSummaryFa(report(2, [g])).lines[1]).toBe(`alertness-fa — ۲ جلسه (پلهٔ ۲)${IMPROVED}`);
  });
});

describe('effortSummaryFa — خط مرزی و مرز لحن', () => {
  it('خط مرزی همیشه آخرین خط است وقتی داده هست', () => {
    const out = effortSummaryFa(report(5, [game('sd-digits-fa', 5, [], null)]));
    expect(out.hasData).toBe(true);
    expect(out.lines[out.lines.length - 1]).toBe(BOUNDARY);
  });

  it('بدون واژهٔ شکست/رتبه/عقب‌ماندگی و بی‌اعتنا به پرچم‌های پنل درمانگر', () => {
    const g = game('alertness-fa', 2, [point(D1, { srt_median_ms: 900 }), point(D2, { srt_median_ms: 820 })], { ...LOWER });
    const r = report(9, [g], {
      flags: [
        { kind: 'long_gap', message_fa: '۲ هفته از آخرین تمرین گذشته است' },
        { kind: 'abandoned_streak', message_fa: 'دو اجرای آخر ناتمام مانده‌اند' }
      ]
    });
    const joined = effortSummaryFa(r).lines.join(' ');
    expect(joined).not.toMatch(/عقب|رتبه|شکست|ناتمام|افت|پرچم|هشدار/);
    expect(joined).not.toContain('۲ هفته از آخرین تمرین گذشته است');
    expect(joined).not.toContain('دو اجرای آخر ناتمام مانده‌اند');
  });
});

describe('effortSummaryFa — جای‌گزینی عنوان با titleOf', () => {
  it('opts.titleOf داده‌شده جای اسلاگ خام می‌نشیند؛ بدون آن اسلاگ خام می‌آید', () => {
    const g = game('sd-memoria-fa', 5, [], null);
    const out = effortSummaryFa(report(5, [g]), {
      titleOf: (s: any) => ({ 'sd-memoria-fa': 'جفت‌یابی حافظه' }[String(s)] ?? String(s))
    });
    expect(out.lines[1]).toBe('جفت‌یابی حافظه — ۵ جلسه');
    const raw = effortSummaryFa(report(5, [g]));
    expect(raw.lines[1]).toBe('sd-memoria-fa — ۵ جلسه');
  });
});

/* ---------- فیکسچر کاتالوگ — هم‌شکل ARCADE_GAMES/LEGACY_ARCADE_TITLES صادرهٔ rehacom.js ---------- */

const CATALOG: Any = {
  LEGACY_ARCADE_TITLES: { '2048-fa': 'عددخانه (بازنشسته)' },
  ARCADE_GAMES: [
    { slug: 'alertness-fa', titleFa: 'چراغ واکنش' },
    { slug: 'spatial-nback-fa', titleFa: 'حافظهٔ مکان' },
    { slug: 'sd-memoria-fa', titleFa: 'جفت‌یابی حافظه' }
  ]
};

describe('titleResolverOf — حل‌گر خالص عنوان (همان قاعدهٔ progress-panel.js)', () => {
  it('اسلاگ شناخته‌شده → titleFa فارسی از ARCADE_GAMES فیکسچر', () => {
    const titleOf = titleResolverOf(CATALOG);
    expect(titleOf('alertness-fa')).toBe('چراغ واکنش');
    expect(titleOf('spatial-nback-fa')).toBe('حافظهٔ مکان');
    expect(titleOf('sd-memoria-fa')).toBe('جفت‌یابی حافظه');
  });

  it('اسلاگ میراث → عنوان LEGACY_ARCADE_TITLES مقدم بر ARCADE_GAMES است', () => {
    const titleOf = titleResolverOf(CATALOG);
    expect(titleOf('2048-fa')).toBe('عددخانه (بازنشسته)');
  });

  it('اسلاگ ناشناخته → خود اسلاگ خام برمی‌گردد؛ فیلد titleFa تهی در کاتالوگ هم به اسلاگ می‌ریزد', () => {
    const titleOf = titleResolverOf(CATALOG);
    expect(titleOf('unknown-game-x')).toBe('unknown-game-x');
    const sparse = titleResolverOf({ ARCADE_GAMES: [{ slug: 'bare-fa' }] } as Any);
    expect(sparse('bare-fa')).toBe('bare-fa');
  });

  it('اسلاگ تهی، فقط فاصله، و ورودی غیررشته → «—»', () => {
    const titleOf = titleResolverOf(CATALOG);
    expect(titleOf('')).toBe('—');
    expect(titleOf('   ')).toBe('—');
    expect(titleOf(null)).toBe('—');
    expect(titleOf(undefined)).toBe('—');
    expect(titleOf(42 as any)).toBe('—');
  });

  it('کاتالوگ در دسترس نیست (null یا {}) → اسلاگ شناخته‌شده هم خام می‌ماند — قاعدهٔ fallback', () => {
    expect(titleResolverOf(null)('alertness-fa')).toBe('alertness-fa');
    expect(titleResolverOf({} as Any)('spatial-nback-fa')).toBe('spatial-nback-fa');
    expect(titleResolverOf(null)('')).toBe('—');
  });

  it('اسلاگ با فاصلهٔ اضافه trim می‌شود و به عنوان فارسی می‌رسد', () => {
    const titleOf = titleResolverOf(CATALOG);
    expect(titleOf('  alertness-fa  ')).toBe('چراغ واکنش');
  });
});

describe('effortSummaryFa — خروجی titleResolverOf روی خط کارت می‌نشیند', () => {
  it('titleOf ساخته از resolver کاتالوگ: عنوان فارسی در خط بازی، اسلاگ خام نمی‌آید', () => {
    const g = game('spatial-nback-fa', 3, [
      point(D1, { nb_accuracy: 0.62 }),
      point(D2, { nb_accuracy: 0.78 })
    ], { ...HIGHER });
    const out = effortSummaryFa(report(3, [g]), { titleOf: titleResolverOf(CATALOG) });
    expect(out.lines[1]).toBe(`حافظهٔ مکان — ۳ جلسه${IMPROVED}`);
    expect(out.lines.join(' ')).not.toContain('spatial-nback-fa');
  });

  it('کاتالوگ میراث و اسلاگ ناشناخته در خط کارت: عنوان میراث فارسی، ناشناخته خودِ اسلاگ', () => {
    const games = [game('2048-fa', 4, [], null), game('mystery-fa', 2, [], null)];
    const out = effortSummaryFa(report(6, games), { titleOf: titleResolverOf(CATALOG) });
    expect(out.lines[1]).toBe('عددخانه (بازنشسته) — ۴ جلسه');
    expect(out.lines[2]).toBe('mystery-fa — ۲ جلسه');
  });
});

/* ---------- هارنس مینی‌DOM — عین front-progress-panel.test.ts (بدون jsdom؛ محیط vitest همان node است) ----------
   کلاس مرزی را رندرکننده می‌نشاند نه متن‌ساز، پس سنجهٔ آن فقط با آزمون رفتاری DOM ممکن است؛
   پین سورس همان قاعده در front-progress-panel.test.ts (مونتاژ سه‌کارت) جای دارد. */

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

const windowStub = {
  addEventListener: () => {},
  removeEventListener: () => {},
  print: vi.fn(),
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

/* واکشی بر شبه‌شبکه — گزارش در هر آزمون تنظیم می‌شود؛ شناسهٔ کودک هر آزمون یکتاست تا کش SWR
   در api.js میان دو شاخه تداخل نکند */
const stub = { report: null as any };
let fetchCalls: string[] = [];

beforeEach(() => {
  fetchCalls = [];
  (globalThis as any).fetch = async (path: string) => {
    fetchCalls.push(String(path));
    if (String(path).includes('/progress?')) return { ok: true, json: async () => stub.report };
    return { ok: true, json: async () => ({}) };
  };
  (globalThis as any).location = { hash: '' };
  body.replaceChildren();
});

/* ---------- دستیارهای پرس‌وجو — عین front-progress-panel.test.ts ---------- */
const boxOf = () => new FakeNode('div');
const all = (root: FakeNode, cls: string) => [root, ...root.descendants()].filter((n) => n instanceof FakeNode && n.className.split(/\s+/).includes(cls));
const one = (root: FakeNode, cls: string) => all(root, cls)[0] ?? null;
const textOf = (n: any): string => (n instanceof FakeText ? n.textContent : n.children.map(textOf).join(''));

/* ---------- رفتاری: renderEffortCard — قلم مرزی روی آخرین خطِ شاخهٔ داده ---------- */

describe('renderEffortCard — کلاس مرزی را رندرکننده می‌نشاند (هارنس مینی‌DOM عین front-progress-panel.test.ts)', () => {
  it('شاخهٔ داده: خط مرزی هم gmk-effort__line و هم gmk-effort__line--boundary می‌گیرد؛ خط‌های پیش از آن فقط پایه‌اند', async () => {
    stub.report = report(3, [game('sd-memoria-fa', 3, [], null)]);
    const box = boxOf();
    await renderEffortCard(box, 'ch-dom-data');
    expect(one(box, 'gmk-effort')).not.toBeNull();
    const lines = all(box, 'gmk-effort__line');
    expect(lines.length).toBe(3);
    const last = lines[lines.length - 1];
    expect(last.className).toBe('gmk-effort__line gmk-effort__line--boundary');
    expect(textOf(last)).toBe(BOUNDARY);
    for (const l of lines.slice(0, -1)) expect(l.className).toBe('gmk-effort__line');
    expect(fetchCalls.join(' ')).toContain('/api/games/children/ch-dom-data/progress?weeks=12');
  });

  it('شاخهٔ بی‌سابقه: تک‌خط خالی بدون کلاس مرزی — قلم مرزی فقط در شاخهٔ داده معنا دارد', async () => {
    stub.report = report(0, []);
    const box = boxOf();
    await renderEffortCard(box, 'ch-dom-empty');
    const lines = all(box, 'gmk-effort__line');
    expect(lines.length).toBe(1);
    expect(lines[0].className).toBe('gmk-effort__line');
    expect(lines[0].className).not.toContain('gmk-effort__line--boundary');
    expect(textOf(lines[0])).toBe('هنوز تمرینی ثبت نشده است؛ اولین جلسه در راه است.');
  });
});
