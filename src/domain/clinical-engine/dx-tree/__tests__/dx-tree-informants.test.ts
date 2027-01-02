import { describe, expect, it } from 'vitest';
import type { DxHypothesisStatus, DxHypothesisView, DxTreeOutput } from '../types';
import { attachInformantCoverage } from '../informants';
import type { EvidenceEvent } from '../../types';

function eventOf(toolKey: string, role: string | null, withValue = true): EvidenceEvent {
  return {
    eventId: `ev-${toolKey}-${role ?? 'anon'}`,
    toolKey,
    typeTitle: `ابزار ${toolKey}`,
    status: 'completed',
    occurredAt: '2026-02-01T10:00:00.000Z',
    payload: withValue ? { q1: { value: '2', label: 'گویه یک' } } : null,
    analysis: null,
    bands: null,
    subscales: null,
    informantId: role ? `id-${role}-${toolKey}` : null,
    informantRole: role
  };
}

function hyp(nodeId: string, status: DxHypothesisStatus): DxHypothesisView {
  return {
    nodeId,
    titleFa: `گره ${nodeId}`,
    targetKey: `tg_${nodeId}`,
    tier: 1,
    status,
    activeRule: null,
    criteria: [],
    supportsFa: [],
    againstFa: [],
    insufficientFa: [],
    noteFa: ''
  };
}

function viewOf(hypotheses: DxHypothesisView[]): DxTreeOutput {
  return {
    knowledgeVersion: 'dx-knowledge-v1',
    generatedAt: '2026-01-01T00:00:00.000Z',
    warnings: [],
    complaints: [],
    hypotheses,
    screens: [],
    referrals: [],
    coverageFa: [],
    noteFa: []
  };
}

describe('دور ۹ موتور تحلیل — پوشش پاسخ‌گوها روی درخت مادر', () => {
  it('گره ADHD با فقط SNAP والد — خانواده پاسخ داده و معلم هنوز پاسخ نداده', () => {
    const events = [eventOf('ce-snap-iv-p-v1', 'parent')];
    const out = attachInformantCoverage(viewOf([hyp('dx-a3-adhd', 'under_evaluation')]), events);
    expect(out.informants).toBeTruthy();
    expect(out.informants!.rows.length).toBe(1);
    const row = out.informants!.rows[0];
    expect(row.nodeId).toBe('dx-a3-adhd');
    expect(row.answeredFa).toEqual(['خانواده']);
    expect(row.missingFa).toEqual(['معلم']);
    expect(row.basisFa).toContain('پاسخ خانواده ثبت شده');
    expect(row.basisFa).toContain('پاسخ معلم این فرضیه را کامل می‌کند');
  });

  it('پاسخ هر دو پرکننده SNAP — ردیفی ساخته نمی‌شود', () => {
    const events = [eventOf('ce-snap-iv-p-v1', 'parent'), eventOf('ce-snap-iv-t-v1', 'teacher')];
    const out = attachInformantCoverage(viewOf([hyp('dx-a3-adhd', 'criteria_met_pending_review')]), events);
    expect(out.informants!.rows.length).toBe(0);
  });

  it('فرم والد بی‌پاسخ — هیچ پاسخ‌گویی شمرده نمی‌شود و جملهٔ نبود پاسخ می‌آید', () => {
    const events = [eventOf('ce-snap-iv-p-v1', 'parent', false)];
    const out = attachInformantCoverage(viewOf([hyp('dx-a3-adhd', 'candidate')]), events);
    expect(out.informants!.rows.length).toBe(1);
    const row = out.informants!.rows[0];
    expect(row.answeredFa).toEqual([]);
    expect(row.missingFa).toEqual(['خانواده', 'معلم']);
    expect(row.basisFa).toBe('برای این فرضیه هنوز پاسخی از خانواده یا معلم ثبت نشده است.');
  });

  it('نقش بی‌هویت — پاسخ شمرده می‌شود اما برچسب نقشی به آن چسبانده نمی‌شود', () => {
    const events = [eventOf('ce-snap-iv-p-v1', null)];
    const out = attachInformantCoverage(viewOf([hyp('dx-a3-adhd', 'candidate')]), events);
    const row = out.informants!.rows[0];
    expect(row.answeredFa).toEqual([]);
    expect(row.missingFa).toEqual(['خانواده', 'معلم']);
    expect(row.basisFa).toContain('هنوز پاسخی از');
  });

  it('وضعیت رد‌شده یا تأییدشده فهرست نمی‌شود', () => {
    const events = [eventOf('ce-snap-iv-p-v1', 'parent')];
    const out = attachInformantCoverage(viewOf([hyp('dx-a3-adhd', 'ruled_out'), hyp('dx-a3-adhd', 'confirmed_by_clinician')]), events);
    expect(out.informants!.rows.length).toBe(0);
  });

  it('پروب نسخهٔ ۲ پاسخ درمانگر را روی گره خواندن می‌بیند و خانواده را نبود می‌گذارد', () => {
    const events = [eventOf('ce-probe-read-v2', 'clinician')];
    const out = attachInformantCoverage(viewOf([hyp('dx-a5-read', 'insufficient_information')]), events);
    const row = out.informants!.rows.find((r) => r.nodeId === 'dx-a5-read');
    expect(row).toBeTruthy();
    expect(row!.answeredFa).toEqual(['درمانگر']);
    expect(row!.missingFa).toContain('خانواده');
    expect(row!.basisFa).toContain('پاسخ درمانگر ثبت شده');
  });
});
