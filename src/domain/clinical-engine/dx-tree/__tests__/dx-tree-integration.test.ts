import { describe, expect, it } from 'vitest';
import type { EvidenceEvent } from '../../types';
import { engineFactsOf, runInference } from '../../infer';
import { WECHSLER_NOTE_FSIQ_NOT_COMPUTABLE, WECHSLER_NOTE_FSIQ_SCATTER } from '../../wechsler-guard';
import { FSIQ_BAND_BIF, ID_PATH_MAX_FSIQ, SCATTER_UNIFORM_MAX } from '../../rules';
import { treeViewOf } from '../view';
import { symptomTally } from '../criterion-tally';
import { DX_FSIQ70_NOTE_FA } from '../knowledge';

interface EvOpts {
  eventId?: string;
  occurredAt?: string;
  informantId?: string | null;
  informantRole?: string | null;
  analysis?: EvidenceEvent['analysis'];
}

let eventSeq = 0;

function ev(toolKey: string, payload: Record<string, { value: string; label: string }>, opts: EvOpts = {}): EvidenceEvent {
  eventSeq += 1;
  return {
    eventId: opts.eventId ?? `evt-${toolKey}-${eventSeq}`,
    toolKey,
    typeTitle: toolKey,
    status: 'completed',
    occurredAt: opts.occurredAt ?? '2026-12-20T10:00:00.000Z',
    payload,
    analysis: opts.analysis ?? null,
    bands: null,
    subscales: null,
    informantId: opts.informantId ?? null,
    informantRole: opts.informantRole ?? null
  };
}

function anamnesisEvent(chiefFa: string, extra: Record<string, string> = {}): EvidenceEvent {
  const payload: Record<string, { value: string; label: string }> = {
    chief_complaint: { value: chiefFa, label: 'شکایت اصلی' }
  };
  for (const [key, value] of Object.entries(extra)) payload[key] = { value, label: key };
  return ev('ce-anamnesis-v3', payload, { informantRole: 'parent' });
}

function endorsedEvent(toolKey: string, itemRefs: readonly string[], opts: EvOpts, value = '2'): EvidenceEvent {
  const payload: Record<string, { value: string; label: string }> = {};
  for (const ref of itemRefs) payload[ref] = { value, label: ref };
  return ev(toolKey, payload, opts);
}

interface WechslerOpts {
  fsiq: number;
  indexScatter?: number;
  computableFsiq?: boolean;
}

function wechslerEvent(opts: WechslerOpts): EvidenceEvent {
  const scatter = opts.indexScatter ?? 4;
  const computableFsiq = opts.computableFsiq ?? true;
  return ev('ce-wechsler-w4-v1', {
    engine_output: {
      value: JSON.stringify({
        ok: true,
        snapshot: { fsiq: opts.fsiq, indexScatter: scatter, computable: { FSIQ: computableFsiq, VCI: true, PRI: true, WMI: true, PSI: true } },
        profile: {
          fsiq: opts.fsiq,
          indexScatter: scatter,
          fsiqBand: null,
          vci: { scaled: 100 },
          pri: { scaled: 100 },
          wmi: { scaled: 100 },
          psi: { scaled: 100 }
        }
      }),
      label: 'خروجی موتور'
    }
  });
}

function idAdaptEvent(score: number, band: string, color: 'danger' | 'ok'): EvidenceEvent {
  return ev('ce-id-adapt-v1', {}, {
    analysis: {
      score,
      band,
      answered: 8,
      total: 12,
      maxScore: 12,
      subscaleScores: [{ id: 'id_adapt', name: 'انطباق روزمره', score, max: 12, band, color }]
    }
  });
}

const ID_ADAPT_LOW = idAdaptEvent(8, 'پایین', 'danger');
const ID_ADAPT_NORMAL = idAdaptEvent(12, 'نرمال', 'ok');
const GRAY_ZONE_NOTE = 'نیازمند ارزیابی تکمیلی';

function hypothesisOf(output: ReturnType<typeof treeViewOf>, nodeId: string) {
  return output.hypotheses.find((h) => h.nodeId === nodeId) ?? null;
}

function criterionOf(output: ReturnType<typeof treeViewOf>, nodeId: string, criterionId: string) {
  return hypothesisOf(output, nodeId)?.criteria.find((c) => c.id === criterionId) ?? null;
}

function screenOf(output: ReturnType<typeof treeViewOf>, nodeId: string) {
  return output.screens.find((s) => s.nodeId === nodeId) ?? null;
}

describe('dx-tree integration — ناحیهٔ خاکستری BIF در treeViewOf', () => {
  it('هوش‌بهر ۷۲ با انطباق پایین: dx-a1-id در سطح مطرح‌شده می‌ماند و یادداشت «نیازمند ارزیابی تکمیلی» ثبت می‌شود', () => {
    const output = treeViewOf([anamnesisEvent('خواندن مشکل دارد'), wechslerEvent({ fsiq: 72 }), ID_ADAPT_LOW]);
    const a1 = screenOf(output, 'dx-a1-id');
    expect(a1).not.toBeNull();
    expect(a1?.status).toBe('candidate');
    expect(a1?.basisFa).toContain('فعال‌سازی از شکایت');
    expect(output.referrals.some((r) => r.nodeId === 'dx-a1-id')).toBe(false);
    expect(output.coverageFa.some((line) => line.includes('۷۱ تا ۷۵') && line.includes(GRAY_ZONE_NOTE))).toBe(true);
    expect(output.noteFa).not.toContain(DX_FSIQ70_NOTE_FA);
  });

  it('هوش‌بهر ۸۴ با انطباق پایین: مرز بالای BIF هم ارجاع نمی‌خورد ولی یادداشت ناحیهٔ خاکستری ثبت نمی‌شود', () => {
    const output = treeViewOf([anamnesisEvent('خواندن مشکل دارد'), wechslerEvent({ fsiq: FSIQ_BAND_BIF.max }), ID_ADAPT_LOW]);
    const a1 = screenOf(output, 'dx-a1-id');
    expect(a1?.status).toBe('candidate');
    expect(output.referrals.some((r) => r.nodeId === 'dx-a1-id')).toBe(false);
    expect(output.coverageFa.some((line) => line.includes(GRAY_ZONE_NOTE))).toBe(false);
    expect(output.noteFa).not.toContain(DX_FSIQ70_NOTE_FA);
  });

  it('هوش‌بهر ۷۰ با انطباق عادی: نه ارجاع ناتوانی هوشی، نه یادداشت ناحیهٔ خاکستری، نه یادداشت مرز ۷۰', () => {
    const output = treeViewOf([anamnesisEvent('خواندن مشکل دارد'), wechslerEvent({ fsiq: ID_PATH_MAX_FSIQ }), ID_ADAPT_NORMAL]);
    const a1 = screenOf(output, 'dx-a1-id');
    expect(a1?.status).toBe('candidate');
    expect(output.referrals.some((r) => r.nodeId === 'dx-a1-id')).toBe(false);
    expect(output.coverageFa.some((line) => line.includes(GRAY_ZONE_NOTE))).toBe(false);
    expect(output.noteFa).not.toContain(DX_FSIQ70_NOTE_FA);
  });

  it('هوش‌بهر ۷۰ با انطباق عادی یا ثبت‌نشده استثنای «نقص ذهنی» را تعیین‌کننده اعمال نمی‌کند', () => {
    for (const adaptEvent of [ID_ADAPT_NORMAL, null]) {
      const label = adaptEvent === null ? 'انطباق ثبت‌نشده' : 'انطباق عادی';
      const events = [anamnesisEvent('خواندن مشکل دارد'), wechslerEvent({ fsiq: ID_PATH_MAX_FSIQ })];
      if (adaptEvent) events.push(adaptEvent);
      const output = treeViewOf(events);
      const read = hypothesisOf(output, 'dx-a5-read');
      expect(read?.status, label).toBe('insufficient_information');
      expect(read?.activeRule, label).toBe('rule-08');
      expect(output.coverageFa.some((line) => line.includes('نقص ذهنی')), label).toBe(true);
      expect(output.referrals.some((r) => r.nodeId === 'dx-a1-id'), label).toBe(false);
    }
  });
});

describe('dx-tree integration — گیت وکسلر در treeViewOf', () => {
  it('computable FSIQ:false — wFacts.fsiq تهی است، نمایه‌ها usable می‌مانند و dx-a1-id ارجاع نمی‌شود', () => {
    const events = [anamnesisEvent('خواندن مشکل دارد'), wechslerEvent({ fsiq: 65, computableFsiq: false }), ID_ADAPT_LOW];
    const wFacts = engineFactsOf(events).wFacts;
    expect(wFacts.fsiq).toBeNull();
    expect(wFacts.fsiqUsable).toBe(false);
    expect(wFacts.band).toBeNull();
    expect(wFacts.indexScatter).toBe(4);
    expect(wFacts.vci).toBe(100);
    expect(wFacts.indexUsable).toEqual({ vci: true, pri: true, wmi: true, psi: true });
    expect(wFacts.notesFa).toEqual([WECHSLER_NOTE_FSIQ_NOT_COMPUTABLE]);
    expect(runInference(events).discrepancies).toContain(WECHSLER_NOTE_FSIQ_NOT_COMPUTABLE);
    const output = treeViewOf(events);
    expect(screenOf(output, 'dx-a1-id')?.status).toBe('candidate');
    expect(output.referrals.some((r) => r.nodeId === 'dx-a1-id')).toBe(false);
    const surfaced = [...output.coverageFa, ...output.noteFa].join('\n');
    expect(surfaced).toContain(WECHSLER_NOTE_FSIQ_NOT_COMPUTABLE);
  });

  it('indexScatter ۲۵ — FSIQ خام ۶۵ کنار گذاشته می‌شود و خط قرمز ناتوانی هوشی در درخت فعال نمی‌شود', () => {
    const events = [anamnesisEvent('خواندن مشکل دارد'), wechslerEvent({ fsiq: 65, indexScatter: SCATTER_UNIFORM_MAX + 2 }), ID_ADAPT_LOW];
    const wFacts = engineFactsOf(events).wFacts;
    expect(wFacts.fsiq).toBeNull();
    expect(wFacts.fsiqUsable).toBe(false);
    expect(wFacts.indexScatter).toBe(SCATTER_UNIFORM_MAX + 2);
    expect(wFacts.notesFa).toEqual([WECHSLER_NOTE_FSIQ_SCATTER]);
    const output = treeViewOf(events);
    expect(screenOf(output, 'dx-a1-id')?.status).toBe('candidate');
    expect(output.referrals.some((r) => r.nodeId === 'dx-a1-id')).toBe(false);
    const surfaced = [...output.coverageFa, ...output.noteFa].join('\n');
    expect(surfaced).toContain(WECHSLER_NOTE_FSIQ_SCATTER);
    expect(surfaced).not.toContain('خط قرمز');
  });
});

describe('dx-tree integration — مسیر SCARED نسخهٔ ۱', () => {
  it('زیرمقیاس gad در ce-scared-p-v1 با نمرهٔ ۱۰ غربال dx-b5-gad را عبور می‌دهد و در under_evaluation می‌ماند', () => {
    const scared = ev('ce-scared-p-v1', {}, {
      informantId: 'parent-1',
      analysis: {
        score: 34,
        band: 'danger',
        answered: 39,
        total: 39,
        maxScore: 117,
        subscaleScores: [{ id: 'gad', name: 'نگرانی فراگیر', score: 10, max: 27, band: 'خطر', color: 'danger' }]
      }
    });
    const output = treeViewOf([scared]);
    const gad = screenOf(output, 'dx-b5-gad');
    expect(gad).not.toBeNull();
    expect(gad?.status).toBe('under_evaluation');
    expect(gad?.basisFa).toContain('زیرمقیاس gad برابر ۱۰ با برش ۹');
    expect(output.complaints).toEqual([]);
    expect(output.referrals.some((r) => r.nodeId === 'dx-b5-gad')).toBe(false);
    expect(screenOf(output, 'dx-b3-phobia')?.status).toBe('under_evaluation');
  });
});

describe('dx-tree integration — گره‌های سطح یک کم‌آزمون', () => {
  const WRI_REFS = ['wA1', 'wA2', 'wA3', 'wA4', 'wA5'] as const;
  const CALC_REFS = ['cA1', 'cA2', 'cA3', 'cA4', 'cA5'] as const;
  const LANG_REFS = ['spL1', 'spL2', 'spL3', 'spL4', 'spL5', 'spL6'] as const;
  const clinician = (informantId: string): EvOpts => ({ informantId, informantRole: 'clinician' });

  it('dx-a5-write — تأیید wA1..wA5 توسط دو پرکنندهٔ متمایز ملاک cA را محقق می‌کند و فرضیه در اطلاعات ناکافی می‌ماند', () => {
    const output = treeViewOf([
      anamnesisEvent('املا مشکل دارد'),
      endorsedEvent('ce-sld-wri-v1', WRI_REFS, clinician('clinician-1')),
      endorsedEvent('ce-sld-wri-v1', WRI_REFS, clinician('clinician-2'))
    ]);
    const write = hypothesisOf(output, 'dx-a5-write');
    expect(write).not.toBeNull();
    expect(write?.status).toBe('insufficient_information');
    expect(write?.activeRule).toBe('rule-08');
    const cA = criterionOf(output, 'dx-a5-write', 'dx-a5-write.cA');
    expect(cA?.value).toBe('present');
    expect(cA?.basisFa).toBe('نگاشت موتور — dysgraphia.a1: محقق، dysgraphia.a2: محقق، dysgraphia.a3: محقق');
    expect(cA?.sourcesFa).toEqual(['ce-sld-wri-v1']);
    expect(criterionOf(output, 'dx-a5-write', 'dx-a5-write.cB')?.value).toBe('not_assessed');
    expect(criterionOf(output, 'dx-a5-write', 'dx-a5-write.cC')?.value).toBe('not_assessed');
    expect(criterionOf(output, 'dx-a5-write', 'dx-a5-write.cD')?.value).toBe('uncertain');
    expect(write?.insufficientFa.some((line) => line.includes('سنجهٔ استاندارد'))).toBe(true);
  });

  it('dx-a5-write — تأیید کامل توسط یک پرکننده cA را uncertain می‌کند نه محقق', () => {
    const output = treeViewOf([
      anamnesisEvent('املا مشکل دارد'),
      endorsedEvent('ce-sld-wri-v1', WRI_REFS, clinician('clinician-1'))
    ]);
    const cA = criterionOf(output, 'dx-a5-write', 'dx-a5-write.cA');
    expect(cA?.value).toBe('uncertain');
    expect(cA?.basisFa).toContain('dysgraphia.a1: نامشخص');
    expect(hypothesisOf(output, 'dx-a5-write')?.status).toBe('insufficient_information');
  });

  it('dx-a5-math — تأیید cA1..cA5 توسط دو پرکنندهٔ متمایز ملاک cA را محقق می‌کند', () => {
    const output = treeViewOf([
      anamnesisEvent('ریاضی مشکل دارد'),
      endorsedEvent('ce-sld-calc-v1', CALC_REFS, clinician('clinician-1')),
      endorsedEvent('ce-sld-calc-v1', CALC_REFS, clinician('clinician-2'))
    ]);
    const math = hypothesisOf(output, 'dx-a5-math');
    expect(math).not.toBeNull();
    expect(math?.status).toBe('insufficient_information');
    const cA = criterionOf(output, 'dx-a5-math', 'dx-a5-math.cA');
    expect(cA?.value).toBe('present');
    expect(cA?.basisFa).toBe('نگاشت موتور — dyscalculia.a1: محقق، dyscalculia.a2: محقق، dyscalculia.a3: محقق');
    expect(criterionOf(output, 'dx-a5-math', 'dx-a5-math.cB')?.value).toBe('not_assessed');
    expect(criterionOf(output, 'dx-a5-math', 'dx-a5-math.cD')?.value).toBe('uncertain');
    expect(output.warnings.map((w) => w.code)).toEqual([]);
    expect(screenOf(output, 'dx-a1-id')?.status).toBe('candidate');
  });

  it('dx-a6-lang — موتور speech.a1 را محقق می‌کند ولی ملاک دستی cA در درخت ارزیابی‌نشده می‌ماند و ارجاع گفتاردرمانگر ثبت می‌شود', () => {
    const events = [
      anamnesisEvent('تأخیر گفتار'),
      endorsedEvent('ce-speech-criteria-v1', LANG_REFS, clinician('clinician-1')),
      endorsedEvent('ce-speech-criteria-v1', LANG_REFS, clinician('clinician-2'))
    ];
    const engineCriterion = runInference(events).criteria.find((c) => c.targetKey === 'speech_language' && c.criterionId === 'speech.a1');
    expect(engineCriterion?.status).toBe('met');
    const output = treeViewOf(events);
    const lang = hypothesisOf(output, 'dx-a6-lang');
    expect(lang).not.toBeNull();
    expect(lang?.status).toBe('insufficient_information');
    const cA = criterionOf(output, 'dx-a6-lang', 'dx-a6-lang.cA');
    expect(cA?.value).toBe('not_assessed');
    expect(cA?.sourcesFa).toEqual([]);
    expect(cA?.basisFa).toContain('ابزار استاندارد زبان در مرکز نیست');
    expect(criterionOf(output, 'dx-a6-lang', 'dx-a6-lang.cD')?.value).toBe('uncertain');
    expect(output.referrals.some((r) => r.nodeId === 'dx-a6-lang' && r.targetFa === 'گفتاردرمانگر')).toBe(true);
    expect(output.warnings.some((w) => w.code === 'wrn-04' && w.stop === 'suspend')).toBe(true);
  });

  it('dx-a10-dcd — DCDQ زیر برش سن ۸ سال (۹۶ ماه) ملاک cA را محقق می‌کند', () => {
    const dcdq = ev('ce-dcdq-v1', Object.fromEntries(Array.from({ length: 15 }, (_, i) => [`d${String(i + 1).padStart(2, '0')}`, { value: '2', label: 'd' }])), {
      informantRole: 'parent',
      analysis: { score: 30, band: 'بسته به سن — با مرزِ سنی مقایسه شود', answered: 15, total: 15, maxScore: 75 }
    });
    const output = treeViewOf([anamnesisEvent('ناهماهنگی'), dcdq], { studentAgeMonths: 96 });
    const dcd = hypothesisOf(output, 'dx-a10-dcd');
    expect(dcd).not.toBeNull();
    expect(dcd?.status).toBe('insufficient_information');
    expect(dcd?.activeRule).toBe('rule-08');
    const cA = criterionOf(output, 'dx-a10-dcd', 'dx-a10-dcd.cA');
    expect(cA?.value).toBe('present');
    expect(cA?.basisFa).toBe('نگاشت موتور — dcd.a: محقق');
    expect(cA?.sourcesFa).toEqual(['ce-dcdq-v1']);
    expect(criterionOf(output, 'dx-a10-dcd', 'dx-a10-dcd.cB')?.value).toBe('not_assessed');
    expect(criterionOf(output, 'dx-a10-dcd', 'dx-a10-dcd.cC')?.value).toBe('not_assessed');
    expect(criterionOf(output, 'dx-a10-dcd', 'dx-a10-dcd.cD')?.value).toBe('uncertain');
  });

  it('dx-a10-dcd — بدون سن دانش‌آموز ملاک cA ارزیابی‌نشده می‌ماند و شکاف سن در پوشش اعلام می‌شود', () => {
    const dcdq = ev('ce-dcdq-v1', Object.fromEntries(Array.from({ length: 15 }, (_, i) => [`d${String(i + 1).padStart(2, '0')}`, { value: '2', label: 'd' }])), {
      informantRole: 'parent',
      analysis: { score: 30, band: 'بسته به سن — با مرزِ سنی مقایسه شود', answered: 15, total: 15, maxScore: 75 }
    });
    const output = treeViewOf([anamnesisEvent('ناهماهنگی'), dcdq]);
    const cA = criterionOf(output, 'dx-a10-dcd', 'dx-a10-dcd.cA');
    expect(cA?.value).toBe('not_assessed');
    expect(cA?.basisFa).toBe('نگاشت موتور — dcd.a: ارزیابی‌نشده');
    expect(hypothesisOf(output, 'dx-a10-dcd')?.status).toBe('insufficient_information');
    const surfaced = [...output.coverageFa, ...output.noteFa].join('\n');
    expect(surfaced).toContain('تاریخ تولد');
  });
});

describe('dx-tree integration — توقف wrn-05 از مسیر شرح‌حال', () => {
  it('کلیدواژهٔ خودکشی در شکایت اصلی مسیر را متوقف می‌کند و همهٔ فرضیه‌ها و غربال‌ها not_considered می‌شوند', () => {
    const output = treeViewOf([anamnesisEvent('خواندن مشکل دارد و خودکشی')]);
    const wrn05 = output.warnings.find((w) => w.code === 'wrn-05');
    expect(wrn05).toBeDefined();
    expect(wrn05?.stop).toBe('halt');
    expect(wrn05?.referToFa).toContain('روان‌پزشک کودک');
    expect(output.complaints.map((c) => c.code)).toEqual(['in-read']);
    expect(output.hypotheses.map((h) => h.nodeId)).toEqual(['dx-a5-read', 'dx-a3-adhd', 'dx-a6-lang']);
    for (const h of output.hypotheses) {
      expect(h.status).toBe('not_considered');
      expect(h.activeRule).toBeNull();
      expect(h.criteria).toHaveLength(0);
      expect(h.supportsFa).toEqual([]);
      expect(h.noteFa).toContain('متوقف شده است');
    }
    expect(screenOf(output, 'dx-a1-id')?.status).toBe('not_considered');
    expect(output.referrals.some((r) => r.reasonFa.startsWith('wrn-05'))).toBe(true);
    expect(output.coverageFa.some((line) => line.includes('استنتاج تشخیصی اجرا نشد'))).toBe(true);
    expect(output.noteFa.some((line) => line.includes('wrn-05'))).toBe(true);
  });

  it('متن ایمنی بدون کلیدواژهٔ شکایت هیچ گرهی برای نمایش متوقف‌شده ندارد ولی هشدار halt و ارجاع ثبت می‌شود', () => {
    const output = treeViewOf([anamnesisEvent('خودکشی')]);
    expect(output.warnings.map((w) => `${w.code}:${w.stop}`)).toEqual(['wrn-05:halt']);
    expect(output.complaints).toEqual([]);
    expect(output.hypotheses).toEqual([]);
    expect(output.screens).toEqual([]);
    expect(output.referrals).toHaveLength(1);
    expect(output.referrals[0].targetFa).toContain('روان‌پزشک کودک');
    expect(output.coverageFa.some((line) => line.includes('استنتاج تشخیصی اجرا نشد'))).toBe(true);
  });
});

describe('dx-tree integration — ترکیب هویت پرکننده', () => {
  const REFS_7 = ['s01', 's02', 's03', 's04', 's05', 's06', 's07'] as const;
  const byId = endorsedEvent('ce-snap-iv-p-v1', REFS_7, { informantId: '5', informantRole: null }, '3');
  const byRole = endorsedEvent('ce-snap-iv-p-v1', REFS_7, { informantId: null, informantRole: 'mother' }, '3');

  it('symptomTally رویداد با informantId و رویداد با informantRole را یک پرکنندهٔ هویت‌دار و یک رویداد نقش‌محور بی‌شمارش می‌گیرد', () => {
    const tally = symptomTally({ events: [byId, byRole], toolKey: 'ce-snap-iv-p-v1', itemRefs: REFS_7, passScore: 2 });
    expect(tally.distinctInformants).toBe(1);
    expect(tally.anonymousAnswered).toBe(1);
    expect(tally.endorsedItems).toEqual([...REFS_7]);
    expect(tally.sourcesFa).toEqual(['ce-snap-iv-p-v1']);
    expect(tally.basisFa).toContain('پرکننده‌های متمایز: ۱');
    expect(tally.basisFa).toContain('ترکیب رویداد هویت‌دار و نقش‌محور');
  });

  it('treeViewOf همین ترکیب را برای dx-a3-adhd.cA و adhd.c دو-منبع مستقل نمی‌گیرد', () => {
    const output = treeViewOf([anamnesisEvent('حواس‌پرتی'), byId, byRole]);
    const cA = criterionOf(output, 'dx-a3-adhd', 'dx-a3-adhd.cA');
    expect(cA?.value).toBe('uncertain');
    expect(cA?.basisFa).toContain('ترکیب رویداد هویت‌دار و بی‌هویت');
    const cD = criterionOf(output, 'dx-a3-adhd', 'dx-a3-adhd.cD');
    expect(cD?.value).toBe('uncertain');
    expect(hypothesisOf(output, 'dx-a3-adhd')?.status).toBe('insufficient_information');
  });

  it('دو رویداد با همان informantId فقط یک پرکننده می‌شمارند و cA نامشخص می‌ماند', () => {
    const output = treeViewOf([
      anamnesisEvent('حواس‌پرتی'),
      endorsedEvent('ce-snap-iv-p-v1', REFS_7, { informantId: '5', informantRole: null }, '3'),
      endorsedEvent('ce-snap-iv-p-v1', REFS_7, { informantId: '5', informantRole: null }, '3')
    ]);
    const cA = criterionOf(output, 'dx-a3-adhd', 'dx-a3-adhd.cA');
    expect(cA?.value).toBe('uncertain');
    expect(cA?.basisFa).toContain('۱ پرکنندهٔ متمایز');
    expect(criterionOf(output, 'dx-a3-adhd', 'dx-a3-adhd.cD')?.value).toBe('uncertain');
  });

  it('دو رویداد بی‌هویت با قاعدهٔ قدیمی دو-منبع محقق می‌شوند', () => {
    const anonymous = [endorsedEvent('ce-snap-iv-p-v1', REFS_7, {}, '3'), endorsedEvent('ce-snap-iv-p-v1', REFS_7, {}, '3')];
    const tally = symptomTally({ events: anonymous, toolKey: 'ce-snap-iv-p-v1', itemRefs: REFS_7, passScore: 2 });
    expect(tally.distinctInformants).toBe(0);
    expect(tally.anonymousAnswered).toBe(2);
    expect(tally.basisFa).toContain('دو رویداد بی‌هویت');
    const output = treeViewOf([anamnesisEvent('حواس‌پرتی'), ...anonymous]);
    const cA = criterionOf(output, 'dx-a3-adhd', 'dx-a3-adhd.cA');
    expect(cA?.value).toBe('present');
    expect(cA?.basisFa).toContain('دو رویداد بی‌هویت — مطابق قاعدهٔ دو-منبع قدیمی');
  });
});
