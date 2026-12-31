import { describe, it, expect } from 'vitest';
import { PROBE_CONTEXT_TOOL_KEYS, probeContextSignalsOf, type ProbeContextSignal } from '../probe-context';
import type { EvidenceEvent } from '../types';

type Analysis = NonNullable<EvidenceEvent['analysis']>;
type Color = 'ok' | 'warn' | 'danger';

function ev(toolKey: string, analysis: Partial<Analysis> = {}): EvidenceEvent {
  return {
    eventId: `ev-${toolKey}-${Math.random().toString(36).slice(2, 8)}`,
    toolKey,
    typeTitle: toolKey,
    status: 'completed',
    occurredAt: '2026-10-03T08:00:00.000Z',
    payload: null,
    analysis: { score: 50, band: 'دشواری مشخص — اولویت مداخله', answered: 8, total: 8, maxScore: 100, dataStatus: 'complete', ...analysis },
    bands: null,
    subscales: null
  };
}

function ss(id: string, score: number, max: number, color: Color) {
  return { id, name: id, score, max, band: null, color };
}

function chip(key: string, value: string) {
  return { key, label: key, value };
}

function infoFlag(label: string) {
  return { key: 'tool_1', label, value: 1, kind: 'info' as const };
}

const ASSISTED_FLAG = 'روخوانی با کمک انجام شده — نمره سرعت با حمایت است.';
const FATIGUED_FLAG = 'حالت روز آزمون: خسته/پرت — در صورت امکان پروب تکرار شود.';
const SLOW_TRANSCRIPTION_FLAG = 'رونویسی کندتر از انتظار پایه — پایش روانی‌نویسی.';

const readPhonological = (): EvidenceEvent =>
  ev('ce-probe-read-v2', {
    subscaleScores: [ss('main', 42, 100, 'danger'), ss('accuracy', 84, 100, 'danger')],
    chips: [chip('chip_wcpm', '۳۲'), chip('chip_dominant_error', 'هجی/بخش‌خوانی')]
  });

const readWarnOnly = (): EvidenceEvent =>
  ev('ce-probe-read-v2', {
    subscaleScores: [ss('main', 88, 100, 'ok'), ss('accuracy', 96, 100, 'ok')],
    chips: [chip('chip_dominant_error', 'حدس از شکل')]
  });

function one(out: ProbeContextSignal[]): ProbeContextSignal {
  expect(out).toHaveLength(1);
  return out[0];
}

describe('probe-context — قواعد شرطی پروب v۲ به‌عنوان اتم زمینه (غیرتشخیصی)', () => {
  it('کلید ابزارهای پروب v۲', () => {
    expect([...PROBE_CONTEXT_TOOL_KEYS]).toEqual(['ce-probe-read-v2', 'ce-probe-write-v2', 'ce-probe-calc-v2']);
  });

  it('پروب خواندن با الگوی واج‌شناختی/رمزگشایی → یک سیگنال زمینهٔ نارساخوانی با وزن ۱', () => {
    const s = one(probeContextSignalsOf(readPhonological()));
    expect(s.probeKind).toBe('read');
    expect(s.targetKey).toBe('dyslexia');
    expect(s.band).toBe('danger');
    expect(s.weight).toBe(1);
    expect(s.conditionFa).toBeNull();
    expect(s.diagnosticAllowed).toBe(false);
    expect(s.fa).toContain('رمزگشایی');
    expect(s.fa).toContain('نه نشانهٔ تشخیصی');
  });

  it('سرعت خوب + شبه‌واژه ≤۵ (حدس از حافظه دیداری) → زمینهٔ نارساخوانی در سطح danger', () => {
    const s = one(probeContextSignalsOf(ev('ce-probe-read-v2', {
      subscaleScores: [ss('main', 100, 100, 'ok'), ss('accuracy', 98, 100, 'ok'), ss('pseudo', 5, 10, 'danger')],
      chips: [chip('chip_pseudo', '۵ از ۱۰')]
    })));
    expect(s.targetKey).toBe('dyslexia');
    expect(s.band).toBe('danger');
    expect(s.weight).toBe(1);
  });

  it('شبه‌واژه ۶ دیگر سیگنال نمی‌سازد', () => {
    expect(probeContextSignalsOf(ev('ce-probe-read-v2', {
      subscaleScores: [ss('main', 100, 100, 'ok'), ss('accuracy', 98, 100, 'ok'), ss('pseudo', 6, 10, 'warn')]
    }))).toEqual([]);
  });

  it('فقط خطای غالب واج‌شناختی بدون ضعف کمی → زمینهٔ warn با وزن ۰٫۵', () => {
    const s = one(probeContextSignalsOf(readWarnOnly()));
    expect(s.targetKey).toBe('dyslexia');
    expect(s.band).toBe('warn');
    expect(s.weight).toBe(0.5);
  });

  it('دقت مرزی (۹۰ تا ۹۴) → زمینهٔ warn', () => {
    const s = one(probeContextSignalsOf(ev('ce-probe-read-v2', {
      subscaleScores: [ss('main', 90, 100, 'ok'), ss('accuracy', 92, 100, 'warn')]
    })));
    expect(s.targetKey).toBe('dyslexia');
    expect(s.band).toBe('warn');
    expect(s.weight).toBe(0.5);
  });

  it('پروب نوشتن با سهم چسبندگی/فضایی ≥۳۵٪ → زمینهٔ هماهنگی حرکتی با وزن ۱ و ارجاع به DCDQ', () => {
    const s = one(probeContextSignalsOf(ev('ce-probe-write-v2', {
      subscaleScores: [ss('main', 50, 100, 'danger')],
      chips: [chip('chip_errors_total', '۱۰'), chip('chip_err_profile', 'آوایی ۲۵٪ — هم‌آوا ۲۵٪ — چسبندگی/فضایی ۴۰٪ — قاعده‌ای ۱۰٪'), chip('chip_quality', 'خوانا')]
    })));
    expect(s.probeKind).toBe('write');
    expect(s.targetKey).toBe('motor_coordination');
    expect(s.band).toBe('danger');
    expect(s.weight).toBe(1);
    expect(s.diagnosticAllowed).toBe(false);
    expect(s.fa).toContain('چسبندگی/فضایی');
    expect(s.fa).toContain('DCDQ');
    expect(s.fa).toContain('نه نشانهٔ تشخیصی');
  });

  it('سهم چسبندگی/فضایی زیر ۳۵٪ → بدون سیگنال', () => {
    expect(probeContextSignalsOf(ev('ce-probe-write-v2', {
      subscaleScores: [ss('main', 50, 100, 'danger')],
      chips: [chip('chip_err_profile', 'آوایی ۵۰٪ — هم‌آوا ۲۰٪ — چسبندگی/فضایی ۲۰٪ — قاعده‌ای ۱۰٪')]
    }))).toEqual([]);
  });

  it('رونویسی کندتر از انتظار پایه → زمینهٔ هماهنگی حرکتی danger', () => {
    const s = one(probeContextSignalsOf(ev('ce-probe-write-v2', {
      subscaleScores: [ss('main', 90, 100, 'ok'), ss('transcription', 55, 100, 'danger')],
      flags: [infoFlag(SLOW_TRANSCRIPTION_FLAG)]
    })));
    expect(s.targetKey).toBe('motor_coordination');
    expect(s.band).toBe('danger');
    expect(s.weight).toBe(1);
    expect(s.conditionFa).toBeNull();
    expect(s.fa).toContain('رونویسی');
  });

  it('فقط خستگی دست → زمینهٔ warn با وزن ۰٫۵', () => {
    const s = one(probeContextSignalsOf(ev('ce-probe-write-v2', {
      subscaleScores: [ss('main', 70, 100, 'warn')],
      chips: [chip('chip_quality', 'خستگی دست')]
    })));
    expect(s.targetKey).toBe('motor_coordination');
    expect(s.band).toBe('warn');
    expect(s.weight).toBe(0.5);
    expect(s.fa).toContain('خستگی دست');
  });

  it('درک مطلب ≤۱ از ۳ با روخوانی خوب → زمینهٔ زبان و گفتار با وزن ۱', () => {
    const s = one(probeContextSignalsOf(ev('ce-probe-read-v2', {
      subscaleScores: [ss('main', 100, 100, 'ok'), ss('accuracy', 98, 100, 'ok'), ss('pseudo', 9, 10, 'ok'), ss('comprehension', 1, 3, 'danger')],
      chips: [chip('chip_comprehension', '۱ از ۳')]
    })));
    expect(s.targetKey).toBe('speech_language');
    expect(s.band).toBe('danger');
    expect(s.weight).toBe(1);
    expect(s.fa).toContain('درک مطلب');
    expect(s.fa).toContain('زبان و گفتار');
  });

  it('چیپ درک مطلب بدون زیرمقیاس هم خوانده می‌شود', () => {
    const s = one(probeContextSignalsOf(ev('ce-probe-read-v2', {
      subscaleScores: [ss('main', 95, 100, 'ok')],
      chips: [chip('chip_comprehension', '۱ از ۳')]
    })));
    expect(s.targetKey).toBe('speech_language');
    expect(s.weight).toBe(1);
  });

  it('درک مطلب ۲ یا ۳ → بدون سیگنال زبان', () => {
    for (const c of [2, 3]) {
      expect(probeContextSignalsOf(ev('ce-probe-read-v2', {
        subscaleScores: [ss('main', 95, 100, 'ok'), ss('comprehension', c, 3, c === 3 ? 'ok' : 'warn')]
      }))).toEqual([]);
    }
  });

  it('درک پایین + رمزگشایی ضعیف → فقط یک سیگنال و اولویت با نارساخوانی', () => {
    const out = probeContextSignalsOf(ev('ce-probe-read-v2', {
      subscaleScores: [ss('main', 40, 100, 'danger'), ss('accuracy', 80, 100, 'danger'), ss('pseudo', 3, 10, 'danger'), ss('comprehension', 0, 3, 'danger')],
      chips: [chip('chip_dominant_error', 'گیر در کسره اضافه/بی‌اعرابی')]
    }));
    expect(out).toHaveLength(1);
    expect(out[0].targetKey).toBe('dyslexia');
    expect(out[0].band).toBe('danger');
  });

  it('خطای غالب «روان ولی بی‌درک» → زمینهٔ نرم زبان و گفتار', () => {
    const s = one(probeContextSignalsOf(ev('ce-probe-read-v2', {
      subscaleScores: [ss('main', 100, 100, 'ok'), ss('accuracy', 99, 100, 'ok')],
      chips: [chip('chip_dominant_error', 'روان ولی بی‌درک')]
    })));
    expect(s.targetKey).toBe('speech_language');
    expect(s.band).toBe('warn');
    expect(s.weight).toBe(0.5);
  });

  it('پرچم info «با کمک» وزن را نصف می‌کند، صفر نمی‌شود و در fa و conditionFa دیده می‌شود', () => {
    const s = one(probeContextSignalsOf({ ...readPhonological(), analysis: { ...(readPhonological().analysis as Analysis), flags: [infoFlag(ASSISTED_FLAG)] } }));
    expect(s.weight).toBe(0.5);
    expect(s.conditionFa).toBe('با کمک');
    expect(s.fa).toContain('با کمک');
    expect(s.fa).toContain('با احتیاط');
  });

  it('پرچم info «خسته/پرت» روی زمینهٔ warn → وزن ۰٫۲۵', () => {
    const base = readWarnOnly();
    const s = one(probeContextSignalsOf({ ...base, analysis: { ...(base.analysis as Analysis), flags: [infoFlag(FATIGUED_FLAG)] } }));
    expect(s.weight).toBe(0.25);
    expect(s.conditionFa).toBe('خسته/پرت');
    expect(s.fa).toContain('خسته/پرت');
  });

  it('چیپ شرایط اجرا بدون پرچم هم وزن را نصف می‌کند', () => {
    const base = readPhonological();
    const s = one(probeContextSignalsOf({ ...base, analysis: { ...(base.analysis as Analysis), chips: [chip('chip_condition', 'کمکی')] } }));
    expect(s.conditionFa).toBe('با کمک');
    expect(s.weight).toBe(0.5);
    const fatigued = one(probeContextSignalsOf({ ...base, analysis: { ...(base.analysis as Analysis), chips: [chip('chip_condition', 'خسته/پرت')] } }));
    expect(fatigued.conditionFa).toBe('خسته/پرت');
    expect(fatigued.weight).toBe(0.5);
  });

  it('شرایط «مستقل» وزن را تغییر نمی‌دهد', () => {
    const base = readPhonological();
    const s = one(probeContextSignalsOf({ ...base, analysis: { ...(base.analysis as Analysis), chips: [chip('chip_condition', 'مستقل')] } }));
    expect(s.conditionFa).toBeNull();
    expect(s.weight).toBe(1);
  });

  it('پرچم بدون kind info وزن را نصف نمی‌کند', () => {
    const base = readPhonological();
    const s = one(probeContextSignalsOf({ ...base, analysis: { ...(base.analysis as Analysis), flags: [{ key: 'tool_1', label: `ارجاع ${ASSISTED_FLAG}`, value: 1, kind: 'referral' }] } }));
    expect(s.conditionFa).toBeNull();
    expect(s.weight).toBe(1);
    const noKind = one(probeContextSignalsOf({ ...base, analysis: { ...(base.analysis as Analysis), flags: [{ key: 'tool_1', label: ASSISTED_FLAG, value: 1 }] } }));
    expect(noKind.weight).toBe(1);
  });

  it('پروب حساب: محاسبه در حد انتظار + مسئلهٔ کلامی فقط با توصیح کلامی → زمینهٔ زبان و گفتار (warn)', () => {
    const s = one(probeContextSignalsOf(ev('ce-probe-calc-v2', {
      subscaleScores: [ss('main', 100, 100, 'ok'), ss('number_sense', 9, 10, 'ok')],
      chips: [chip('chip_calc_pct', '۱۰۰٪'), chip('chip_word_problem', 'با توصیح کلامی')]
    })));
    expect(s.probeKind).toBe('calc');
    expect(s.targetKey).toBe('speech_language');
    expect(s.band).toBe('warn');
    expect(s.weight).toBe(0.5);
    expect(s.diagnosticAllowed).toBe(false);
    expect(s.fa).toContain('نه نشانهٔ تشخیصی');
  });

  it('پروب حساب با توصیح کلامی ولی محاسبهٔ ضعیف → بدون سیگنال', () => {
    expect(probeContextSignalsOf(ev('ce-probe-calc-v2', {
      subscaleScores: [ss('main', 50, 100, 'danger')],
      chips: [chip('chip_word_problem', 'با توصیح کلامی')]
    }))).toEqual([]);
  });

  it('پروب حساب معمولی، الگوی ناشناخته، رویداد null و پروب v۱ → []', () => {
    expect(probeContextSignalsOf(ev('ce-probe-calc-v2', {
      subscaleScores: [ss('main', 100, 100, 'ok'), ss('number_sense', 2, 10, 'danger')],
      chips: [chip('chip_word_problem', 'با تصویر/جسم ملموس')]
    }))).toEqual([]);
    expect(probeContextSignalsOf(ev('ce-probe-read-v2', {
      subscaleScores: [ss('main', 100, 100, 'ok'), ss('accuracy', 97, 100, 'ok'), ss('comprehension', 3, 3, 'ok')],
      chips: [chip('chip_dominant_error', 'عجله')]
    }))).toEqual([]);
    expect(probeContextSignalsOf(null)).toEqual([]);
    expect(probeContextSignalsOf(undefined)).toEqual([]);
    expect(probeContextSignalsOf({ ...readPhonological(), toolKey: 'ce-probe-read-v1' })).toEqual([]);
    expect(probeContextSignalsOf({ ...readPhonological(), analysis: null })).toEqual([]);
  });

  it('داده ناقص یا خارج از محدوده → []', () => {
    for (const dataStatus of ['partial_draft', 'out_of_range'] as const) {
      expect(probeContextSignalsOf({ ...readPhonological(), analysis: { ...(readPhonological().analysis as Analysis), dataStatus } })).toEqual([]);
    }
  });

  it('fa بدون درصد و بدون ادعای تشخیصی', () => {
    const all = [
      ...probeContextSignalsOf(readPhonological()),
      ...probeContextSignalsOf(readWarnOnly()),
      ...probeContextSignalsOf(ev('ce-probe-write-v2', { chips: [chip('chip_quality', 'خستگی دست')] })),
      ...probeContextSignalsOf(ev('ce-probe-calc-v2', { subscaleScores: [ss('main', 100, 100, 'ok')], chips: [chip('chip_word_problem', 'با توصیح کلامی')] }))
    ];
    expect(all.length).toBeGreaterThanOrEqual(4);
    for (const s of all) {
      expect(s.fa).not.toContain('٪');
      expect(s.fa).not.toContain('%');
      expect(s.fa).not.toMatch(/\d/);
      expect(s.fa).not.toContain('DSM');
      expect(s.diagnosticAllowed).toBe(false);
    }
  });
});
