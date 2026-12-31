import { describe, expect, it } from 'vitest';
import type { EvidenceEvent } from '../../types';
import { treeViewOf } from '../view';

interface EvOpts {
  informantId?: string | null;
  informantRole?: string | null;
  occurredAt?: string;
  analysis?: EvidenceEvent['analysis'];
}

function ev(toolKey: string, payload: Record<string, { value: string; label: string }>, opts: EvOpts = {}): EvidenceEvent {
  return {
    eventId: `evt-${toolKey}-${Math.random().toString(36).slice(2, 8)}`,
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

function structured(values: Record<string, number>, informantId = 'parent-1'): EvidenceEvent {
  const payload: Record<string, { value: string; label: string }> = {};
  for (const [key, score] of Object.entries(values)) {
    payload[key] = { value: String(score), label: key };
  }
  return ev('ce-dx-structured-v1', payload, { informantId, informantRole: 'parent' });
}

function asdChecklist(values: Record<string, number>, informantId: string): EvidenceEvent {
  const payload: Record<string, { value: string; label: string }> = {};
  for (const [key, score] of Object.entries(values)) {
    payload[key] = { value: String(score), label: key };
  }
  return ev('ce-asd-criteria-v1', payload, { informantId, informantRole: informantId.startsWith('teacher') ? 'teacher' : 'parent' });
}

function speechChecklist(values: Record<string, number>, informantId = 'parent-1'): EvidenceEvent {
  const payload: Record<string, { value: string; label: string }> = {};
  for (const [key, score] of Object.entries(values)) {
    payload[key] = { value: String(score), label: key };
  }
  return ev('ce-speech-criteria-v1', payload, { informantId, informantRole: 'parent' });
}

function oddChecklist(values: Record<string, number>, informantId = 'parent-1'): EvidenceEvent {
  const payload: Record<string, { value: string; label: string }> = {};
  for (const [key, score] of Object.entries(values)) {
    payload[key] = { value: String(score), label: key };
  }
  return ev('ce-odd-criteria-v1', payload, { informantId, informantRole: 'parent' });
}

function scaredTotal(score: number): EvidenceEvent {
  return ev('ce-scared-p-v2', {}, {
    informantId: 'parent-1',
    analysis: {
      score,
      band: score >= 25 ? 'danger' : 'ok',
      answered: 41,
      total: 41,
      maxScore: 82,
      subscaleScores: []
    }
  });
}

function screenOf(output: ReturnType<typeof treeViewOf>, nodeId: string) {
  return output.screens.find((s) => s.nodeId === nodeId) ?? null;
}

describe('اتصال ابزارها به گره‌های غربال درخت مادر — چک‌اسپک', () => {
  it('چک‌لیست اتیسم با دو پرکنندهٔ متمایز، گره اتیسم را از ملاک‌های موتور عبور می‌دهد و ارجاع می‌زند', () => {
    const strong: Record<string, number> = { aA1: 2, aA2: 2, aA3: 2, aA4: 2, aA5: 2, aA6: 2, aB1: 2, aB2: 2, aB3: 2, aB4: 2 };
    const output = treeViewOf([
      asdChecklist(strong, 'parent-1'),
      asdChecklist(strong, 'teacher-1')
    ]);
    const asd = screenOf(output, 'dx-a4-asd');
    expect(asd).not.toBeNull();
    expect(asd?.status).toBe('referred_out');
    expect(asd?.basisFa).toContain('autism.a1');
    expect(asd?.basisFa).toContain('گروه A');
    expect(output.referrals.some((r) => r.nodeId === 'dx-a4-asd')).toBe(true);
  });

  it('چک‌لیست اتیسم تک‌پرکننده به عبور نمی‌رسد و بدون شکایت گره ظاهر نمی‌شود', () => {
    const strong: Record<string, number> = { aA1: 2, aA2: 2, aA3: 2, aA4: 2, aA5: 2, aA6: 2, aB1: 2, aB2: 2, aB3: 2, aB4: 2 };
    const output = treeViewOf([asdChecklist(strong, 'parent-1')]);
    expect(screenOf(output, 'dx-a4-asd')).toBeNull();
  });

  it('نافرمانی با چهار ملاک از هشت از مسیر موتور عبور می‌کند و تک‌منبعی بودن در مبنای فارسی صادقانه می‌آید', () => {
    const strong: Record<string, number> = { oA1: 2, oA2: 2, oA3: 2, oA4: 2, oB1: 2 };
    const output = treeViewOf([
      anamnesisEvent('مخالفت و لجبازی مکرر در خانه و مدرسه'),
      oddChecklist(strong)
    ]);
    const odd = screenOf(output, 'dx-d1-odd');
    expect(odd).not.toBeNull();
    expect(odd?.status).toBe('under_evaluation');
    expect(odd?.basisFa).toContain('odd.a1');
    expect(odd?.basisFa).toContain('۴');
  });

  it('سه ملاک از هشت نافرمانی عبور نمی‌کند و گره در سقف غربال می‌ماند', () => {
    const weak: Record<string, number> = { oA1: 2, oA2: 2, oA3: 2, oB1: 2 };
    const output = treeViewOf([
      anamnesisEvent('مخالفت و لجبازی مکرر در خانه'),
      oddChecklist(weak)
    ]);
    const odd = screenOf(output, 'dx-d1-odd');
    expect(odd).not.toBeNull();
    expect(odd?.status).not.toBe('under_evaluation');
    expect(odd?.status).not.toBe('referred_out');
  });

  it('نشانهٔ آوایی گفتار گره آواها را عبور می‌دهد بی‌آنکه گره روانی گفتار عبور کند', () => {
    const articulation: Record<string, number> = { spS1: 2, spS2: 2, spF1: 0, spF2: 0 };
    const output = treeViewOf([
      anamnesisEvent('گفتارش تأخیر دارد و تلفظش واضح نیست'),
      speechChecklist(articulation)
    ]);
    const ssd = screenOf(output, 'dx-a7-ssd');
    const fluency = screenOf(output, 'dx-a8-fluency');
    expect(ssd).not.toBeNull();
    expect(ssd?.status).toBe('referred_out');
    expect(ssd?.basisFa).toContain('نشانهٔ آوایی');
    expect(fluency).not.toBeNull();
    expect(fluency?.status).not.toBe('referred_out');
    expect(fluency?.status).not.toBe('under_evaluation');
  });

  it('نشانهٔ روانی گفتار فقط گره روانی گفتار را عبور می‌دهد', () => {
    const fluencyOnly: Record<string, number> = { spS1: 0, spF1: 2, spF2: 2 };
    const output = treeViewOf([
      anamnesisEvent('لکنت زبان دارد و کلمات را تکرار می‌کند'),
      speechChecklist(fluencyOnly)
    ]);
    const ssd = screenOf(output, 'dx-a7-ssd');
    const fluency = screenOf(output, 'dx-a8-fluency');
    expect(fluency?.status).toBe('referred_out');
    expect(fluency?.basisFa).toContain('نشانهٔ روانی');
    expect(ssd?.status).not.toBe('referred_out');
  });

  it('برش کل SCARED فوبی خاص را عبور می‌دهد — برشی که پیش‌تر منطق مرده داشت', () => {
    const output = treeViewOf([scaredTotal(30)]);
    const phobia = screenOf(output, 'dx-b3-phobia');
    expect(phobia).not.toBeNull();
    expect(phobia?.status).toBe('under_evaluation');
    expect(phobia?.basisFa).toContain('۳۰');
    expect(phobia?.basisFa).toContain('۲۵');
  });

  it('نمرهٔ کل زیر ۲۵ فوبی خاص را عبور نمی‌دهد', () => {
    const output = treeViewOf([scaredTotal(18)]);
    const phobia = screenOf(output, 'dx-b3-phobia');
    expect(phobia?.status).not.toBe('under_evaluation');
  });

  it('بخش تیک چک‌لیست ساختاریافته تیک حرکتی یا صوتی را عبور می‌دهد و صادقانه تک‌پرکننده بودن را می‌نویسد', () => {
    const output = treeViewOf([
      structured({ tA1: 2, tB1: 0, tA2: 0, tB2: 0, tA3: 0, tB3: 0, tA4: 0, tB4: 0 })
    ]);
    const tic = screenOf(output, 'dx-a11-tic');
    expect(tic).not.toBeNull();
    expect(tic?.status).toBe('referred_out');
    expect(tic?.basisFa).toContain('تیک حرکتی');
    expect(tic?.basisFa).toContain('تک‌پرکننده');
  });

  it('بخش‌های پرچم تروما با مواجهه و دو نشانه، استرس پس از سانحه را عبور می‌دهد', () => {
    const output = treeViewOf([
      structured({ pA1: 2, pA2: 2, pA3: 0, pA4: 2, pA5: 0 })
    ]);
    const ptsd = screenOf(output, 'dx-f-ptsd');
    expect(ptsd).not.toBeNull();
    expect(ptsd?.status).toBe('referred_out');
    expect(ptsd?.basisFa).toContain('مواجههٔ تروماتیک');
  });

  it('مواجههٔ تروماتیک بدون نشانه‌های کافی عبور نمی‌کند', () => {
    const output = treeViewOf([
      structured({ pA1: 2, pA2: 2, pA3: 0, pA4: 0, pA5: 0 })
    ]);
    const ptsd = screenOf(output, 'dx-f-ptsd');
    expect(ptsd?.status).not.toBe('referred_out');
    expect(ptsd?.status).not.toBe('under_evaluation');
  });

  it('طغیان مکرر با خلق تحریک‌پذیر، بی‌نظمی خلق اخلالگر را عبور می‌دهد', () => {
    const output = treeViewOf([
      structured({ dA1: 2, dA2: 2, dA3: 0 })
    ]);
    const dmdd = screenOf(output, 'dx-c3-dmdd');
    expect(dmdd).not.toBeNull();
    expect(dmdd?.status).toBe('referred_out');
    expect(dmdd?.basisFa).toContain('طغیان');
  });

  it('دورهٔ خلق غیرمعمول با نشانهٔ همراه، غربال دوقطبی را پرچم می‌زند', () => {
    const output = treeViewOf([
      structured({ bA1: 2, bA2: 0, bA3: 2 })
    ]);
    const bipolar = screenOf(output, 'dx-c4-bipolar');
    expect(bipolar).not.toBeNull();
    expect(bipolar?.status).toBe('referred_out');
  });

  it('غربال دوقطبی با دورهٔ تنها عبور نمی‌کند — تحریک‌پذیری تنها خط نیست', () => {
    const output = treeViewOf([
      structured({ bA1: 2, bA2: 0, bA3: 0 })
    ]);
    const bipolar = screenOf(output, 'dx-c4-bipolar');
    expect(bipolar?.status).not.toBe('referred_out');
    expect(bipolar?.status).not.toBe('under_evaluation');
  });

  it('هسته و اثر وسواس هر دو لازم‌اند و گره وسواس را عبور می‌دهند', () => {
    const output = treeViewOf([
      structured({ oA1: 2, oA3: 2, oA2: 0, oA4: 0, oA5: 0 })
    ]);
    const ocd = screenOf(output, 'dx-e-ocd');
    expect(ocd).not.toBeNull();
    expect(ocd?.status).toBe('referred_out');
    const withoutImpact = treeViewOf([
      structured({ oA1: 2, oA3: 0, oA2: 0, oA4: 0, oA5: 0 })
    ]);
    expect(screenOf(withoutImpact, 'dx-e-ocd')?.status).not.toBe('referred_out');
  });

  it('اجتناب از دو موقعیت آگورافوبیا را عبور می‌دهد و اجتناب از یک موقعیت نه', () => {
    const crossed = treeViewOf([
      structured({ gA1: 2, gA2: 2, gA3: 0, gA4: 0, gA5: 0 })
    ]);
    expect(screenOf(crossed, 'dx-b7-agoraphobia')?.status).toBe('under_evaluation');
    const uncrossed = treeViewOf([
      structured({ gA1: 2, gA2: 0, gA3: 0, gA4: 0, gA5: 0 })
    ]);
    expect(screenOf(uncrossed, 'dx-b7-agoraphobia')?.status).not.toBe('under_evaluation');
  });

  it('حرکت قالبی از بخش اختصاصی عبور می‌کند و با چک‌لیست اتیسم خلط نمی‌شود', () => {
    const output = treeViewOf([
      structured({ sA1: 2, sA2: 0, sA3: 0, sA4: 0, sA5: 0 })
    ]);
    const smd = screenOf(output, 'dx-a12-smd');
    expect(smd).not.toBeNull();
    expect(smd?.status).toBe('referred_out');
    expect(smd?.basisFa).toContain('حرکت قالبی');
  });

  it('دادهٔ چک‌لیست ساختاریافته بدون گویهٔ قوی، هیچ گره تازه‌ای را عبور نمی‌دهد', () => {
    const output = treeViewOf([
      structured({ tA1: 0, tB1: 1, sA1: 1, dA1: 1, gA1: 1, bA1: 1, oA1: 1, pA1: 1 })
    ]);
    for (const nodeId of ['dx-a11-tic', 'dx-a12-smd', 'dx-c3-dmdd', 'dx-b7-agoraphobia', 'dx-c4-bipolar', 'dx-e-ocd', 'dx-f-ptsd']) {
      const screen = screenOf(output, nodeId);
      expect(screen?.status, nodeId).not.toBe('referred_out');
      expect(screen?.status, nodeId).not.toBe('under_evaluation');
    }
  });

  it('سقف سطح دوم پابرجاست — هیچ گره غربالی بالاتر از در حال ارزیابی نمی‌رود جز ارجاع همیشگی', () => {
    const output = treeViewOf([
      anamnesisEvent('نگرانی و ترس و اجتناب و فکر مزاحم و تیک'),
      scaredTotal(40),
      structured({ tA1: 2, tB1: 2, oA1: 2, oA3: 2, pA1: 2, pA2: 2, pA4: 2, dA1: 2, dA2: 2, bA1: 2, bA3: 2, gA1: 2, gA2: 2, sA1: 2 })
    ]);
    for (const s of output.screens) {
      expect(['candidate', 'under_evaluation', 'referred_out', 'not_considered', 'insufficient_information']).toContain(s.status);
    }
    expect(output.screens.length).toBeGreaterThanOrEqual(7);
  });
});
