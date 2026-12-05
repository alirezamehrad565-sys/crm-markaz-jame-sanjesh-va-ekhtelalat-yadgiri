import { beforeEach, describe, expect, it, vi } from 'vitest';

// فیک DOM مینیمال برای محیط Node — الگو از sd-bridge-relay.test.ts.
// هدف: اثبات dispatch موتور جلسه برای آیتم‌های «حس عدد» — برنچ گلهٔ گارددار پیش از برنچ عام choice.
const SESSION_SPEC = ['../../public/assets/play/engine/session.js'].join('');

type Listener = (ev: any) => void;

function makeOptionButton(i: number): any {
  const btn: any = {
    dataset: { option: String(i) },
    handlers: {} as Record<string, Listener[]>,
    closest(sel: string) {
      return typeof sel === 'string' && sel.indexOf('.play-option') >= 0 ? btn : null;
    },
    addEventListener(type: string, fn: Listener) {
      btn.handlers[type] = btn.handlers[type] || [];
      btn.handlers[type].push(fn);
    },
    removeEventListener(type: string, fn: Listener) {
      const arr = btn.handlers[type] || [];
      const at = arr.indexOf(fn);
      if (at >= 0) arr.splice(at, 1);
    },
    fire(ev: any) {
      for (const fn of (btn.handlers.pointerdown || []).slice()) fn(ev);
    }
  };
  return btn;
}

function makeStage(): any {
  const stage: any = {
    className: 'play-stage',
    html: '',
    htmlLog: [] as string[],
    buttons: [] as any[],
    children: [] as any[],
    listeners: {} as Record<string, Listener[]>,
    classList: {
      set: new Set<string>(),
      add(...names: string[]) { for (const n of names) stage.classList.set.add(n); },
      remove(...names: string[]) { for (const n of names) stage.classList.set.delete(n); },
      toggle(name: string, force?: boolean) {
        const on = force === undefined ? !stage.classList.set.has(name) : Boolean(force);
        if (on) stage.classList.set.add(name); else stage.classList.set.delete(name);
        return on;
      },
      contains(name: string) { return stage.classList.set.has(name); }
    },
    style: { setProperty() {} },
    dataset: {},
    contains() { return false; },
    getBoundingClientRect() { return { left: 0, top: 0, width: 320, height: 240 }; },
    insertAdjacentHTML(_pos: string, html: string) { stage.htmlLog.push('scene:' + String(html)); },
    appendChild(child: any) { stage.children.push(child); },
    querySelector() { return null; },
    querySelectorAll(sel: string) { return sel === '.play-option' ? stage.buttons.slice() : []; },
    addEventListener(type: string, fn: Listener) {
      stage.listeners[type] = stage.listeners[type] || [];
      stage.listeners[type].push(fn);
    },
    removeEventListener(type: string, fn: Listener) {
      const arr = stage.listeners[type] || [];
      const at = arr.indexOf(fn);
      if (at >= 0) arr.splice(at, 1);
    },
    fire(type: string, ev: any) {
      for (const fn of (stage.listeners[type] || []).slice()) fn(ev);
    }
  };
  Object.defineProperty(stage, 'innerHTML', {
    get() { return stage.html; },
    set(v: string) {
      stage.html = String(v);
      stage.htmlLog.push(stage.html);
      stage.buttons = [makeOptionButton(0), makeOptionButton(1)];
    }
  });
  return stage;
}

function installDom(): void {
  const doc: any = {
    hidden: false,
    listeners: {} as Record<string, Listener[]>,
    body: { appendChild() {} },
    addEventListener(type: string, fn: Listener) {
      doc.listeners[type] = doc.listeners[type] || [];
      doc.listeners[type].push(fn);
    },
    removeEventListener(type: string, fn: Listener) {
      const arr = doc.listeners[type] || [];
      const at = arr.indexOf(fn);
      if (at >= 0) arr.splice(at, 1);
    },
    createElement(tag: string) {
      const el: any = {
        tag,
        handlers: {} as Record<string, Listener[]>,
        style: {},
        dataset: {},
        hidden: false,
        addEventListener(type2: string, fn: Listener) {
          el.handlers[type2] = el.handlers[type2] || [];
          el.handlers[type2].push(fn);
        },
        removeEventListener() {},
        setAttribute() {},
        remove() {}
      };
      return el;
    }
  };
  (globalThis as any).document = doc;
  (globalThis as any).window = {
    setTimeout: (fn: () => void, ms?: number) => setTimeout(fn, ms),
    clearTimeout: (t: any) => clearTimeout(t)
  };
}

function makeRoot(): any {
  return {
    dataset: { kind: 'numcompare', title: '' },
    style: { setProperty() {} },
    classList: { add() {}, remove() {} },
    removeAttribute() {}
  };
}

const HERD_ITEM = {
  id: 'nc1-train-a01',
  phase: 'train',
  type: 'choice',
  prompt: 'کدام گله بزرگ‌تر است؟',
  options: [{ label: 'گلهٔ اول' }, { label: 'گلهٔ دوم' }],
  stim: {
    band: 'a',
    ratio: 3.4,
    herd: [
      { count: 5, dot_mm: 12, pts: [[18, 30], [42, 22], [61, 38], [33, 48], [72, 55]] },
      { count: 17, dot_mm: 8, pts: [[10, 12], [20, 30], [35, 22], [50, 40], [62, 18], [70, 44], [24, 55], [80, 30], [40, 62], [58, 60], [14, 40], [30, 12], [66, 8], [84, 52], [46, 34], [74, 64], [88, 20]] }
    ]
  }
};

const CHOICE_ITEM = {
  id: 'mf1-train-c04',
  phase: 'train',
  type: 'choice',
  prompt: 'حاصل جمع را پیدا کن.',
  options: [{ label: '۱۵' }, { label: '۱۴' }, { label: '۲۵' }]
};

const EMPTY_HERD_ITEM = {
  id: 'nc1-train-x99',
  phase: 'train',
  type: 'choice',
  prompt: 'کدام گله بزرگ‌تر است؟',
  options: [{ label: 'گلهٔ اول' }, { label: 'گلهٔ دوم' }],
  stim: { band: 'a', ratio: 2, herd: [] }
};

function makeCtx(stage: any, api: any, kind: any) {
  return {
    root: makeRoot(),
    stage,
    bubble: null,
    bar: null,
    basketEl: null,
    countEl: null,
    api,
    kind,
    hint: null,
    stageMeta: null,
    resume: null,
    onNetworkFail: () => {},
    protocol: {
      mode: 'training',
      params: {
        isi_min_ms: 10,
        isi_max_ms: 20,
        block_size: 24,
        feedback_ms: 30,
        preview_step_ms: 10,
        response_window_extended_ms: 6000
      },
      behavior: { feedback_in_main: true, star_basket: false, progress_visible: false }
    }
  };
}

function makeApi(submits: any[], responses: any[], items: any[]) {
  let cursor = 0;
  return {
    nextItem: vi.fn(async () => {
      const item = cursor < items.length ? items[cursor] : null;
      cursor += 1;
      return { item, progress: { done: cursor, total: 40 } };
    }),
    submit: vi.fn(async (body: any) => {
      submits.push(body);
      return responses[submits.length - 1];
    }),
    finish: vi.fn(async () => ({}))
  };
}

async function pumpUntil(check: () => boolean, maxMs = 8000): Promise<void> {
  let elapsed = 0;
  while (!check()) {
    if (elapsed >= maxMs) throw new Error('pumpUntil timeout');
    await vi.advanceTimersByTimeAsync(20);
    elapsed += 20;
  }
}

function tapOption(stage: any, index: number): void {
  const ev = { preventDefault() {}, target: stage.buttons[index] };
  stage.fire('pointerdown', ev);
  stage.buttons[index].fire(ev);
}

const sessionModule: any = await import(SESSION_SPEC);

beforeEach(() => {
  installDom();
  vi.useFakeTimers();
});

describe('برنچ گلهٔ موتور جلسه — dispatch آیتم‌های حس عدد (numcompare) و برنچ عام choice', () => {
  it('آیتم choice با stim.herd به markupFor.numcompare می‌رود؛ آیتم choice سه‌گزینه‌ای بی‌herd به برنچ عام choice', async () => {
    const stage = makeStage();
    const submits: any[] = [];
    const markupSpy = vi.fn((item: any) => '<div class="play-herd" data-hook="numcompare-markup">HERD</div>');
    const revealSpy = vi.fn((_item: any, _stage: any, _answer: any) => {});
    const kind = { previewSteps: () => [], markupFor: { numcompare: markupSpy }, revealFor: { numcompare: revealSpy } };
    const api = makeApi(submits, [
      { correct: false, phase: 'train', message: 'یک نگاه دیگر بینداز.', answer_display: 'گلهٔ دوم' },
      { correct: true, phase: 'train', message: 'آفرین!' }
    ], [HERD_ITEM, CHOICE_ITEM, null]);
    let result: any = null;
    let failed: any = null;
    const p = sessionModule.runSession(makeCtx(stage, api, kind)).then((r: any) => { result = r; }, (err: any) => { failed = err; });
    stage.fire('pointerdown', { preventDefault() {}, target: stage });

    await pumpUntil(() => markupSpy.mock.calls.length === 1 || failed !== null);
    expect(failed).toBeNull();
    expect(markupSpy.mock.calls.length).toBe(1);
    expect(markupSpy.mock.calls[0][0].id).toBe(HERD_ITEM.id);
    expect(stage.htmlLog.at(-1)).toBe('<div class="play-herd" data-hook="numcompare-markup">HERD</div>');
    await pumpUntil(() => ((stage.buttons[0]?.handlers.pointerdown) || []).length > 0);
    tapOption(stage, 1);

    await pumpUntil(() => revealSpy.mock.calls.length === 1 || failed !== null);
    expect(failed).toBeNull();
    expect(revealSpy.mock.calls[0][0].id).toBe(HERD_ITEM.id);
    expect(revealSpy.mock.calls[0][2]).toBe('گلهٔ دوم');
    expect(submits.length).toBe(1);
    expect(submits[0].response.option).toBe(1);
    expect(submits[0].response.timed_out).toBe(false);
    expect(submits[0].response.window_ms).toBe(6000);
    expect(submits[0].response.premature_count).toBe(0);
    expect(submits[0].response.multiple_count).toBe(0);
    expect(submits[0].response.out_of_surface_count).toBe(0);
    expect(typeof submits[0].idem_key).toBe('string');

    await pumpUntil(() => ((stage.buttons[0]?.handlers.pointerdown) || []).length > 0 && stage.html.indexOf('play-options') >= 0);
    expect(stage.htmlLog.at(-1)).toContain(CHOICE_ITEM.prompt);
    expect(stage.htmlLog.at(-1)).toContain('data-option="2"');
    expect(markupSpy.mock.calls.length).toBe(1);
    tapOption(stage, 0);

    await pumpUntil(() => result !== null || failed !== null);
    expect(failed).toBeNull();
    expect(result.machine.state).toBe('COMPLETED');
    expect(submits.length).toBe(2);
    expect(submits[1].response.option).toBe(0);
    expect(submits[1].response.window_ms).toBe(6000);
    expect(result.summary.total).toBe(2);
    await p;
  });

  it('بدون ماژول kind (GENERIC) — گلهٔ سالم با رندر عام SVG دوکارته می‌ماند و بازی هیچ‌گاه unsupported نمی‌شود', async () => {
    const stage = makeStage();
    const submits: any[] = [];
    const kind = { previewSteps: () => [] };
    const api = makeApi(submits, [
      { correct: true, phase: 'train', message: 'آفرین!' }
    ], [HERD_ITEM, null]);
    let result: any = null;
    let failed: any = null;
    const p = sessionModule.runSession(makeCtx(stage, api, kind)).then((r: any) => { result = r; }, (err: any) => { failed = err; });
    stage.fire('pointerdown', { preventDefault() {}, target: stage });

    await pumpUntil(() => ((stage.buttons[0]?.handlers.pointerdown) || []).length > 0 || failed !== null);
    expect(failed).toBeNull();
    const herdHtml = stage.htmlLog.at(-1) ?? '';
    expect(herdHtml).toContain('play-herd');
    expect(herdHtml).toContain('play-herd__card');
    expect(herdHtml).toContain('<circle');
    expect(herdHtml).toContain('dir="ltr"');
    expect(herdHtml).toContain('aria-label="گلهٔ اول"');
    expect(herdHtml).toContain('aria-label="گلهٔ دوم"');
    tapOption(stage, 1);

    await pumpUntil(() => result !== null || failed !== null);
    expect(failed).toBeNull();
    expect(result.machine.state).toBe('COMPLETED');
    expect(submits.length).toBe(1);
    expect(submits[0].response.option).toBe(1);
    await p;
  });

  it('گلهٔ ناسالم (بدون داده) — فالبک متنی گزینه‌ها رندر می‌شود، نه unsupported_kind', async () => {
    const stage = makeStage();
    const submits: any[] = [];
    const kind = { previewSteps: () => [] };
    const api = makeApi(submits, [
      { correct: true, phase: 'train', message: 'آفرین!' }
    ], [EMPTY_HERD_ITEM, null]);
    let result: any = null;
    let failed: any = null;
    const p = sessionModule.runSession(makeCtx(stage, api, kind)).then((r: any) => { result = r; }, (err: any) => { failed = err; });
    stage.fire('pointerdown', { preventDefault() {}, target: stage });

    await pumpUntil(() => ((stage.buttons[0]?.handlers.pointerdown) || []).length > 0 || failed !== null);
    expect(failed).toBeNull();
    const fallbackHtml = stage.htmlLog.at(-1) ?? '';
    expect(fallbackHtml).toContain('play-options');
    expect(fallbackHtml).toContain('گلهٔ اول');
    expect(fallbackHtml).not.toContain('play-herd__card');
    tapOption(stage, 0);

    await pumpUntil(() => result !== null || failed !== null);
    expect(failed).toBeNull();
    expect(result.machine.state).toBe('COMPLETED');
    expect(submits.length).toBe(1);
    await p;
  });
});
