import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest';

// ── فیک DOM مینیمال برای محیط Node — ماژول‌های پل با گارد «بدون window» import می‌شوند ──────
// قرارداد: docs/games/sd-map/PROTOCOL-V2.md — relay با tapهای synthetic روی سلکتورهای native.
const handlers: Array<(ev: any) => void> = []; // listenerهای message سه ماژول
let sent: any[] = []; // پیام‌های parent→child (contentWindow.postMessage)
let frame: any;
let wrap: any;

function installDom(): void {
  sent = [];
  // handlers خالی نمی‌شود: سه ماژول فقط یک‌بار در زمان import listener ثبت کرده‌اند و
  // بستارشان document/frame «فعلی» را می‌خوانند — هر تست فریم تازه می‌سازد.
  wrap = {
    isConnected: true,
    taps: [] as string[],
    querySelector(sel: string) {
      if (sel.startsWith('.play-option')) {
        wrap.taps.push(sel);
        return { dispatchEvent: () => true };
      }
      return null;
    },
  };
  frame = {
    style: {},
    remove: vi.fn(),
    closest: () => wrap,
    contentWindow: {
      postMessage: (data: string) => {
        sent.push(JSON.parse(data));
      },
    },
  };
  (globalThis as any).window = {
    addEventListener: (_t: string, fn: (ev: any) => void) => handlers.push(fn),
  };
  (globalThis as any).document = {
    querySelector: (sel: string) => (sel === 'iframe.sd-frame' ? frame : null),
  };
  (globalThis as any).location = { origin: 'https://crm.test' };
  (globalThis as any).PointerEvent = class {
    type: string;
    constructor(type: string, _opts?: any) {
      this.type = type;
    }
  };
}

function makeStage(): any {
  return {
    isConnected: true,
    taps: [] as string[],
    querySelector(sel: string) {
      if (sel.startsWith('iframe.sd-frame')) return frame;
      if (sel.startsWith('.play-span__key') || sel.startsWith('.play-corsi__tile')) {
        (this as any).taps.push(sel);
        return { dispatchEvent: () => true };
      }
      return null;
    },
  };
}

// پیام از فرزند (با گارد origin+source+v خود ماژول‌ها — قرارداد سیم v:1)
function fromChild(msg: any): void {
  const data = JSON.stringify({ v: 1, ...msg });
  for (const fn of handlers) {
    fn({ origin: 'https://crm.test', source: frame.contentWindow, data });
  }
}

async function flushRelay(): Promise<void> {
  await vi.advanceTimersByTimeAsync(600);
}

// import پس از نصب فیک‌ها (ماژول‌ها در زمان import به window نگاه می‌کنند)
installDom();
const sdspan = await import('../../../../public/assets/play/kinds/sdspan.js');
const sdf = await import('../../../../public/assets/play/kinds/sdflanker.js');
const sdc = await import('../../../../public/assets/play/kinds/sdcorsi.js');

beforeEach(() => {
  installDom();
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
});

describe('پل sdspan (موج R1 + واریانت echo)', () => {
  const item = { stim: { seq: [4, 8, 1], pace_ms: 650 }, prompt: 'عددها می‌آیند' };

  it('markup پل src درست می‌سازد و variant پیش‌فرض echo نیست', () => {
    const html = sdspan.spanMarkup(item as any, '<div>native</div>');
    expect(html).toContain('sd-frame');
    expect(html).toContain('ex=span');
    expect(html).not.toContain('variant=echo');
    expect(html).toContain('native'); // مارکاپ native زیر iframe می‌ماند
  });

  it('sd:ready ⇒ sd:present با seq و labels از والد', () => {
    sdspan.spanMarkup(item as any, '<div>native</div>');
    fromChild({ type: 'sd:ready', ex: 'span' });
    expect(sent).toHaveLength(1);
    const p = sent[0];
    expect(p.type).toBe('sd:present');
    expect(p.v).toBe(1);
    expect(p.seq).toEqual([4, 8, 1]);
    expect(p.audio).toBe(false);
    expect(String(p.labels.watch)).toContain('رقم');
  });

  it('واریانت echo: present صوتی با digitMs و label گوش‌کن', () => {
    sdspan.spanMarkup(item as any, '<div>native</div>', 'echo');
    fromChild({ type: 'sd:ready', ex: 'span' });
    const p = sent[0];
    expect(p.audio).toBe(true);
    expect(p.digitMs).toBe(200);
    expect(String(p.labels.watch)).toContain('گوش کن');
  });

  it('پاسخ زودرس pending می‌ماند و در spanBeginInput با ترتیب درست relay می‌شود (۴ تاپ با go)', async () => {
    sdspan.spanMarkup(item as any, '<div>native</div>');
    fromChild({ type: 'sd:ready', ex: 'span' });
    fromChild({ type: 'sd:response', digits: [4, 8, 1], firstInputMs: 120, typedMs: 900, evidence: {} });
    const stage = makeStage();
    expect(sdspan.spanBeginInput(stage, 3)).toBe(true);
    await flushRelay();
    expect(stage.taps).toEqual([
      '.play-span__key[data-key="4"]',
      '.play-span__key[data-key="8"]',
      '.play-span__key[data-key="1"]',
      '.play-span__key[data-key="go"]',
    ]);
  });

  it('گارد تک‌ارسال: پاسخ دوم بعد از settled هیچ تاپ تازه‌ای نمی‌زند', async () => {
    sdspan.spanMarkup(item as any, '<div>native</div>');
    fromChild({ type: 'sd:ready', ex: 'span' });
    fromChild({ type: 'sd:response', digits: [4], evidence: {} });
    const stage = makeStage();
    sdspan.spanBeginInput(stage, 1);
    await flushRelay();
    const after = stage.taps.length;
    fromChild({ type: 'sd:response', digits: [9], evidence: {} });
    await flushRelay();
    expect(stage.taps.length).toBe(after);
  });

  it('fallback: بدون sd:ready ⇒ spanBeginInput=false و iframe حذف می‌شود', () => {
    sdspan.spanMarkup(item as any, '<div>native</div>');
    const stage = makeStage();
    expect(sdspan.spanBeginInput(stage, 3)).toBe(false);
    expect(frame.remove).toHaveBeenCalled();
  });

  it('چک ex: sd:ready با تمرین نامرتبط نادیده گرفته می‌شود (§1 پروتکل)', () => {
    sdspan.spanMarkup(item as any, '<div>native</div>');
    fromChild({ type: 'sd:ready', ex: 'flanker' });
    expect(sent).toHaveLength(0);
    const stage = makeStage();
    expect(sdspan.spanBeginInput(stage, 3)).toBe(false);
  });
});

describe('پل sdflanker (موج R2)', () => {
  const item = { stim: { arrows: ['L', 'R', 'L'], window_ms: 2500 }, prompt: 'فقط گرگ وسط' };

  it('ready ⇒ present با arrows/windowMs/labels و arm بلافاصله', () => {
    sdf.flankerMarkup(item as any, '<div>native</div>');
    fromChild({ type: 'sd:ready', ex: 'flanker' });
    const p = sent[0];
    expect(p.type).toBe('sd:present');
    expect(p.arrows).toEqual(['L', 'R', 'L']);
    expect(p.windowMs).toBe(2500);
    expect(p.labels.left).toBe('چپ');
  });

  it('بستهٔ فلش نامعتبر (طول زوج) هرگز present نمی‌رود', () => {
    sdf.flankerMarkup({ stim: { arrows: ['L', 'L'] } } as any, '<div>native</div>');
    fromChild({ type: 'sd:ready', ex: 'flanker' });
    expect(sent).toHaveLength(0);
  });

  it('relay: dir=left ⇒ یک تاپ روی data-option="0" از صحنهٔ گرفته‌شده در ready', async () => {
    sdf.flankerMarkup(item as any, '<div>native</div>');
    fromChild({ type: 'sd:ready', ex: 'flanker' });
    fromChild({ type: 'sd:response', dir: 'left', rtMs: 340, timedOut: false, evidence: {} });
    await flushRelay();
    expect(wrap.taps).toEqual(['.play-option[data-option="0"]']);
  });

  it('relay: dir=right ⇒ data-option="1"؛ dir=null (تایم‌اوت) ⇒ بدون تاپ', async () => {
    sdf.flankerMarkup(item as any, '<div>native</div>');
    fromChild({ type: 'sd:ready', ex: 'flanker' });
    fromChild({ type: 'sd:response', dir: null, rtMs: null, timedOut: true, evidence: {} });
    await flushRelay();
    expect(wrap.taps).toEqual([]);
    sdf.flankerMarkup(item as any, '<div>native</div>');
    fromChild({ type: 'sd:ready', ex: 'flanker' });
    fromChild({ type: 'sd:response', dir: 'right', rtMs: 500, timedOut: false, evidence: {} });
    await flushRelay();
    expect(wrap.taps).toEqual(['.play-option[data-option="1"]']);
  });

  it('گارد settled: پاسخ دوم relay نمی‌شود؛ ready تمرین نامرتبط هم نادیده است', async () => {
    sdf.flankerMarkup(item as any, '<div>native</div>');
    fromChild({ type: 'sd:ready', ex: 'flanker' });
    fromChild({ type: 'sd:response', dir: 'left', rtMs: 100, timedOut: false, evidence: {} });
    await flushRelay();
    const n = wrap.taps.length;
    fromChild({ type: 'sd:response', dir: 'right', rtMs: 200, timedOut: false, evidence: {} });
    await flushRelay();
    expect(wrap.taps.length).toBe(n);
    // و تمرین نامرتبط: پل flanker به ready بیگانه واکنشی ندارد (دلتا — سایر ماژول‌ها در
    // هارنس مشترک هم پیام می‌بینند؛ در تولید فقط ماژول همان kind لود می‌شود)
    sdf.flankerMarkup(item as any, '<div>native</div>');
    const before = sent.length;
    fromChild({ type: 'sd:ready', ex: 'corsi' });
    expect(sent.length).toBe(before);
  });
});

describe('پل sdcorsi (موج R2)', () => {
  const item = { stim: { seq: [1, 5, 2], flash_ms: 500, gap_ms: 200, window_ms: 9000 }, prompt: 'صدف‌ها' };

  it('ready ⇒ present با clampهای موتور و cols:3', () => {
    sdc.corsiMarkup(item as any, '<div>native</div>');
    fromChild({ type: 'sd:ready', ex: 'corsi' });
    const p = sent[0];
    expect(p.seq).toEqual([1, 5, 2]);
    expect(p.flashMs).toBe(500);
    expect(p.gapMs).toBe(200);
    expect(p.windowMs).toBe(9000);
    expect(p.cols).toBe(3);
  });

  it('clamp: مقادیر بیرون محدوده به بند موتور می‌رسند (350/60000)', () => {
    sdc.corsiMarkup({ stim: { seq: [0, 3], flash_ms: 100, gap_ms: 50, window_ms: 99999 } } as any, '<div></div>');
    fromChild({ type: 'sd:ready', ex: 'corsi' });
    const p = sent[0];
    expect(p.flashMs).toBe(350);
    expect(p.gapMs).toBe(120);
    expect(p.windowMs).toBe(60000);
  });

  it('corsiBeginRecall قبل از ready ⇒ false و حذف iframe (fallback کامل)', () => {
    sdc.corsiMarkup(item as any, '<div>native</div>');
    const stage = makeStage();
    expect(sdc.corsiBeginRecall(stage, 3)).toBe(false);
    expect(frame.remove).toHaveBeenCalled();
  });

  it('pending: پاسخ قبل از فاز یادآوری در corsiBeginRecall تحویل و سه تاپ مرتب بدون tap پایانی', async () => {
    sdc.corsiMarkup(item as any, '<div>native</div>');
    fromChild({ type: 'sd:ready', ex: 'corsi' });
    fromChild({ type: 'sd:response', order: [1, 5, 2], firstTapMs: 90, usedMs: 1400, timedOut: false, evidence: {} });
    const stage = makeStage();
    expect(sdc.corsiBeginRecall(stage, 3)).toBe(true);
    await flushRelay();
    expect(stage.taps).toEqual([
      '.play-corsi__tile[data-idx="1"]',
      '.play-corsi__tile[data-idx="5"]',
      '.play-corsi__tile[data-idx="2"]',
    ]);
    expect(stage.taps.join(' ')).not.toContain('play-span__key'); // بدون tap پایانی — موتور خودش می‌بندد
  });

  it('گارد settled و چک ex در corsi', async () => {
    sdc.corsiMarkup(item as any, '<div>native</div>');
    fromChild({ type: 'sd:ready', ex: 'corsi' });
    fromChild({ type: 'sd:response', order: [1], timedOut: false, evidence: {} });
    const stage = makeStage();
    sdc.corsiBeginRecall(stage, 3);
    await flushRelay();
    const n = stage.taps.length;
    fromChild({ type: 'sd:response', order: [7], timedOut: false, evidence: {} });
    await flushRelay();
    expect(stage.taps.length).toBe(n);
    // خاموش‌کردن ماژول span در هارنس مشترک: seq کهنه‌اش به ready بیگانه present می‌فرستد
    // (در تولید فقط ماژول همان kind بارگذاری می‌شود)
    sdspan.spanMarkup({ stim: {} } as any, '<div></div>');
    sdc.corsiMarkup(item as any, '<div>native</div>');
    const before2 = sent.length;
    fromChild({ type: 'sd:ready', ex: 'span' });
    expect(sent.length).toBe(before2); // پل corsi به ready بیگانه واکنشی ندارد
  });
});
