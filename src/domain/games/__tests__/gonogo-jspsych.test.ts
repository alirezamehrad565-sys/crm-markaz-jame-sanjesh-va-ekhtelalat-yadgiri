import { describe, it, expect } from 'vitest';
import {
  GO_NOGO_TEXT,
  PRACTICE_LIMITS,
  practiceLimitOf,
  practiceOutcome,
  stimSvg
} from '../../../../public/assets/play/kinds/gonogo.js';
import { calmDebriefMarkup } from '../../../../public/assets/play/engine/session.js';
import { stimulusHideMsFor, windowMsFor } from '../../../../public/assets/play/engine/machine.js';
import { STAGE_VISUALS } from '../stages';
import { FORBIDDEN_TEXT_PATTERNS } from '../pure';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const gonogoSrc = readFileSync(join(__dirname, '../../../../public/assets/play/kinds/gonogo.js'), 'utf8');
const sessionSrc = readFileSync(join(__dirname, '../../../../public/assets/play/engine/session.js'), 'utf8');

function allTextOutputs(): string[] {
  const out: string[] = [];
  for (const v of Object.values(GO_NOGO_TEXT)) {
    if (typeof v === 'string') out.push(v);
    else if (typeof v === 'function') {
      for (const arg of ['ماهی نارنجی', 87, 0.7, 2, 12]) out.push(String(v(arg as never)));
    }
  }
  return out;
}

describe('تمرین تعاملی — آینهٔ حلقهٔ retry بستهٔ jsPsych', () => {
  it('practiceOutcome با on_finish بستهٔ jsPsych هم‌ارز است: گو=لمس موفق، نوگو=بازداری موفق', () => {
    expect(practiceOutcome('go', true)).toBe('success');
    expect(practiceOutcome('go', false)).toBe('retry');
    expect(practiceOutcome('nogo', false)).toBe('success');
    expect(practiceOutcome('nogo', true)).toBe('retry');
  });

  it('practiceLimitOf: پیش‌فرض‌های بستهٔ jsPsych (۱۰s گو / ۳s نوگو) و بسته‌بندی امن', () => {
    expect(PRACTICE_LIMITS.go_ms).toBe(10000);
    expect(PRACTICE_LIMITS.nogo_ms).toBe(3000);
    expect(practiceLimitOf('go', null as unknown as number)).toBe(10000);
    expect(practiceLimitOf('nogo', undefined as unknown as number)).toBe(3000);
    expect(practiceLimitOf('go', 5000)).toBe(5000);
    expect(practiceLimitOf('go', 100)).toBe(10000);
    expect(practiceLimitOf('nogo', 999999)).toBe(3000);
    expect(practiceLimitOf('nogo', 500)).toBe(3000);
  });
});

describe('متن‌های فارسی — الگوی text_object بستهٔ jsPsych', () => {
  it('همهٔ متن‌ها غیرتهی و فارسی‌اند — هیچ انگلیسی روبه‌کودک نیست', () => {
    for (const t of allTextOutputs()) {
      expect(t.trim().length).toBeGreaterThan(0);
      expect(t, `متن غیرفارسی: ${t}`).toMatch(/[\u0600-\u06FF]/);
    }
  });

  it('هیچ واژهٔ ممنوعی در متن‌های روبه‌کودک نیست — لینت مشترک بسته‌ها', () => {
    for (const w of FORBIDDEN_TEXT_PATTERNS) {
      for (const t of allTextOutputs()) {
        expect(t.includes(w), `واژهٔ ممنوع «${w}» در: ${t}`).toBe(false);
      }
    }
  });
});

describe('پس‌گفت پایان سشن — سازندهٔ مشترک آرام موتور؛ صفر عدد روبه‌کودک', () => {
  it('پس‌گفت مشترک فقط دو خط کیفی دارد — بدون درصد، ثانیه، رقم، ستاره', () => {
    const html = calmDebriefMarkup();
    expect(html).toContain('play-debrief');
    expect(html).toContain('آفرین');
    expect(html).toContain('خوب جلو رفتی');
    expect(html).not.toMatch(/[0-9]/);
    expect(html).not.toContain('٪');
    expect(html).not.toContain('ثانیه');
    expect(html).not.toContain('ستاره');
    for (const w of FORBIDDEN_TEXT_PATTERNS) {
      expect(html.includes(w), `واژهٔ ممنوع «${w}» در پس‌گفت`).toBe(false);
    }
  });

  it('موتور دیگر پس‌گفت عددی kind را نمی‌خواند — نه دقت، نه میانه، نه فراخنا', () => {
    expect(sessionSrc).not.toContain('kind.debriefMarkup');
    expect(sessionSrc).toContain('calmDebriefMarkup()');
    expect(sessionSrc).not.toContain('دقت امروزت');
    expect(sessionSrc).not.toContain('میانهٔ زمان');
    expect(sessionSrc).not.toContain('span_best');
  });

  it('هیچ kind دیگر تابع پس‌گفت عددی صادر نمی‌کند', () => {
    for (const k of ['gonogo', 'nback', 'schulte', 'corsi', 'span', 'simon', 'mathfacts', 'numcompare']) {
      const src = readFileSync(join(__dirname, `../../../../public/assets/play/kinds/${k}.js`), 'utf8');
      expect(src, `${k}: بدون debriefMarkup عددی`).not.toContain('debriefMarkup');
      expect(src, `${k}: بدون خط دقت روبه‌کودک`).not.toContain('دقت امروزت');
      expect(src, `${k}: بدون خط میانهٔ زمان روبه‌کودک`).not.toContain('میانهٔ زمان');
    }
  });
});

describe('مدت نمایش محرک — نگاشت stimulus_duration بستهٔ jsPsych', () => {
  const base = { params: { response_window_go_ms: 1500 } };

  it('پیش‌فرض null = نمایش تا پاسخ/پایان پنجره — رفتار امروز دست‌نخورده', () => {
    expect(stimulusHideMsFor({}, null)).toBeNull();
    expect(stimulusHideMsFor({}, base)).toBeNull();
    expect(stimulusHideMsFor({}, { params: { ...base.params, stimulus_duration_ms: 600 } })).toBe(600);
  });

  it('مقدار بیرون بازهٔ امن (زیر ۱۵۰ یا دروازهٔ پنجره) → سقوط امن به نمایش کامل', () => {
    expect(stimulusHideMsFor({}, { params: { ...base.params, stimulus_duration_ms: 100 } })).toBeNull();
    expect(stimulusHideMsFor({}, { params: { ...base.params, stimulus_duration_ms: 1460 } })).toBeNull();
    expect(stimulusHideMsFor({}, { params: { ...base.params, stimulus_duration_ms: 1450 } })).toBe(1450);
    expect(stimulusHideMsFor({}, { params: { ...base.params, stimulus_duration_ms: 5900 } })).toBeNull();
  });

  it('override پنجرهٔ آیتم هم ملاک سقف است — همان قرارداد windowMsFor', () => {
    const item = { stim: { window_ms: 2000 } };
    expect(windowMsFor(item, base)).toBe(2000);
    expect(stimulusHideMsFor(item, { params: { ...base.params, stimulus_duration_ms: 1950 } })).toBe(1950);
    expect(stimulusHideMsFor(item, { params: { ...base.params, stimulus_duration_ms: 1980 } })).toBeNull();
  });
});

describe('هویت ماهی و خرچنگ — محرک‌های وکتور موجود دست‌نخورده', () => {
  it('امضای مرحلهٔ اول: گو=ماهی نارنجی، نوگو=خرچنگ آبی — از سرور، نه کلاینت', () => {
    expect(STAGE_VISUALS.s1.go.shape).toBe('fish');
    expect(STAGE_VISUALS.s1.go.color).toBe('orange');
    expect(STAGE_VISUALS.s1.nogo.shape).toBe('crab');
    expect(STAGE_VISUALS.s1.nogo.color).toBe('blue');
  });

  it('وکتور ماهی و خرچنگ = وکتور آرام تک‌منبع صحنه (M2) — svg بدون دارایی خارجی', () => {
    const fish = stimSvg({ shape: 'fish', color: 'orange' });
    const crab = stimSvg({ shape: 'crab', color: 'blue' });
    expect(fish).toContain('<svg');
    expect(crab).toContain('<svg');
    expect(fish).toContain('M14 62');
    expect(fish).toContain('Q26 70 34 66');
    expect(crab).toContain('M34 58 a28 22');
    expect(crab).toContain('M52 48 a3.5 3.5');
    expect(gonogoSrc).toContain('SHAPES.fish = HERO_VECTORS.fish');
    expect(gonogoSrc).toContain("from '../scene.js'");
  });
});
