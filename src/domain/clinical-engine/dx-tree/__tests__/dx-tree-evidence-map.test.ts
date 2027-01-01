import { describe, expect, it } from 'vitest';
import type { EvidenceEvent } from '../../types';
import type { DxCriterionValue, DxCriterionView, DxHypothesisStatus, DxHypothesisView, DxScreenView, DxTreeOutput } from '../types';
import { DX_SCREEN_NODES } from '../screen-nodes';
import { attachEvidenceOpportunities } from '../evidence-map';

const PROBE_READ_V2_FA = 'آزمون کوتاه خواندن نسخه ۲ — ثبت درمانگر';
const SNAP_P_FA = 'چک‌لیست توجه و بی‌قراری — فرم خانواده (SNAP-IV)';
const SNAP_T_FA = 'چک‌لیست توجه و بی‌قراری — فرم معلم (SNAP-IV)';
const ANAMNESIS_V3_FA = 'گفت‌وگوی اول — شرح‌حال کودک (نسخه ۳)';
const ANAMNESIS_V4_FA = 'گفت‌وگوی اول — شرح‌حال کودک (نسخه ۴)';
const SCARED_V2_FA = 'پرسش‌نامه اضطراب کودک — فرم خانواده (SCARED نسخه ۲)';

function criterion(id: string, value: DxCriterionValue): DxCriterionView {
  return { id, group: 'گروه', textFa: `متن ملاک ${id}`, required: true, value, sourcesFa: [], basisFa: '' };
}

function hyp(nodeId: string, criteria: DxCriterionView[], status: DxHypothesisStatus = 'under_evaluation'): DxHypothesisView {
  return {
    nodeId,
    titleFa: `گره ${nodeId}`,
    targetKey: 'adhd',
    tier: 1,
    status,
    activeRule: null,
    criteria,
    supportsFa: [],
    againstFa: [],
    insufficientFa: [],
    noteFa: 'یادداشت گره'
  };
}

function screen(nodeId: string, status: DxHypothesisStatus): DxScreenView {
  return { nodeId, titleFa: `غربال ${nodeId}`, status, raiseFa: '', referFa: '', referToFa: '', basisFa: '' };
}

function viewOf(hypotheses: DxHypothesisView[], screens: DxScreenView[] = []): DxTreeOutput {
  return {
    knowledgeVersion: 'dx-knowledge-v1',
    generatedAt: '2026-01-01T00:00:00.000Z',
    warnings: [],
    complaints: [],
    hypotheses,
    screens,
    referrals: [],
    coverageFa: [],
    noteFa: []
  };
}

function ev(toolKey: string): EvidenceEvent {
  return {
    eventId: `ev-${toolKey}`,
    toolKey,
    typeTitle: '',
    status: 'completed',
    occurredAt: '2026-02-01T00:00:00.000Z',
    payload: null,
    analysis: null,
    bands: null,
    subscales: null
  };
}

describe('پیوست فرصت‌های شواهد به نمای درخت', () => {
  it('پروب بازنشستهٔ v1 پیش از عنوان‌گذاری به v2 تبدیل و بدون تکرار می‌شود', () => {
    const view = viewOf([hyp('dx-a5-read', [criterion('dx-a5-read.cB', 'uncertain')])]);
    const out = attachEvidenceOpportunities(view, []);
    expect(out.opportunities).toHaveLength(1);
    const item = out.opportunities![0].items[0];
    expect(item.toolsFa).toEqual([PROBE_READ_V2_FA]);
    expect(item.recordedFa).toEqual([]);
    expect(item.criterionId).toBe('dx-a5-read.cB');
    expect(item.value).toBe('uncertain');
    expect(out.opportunities![0].kind).toBe('hypothesis');
    expect(out.opportunities![0].status).toBe('under_evaluation');
    expect(out.opportunities![0].titleFa).toBe('گره dx-a5-read');
  });

  it('SCARED v1 در غربال به عنوان v2 نگاشت می‌شود و رخداد v1 همان خانواده را ثبت‌شده می‌کند', () => {
    const view = viewOf([], [screen('dx-b1-separation', 'under_evaluation')]);
    const out = attachEvidenceOpportunities(view, [ev('ce-scared-p-v1')]);
    const view1 = out.opportunities![0];
    expect(view1.kind).toBe('screen');
    expect(view1.nodeId).toBe('dx-b1-separation');
    expect(view1.status).toBe('under_evaluation');
    expect(view1.items).toHaveLength(1);
    expect(view1.items[0].toolsFa).toEqual([SCARED_V2_FA]);
    expect(view1.items[0].recordedFa).toEqual([SCARED_V2_FA]);
    expect(view1.items[0].criterionId).toBe('');
    expect(view1.items[0].value).toBe('uncertain');
    expect(view1.items[0].criterionTextFa).toBe(DX_SCREEN_NODES.find((n) => n.id === 'dx-b1-separation')!.thresholdFa);
  });

  it('زیرمجموعهٔ ثبت‌شده از toolKey رخدادها کشف و موارد بی‌ثبات پیش می‌آیند', () => {
    const view = viewOf([
      hyp('dx-a3-adhd', [
        criterion('dx-a3-adhd.cA', 'uncertain'),
        criterion('dx-a3-adhd.cB', 'uncertain'),
        criterion('dx-a3-adhd.cD', 'not_assessed'),
        criterion('dx-a3-adhd.cF', 'uncertain')
      ])
    ]);
    const out = attachEvidenceOpportunities(view, [ev('ce-snap-iv-p-v1'), ev('ce-anamnesis-v3')]);
    const node = out.opportunities![0];
    expect(node.items.map((i) => i.criterionId)).toEqual(['dx-a3-adhd.cB', 'dx-a3-adhd.cA', 'dx-a3-adhd.cD', 'dx-a3-adhd.cF']);
    expect(node.items[0].toolsFa).toEqual([ANAMNESIS_V4_FA]);
    expect(node.items[0].recordedFa).toEqual([]);
    expect(node.items[1].toolsFa).toEqual([SNAP_P_FA, SNAP_T_FA]);
    expect(node.items[1].recordedFa).toEqual([SNAP_P_FA]);
    expect(node.items[2].recordedFa).toEqual([SNAP_P_FA]);
    expect(node.items[3].toolsFa).toEqual([ANAMNESIS_V3_FA, 'گزارش بیرونی — مدرسه یا متخصص دیگر']);
    expect(node.items[3].recordedFa).toEqual([ANAMNESIS_V3_FA]);
  });

  it('غربال‌ها فقط با وضعیت under_evaluation فرصت می‌گیرند', () => {
    const view = viewOf([], [screen('dx-a4-asd', 'candidate'), screen('dx-b1-separation', 'under_evaluation')]);
    const out = attachEvidenceOpportunities(view, []);
    expect(out.opportunities).toHaveLength(1);
    expect(out.opportunities![0].nodeId).toBe('dx-b1-separation');
    expect(out.opportunities![0].items[0].toolsFa).toEqual([SCARED_V2_FA]);
  });

  it('ملاک‌های بسته و فرضیه‌های بدون ملاک باز فرصت نمی‌سازند و گره ناشناخته نادیده می‌ماند', () => {
    const view = viewOf([
      hyp('dx-a5-read', [criterion('dx-a5-read.cB', 'present'), criterion('dx-a5-read.cD', 'absent')]),
      hyp('dx-zzz-unknown', [criterion('dx-a5-read.cB', 'uncertain')])
    ]);
    const out = attachEvidenceOpportunities(view, []);
    expect(out.opportunities).toEqual([]);
  });

  it('ورودی دست‌نخورده می‌ماند و خروجی شیء تازه است', () => {
    const view = viewOf([hyp('dx-a5-read', [criterion('dx-a5-read.cB', 'uncertain')])]);
    const before = JSON.stringify(view);
    const out = attachEvidenceOpportunities(view, [ev('ce-probe-read-v2')]);
    expect(JSON.stringify(view)).toBe(before);
    expect(out).not.toBe(view);
    expect(out.opportunities![0].items[0].recordedFa).toEqual([PROBE_READ_V2_FA]);
    expect(out.knowledgeVersion).toBe('dx-knowledge-v1');
    expect(out.screens).toBe(view.screens);
    expect(out.warnings).toBe(view.warnings);
    expect('opportunities' in view).toBe(false);
  });

  it('کلید بی‌تعریف در باتری عنوان فارسی خود را از رخدادهای پرونده می‌گیرد', () => {
    const view = viewOf([], [screen('dx-a1-id', 'under_evaluation')]);
    const wechslerTitleFa = 'آزمون هوش وکسلر کودکان — ویرایش چهارم';
    const out = attachEvidenceOpportunities(view, [{ ...ev('ce-wechsler-w4-v1'), typeTitle: wechslerTitleFa }]);
    const tools = out.opportunities![0].items[0].toolsFa;
    expect(tools).toContain(wechslerTitleFa);
    expect(tools).not.toContain('ce-wechsler-w4-v1');
  });

  it('نمای تهی بدون فرضیه و غربال — opportunities تهی و بقیهٔ فیلدها عیناً حفظ می‌شود', () => {
    const view = viewOf([]);
    const out = attachEvidenceOpportunities(view, [ev('ce-snap-iv-p-v1')]);
    expect(out).not.toBe(view);
    expect(out.opportunities).toEqual([]);
    expect(out.knowledgeVersion).toBe(view.knowledgeVersion);
    expect(out.generatedAt).toBe(view.generatedAt);
    expect(out.hypotheses).toBe(view.hypotheses);
  });
});
