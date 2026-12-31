import { describe, it, expect, beforeAll } from 'vitest';

import {
  renderFamilyGroup,
  familyGroupsOf,
  FAMILY_SUMMARY_FA
  // @ts-ignore
} from '../../public/assets/js/profile/insights-cards.js';
import { TARGET_FAMILIES } from '../domain/clinical-engine/targets';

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
  addEventListener(type: string, fn: (e?: unknown) => void) { this.listeners[type] = [...(this.listeners[type] ?? []), fn]; }
  get textContent(): string {
    return this.children.map((c) => (c instanceof FakeText ? c.textContent : c.textContent)).join(' ');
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

beforeAll(() => {
  (globalThis as any).Node = FakeNode;
  (globalThis as any).document = documentStub;
  (globalThis as any).window = { matchMedia: () => ({ matches: false, addEventListener: () => {}, removeEventListener: () => {} }) };
  (globalThis as any).location = { hash: '' };
});

function countOf(haystack: string, needle: string): number {
  return haystack.split(needle).length - 1;
}

function hypOf(targetKey: string, targetTitle: string, familyFa: string | null, familyOrder: number | null) {
  return {
    targetKey,
    targetTitle,
    confidence: 'متوسط',
    evidenceFa: [`شواهد ${targetKey}`],
    missingFa: [],
    ...(familyFa ? { familyFa } : {}),
    ...(familyOrder != null ? { familyOrder } : {})
  };
}

const FAM_SLD = 'اختلالات یادگیری اختصاصی';
const FAM_NEURO = 'اختلالات عصبی-رشدی';
const FAM_EMOTIONAL = 'احساسی-رفتاری';

const GROUPED_PAYLOAD = [
  hypOf('anxiety', 'فرضیهٔ اضطراب', FAM_EMOTIONAL, 4),
  hypOf('dyslexia', 'فرضیهٔ خواندن', FAM_SLD, 1),
  hypOf('adhd', 'فرضیهٔ کم‌توجهی', FAM_NEURO, 2)
];

describe('خانواده‌بندی فرضیه‌ها — مدل گروه‌ها', () => {
  it('گروه‌ها با ترتیب خانواده (familyOrder) مرتب می‌شوند — ورودی بینهم', () => {
    const groups = familyGroupsOf(GROUPED_PAYLOAD)!;
    expect(groups.map((g: any) => g.familyFa)).toEqual([FAM_SLD, FAM_NEURO, FAM_EMOTIONAL]);
    expect(groups.map((g: any) => g.order)).toEqual([1, 2, 4]);
    expect(groups[0].items.map((h: any) => h.targetKey)).toEqual(['dyslexia']);
    expect(groups[2].items.map((h: any) => h.targetKey)).toEqual(['anxiety']);
  });

  it('خلاصهٔ خانواده از جدول ماژول می‌آید', () => {
    const groups = familyGroupsOf(GROUPED_PAYLOAD)!;
    for (const g of groups) {
      expect(g.summaryFa, g.familyFa).toBe(FAMILY_SUMMARY_FA[g.familyFa]);
      expect((g.summaryFa ?? '').length).toBeGreaterThan(20);
    }
  });

  it('پایلود قدیمی بدون familyFa — گروهی ساخته نمی‌شود', () => {
    expect(familyGroupsOf([hypOf('a', 'فرضیهٔ یک', null, null), hypOf('b', 'فرضیهٔ دو', null, null)])).toBeNull();
    expect(familyGroupsOf([])).toBeNull();
    expect(familyGroupsOf(null)).toBeNull();
  });
});

describe('renderFamilyGroup — رندر خانواده‌بندی‌شده', () => {
  it('تیتر خانواده‌ها به ترتیب ۱ تا ۶ می‌آید و هر فرضیه دقیقاً یک‌بار رندر می‌شود', () => {
    const box = new FakeNode('div');
    renderFamilyGroup(GROUPED_PAYLOAD, box);
    expect(box.children).toHaveLength(3);
    const famNodes = box.children.filter((c: any) => c.classListText === 'clx-fam');
    expect(famNodes).toHaveLength(3);
    const text = box.textContent;
    const pos = [FAM_SLD, FAM_NEURO, FAM_EMOTIONAL].map((f) => text.indexOf(f));
    expect(pos.every((p) => p >= 0)).toBe(true);
    expect(pos[0]).toBeLessThan(pos[1]);
    expect(pos[1]).toBeLessThan(pos[2]);
    for (const t of ['فرضیهٔ اضطراب', 'فرضیهٔ خواندن', 'فرضیهٔ کم‌توجهی']) {
      expect(countOf(text, t), t).toBe(1);
    }
    expect(countOf(text, FAM_SLD)).toBe(1);
    expect(text).toContain(FAMILY_SUMMARY_FA[FAM_SLD].slice(0, 25));
    expect(text).toContain('شواهد dyslexia');
  });

  it('کارت آمادهٔ فراخواننده (node) بدون بازسازی زیر تیتر خانواده می‌نشیند', () => {
    const prebuilt = new FakeNode('article');
    prebuilt.setAttribute('data-mark', 'ready-card');
    const box = new FakeNode('div');
    renderFamilyGroup([{ ...hypOf('odd', 'فرضیهٔ مقابله‌گری', FAM_NEURO, 2), node: prebuilt }], box);
    const famNode = box.children.find((c: any) => c.classListText === 'clx-fam');
    expect(famNode).toBeDefined();
    const hypList = famNode.children.find((c: any) => c.classListText.includes('clx-hyps'));
    expect(hypList).toBeDefined();
    expect(hypList.children[0].attrs['data-mark']).toBe('ready-card');
    expect(box.textContent).not.toContain('متوسط');
  });

  it('پایلود قدیمی بدون familyFa — همان فهرست تکی clx-hyps بدون تیتر خانواده', () => {
    const legacy = [hypOf('a', 'فرضیهٔ یک', null, null), hypOf('b', 'فرضیهٔ دو', null, null), hypOf('c', 'فرضیهٔ سه', null, null)];
    const box = new FakeNode('div');
    renderFamilyGroup(legacy, box);
    expect(box.children).toHaveLength(1);
    expect(box.children[0].classListText).toContain('clx-hyps');
    expect(box.children[0].children).toHaveLength(3);
    const famNodes = box.descendants().filter((n: any) => n.classListText.includes('clx-fam'));
    expect(famNodes).toHaveLength(0);
    const text = box.textContent;
    for (const f of [FAM_SLD, FAM_NEURO, FAM_EMOTIONAL]) expect(text).not.toContain(f);
    const order = ['فرضیهٔ یک', 'فرضیهٔ دو', 'فرضیهٔ سه'].map((t) => text.indexOf(t));
    expect(order[0]).toBeLessThan(order[1]);
    expect(order[1]).toBeLessThan(order[2]);
    for (const t of ['فرضیهٔ یک', 'فرضیهٔ دو', 'فرضیهٔ سه']) expect(countOf(text, t)).toBe(1);
  });

  it('پایلود مختلط — فرضیهٔ بی‌خانواده در گروه پایانی «سایر فرضیه‌ها» می‌ماند', () => {
    const mixed = [hypOf('x', 'فرضیهٔ بی‌خانواده', null, null), hypOf('dyslexia', 'فرضیهٔ خواندن', FAM_SLD, 1)];
    const box = new FakeNode('div');
    renderFamilyGroup(mixed, box);
    expect(box.children).toHaveLength(2);
    const fams = box.children.map((c: any) => c.children[0].textContent);
    expect(fams[0]).toContain(FAM_SLD);
    expect(fams[1]).toContain('سایر فرضیه‌ها');
  });
});

describe('هم‌خوانی جدول خلاصهٔ خانواده در کلاینت با کاتالوگ', () => {
  it('شش خانواده — کلید و خلاصه دقیقاً با TARGET_FAMILIES یکی است', () => {
    expect(Object.keys(FAMILY_SUMMARY_FA)).toHaveLength(6);
    for (const f of TARGET_FAMILIES) {
      expect(FAMILY_SUMMARY_FA[f.fa], f.key).toBe(f.summaryFa);
    }
  });
});
