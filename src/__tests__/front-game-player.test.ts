import { describe, it, expect, beforeAll, beforeEach, afterEach, vi } from 'vitest';

const PLAYER_SPEC = ['../../public/assets/js/game-player.js'].join('');

type AnyModule = Record<string, any>;

let P: AnyModule;

/* ------------------------------------------------------------------ */
/* توابع خالص در Node (بدون DOM) — همان قرارداد پیشین                   */
/* ------------------------------------------------------------------ */

beforeAll(async () => {
  P = await import(PLAYER_SPEC);
});

describe('پخش‌کنندهٔ درون‌اپی تمرین‌ها (game-player.js) — توابع خالص در Node', () => {
  it('ایمپورت ماژول در Node بدون DOM خطا نمی‌دهد؛ توابع مرورگری با نگهبان محفوظ می‌مانند', () => {
    expect(typeof P.formatClock).toBe('function');
    expect(typeof P.arcadePlayerSrc).toBe('function');
    expect(typeof P.sdPlayerSrc).toBe('function');
    /* شاخهٔ document هرگز اجرا نشده — openGamePlayer نگهبان مرورگری پرتاب می‌کند
       و closeGamePlayer وقتی پخش‌کننده‌ای باز نیست بی‌اثر است */
    expect(() => P.openGamePlayer({ title: 'تمرین آزمایشی', src: '/arcade/alertness-fa/?embed=1&theme=dark' }))
      .toThrow('پخش‌کنندهٔ تمرین فقط در مرورگر در دسترس است');
    expect(() => P.closeGamePlayer()).not.toThrow();
  });

  it('formatClock: ساعت فارسی mm:ss با کف‌گردی و مهار ورودی نامعتبر به صفر (صادره می‌ماند؛ دیگر در کروم پخش‌کننده رندر نمی‌شود)', () => {
    expect(P.formatClock(0)).toBe('۰۰:۰۰');
    expect(P.formatClock(65)).toBe('۰۱:۰۵');
    expect(P.formatClock(3600)).toBe('۶۰:۰۰');
    /* Number.isFinite روی null/undefined/negative خطا نمی‌پرد — Math.max(0, floor) همه را صفر می‌کند */
    expect(P.formatClock(null)).toBe('۰۰:۰۰');
    expect(P.formatClock(undefined)).toBe('۰۰:۰۰');
    expect(P.formatClock(-5)).toBe('۰۰:۰۰');
    expect(P.formatClock(65.9)).toBe('۰۱:۰۵');
  });

  it('arcadePlayerSrc: قالب جاسازی‌شوندهٔ استاندارد با تم تیره و نگهبان اسلاگ ASCII/خط‌تیره', () => {
    expect(P.arcadePlayerSrc('alertness-fa')).toBe('/arcade/alertness-fa/?embed=1&theme=dark');
    expect(() => P.arcadePlayerSrc('bad slug!')).toThrow('اسلاگ نامعتبر');
    expect(() => P.arcadePlayerSrc('../x')).toThrow('اسلاگ نامعتبر');
    expect(() => P.arcadePlayerSrc('')).toThrow('اسلاگ نامعتبر');
    expect(() => P.arcadePlayerSrc(null)).toThrow('اسلاگ نامعتبر');
  });

  it('sdPlayerSrc: مسیر پل استاندارد /arcade/sd-<id>-fa و نگهبان شناسهٔ لاتین', () => {
    expect(P.sdPlayerSrc('glance')).toBe('/arcade/sd-glance-fa/?embed=1&theme=dark');
    expect(() => P.sdPlayerSrc('bad id!')).toThrow('شناسهٔ تمرین نامعتبر');
    expect(() => P.sdPlayerSrc('')).toThrow('شناسهٔ تمرین نامعتبر');
    expect(() => P.sdPlayerSrc('../x')).toThrow('شناسهٔ تمرین نامعتبر');
    expect(() => P.sdPlayerSrc(42)).toThrow('شناسهٔ تمرین نامعتبر');
  });
});

/* ------------------------------------------------------------------ */
/* رفتار مرورگری کروم آرام — DOM شبهٔ کمینه (بدون jsdom؛ محیط Node است)  */
/* ------------------------------------------------------------------ */

/* زنجیرهٔ ایمپورت ui.js در سطح ماژول به document/window دست نمی‌زند (فقط داخل توابع)؛
   پس با شیم زیر شاخهٔ مرورگرِ game-player.js در Node قابل اجراست. */

let fsCalls: any[] = [];

class FakeNode {
  tag: string;
  className = '';
  attrs = new Map<string, string>();
  children: FakeNode[] = [];
  parent: FakeNode | null = null;
  listeners = new Map<string, Array<(ev: any) => void>>();
  dataset: Record<string, string> = {};
  innerHTML = '';
  isText = false;
  private _text = '';

  constructor(tag: string) {
    this.tag = tag;
  }

  get isConnected(): boolean {
    let n: FakeNode = this;
    while (n.parent) n = n.parent;
    const doc = (globalThis as any).document;
    return Boolean(doc) && (n === doc.body || n === doc.documentElement);
  }

  get textContent(): string {
    return this._text;
  }
  set textContent(v: string) {
    this._text = String(v);
    this.children = []; /* تقریب کافی: متن ست‌شده بچه‌ها را پاک می‌کند */
  }

  get classList() {
    const self = this;
    const list = () => self.className.split(/\s+/).filter(Boolean);
    return {
      add(...tokens: string[]) {
        const s = new Set(list());
        tokens.forEach((t) => s.add(t));
        self.className = [...s].join(' ');
      },
      remove(...tokens: string[]) {
        const s = new Set(list());
        tokens.forEach((t) => s.delete(t));
        self.className = [...s].join(' ');
      },
      contains(t: string) {
        return list().includes(t);
      }
    };
  }

  appendChild(c: FakeNode): FakeNode {
    c.parent = this;
    this.children.push(c);
    return c;
  }

  remove(): void {
    if (!this.parent) return;
    const i = this.parent.children.indexOf(this);
    if (i >= 0) this.parent.children.splice(i, 1);
    this.parent = null;
  }

  setAttribute(k: string, v: any): void {
    if (k === 'class') {
      this.className = String(v);
      return;
    }
    this.attrs.set(k, String(v));
  }
  getAttribute(k: string): string | null {
    return this.attrs.has(k) ? (this.attrs.get(k) as string) : null;
  }
  removeAttribute(k: string): void {
    this.attrs.delete(k);
  }

  addEventListener(t: string, fn: (ev: any) => void): void {
    if (!this.listeners.has(t)) this.listeners.set(t, []);
    this.listeners.get(t)!.push(fn);
  }
  removeEventListener(t: string, fn: (ev: any) => void): void {
    const arr = this.listeners.get(t);
    if (!arr) return;
    const i = arr.indexOf(fn);
    if (i >= 0) arr.splice(i, 1);
  }
  dispatch(t: string, ev: any = {}): void {
    for (const fn of [...(this.listeners.get(t) ?? [])]) fn(ev);
  }

  focus(): void {
    (globalThis as any).document.activeElement = this;
  }

  replaceChildren(): void {
    this.children = [];
  }

  /* استاب تمام‌صفحه — game-player.js نتیجه را با catch بی‌صدا می‌پذیرد */
  requestFullscreen(): Promise<void> {
    fsCalls.push(this);
    (globalThis as any).document.fullscreenElement = this;
    return Promise.resolve();
  }
}

function makeFakeDoc(): any {
  const body = new FakeNode('body');
  const documentElement = new FakeNode('html');
  const listeners = new Map<string, Array<(ev: any) => void>>();
  const doc: any = {
    body,
    documentElement,
    listeners,
    activeElement: null,
    fullscreenElement: null,
    exitFullscreenCalls: 0,
    createElement(tag: string) {
      return new FakeNode(tag);
    },
    createTextNode(txt: string) {
      const n = new FakeNode('#text');
      n.isText = true;
      n.textContent = txt;
      return n;
    },
    addEventListener(t: string, fn: (ev: any) => void) {
      if (!listeners.has(t)) listeners.set(t, []);
      listeners.get(t)!.push(fn);
    },
    removeEventListener(t: string, fn: (ev: any) => void) {
      const arr = listeners.get(t);
      if (!arr) return;
      const i = arr.indexOf(fn);
      if (i >= 0) arr.splice(i, 1);
    },
    dispatch(t: string, ev: any = {}) {
      for (const fn of [...(listeners.get(t) ?? [])]) fn(ev);
    },
    exitFullscreen() {
      doc.exitFullscreenCalls += 1;
      doc.fullscreenElement = null;
      return Promise.resolve();
    }
  };
  return doc;
}

/* جست‌وجوی عمقی با کلاس */
function q(node: FakeNode, cls: string): FakeNode | null {
  for (const c of node.children) {
    if (typeof c.className === 'string' && c.className.split(/\s+/).includes(cls)) return c;
    const r = q(c, cls);
    if (r) return r;
  }
  return null;
}
/* وجود عنصری با نقش ARIA مشخص */
function hasRole(node: FakeNode, role: string): boolean {
  if (node.getAttribute('role') === role) return true;
  return node.children.some((c) => hasRole(c, role));
}

describe('کروم آرام پخش‌کننده — رفتار مرورگری با DOM شبه', () => {
  let doc: any;
  let PD: AnyModule; /* نمونهٔ تازهٔ ماژول با document تعریف‌شده (کوئری کش‌شکن) */

  /* ریشهٔ پخش‌کنندهٔ باز — با فیلتر کلاس تا عناصر دیگر body گیج‌کننده نشوند */
  function rootEl(): FakeNode {
    const roots = (doc.body.children as FakeNode[]).filter((c: FakeNode) => c.className === 'gplayer');
    expect(roots).toHaveLength(1);
    return roots[0];
  }

  beforeAll(async () => {
    (globalThis as any).Node = FakeNode; /* قرارداد ui.js: child instanceof Node */
    doc = makeFakeDoc();
    (globalThis as any).document = doc;
    PD = await import(PLAYER_SPEC + '?dom=1');
  });

  beforeEach(() => {
    fsCalls = [];
    doc.exitFullscreenCalls = 0;
    doc.fullscreenElement = null;
    doc.body.children = [];
    doc.documentElement.className = '';
    doc.activeElement = null;
    doc.listeners.clear();
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'Date'] });
  });

  afterEach(() => {
    PD.closeGamePlayer();
    vi.useRealTimers();
  });

  function open(title = 'تمرین آزمایشی') {
    const opened: any = { onOpen: 0, onClose: 0 };
    PD.openGamePlayer({
      title,
      chip: 'توجه',
      chipCls: 'gmk-chip--d1',
      src: '/arcade/alertness-fa/?embed=1&theme=dark',
      onOpen: () => { opened.onOpen += 1; },
      onClose: () => { opened.onClose += 1; }
    });
    return opened;
  }

  it('بازکردن: فقط کروم شناور بازگشت — بدون نوار، عنوان، چیپ و تایمر؛ تمام‌صفحهٔ خودکار صدا خورده است', () => {
    const cb = open('دقت دیداری');

    const root = rootEl();
    expect(root).toBeTruthy();
    expect(root.className).toBe('gplayer');
    expect(root.getAttribute('data-open')).toBe('1');
    expect(root.getAttribute('aria-label')).toBe('تمرین — دقت دیداری'); /* عنوان فقط برچسب گفتار */
    expect(doc.documentElement.classList.contains('gplayer-host')).toBe(true);

    /* عناصر حذف‌شدهٔ کروم آرام دیگر در DOM نیستند */
    for (const dead of ['gplayer__bar', 'gplayer__meta', 'gplayer__title', 'gplayer__timer', 'gplayer__time', 'gplayer__fs']) {
      expect(q(root, dead)).toBeNull();
    }
    expect(hasRole(root, 'timer')).toBe(false);

    /* دکمهٔ بازگشت شناور با برچسب دسترس‌پذیری کوتاه */
    const back = q(root, 'gplayer__back') as FakeNode;
    expect(back).toBeTruthy();
    expect(back.tag).toBe('button');
    expect(back.getAttribute('aria-label')).toBe('بازگشت');
    expect(back.getAttribute('type')).toBe('button');

    /* ناحیهٔ زندهٔ اعلام خروج دومرتازه */
    const hint = q(root, 'gplayer__backhint') as FakeNode;
    expect(hint).toBeTruthy();
    expect(hint.getAttribute('aria-live')).toBe('polite');
    expect(hint.getAttribute('role')).toBe('status');
    expect(hint.textContent).toBe('');

    /* دکمه و راهنما در ظرف کروم کنار هم‌اند */
    const chrome = q(root, 'gplayer__chrome') as FakeNode;
    expect(chrome).toBeTruthy();
    expect(chrome.children).toContain(back);
    expect(chrome.children).toContain(hint);

    /* صحنه و قاب */
    const frame = q(root, 'gplayer__frame') as FakeNode;
    expect(frame).toBeTruthy();
    expect(frame.getAttribute('src')).toBe('/arcade/alertness-fa/?embed=1&theme=dark');
    expect(frame.getAttribute('title')).toBe('دقت دیداری'); /* عنوان فقط عنوان قاب */
    const loading = q(root, 'gplayer__loading') as FakeNode;
    expect(loading).toBeTruthy();
    expect(loading.children.some((c: FakeNode) => c.textContent === 'در حال بارگذاری تمرین…')).toBe(true);

    /* تمام‌صفحهٔ خودکار دقیقاً یک‌بار روی ریشه صدا خورده است */
    expect(fsCalls).toHaveLength(1);
    expect(fsCalls[0]).toBe(root);
    expect(doc.fullscreenElement).toBe(root);

    /* مدیریت فوکوس: دکمهٔ بازگشت فوکوس می‌گیرد؛ بازوبند onOpen یک‌بار */
    expect(doc.activeElement).toBe(back);
    expect(cb.onOpen).toBe(1);
    expect(cb.onClose).toBe(0);
  });

  it('لمس نخست بازگشت: مسلح می‌شود (pill راهنما + اعلام aria-live) و پخش‌کننده باز می‌ماند؛ پس از پایان مهلت به حالت آیکونی برمی‌گردد', () => {
    open();
    const root = rootEl();
    const back = q(root, 'gplayer__back') as FakeNode;
    const hint = q(root, 'gplayer__backhint') as FakeNode;

    back.dispatch('click');
    expect(root.getAttribute('data-arm')).toBe('1');
    expect(hint.textContent).toBe('دوباره لمس کنید تا خارج شوید');
    expect(rootEl()).toBe(root); /* بسته نشده */

    /* تا پیش از ۲٫۵ ثانیه مسلح می‌ماند */
    vi.advanceTimersByTime(2400);
    expect(root.getAttribute('data-arm')).toBe('1');
    expect(hint.textContent).toBe('دوباره لمس کنید تا خارج شوید');

    /* پایان مهلت واحد: بازگشت به حالت آیکونی، بدون بستن */
    vi.advanceTimersByTime(200);
    expect(root.getAttribute('data-arm')).toBeNull();
    expect(hint.textContent).toBe('');
    expect(rootEl()).toBe(root);
  });

  it('خروج دومرتازه: لمس دوم در مهلت تأیید می‌بندد؛ تمام‌صفحه خروج می‌شود، مهلت لغو و فوکوس بازمی‌گردد', () => {
    const trigger = doc.createElement('button');
    doc.body.appendChild(trigger);
    doc.activeElement = trigger;

    const cb = open();
    const root = rootEl();
    const back = q(root, 'gplayer__back') as FakeNode;

    back.dispatch('click'); /* لمس نخست — مسلح */
    expect(root.getAttribute('data-arm')).toBe('1');
    vi.advanceTimersByTime(500);
    back.dispatch('click'); /* لمس دوم در مهلت — خروج */

    expect(doc.body.children).toHaveLength(1); /* فقط trigger — ریشه حذف شده */
    expect(root.parent).toBeNull();
    expect(doc.documentElement.classList.contains('gplayer-host')).toBe(false);
    expect(doc.exitFullscreenCalls).toBe(1); /* تمام‌صفحهٔ فعال با بستن خروج می‌شود */
    expect(doc.activeElement).toBe(trigger); /* بازگردانی فوکوس پیشین */
    expect(cb.onClose).toBe(1);
    expect(cb.onOpen).toBe(1);

    /* مهلت مسلح‌سازی با بستن لغو شده — تیک زمانی دیگر وضعیت را عوض نمی‌کند */
    const before = root.className;
    vi.advanceTimersByTime(5000);
    expect(root.className).toBe(before);
  });

  it('لمس دیرهنگام: بعد از پایان مهلت، لمس دوم «مسلح‌سازی تازه» است نه خروج', () => {
    open();
    const root = rootEl();
    const back = q(root, 'gplayer__back') as FakeNode;
    const hint = q(root, 'gplayer__backhint') as FakeNode;

    back.dispatch('click');
    vi.advanceTimersByTime(2600); /* مهلت ۲٫۵ ثانیه‌ای گذشته */
    expect(root.getAttribute('data-arm')).toBeNull();
    expect(hint.textContent).toBe('');

    back.dispatch('click'); /* لمس دوم دیرهنگام — مسلح تازه، نه خروج */
    expect(root.getAttribute('data-arm')).toBe('1');
    expect(hint.textContent).toBe('دوباره لمس کنید تا خارج شوید');
    expect(rootEl()).toBe(root);
  });

  it('ESC روی سند والد: بستن بی‌درنگ در هر وضعیت (مسلح یا آیکونی)', () => {
    open();
    let root = rootEl();
    const back = q(root, 'gplayer__back') as FakeNode;

    back.dispatch('click'); /* مسلح */
    doc.dispatch('keydown', { key: 'Escape' });
    expect(root.parent).toBeNull();
    expect(doc.body.children).toHaveLength(0);

    open(); /* بار دوم هم ESC بی‌درنگ می‌بندد */
    root = rootEl();
    doc.dispatch('keydown', { key: 'Escape' });
    expect(root.parent).toBeNull();
    expect(doc.documentElement.classList.contains('gplayer-host')).toBe(false);
  });

  it('تک‌نمونه‌بودن: بازکردن دوباره، نمونهٔ قبلی را می‌بندد (onClose قبلی و مهلت مسلح او لغو می‌شود)', () => {
    const first = open('نخست');
    const root1 = rootEl();
    const back1 = q(root1, 'gplayer__back') as FakeNode;
    back1.dispatch('click'); /* مسلح‌سازی با مهلت زمانی فعال */
    expect(root1.getAttribute('data-arm')).toBe('1');

    const second = open('دوم');
    expect(first.onClose).toBe(1);
    expect(second.onOpen).toBe(1);
    const roots = doc.body.children.filter((c: FakeNode) => c.className === 'gplayer');
    expect(roots).toHaveLength(1);
    expect(roots[0].getAttribute('aria-label')).toBe('تمرین — دوم');

    /* مهلت نمونهٔ اول نباید نمونهٔ جدید را بی‌اثر کند */
    vi.advanceTimersByTime(3000);
    expect(doc.body.children.filter((c: FakeNode) => c.className === 'gplayer')).toHaveLength(1);
  });

  it('نگهبان‌ها در شاخهٔ مرورگر هم برقرارند: بدون عنوان یا بدون آدرس خطا می‌دهد و چیزی به DOM نمی‌افزاید', () => {
    expect(() => PD.openGamePlayer({ src: '/x' })).toThrow('عنوان تمرین لازم است');
    expect(() => PD.openGamePlayer({ title: 'بدون آدرس' })).toThrow('آدرس تمرین لازم است');
    expect(doc.body.children).toHaveLength(0);
    /* بستن وقتی باز نیست بی‌اثر است */
    expect(() => PD.closeGamePlayer()).not.toThrow();
  });
});
