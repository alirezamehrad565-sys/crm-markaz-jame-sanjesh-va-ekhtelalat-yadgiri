import { describe, it, expect, beforeAll } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { runInference } from '../../clinical-engine/infer';
import { createTestApp, asRole, createStudent, Api } from '../../../test/harness';
import { formulationEvidenceFromAtoms } from '../evidence-converter';
import type { EvidenceEvent, InferenceOutput } from '../../clinical-engine/types';

function ev(toolKey: string, opts: Partial<EvidenceEvent> = {}): EvidenceEvent {
  return {
    eventId: opts.eventId ?? `ev-${toolKey}-${Math.random().toString(36).slice(2, 8)}`,
    toolKey,
    typeTitle: opts.typeTitle ?? toolKey,
    status: opts.status ?? 'completed',
    occurredAt: opts.occurredAt ?? '2026-10-03T08:00:00.000Z',
    payload: opts.payload ?? null,
    analysis: opts.analysis ?? null,
    bands: opts.bands ?? null,
    subscales: opts.subscales ?? null,
    informantId: opts.informantId ?? null,
    informantRole: opts.informantRole ?? null
  };
}

function payloadOf(values: Record<string, number>): EvidenceEvent['payload'] {
  const out: Record<string, { value: string; label: string }> = {};
  for (const [k, v] of Object.entries(values)) out[k] = { value: String(v), label: k };
  return out;
}

const SNAP_P_TITLE = 'SNAP-IV — فرم والد';
const SNAP_T_TITLE = 'SNAP-IV — فرم معلم';

function snapForm(
  form: 'p' | 't',
  opts: { ia?: 'ok' | 'danger'; hi?: 'ok' | 'danger'; odd?: 'ok' | 'warn' | 'danger'; informantId?: string; eventId?: string; occurredAt?: string } = {}
): EvidenceEvent {
  const items: Record<string, number> = {};
  for (let i = 1; i <= 26; i++) items[`s${String(i).padStart(2, '0')}`] = 0;
  const level = (band?: 'ok' | 'warn' | 'danger'): number => (band === undefined || band === 'ok' ? 0 : band === 'warn' ? 1 : 2);
  if (opts.ia) for (let i = 1; i <= 9; i++) items[`s${String(i).padStart(2, '0')}`] = level(opts.ia);
  if (opts.hi) for (let i = 10; i <= 18; i++) items[`s${String(i).padStart(2, '0')}`] = level(opts.hi);
  if (opts.odd) for (let i = 19; i <= 26; i++) items[`s${String(i).padStart(2, '0')}`] = level(opts.odd);
  const sub = (id: string, score: number, color: 'ok' | 'warn' | 'danger') => ({ id, name: id, score, max: 27, band: null, color });
  return ev(form === 'p' ? 'ce-snap-iv-p-v1' : 'ce-snap-iv-t-v1', {
    eventId: opts.eventId ?? `snap-${form}-${Math.random().toString(36).slice(2, 6)}`,
    typeTitle: form === 'p' ? SNAP_P_TITLE : SNAP_T_TITLE,
    occurredAt: opts.occurredAt,
    payload: payloadOf(items),
    analysis: {
      score: Object.values(items).reduce((a, b) => a + b, 0),
      band: null,
      answered: 26,
      total: 26,
      maxScore: 78,
      subscaleScores: [
        sub('ia', items['s01'] * 9, opts.ia ?? 'ok'),
        sub('hi', items['s10'] * 9, opts.hi ?? 'ok'),
        sub('odd', items['s19'] * 8, opts.odd ?? 'ok')
      ]
    },
    informantId: opts.informantId ?? null,
    informantRole: form === 'p' ? 'parent' : 'teacher'
  });
}

function oddShortForm(opts: { danger?: boolean; informantId?: string; informantRole?: string } = {}): EvidenceEvent {
  const danger = opts.danger ?? true;
  return ev('ce-odd-criteria-v2', {
    eventId: 'odd-v2-main',
    typeTitle: 'فرم کوتاه نافرمانی (بر پایه SNAP)',
    analysis: {
      score: danger ? 16 : 0,
      band: null,
      answered: 8,
      total: 8,
      maxScore: 16,
      subscaleScores: [{ id: 'main', name: 'الگوی مقابله‌گری', score: danger ? 16 : 0, max: 16, band: null, color: danger ? 'danger' : 'ok' }]
    },
    informantId: opts.informantId ?? null,
    informantRole: opts.informantRole ?? 'parent'
  });
}

function sldRead(eventId: string, values: Record<string, number>, opts: { informantId?: string; occurredAt?: string } = {}): EvidenceEvent {
  const crita = ['rA1', 'rA2', 'rA3', 'rA4', 'rA5', 'rA6'].reduce((s, k) => s + (values[k] ?? 0), 0);
  const critb = (values.rB1 ?? 0) + (values.rB2 ?? 0);
  return ev('ce-sld-read-v1', {
    eventId,
    typeTitle: 'چک‌لیست دشواری خواندن — فرم خانواده و معلم (ملاک‌های DSM)',
    occurredAt: opts.occurredAt,
    payload: payloadOf(values),
    analysis: {
      score: crita + critb + (values.rC1 ?? 0) + (values.rD1 ?? 0),
      band: null,
      answered: 10,
      total: 10,
      maxScore: 20,
      subscaleScores: [
        { id: 'crita', name: 'ملاک A', score: crita, max: 12, band: null, color: crita >= 9 ? 'danger' : crita >= 6 ? 'warn' : 'ok' },
        { id: 'critb', name: 'ملاک B', score: critb, max: 4, band: null, color: critb >= 2 ? 'danger' : 'ok' }
      ]
    },
    informantId: opts.informantId ?? null
  });
}

const SLD_DANGER = { rA1: 2, rA2: 2, rA3: 2, rA4: 2, rA5: 2, rA6: 2, rB1: 2, rB2: 2, rC1: 2, rD1: 2 };

function rankedOf(out: InferenceOutput, targetKey: string) {
  return out.ranked.find((h) => h.targetKey === targetKey);
}

function atomCountOf(out: InferenceOutput, targetKey: string): number {
  return out.atoms.filter((a) => a.targetKey === targetKey).length;
}

describe('موج ۳ — مقایسه قدیم/جدید خروجی موتور (خط مبنا طلایی)', () => {
  it('سناریو ۱: SNAP والد همه‌پرنشانه → ranked[0]=adhd «زیاد» و odd «متوسط»؛ سه اتم از یک منبع خانواده، بدون تعارض', () => {
    const out = runInference([snapForm('p', { ia: 'danger', hi: 'danger', odd: 'danger', informantId: 'web:1', eventId: 'snap-p-all' })]);
    expect(out.ranked[0]?.targetKey).toBe('adhd');
    expect(out.ranked[0]?.confidence).toBe('زیاد');
    expect(out.ranked[0]?.score).toBeCloseTo(4, 5);
    const odd = rankedOf(out, 'odd')!;
    expect(odd).toBeDefined();
    expect(odd.confidence).toBe('متوسط');
    expect(odd.score).toBeCloseTo(2, 5);
    expect(odd.criteriaSummary.met).toBe(8);
    expect(atomCountOf(out, 'adhd')).toBe(2);
    expect(atomCountOf(out, 'odd')).toBe(1);
    expect(out.atoms).toHaveLength(3);
    expect(out.atoms.every((a) => a.polarity === 'support')).toBe(true);
    expect(out.atoms.every((a) => a.source === 'family')).toBe(true);
    expect(out.atoms.every((a) => a.informantId === 'web:1')).toBe(true);
    expect(out.conflictFa).toBeNull();
    for (const h of out.ranked) {
      expect(h.evidenceFa.some((e) => e.includes('هم‌رأی'))).toBe(false);
    }
  });

  it('سناریو ۲: دو sld-read بی‌هویت قدیم → «هم‌رأی» در evidenceFa هست؛ دو بار با هویت واحد → نه هم‌رأی نه ناهم‌رأی', () => {
    const legacy = runInference([
      sldRead('e2', SLD_DANGER, { occurredAt: '2026-10-02T08:00:00.000Z' }),
      sldRead('e1', SLD_DANGER, { occurredAt: '2026-10-01T08:00:00.000Z' })
    ]);
    expect(legacy.ranked[0]?.targetKey).toBe('dyslexia');
    expect(legacy.ranked[0]?.confidence).toBe('زیاد');
    expect(legacy.ranked[0]?.score).toBeCloseTo(6, 5);
    expect(legacy.ranked[0]!.evidenceFa.some((e) => e.includes('هم‌رأی') && e.includes('وزن شواهد بیشتر'))).toBe(true);
    expect(legacy.conflictFa).toBeNull();
    expect(atomCountOf(legacy, 'dyslexia')).toBe(2);

    const sameFiller = runInference([
      sldRead('e2', SLD_DANGER, { informantId: 'web:madar', occurredAt: '2026-10-02T08:00:00.000Z' }),
      sldRead('e1', SLD_DANGER, { informantId: 'web:madar', occurredAt: '2026-10-01T08:00:00.000Z' })
    ]);
    expect(sameFiller.ranked[0]?.targetKey).toBe('dyslexia');
    expect(sameFiller.ranked[0]?.score).toBeCloseTo(4, 5);
    expect(sameFiller.ranked[0]!.evidenceFa.some((e) => e.includes('هم‌رأی'))).toBe(false);
    expect(sameFiller.discrepancies.some((d) => d.includes('هم‌رأی نیست'))).toBe(false);
    expect(sameFiller.conflictFa).toBeNull();
    expect(atomCountOf(sameFiller, 'dyslexia')).toBe(2);
  });

  it('سناریو ۳: SNAP والد + فرم کوتاه ODD با پرکننده واحد → score=۲ (یک‌بار max) با دو اتم هم‌گروه و هم‌خوانی «تنها» (یک منبع واقعی)؛ پرکننده دیگر از مدرسه → score=۳ و هم‌گرا', () => {
    const same = runInference([
      snapForm('p', { odd: 'danger', informantId: 'chat-9', eventId: 'snap-p-odd' }),
      oddShortForm({ informantId: 'chat-9' })
    ]);
    expect(same.ranked[0]?.targetKey).toBe('odd');
    expect(same.ranked[0]?.confidence).toBe('متوسط');
    expect(same.ranked[0]?.score).toBeCloseTo(2, 5);
    expect(same.ranked[0]?.criteriaSummary.met).toBe(8);
    const oddAtoms = same.atoms.filter((a) => a.targetKey === 'odd');
    expect(oddAtoms).toHaveLength(2);
    expect(oddAtoms[0].dependencyGroupId).toBeTruthy();
    expect(oddAtoms[0].dependencyGroupId).toBe(oddAtoms[1].dependencyGroupId);
    expect(same.agreements.find((a) => a.targetKey === 'odd')?.state).toBe('تنها');
    expect(same.agreements.find((a) => a.targetKey === 'odd')?.level).toBe('low');

    const distinct = runInference([
      snapForm('p', { odd: 'danger', informantId: 'chat-9', eventId: 'snap-p-odd' }),
      oddShortForm({ informantId: 'chat-8', informantRole: 'teacher' })
    ]);
    expect(rankedOf(distinct, 'odd')!.score).toBeCloseTo(3, 5);
    expect(atomCountOf(distinct, 'odd')).toBe(2);
    expect(distinct.agreements.find((a) => a.targetKey === 'odd')?.state).toBe('هم‌گرا');
  });

  it('سناریو ۴: والد بالا/معلم پایین → ranked[0]=adhd «متوسط» score=۲ با یک موافق و یک مخالف؛ «هم‌رأی نیست» در discrepancies و conflictFa', () => {
    const out = runInference([
      snapForm('p', { ia: 'danger', informantId: 'chat-p', eventId: 'snap-p-ia' }),
      snapForm('t', { ia: 'ok', informantId: 'chat-t', occurredAt: '2026-10-05T08:00:00.000Z', eventId: 'snap-t-ia' })
    ]);
    expect(out.ranked[0]?.targetKey).toBe('adhd');
    expect(out.ranked[0]?.confidence).toBe('متوسط');
    expect(out.ranked[0]?.score).toBeCloseTo(2, 5);
    const adhdAtoms = out.atoms.filter((a) => a.targetKey === 'adhd');
    expect(adhdAtoms).toHaveLength(2);
    expect(adhdAtoms.filter((a) => a.polarity === 'support' && a.source === 'family')).toHaveLength(1);
    expect(adhdAtoms.filter((a) => a.polarity === 'against' && a.source === 'teacher')).toHaveLength(1);
    expect(out.discrepancies.some((d) => d.includes('هم‌رأی نیست'))).toBe(true);
    expect(out.conflictFa).toBeTruthy();
    expect(String(out.conflictFa)).toContain('هم‌رأی نیست');
    expect(out.agreements.find((a) => a.targetKey === 'adhd')?.state).toBe('واگرا');
  });

  it('سناریو ۵: وکسلر BIF + شرح‌حال sparse → ranked[0]=slow_learner «متوسط» score=۲؛ اتم BIF گروه dg:id.path و اتم شرح‌حال غیرتشخیصی', () => {
    const wEvent = ev('ce-wechsler-w4-v1', {
      eventId: 'w4-profile',
      typeTitle: 'وکسلر ۴ — پرونده تفسیر موتور',
      payload: { engine_output: { value: JSON.stringify({ ok: true, hypotheses: [], snapshot: { fsiq: 78, indexScatter: 5, step5Weak: [] }, profile: { fsiq: 78, fsiqBand: 'BIF', indexScatter: 5, step5: { weaknesses: [] } } }), label: 'خروجی موتور تفسیر' } }
    });
    const anamV3 = ev('ce-anamnesis-v3', {
      eventId: 'anam-3',
      typeTitle: 'گفت‌وگوی اول — شرح‌حال کودک (نسخه ۳)',
      payload: {
        chief_complaint: { value: 'افت دارد', label: 'شکایت اصلی' },
        decline_scope: { value: 'بیشترِ درس‌ها افت کرده‌اند', label: 'دامنه افت تحصیلی' }
      },
      informantId: 'web:anam'
    });
    const out = runInference([wEvent, anamV3]);
    expect(out.ranked[0]?.targetKey).toBe('slow_learner');
    expect(out.ranked[0]?.confidence).toBe('متوسط');
    expect(out.ranked[0]?.score).toBeCloseTo(2, 5);
    expect(atomCountOf(out, 'slow_learner')).toBe(2);
    const bifAtom = out.atoms.find((a) => a.summaryFa.includes('شاهد دیرآموزی (BIF)'))!;
    expect(bifAtom.dependencyGroupId).toBe('dg:id.path');
    expect(bifAtom.source).toBe('test');
    const sparseAtom = out.atoms.find((a) => a.summaryFa.includes('دامنه افت تحصیلی'))!;
    expect(sparseAtom.diagnosticAllowed).toBe(false);
    expect(sparseAtom.source).toBe('family');
    expect(out.atoms.map((a) => a.source)).toEqual(['test', 'family']);
  });
});

describe('موج ۳ — مبدل خواندنی شواهد (formulationEvidenceFromAtoms)', () => {
  const TITLE_FA = { adhd: 'بیش‌فعالی و کم‌توجهی', odd: 'نافرمانی' };

  it('سناریو ۴ → دایجست: شمارش polarity per target، منابع متمایز، متن «هم‌رأی نیستند» و عنوان فارسی از opts', () => {
    const out = runInference([
      snapForm('p', { ia: 'danger', informantId: 'chat-p', eventId: 'snap-p-ia' }),
      snapForm('t', { ia: 'ok', informantId: 'chat-t', occurredAt: '2026-10-05T08:00:00.000Z', eventId: 'snap-t-ia' })
    ]);
    const digest = formulationEvidenceFromAtoms(out.atoms, [
      snapForm('p', { eventId: 'snap-p-ia' }),
      snapForm('t', { eventId: 'snap-t-ia' })
    ], { targetTitlesFa: TITLE_FA });
    expect(digest.total).toBe(2);
    expect(digest.toolCount).toBe(2);
    expect(digest.sourceCount).toBe(2);
    expect(digest.distinctSourcesFa).toEqual(['خانواده', 'مدرسه']);
    expect(digest.targets).toHaveLength(1);
    const row = digest.targets[0]!;
    expect(row.targetKey).toBe('adhd');
    expect(row.titleFa).toBe('بیش‌فعالی و کم‌توجهی');
    expect(row.support).toBe(1);
    expect(row.against).toBe(1);
    expect(row.conflict).toBe(0);
    expect(row.sparse).toBe(0);
    expect(row.sourcesFa).toEqual(['خانواده', 'مدرسه']);
    expect(row.coverageFa).toContain('پوشش شواهد «بیش‌فعالی و کم‌توجهی»');
    expect(row.coverageFa).toContain('هم‌رأی نیستند');
    expect(row.coverageFa).not.toContain('٪');
    expect(digest.summaryFa).toContain('۲ اتم شواهد');
    expect(digest.summaryFa).toContain('۲ ابزار');
  });

  it('سناریو ۱ → دایجست: دو محور، خلاصه پوشش چندمنبعی و بدون عنوان → عنوان همان targetKey', () => {
    const out = runInference([snapForm('p', { ia: 'danger', hi: 'danger', odd: 'danger', informantId: 'web:1', eventId: 'snap-p-all' })]);
    const digest = formulationEvidenceFromAtoms(out.atoms, [snapForm('p', { eventId: 'snap-p-all' })]);
    expect(digest.targets).toHaveLength(2);
    expect(digest.targets.map((t) => t.targetKey)).toEqual(['adhd', 'odd']);
    expect(digest.targets[0]!.support).toBe(2);
    expect(digest.targets[0]!.titleFa).toBe('adhd');
    expect(digest.targets[0]!.coverageFa).toContain('چندمنبعی');
    expect(digest.targets[1]!.support).toBe(1);
    expect(digest.targets[1]!.coverageFa).toContain('فقط از سوی');
    expect(digest.summaryFa).toContain('۱ محور پوشش چندمنبعی دارد');
  });

  it('سناریو ۵ → دایجست: منابع آزمون و خانواده و شمارش ابزار از رویدادها', () => {
    const wEvent = ev('ce-wechsler-w4-v1', {
      eventId: 'w4-profile',
      typeTitle: 'وکسلر ۴ — پرونده تفسیر موتور',
      payload: { engine_output: { value: JSON.stringify({ ok: true, hypotheses: [], snapshot: { fsiq: 78, indexScatter: 5, step5Weak: [] }, profile: { fsiq: 78, fsiqBand: 'BIF', indexScatter: 5, step5: { weaknesses: [] } } }), label: 'خروجی موتور تفسیر' } }
    });
    const anamV3 = ev('ce-anamnesis-v3', {
      eventId: 'anam-3',
      typeTitle: 'گفت‌وگوی اول — شرح‌حال کودک (نسخه ۳)',
      payload: {
        chief_complaint: { value: 'افت دارد', label: 'شکایت اصلی' },
        decline_scope: { value: 'بیشترِ درس‌ها افت کرده‌اند', label: 'دامنه افت تحصیلی' }
      },
      informantId: 'web:anam'
    });
    const out = runInference([wEvent, anamV3]);
    const digest = formulationEvidenceFromAtoms(out.atoms, [wEvent, anamV3]);
    expect(digest.distinctSourcesFa).toEqual(['آزمون شناختی', 'خانواده']);
    expect(digest.toolCount).toBe(2);
    expect(digest.total).toBe(2);
    expect(digest.targets[0]!.targetKey).toBe('slow_learner');
  });

  it('بدون اتم → دایجست خالی با متن پنهان‌ساز؛ بدون رویداد هم متن صادق', () => {
    const empty = formulationEvidenceFromAtoms([], []);
    expect(empty.total).toBe(0);
    expect(empty.targets).toEqual([]);
    expect(empty.summaryFa).toContain('هنوز شواهدی برای چکیده‌سازی ثبت نشده است');
    const onlyEvents = formulationEvidenceFromAtoms(null, [snapForm('p', {}), sldRead('e1', SLD_DANGER, {})]);
    expect(onlyEvents.total).toBe(0);
    expect(onlyEvents.toolCount).toBe(2);
    expect(onlyEvents.summaryFa).toContain('هنوز اتم شواهدی تولید نشده است');
  });
});

describe('موج ۳ — صورت‌بندی مورد با evidenceDigest (e2e و نقش‌ها — سناریو ۷)', () => {
  let A: ReturnType<typeof createTestApp>;
  let therapist: Api;
  let studentId = '';
  const typeIds: Record<string, string> = {};

  const fillEvent = async (eventId: string, answers: Record<string, number>): Promise<void> => {
    const token = (A.sql.prepare(`SELECT fill_token FROM case_events WHERE id = ?`).get(eventId) as { fill_token: string }).fill_token;
    const fill = await A.app.request(
      `/public/case-events/${eventId}/fill`,
      { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ token, answers }) },
      A.env as never
    );
    expect(fill.status).toBe(200);
  };

  beforeAll(async () => {
    A = createTestApp();
    therapist = await asRole(A, 'therapist');
    const s = await createStudent(therapist, { first_name: 'آوا', last_name: 'نمای‌دوم' });
    studentId = s.id;
    const types = await therapist.get('/api/case-events/types');
    for (const t of (types.body as { data: { id: string; key: string }[] }).data) typeIds[t.key] = t.id;
  });

  it('دانش‌آموز + SNAP پر شده → GET case-formulation شامل evidenceDigest additive با فیلدهای کهن دست‌نخورده', async () => {
    const created = await therapist.post(`/api/students/${studentId}/case-events`, { eventTypeId: typeIds['ce-snap-iv-p-v1'], values: {} });
    expect(created.status).toBe(201);
    const eventId = (created.body as { data: { id: string } }).data.id;
    const answers = Object.fromEntries(Array.from({ length: 26 }, (_, i) => [`s${String(i + 1).padStart(2, '0')}`, 2]));
    await fillEvent(eventId, answers);

    const res = await therapist.get(`/api/students/${studentId}/case-formulation`);
    expect(res.status).toBe(200);
    const f = (res.body as { data: Record<string, unknown> }).data;
    expect(f.schemaVersion).toBe('.2');
    expect(f.childId).toBe(studentId);
    expect(Array.isArray(f.constructs)).toBe(true);
    expect(Array.isArray(f.patterns)).toBe(true);
    expect(Array.isArray(f.nextActions)).toBe(true);
    expect(Array.isArray(f.inferenceRanked)).toBe(true);
    expect(Array.isArray(f.inferenceConvergence)).toBe(true);
    expect(typeof f.confidence).toBe('number');
    expect(typeof (f.dataCoverage as { percent: number }).percent).toBe('number');
    expect(typeof f.disclaimer).toBe('string');

    const digest = f.evidenceDigest as {
      total: number;
      toolCount: number;
      sourceCount: number;
      distinctSourcesFa: string[];
      targets: { targetKey: string; titleFa: string; support: number; against: number; sourcesFa: string[]; coverageFa: string }[];
      summaryFa: string;
    };
    expect(digest).toBeTruthy();
    expect(digest.total).toBeGreaterThanOrEqual(3);
    expect(digest.toolCount).toBe(1);
    expect(digest.distinctSourcesFa).toEqual(['خانواده']);
    const keys = digest.targets.map((t) => t.targetKey);
    expect(keys).toContain('adhd');
    expect(keys).toContain('odd');
    const adhdRow = digest.targets.find((t) => t.targetKey === 'adhd')!;
    expect(adhdRow.titleFa).toBe('کم‌توجهی/بیش‌فعالی (ADHD)');
    expect(adhdRow.support).toBe(2);
    expect(adhdRow.coverageFa).toContain('چندمنبعی');
    expect(digest.summaryFa).toContain('اتم شواهد');
    for (const row of digest.targets) expect(row.coverageFa).not.toContain('٪');
  });

  it('پرونده نو → evidenceDigest خالی ولی حاضر؛ هیچ فیلد کهنی حذف نشده', async () => {
    const s = await createStudent(therapist, { first_name: 'پویا', last_name: 'پرونده‌نو' });
    const res = await therapist.get(`/api/students/${s.id}/case-formulation`);
    expect(res.status).toBe(200);
    const f = (res.body as { data: Record<string, unknown> }).data;
    const digest = f.evidenceDigest as { total: number; targets: unknown[]; summaryFa: string };
    expect(digest).toBeTruthy();
    expect(digest.total).toBe(0);
    expect(Array.isArray(digest.targets)).toBe(true);
    expect((digest.targets as unknown[]).length).toBe(0);
    expect(f.schemaVersion).toBe('.2');
    expect(Array.isArray(f.constructs)).toBe(true);
  });

  it('سناریو ۷ (نقش‌ها): منشی صورت‌بندی را می‌بیند ولی اجازه ثبت تصمیم ندارد', async () => {
    const secretary = await asRole(A, 'secretary');
    const view = await secretary.get(`/api/students/${studentId}/case-formulation`);
    expect(view.status).toBe(200);
    const denied = await secretary.post(`/api/students/${studentId}/clinical-decisions`, { decision_key: 'target:adhd', action: 'note' });
    expect(denied.status).toBe(403);
  });
});

describe('نمای دوم در فرانت — case-formulation.js بی‌صدا و مخفی در نبود', () => {
  const ROOT = join(import.meta.dirname, '../../../..');
  const front = readFileSync(join(ROOT, 'public/assets/js/case-formulation.js'), 'utf8');

  it('فیلد evidenceDigest فقط وقتی هست رندر می‌شود و با el() ساخته می‌شود', () => {
    expect(front).toMatch(/function evidenceDigestBlock/);
    expect(front).toContain('evidenceDigest');
    expect(front).toContain('جزئیات شواهد');
    expect(front).toMatch(/if \(!d \|\| !Array\.isArray\(d\.targets\) \|\| !d\.targets\.length\) return null;/);
    expect(front).not.toMatch(/innerHTML/);
    expect(front).not.toMatch(/insertAdjacentHTML/);
  });
});
