import { describe, expect, it } from 'vitest';
import type { EvidenceEvent } from '../../types';
import { treeViewOf } from '../view';

interface EvOpts {
  eventId?: string;
  occurredAt?: string;
  informantId?: string | null;
  informantRole?: string | null;
}

function ev(toolKey: string, payload: Record<string, { value: string; label: string }>, opts: EvOpts = {}): EvidenceEvent {
  return {
    eventId: opts.eventId ?? `evt-${toolKey}-${Math.random().toString(36).slice(2, 8)}`,
    toolKey,
    typeTitle: toolKey,
    status: 'completed',
    occurredAt: opts.occurredAt ?? '2026-12-20T10:00:00.000Z',
    payload,
    analysis: null,
    bands: null,
    subscales: null,
    informantId: opts.informantId ?? null,
    informantRole: opts.informantRole ?? null
  };
}

function anamnesisEvent(chiefFa: string): EvidenceEvent {
  return ev('ce-anamnesis-v3', { chief_complaint: { value: chiefFa, label: 'شکایت اصلی' } }, { informantRole: 'parent' });
}

function snapEvent(informantId: string, endorsedCount: number, toolKey = 'ce-snap-iv-p-v1'): EvidenceEvent {
  const payload: Record<string, { value: string; label: string }> = {};
  const refs = ['s01', 's02', 's03', 's04', 's05', 's06', 's07', 's08', 's09'];
  refs.forEach((ref, i) => {
    payload[ref] = { value: i < endorsedCount ? '3' : '0', label: ref };
  });
  return ev(toolKey, payload, { informantId, informantRole: toolKey.includes('-t-') ? 'teacher' : 'parent' });
}

function anamnesisV4Event(values: Record<string, string>, occurredAt = '2026-12-20T09:00:00.000Z'): EvidenceEvent {
  const payload: Record<string, { value: string; label: string }> = {};
  for (const [key, value] of Object.entries(values)) payload[key] = { value, label: key };
  return ev('ce-anamnesis-v4', payload, { occurredAt, informantRole: 'clinician' });
}

const ANAMNESIS_V4_GAP_FA = 'اکنون از شرح‌حال نسخهٔ ۴ خوانده می‌شود؛ تا آن زمان ارزیابی‌نشده می‌ماند';
const V4_IDS = ['dx-a3-adhd.cB', 'dx-a3-adhd.cC', 'dx-a3-adhd.cE', 'dx-a5-read.cC', 'dx-a5-write.cC', 'dx-a5-math.cC'];

function hypothesisOf(output: ReturnType<typeof treeViewOf>, nodeId: string) {
  return output.hypotheses.find((h) => h.nodeId === nodeId) ?? null;
}

function criterionOf(output: ReturnType<typeof treeViewOf>, nodeId: string, criterionId: string) {
  return hypothesisOf(output, nodeId)?.criteria.find((c) => c.id === criterionId) ?? null;
}

describe('dx-tree anamnesis v4 — ماشینی‌شدن شروع و مدت و اختلال ADHD', () => {
  it('onset=۲ و duration=۸ و impairment=۲ — cB و cC و cE محقق می‌شوند و فرضیه با پنج ملاک محقق و استثنای باز به «شواهد حمایتی دارد» می‌رسد نه تأیید', () => {
    const output = treeViewOf([
      anamnesisEvent('حواس‌پرتی شدید در کلاس'),
      snapEvent('parent-1', 7),
      snapEvent('teacher-1', 7, 'ce-snap-iv-t-v1'),
      anamnesisV4Event({ onset_before_12: '2', duration_months: '8', impairment_visible: '2', multi_setting: '2' })
    ]);
    const adhd = hypothesisOf(output, 'dx-a3-adhd');
    expect(adhd).not.toBeNull();
    const cB = criterionOf(output, 'dx-a3-adhd', 'dx-a3-adhd.cB');
    expect(cB?.value).toBe('present');
    expect(cB?.sourcesFa).toEqual(['ce-anamnesis-v4']);
    expect(cB?.basisFa).toContain('شروع پیش از ۱۲ سالگی');
    expect(cB?.basisFa).toContain('بله');
    expect(cB?.basisFa).toContain('نمره ۲');
    const cC = criterionOf(output, 'dx-a3-adhd', 'dx-a3-adhd.cC');
    expect(cC?.value).toBe('present');
    expect(cC?.basisFa).toContain('مدت نشانه‌ها');
    expect(cC?.basisFa).toContain('۸ ماه');
    const cE = criterionOf(output, 'dx-a3-adhd', 'dx-a3-adhd.cE');
    expect(cE?.value).toBe('present');
    expect(cE?.basisFa).toContain('اختلال کارکرد درسی یا اجتماعی');
    expect(cE?.basisFa).toContain('آشکار و مکرر');
    expect(adhd?.status).toBe('supported');
    expect(adhd?.activeRule).toBe('rule-03');
    expect(adhd?.status).not.toBe('criteria_met_pending_review');
    expect(adhd?.status).not.toBe('confirmed_by_clinician');
    const cF = criterionOf(output, 'dx-a3-adhd', 'dx-a3-adhd.cF');
    expect(cF?.value).toBe('uncertain');
  });

  it('onset=۰ — ملاک شروع محقق‌نشده می‌شود و مسیر rule-06 برای پروندهٔ کامل به «شواهد حمایت نمی‌کنند» می‌رود', () => {
    const output = treeViewOf([
      anamnesisEvent('حواس‌پرتی شدید در کلاس'),
      snapEvent('parent-1', 7),
      snapEvent('teacher-1', 7, 'ce-snap-iv-t-v1'),
      anamnesisV4Event({ onset_before_12: '0', duration_months: '12', impairment_visible: '2' })
    ]);
    const cB = criterionOf(output, 'dx-a3-adhd', 'dx-a3-adhd.cB');
    expect(cB?.value).toBe('absent');
    expect(cB?.basisFa).toContain('شروع پیش از ۱۲ سالگی');
    expect(cB?.basisFa).toContain('نه');
    expect(cB?.basisFa).toContain('نمره ۰');
    const adhd = hypothesisOf(output, 'dx-a3-adhd');
    expect(adhd?.status).toBe('not_supported');
    expect(adhd?.activeRule).toBe('rule-06');
    expect(adhd?.activeRule ?? null).not.toBeNull();
    expect(adhd?.noteFa).toContain('شواهد حمایت نمی‌کنند');
  });

  it('duration=۳ ماه — ملاک مدت محقق‌نشده می‌شود و پایهٔ آن ماهِ ثبت‌شده و آستانهٔ شش‌ماهه را می‌گوید', () => {
    const output = treeViewOf([
      anamnesisEvent('حواس‌پرتی شدید در کلاس'),
      anamnesisV4Event({ onset_before_12: '2', duration_months: '3', impairment_visible: '2' })
    ]);
    const cC = criterionOf(output, 'dx-a3-adhd', 'dx-a3-adhd.cC');
    expect(cC?.value).toBe('absent');
    expect(cC?.basisFa).toContain('مدت نشانه‌ها');
    expect(cC?.basisFa).toContain('۳ ماه');
    expect(cC?.basisFa).toContain('کمتر از آستانهٔ شش ماه');
    expect(hypothesisOf(output, 'dx-a3-adhd')?.status).toBe('not_supported');
  });

  it('duration=۰ یا خالی — ملاک مدت صادقانه ارزیابی‌نشده می‌ماند و حدس زده نمی‌شود', () => {
    for (const values of [{ onset_before_12: '2', impairment_visible: '2' }, { onset_before_12: '2', duration_months: '0', impairment_visible: '2' }] as Array<Record<string, string>>) {
      const output = treeViewOf([anamnesisEvent('حواس‌پرتی شدید در کلاس'), anamnesisV4Event(values)]);
      const cC = criterionOf(output, 'dx-a3-adhd', 'dx-a3-adhd.cC');
      expect(cC?.value).toBe('not_assessed');
      expect(cC?.basisFa).toContain('مدت نشانه‌ها');
      expect(hypothesisOf(output, 'dx-a3-adhd')?.status).toBe('insufficient_information');
    }
  });

  it('impairment=۱ — ملاک اختلال نامشخص می‌شود با برچسب «کم و گاهی»', () => {
    const output = treeViewOf([anamnesisEvent('حواس‌پرتی شدید در کلاس'), anamnesisV4Event({ onset_before_12: '2', duration_months: '9', impairment_visible: '1' })]);
    const cE = criterionOf(output, 'dx-a3-adhd', 'dx-a3-adhd.cE');
    expect(cE?.value).toBe('uncertain');
    expect(cE?.basisFa).toContain('کم و گاهی');
    expect(cE?.basisFa).toContain('نمره ۱');
  });

  it('بدون رویداد نسخهٔ ۴ — هر شش ملاک ارزیابی‌نشده می‌ماند با متن شکاف پین‌شده و بدون منبع (صداقت رگرسیونی)', () => {
    const output = treeViewOf([anamnesisEvent('حواس‌پرتی شدید در کلاس و خواندن مشکل دارد و نوشتن مشکل دارد و ریاضی مشکل دارد')]);
    for (const id of V4_IDS) {
      const nodeId = id.startsWith('dx-a3-adhd') ? 'dx-a3-adhd' : id === 'dx-a5-read.cC' ? 'dx-a5-read' : id === 'dx-a5-write.cC' ? 'dx-a5-write' : 'dx-a5-math';
      const c = criterionOf(output, nodeId, id);
      expect(c, id).not.toBeNull();
      expect(c?.value, id).toBe('not_assessed');
      expect(c?.basisFa, id).toBe(ANAMNESIS_V4_GAP_FA);
      expect(c?.sourcesFa, id).toEqual([]);
    }
    const adhd = hypothesisOf(output, 'dx-a3-adhd');
    expect(adhd?.status).toBe('insufficient_information');
  });

  it('ارقام فارسی و رویداد تازه‌تر — نرمال‌سازی ۲ فارسی و برنده‌شدن آخرین رویداد نسخهٔ ۴', () => {
    const older = anamnesisV4Event({ onset_before_12: '0', duration_months: '2' }, '2026-01-10T09:00:00.000Z');
    const newer = anamnesisV4Event({ onset_before_12: '۲', duration_months: '۹' }, '2026-12-01T09:00:00.000Z');
    const output = treeViewOf([anamnesisEvent('حواس‌پرتی شدید در کلاس'), older, newer]);
    const cB = criterionOf(output, 'dx-a3-adhd', 'dx-a3-adhd.cB');
    expect(cB?.value).toBe('present');
    expect(cB?.basisFa).toContain('بله');
    const cC = criterionOf(output, 'dx-a3-adhd', 'dx-a3-adhd.cC');
    expect(cC?.value).toBe('present');
    expect(cC?.basisFa).toContain('۹ ماه');
  });

  it('فرم نسخهٔ ۴ با پاسخ خالی ملاک — ارزیابی‌نشده با پایهٔ «پاسخ معتبری نیست» و منبع ثبت‌شده', () => {
    const output = treeViewOf([anamnesisEvent('حواس‌پرتی شدید در کلاس'), anamnesisV4Event({ multi_setting: '2' })]);
    const cB = criterionOf(output, 'dx-a3-adhd', 'dx-a3-adhd.cB');
    expect(cB?.value).toBe('not_assessed');
    expect(cB?.basisFa).toContain('پاسخ معتبری برای «شروع پیش از ۱۲ سالگی» در آن نیست');
    expect(cB?.sourcesFa).toEqual(['ce-anamnesis-v4']);
    const cC = criterionOf(output, 'dx-a3-adhd', 'dx-a3-adhd.cC');
    expect(cC?.value).toBe('not_assessed');
  });
});

describe('dx-tree anamnesis v4 — شروع SLD در سال‌های مدرسه', () => {
  it('school_onset=۲ — cC هر سه گره SLD محقق می‌شود با پایهٔ «شروع در سال‌های دبستان»', () => {
    for (const [nodeId, complaint] of [['dx-a5-read', 'خواندن مشکل دارد و کند می‌خواند'], ['dx-a5-write', 'املا مشکل دارد'], ['dx-a5-math', 'ریاضی مشکل دارد']] as const) {
      const output = treeViewOf([anamnesisEvent(complaint), anamnesisV4Event({ school_onset: '2' })]);
      const cC = criterionOf(output, nodeId, `${nodeId}.cC`);
      expect(cC?.value, nodeId).toBe('present');
      expect(cC?.basisFa, nodeId).toContain('شروع در سال‌های دبستان');
      expect(cC?.basisFa, nodeId).toContain('بله');
      expect(cC?.sourcesFa, nodeId).toEqual(['ce-anamnesis-v4']);
    }
  });

  it('school_onset=۰ و school_onset=۱ — محقق‌نشده و نامشخص با برچسب دقیق پاسخ', () => {
    const absent = treeViewOf([anamnesisEvent('خواندن مشکل دارد'), anamnesisV4Event({ school_onset: '0' })]);
    const cAbsent = criterionOf(absent, 'dx-a5-read', 'dx-a5-read.cC');
    expect(cAbsent?.value).toBe('absent');
    expect(cAbsent?.basisFa).toContain('نه');
    expect(cAbsent?.basisFa).toContain('نمره ۰');
    expect(hypothesisOf(absent, 'dx-a5-read')?.status).toBe('not_supported');
    const uncertain = treeViewOf([anamnesisEvent('خواندن مشکل دارد'), anamnesisV4Event({ school_onset: '1' })]);
    const cUncertain = criterionOf(uncertain, 'dx-a5-read', 'dx-a5-read.cC');
    expect(cUncertain?.value).toBe('uncertain');
    expect(cUncertain?.basisFa).toContain('نمی‌دانم');
    expect(cUncertain?.basisFa).toContain('نمره ۱');
  });

  it('رویداد نسخهٔ ۴ با پرکردن فقط سؤال‌های ADHD — شروع SLD حدس زده نمی‌شود و ارزیابی‌نشده صادقانه می‌ماند', () => {
    const output = treeViewOf([anamnesisEvent('خواندن مشکل دارد'), anamnesisV4Event({ onset_before_12: '2', duration_months: '8', impairment_visible: '2' })]);
    const cC = criterionOf(output, 'dx-a5-read', 'dx-a5-read.cC');
    expect(cC?.value).toBe('not_assessed');
    expect(cC?.basisFa).toContain('پاسخ معتبری برای «شروع در سال‌های دبستان» در آن نیست');
    expect(cC?.sourcesFa).toEqual(['ce-anamnesis-v4']);
    const adhdCB = criterionOf(output, 'dx-a3-adhd', 'dx-a3-adhd.cB');
    expect(adhdCB?.value).toBe('present');
  });
});
