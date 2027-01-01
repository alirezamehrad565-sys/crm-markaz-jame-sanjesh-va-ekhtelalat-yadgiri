import { describe, it, expect, beforeAll, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const read = (p: string) => readFileSync(join(process.cwd(), p), 'utf8');

/* ---------- مینی‌DOM سبک برای آزمون رفتاری charts (بدون jsdom — همان محیط مخزن) ---------- */

class FakeNode {
  nodeType = 1;
  tagName: string;
  attrs: Record<string, string> = {};
  children: FakeNode[] = [];
  className = '';
  style: Record<string, string> = {};
  parentNode: FakeNode | null = null;
  constructor(tag: string) { this.tagName = tag; }
  setAttribute(k: string, v: string) { this.attrs[k] = v; }
  removeAttribute(k: string) { delete this.attrs[k]; }
  appendChild(n: FakeNode) { n.parentNode = this; this.children.push(n); return n; }
  get classList() {
    const self = this;
    return {
      add: (...cs: string[]) => { const s = new Set(self.className.split(/\s+/).filter(Boolean)); cs.forEach((c) => s.add(c)); self.className = [...s].join(' '); },
      remove: (...cs: string[]) => { const s = new Set(self.className.split(/\s+/).filter(Boolean)); cs.forEach((c) => s.delete(c)); self.className = [...s].join(' '); },
      contains: (c: string) => self.className.split(/\s+/).includes(c)
    };
  }
}

describe('v1.۳۰.۲۸ — درست‌شدن دکمهٔ چاپ گزارش', () => {
  const css = read('public/assets/css/views.css');
  const chartsSrc = read('public/assets/js/charts.js');
  const reports = read('public/assets/js/views/reports.js');
  const snapshot = read('public/assets/js/report-snapshot.js');

  it('گیت پنهان‌سازی چاپ سند فقط با body.printing-doc — قاعدهٔ بی‌شرط قدیمی که کل صفحه را سفید می‌کرد حذف شده', () => {
    expect(css).toContain('body.printing-doc > *:not(#print-root) { display: none !important; }');
    expect(css).toContain('body.printing-doc #print-root { display: block; }');
    expect(css).not.toContain('body > *:not(#print-root) { display: none !important; }');
  });

  it('چارت deferred: رجیستری pending + شنود beforeprint + خروجی flushDeferredCharts', () => {
    expect(chartsSrc).toContain('export function flushDeferredCharts()');
    expect(chartsSrc).toContain("window.addEventListener('beforeprint', flushDeferredCharts)");
    expect(chartsSrc).toContain('pendingPrintFlush.delete(flush)');
  });

  it('دکمهٔ «چاپ گزارش» آمار دوره: اول flush نمودارهای زیر فولد، بعد window.print', () => {
    expect(reports).toContain('flushDeferredCharts(); window.print()');
    expect(reports).toContain("class: 'tabs print-hide'");
    expect(reports).toContain("class: 'tl-filters print-hide'");
  });

  it('سازنده‌های #print-root پرچم printing-doc را می‌گذارند و پس از چاپ برمی‌دارند', () => {
    expect(snapshot).toContain("document.body.classList.add('printing-doc')");
    expect(snapshot).toContain("document.body.classList.remove('printing-doc')");
    const panel = read('public/assets/js/progress-panel.js');
    expect(panel).toContain("classList.add('gmk-pr-print', 'printing-doc')");
    expect(panel).toContain("classList.remove('gmk-pr-print', 'printing-doc')");
  });
});

/* ---------- رفتاری: نمودارِ نرسیده‌به‌دید با flushDeferredCharts رندر می‌شود ---------- */

describe('رفتاری: deferredChart و flush پیش از چاپ', () => {
  let listeners: Record<string, Array<(e?: unknown) => void>>;
  const built: FakeNode[] = [];

  beforeAll(() => {
    listeners = {};
    class FakeIO {
      observe() {}
      disconnect() {}
      unobserve() {}
    }
    (globalThis as any).document = {
      createElement: (tag: string) => new FakeNode(tag)
    };
    (globalThis as any).window = {
      addEventListener: (type: string, fn: (e?: unknown) => void) => { (listeners[type] ??= []).push(fn); },
      removeEventListener: () => {},
      print: () => {}
    };
    (globalThis as any).IntersectionObserver = FakeIO;
  });

  it('wrap تا پیش از flush اسکلت است؛ flushDeferredCharts می‌سازد و از رجیستری خارج می‌کند', async () => {
    // @ts-ignore — ماژول کلاینت JS بدون تعریف تایپ (همهٔ آزمون‌های front همین الگو را دارند)
    const { deferredChart, flushDeferredCharts } = await import('../../public/assets/js/charts.js') as any;
    const wrap = deferredChart(() => { const n = new FakeNode('svg'); built.push(n); return n; }, { reserveH: 170 }) as unknown as FakeNode;
    expect(wrap.classList.contains('chart--deferred')).toBe(true);
    expect(wrap.children.length).toBe(0);
    /* شنود beforeprint یک‌بار ثبت شده */
    expect((listeners['beforeprint'] ?? []).length).toBe(1);
    flushDeferredCharts();
    expect(wrap.classList.contains('chart--deferred')).toBe(false);
    expect(wrap.children.length).toBe(1);
    /* flush دوم کاری نمی‌کند — نمودار از رجیستری خارج شده */
    flushDeferredCharts();
    expect(built.length).toBe(1);
    vi.unstubAllGlobals?.();
  });
});
