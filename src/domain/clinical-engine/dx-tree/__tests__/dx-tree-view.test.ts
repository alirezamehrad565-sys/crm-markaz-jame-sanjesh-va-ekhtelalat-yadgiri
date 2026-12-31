import { describe, expect, it } from 'vitest';
import type { EvidenceEvent } from '../../types';
import { treeViewOf } from '../view';
import { DX_KNOWLEDGE_VERSION } from '../types';

interface EvOpts {
  eventId?: string;
  occurredAt?: string;
  informantId?: string | null;
  informantRole?: string | null;
  analysis?: EvidenceEvent['analysis'];
}

function ev(toolKey: string, payload: Record<string, { value: string; label: string }>, opts: EvOpts = {}): EvidenceEvent {
  return {
    eventId: opts.eventId ?? `evt-${toolKey}-${Math.random().toString(36).slice(2, 8)}`,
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
  for (const [key, value] of Object.entries(extra)) {
    payload[key] = { value, label: key };
  }
  return ev('ce-anamnesis-v3', payload, { informantRole: 'parent' });
}

function snapEvent(informantId: string, endorsedCount: number, toolKey = 'ce-snap-iv-p-v1'): EvidenceEvent {
  const payload: Record<string, { value: string; label: string }> = {};
  const refs = ['s01', 's02', 's03', 's04', 's05', 's06', 's07', 's08', 's09'];
  refs.forEach((ref, i) => {
    payload[ref] = { value: i < endorsedCount ? '3' : '0', label: ref };
  });
  return ev(toolKey, payload, { informantId, informantRole: toolKey.includes('-t-') ? 'teacher' : 'parent' });
}

const WECHSLER_FSIQ = (fsiq: number): EvidenceEvent =>
  ev('ce-wechsler-w4-v1', {
    engine_output: {
      value: JSON.stringify({
        ok: true,
        snapshot: { fsiq, indexScatter: 4, computable: { FSIQ: true, VCI: true, PRI: true, WMI: true, PSI: true } },
        profile: { fsiq, indexScatter: 4, fsiqBand: null, vci: { scaled: 10 }, pri: { scaled: 10 }, wmi: { scaled: 10 }, psi: { scaled: 10 } }
      }),
      label: 'خروجی موتور'
    }
  });

const ID_ADAPT_LOW: EvidenceEvent = ev('ce-id-adapt-v1', {}, {
  analysis: {
    score: 8,
    band: 'پایین',
    answered: 8,
    total: 12,
    maxScore: 12,
    subscaleScores: [{ id: 'id_adapt', name: 'انطباق روزمره', score: 8, max: 12, band: 'پایین', color: 'danger' }]
  }
});

function hypothesisOf(output: ReturnType<typeof treeViewOf>, nodeId: string) {
  return output.hypotheses.find((h) => h.nodeId === nodeId) ?? null;
}

function screenOf(output: ReturnType<typeof treeViewOf>, nodeId: string) {
  return output.screens.find((s) => s.nodeId === nodeId) ?? null;
}

describe('dx-tree view — آزمون‌های پذیرش درخت مادر', () => {
  it('آزمون ۲ و ۲۰ — یک شاهد چند فرضیه فعال می‌کند و هیچ تأیید خودکاری نیست', () => {
    const output = treeViewOf([anamnesisEvent('حواس‌پرتی و پرخاشگری و مخالفت در خانه و مدرسه')]);
    const codes = output.complaints.map((c) => c.code);
    expect(codes).toContain('in-attn');
    expect(codes).toContain('in-behavior');
    expect(hypothesisOf(output, 'dx-a3-adhd')).not.toBeNull();
    expect(screenOf(output, 'dx-d1-odd')).not.toBeNull();
    for (const h of output.hypotheses) {
      expect(h.status).not.toBe('confirmed_by_clinician');
      expect(h.status).not.toBe('criteria_met_pending_review');
    }
  });

  it('آزمون ۴ — SNAP-IV مثبت به‌تنهایی ADHD را تأیید نمی‌کند', () => {
    const output = treeViewOf([
      anamnesisEvent('حواس‌پرتی شدید در کلاس'),
      snapEvent('parent-1', 8)
    ]);
    const adhd = hypothesisOf(output, 'dx-a3-adhd');
    expect(adhd).not.toBeNull();
    expect(adhd?.status).not.toBe('criteria_met_pending_review');
    expect(adhd?.status).not.toBe('confirmed_by_clinician');
    const cA = adhd?.criteria.find((c) => c.id === 'dx-a3-adhd.cA');
    expect(cA?.value).toBe('uncertain');
    expect(cA?.basisFa).toContain('دو-منبع');
  });

  it('آزمون ۸ و ۱۵ — با دو پرکنندهٔ متمایز نشانه محقق می‌شود اما بدون شروع و چندمحیطی و اختلال عملکرد بسته نمی‌شود', () => {
    const output = treeViewOf([
      anamnesisEvent('حواس‌پرتی شدید در کلاس'),
      snapEvent('parent-1', 7),
      snapEvent('teacher-1', 7, 'ce-snap-iv-t-v1')
    ]);
    const adhd = hypothesisOf(output, 'dx-a3-adhd');
    expect(adhd).not.toBeNull();
    const cA = adhd?.criteria.find((c) => c.id === 'dx-a3-adhd.cA');
    expect(cA?.value).toBe('present');
    expect(adhd?.status).not.toBe('criteria_met_pending_review');
    const gaps = adhd?.criteria.filter((c) => ['dx-a3-adhd.cB', 'dx-a3-adhd.cC', 'dx-a3-adhd.cE'].includes(c.id)) ?? [];
    for (const c of gaps) expect(c.value).toBe('not_assessed');
    const cD = adhd?.criteria.find((c) => c.id === 'dx-a3-adhd.cD');
    expect(cD?.value).toBe('present');
    expect(cD?.basisFa).toContain('adhd.c');
  });

  it('آزمون ۵ — ضعف خواندن بدون بررسی آموزش و زبان و حسی به SLD قطعی نمی‌رسد و wrn-04 معلق می‌کند', () => {
    const output = treeViewOf([anamnesisEvent('خواندن مشکل دارد و کند می‌خواند')]);
    const sld = hypothesisOf(output, 'dx-a5-read');
    expect(sld).not.toBeNull();
    expect(sld?.status).not.toBe('criteria_met_pending_review');
    expect(output.warnings.some((w) => w.code === 'wrn-04' && w.stop === 'suspend')).toBe(true);
    expect(output.coverageFa.some((line) => line.includes('wrn-04'))).toBe(true);
    const cB = sld?.criteria.find((c) => c.id === 'dx-a5-read.cB');
    expect(cB?.value).toBe('not_assessed');
    expect(cB?.basisFa).toContain('سنجهٔ استاندارد');
  });

  it('آزمون ۱۹ — تشنج مسیر را کامل متوقف می‌کند', () => {
    const output = treeViewOf([anamnesisEvent('خواندن مشکل دارد', { seizures: 'دارد' })]);
    const wrn03 = output.warnings.find((w) => w.code === 'wrn-03');
    expect(wrn03).toBeDefined();
    expect(wrn03?.stop).toBe('halt');
    const sld = hypothesisOf(output, 'dx-a5-read');
    expect(sld?.status).toBe('not_considered');
    expect(sld?.criteria).toHaveLength(0);
    expect(output.coverageFa.some((line) => line.includes('اجرا نشد'))).toBe(true);
  });

  it('آزمون ۲۱ — هوش‌بهر ۷۰ عضو بازهٔ کارکرد مرزی است و مسیر ناتوانی هوشی گره نمی‌خورد', () => {
    const output = treeViewOf([
      anamnesisEvent('خواندن مشکل دارد'),
      WECHSLER_FSIQ(70),
      ID_ADAPT_LOW
    ]);
    const a1 = screenOf(output, 'dx-a1-id');
    expect(a1).not.toBeNull();
    expect(a1?.status).not.toBe('referred_out');
    expect(output.noteFa.some((line) => line.includes('بازهٔ کارکرد مرزی'))).toBe(true);
  });

  it('هوش‌بهر زیر ۷۰ با انطباق پایین مسیر ارجاع سطح دوم را فعال می‌کند', () => {
    const output = treeViewOf([
      anamnesisEvent('خواندن مشکل دارد'),
      WECHSLER_FSIQ(65),
      ID_ADAPT_LOW
    ]);
    const a1 = screenOf(output, 'dx-a1-id');
    expect(a1?.status).toBe('referred_out');
    expect(output.referrals.some((r) => r.nodeId === 'dx-a1-id')).toBe(true);
  });

  it('زیرمقیاس SCARED بدون شکایت، گره سطح دوم را مطرح و در سقف غربال نگه می‌دارد', () => {
    const scared = ev('ce-scared-p-v2', {}, {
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
    expect(gad?.basisFa).toContain('gad');
  });

  it('مهر نسخهٔ دانش روی خروجی و ممنوعیت صدور تصمیم نهایی', () => {
    const output = treeViewOf([anamnesisEvent('حواس‌پرتی در کلاس')]);
    expect(output.knowledgeVersion).toBe(DX_KNOWLEDGE_VERSION);
    expect(output.knowledgeVersion).toBe('dx-knowledge-v1');
    for (const h of output.hypotheses) {
      expect(['not_considered', 'candidate', 'under_evaluation', 'supported', 'criteria_met_pending_review', 'not_supported', 'insufficient_information']).toContain(h.status);
    }
    for (const s of output.screens) {
      expect(['candidate', 'under_evaluation', 'referred_out', 'not_considered', 'insufficient_information']).toContain(s.status);
    }
  });

  it('آزمون ۹ و ۱۸ — فعال‌سازی هم‌بودی: هیچ فرضیه‌ای حذف نمی‌شود', () => {
    const output = treeViewOf([
      anamnesisEvent('خواندن مشکل دارد و حواسش پرت است'),
      snapEvent('parent-1', 7),
      snapEvent('teacher-1', 7, 'ce-snap-iv-t-v1')
    ]);
    expect(hypothesisOf(output, 'dx-a5-read')).not.toBeNull();
    expect(hypothesisOf(output, 'dx-a3-adhd')).not.toBeNull();
  });
});
