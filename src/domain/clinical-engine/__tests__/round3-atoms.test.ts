import { describe, it, expect, beforeAll } from 'vitest';
import { runInference } from '../infer';
import { rulesOf, EVIDENCE_WEIGHTS } from '../rules';
import { createTestApp, asRole, createStudent, Api } from '../../../test/harness';
import type { EvidenceEvent, InferenceOutput } from '../types';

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

function oddShortForm(opts: { danger?: boolean; informantId?: string } = {}): EvidenceEvent {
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
    informantRole: 'parent'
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

function oddOf(out: InferenceOutput) {
  return out.ranked.find((h) => h.targetKey === 'odd');
}

function adhdOf(out: InferenceOutput) {
  return out.ranked.find((h) => h.targetKey === 'adhd');
}

describe('موج ۳ — اتم‌های شواهد (کار ۲)', () => {
  it('سناریو ۱: یک SNAP والد پرنشانه بالا → هم adhd و هم odd در ranked؛ هر قاعده شلیک‌شده اتم مستقل با eventId خود دارد', () => {
    const snap = snapForm('p', { ia: 'danger', hi: 'danger', odd: 'danger', informantId: 'web:1', eventId: 'snap-p-all' });
    const out = runInference([snap]);
    const adhd = adhdOf(out)!;
    const odd = oddOf(out)!;
    expect(adhd).toBeDefined();
    expect(odd).toBeDefined();
    expect(adhd.atomIds.length).toBeGreaterThanOrEqual(2);
    expect(odd.atomIds.length).toBeGreaterThanOrEqual(1);
    expect(out.atoms.length).toBe(adhd.atomIds.length + odd.atomIds.length);
    for (const atom of out.atoms) {
      expect(atom.targetKey === 'adhd' || atom.targetKey === 'odd').toBe(true);
      expect(atom.eventId).toBe('snap-p-all');
      expect(atom.informantId).toBe('web:1');
      expect(atom.weight).toBeGreaterThan(0);
      expect(atom.diagnosticAllowed).toBe(true);
      expect(String(atom.summaryFa).length).toBeGreaterThan(0);
    }
    const oddAtom = out.atoms.find((a) => a.targetKey === 'odd')!;
    expect(oddAtom.canonicalKey).toBeTruthy();
    expect(oddAtom.dependencyGroupId).toBeTruthy();
    expect(oddAtom.ruleKey).toBe('odd.ce-snap-iv-p-v1.odd.danger');
  });

  it('سناریو ۳: SNAP والد + فرم کوتاه ODD همان پرکننده → گروه وابسته، دوبار‌شماری نشود (score = یک‌بار max) و سقف ملاک‌های A = ۸', () => {
    const sameFiller = runInference([
      snapForm('p', { odd: 'danger', informantId: 'chat-9', eventId: 'snap-p-odd' }),
      oddShortForm({ informantId: 'chat-9' })
    ]);
    const oddSame = oddOf(sameFiller)!;
    expect(oddSame).toBeDefined();
    expect(oddSame.score).toBeCloseTo(2, 5);
    expect(oddSame.criteriaSummary.met).toBe(8);
    const groupAtoms = sameFiller.atoms.filter((a) => a.targetKey === 'odd');
    expect(groupAtoms).toHaveLength(2);
    expect(groupAtoms[0].dependencyGroupId).toBeTruthy();
    expect(groupAtoms[0].dependencyGroupId).toBe(groupAtoms[1].dependencyGroupId);

    const distinctFiller = runInference([
      snapForm('p', { odd: 'danger', informantId: 'chat-9', eventId: 'snap-p-odd' }),
      oddShortForm({ informantId: 'chat-8' })
    ]);
    expect(oddOf(distinctFiller)!.score).toBeCloseTo(3, 5);

    const legacyNoInformant = runInference([
      snapForm('p', { odd: 'danger', eventId: 'snap-p-odd' }),
      oddShortForm({})
    ]);
    expect(oddOf(legacyNoInformant)!.score).toBeCloseTo(3, 5);
  });

  it('سناریو ۴: والد بالا/معلم پایین → بدون میانگین، discrepancy یک‌طرفه و conflictFa تولید می‌شود', () => {
    const out = runInference([
      snapForm('p', { ia: 'danger', informantId: 'chat-p', eventId: 'snap-p-ia' }),
      snapForm('t', { ia: 'ok', informantId: 'chat-t', occurredAt: '2026-10-05T08:00:00.000Z', eventId: 'snap-t-ia' })
    ]);
    const adhd = adhdOf(out)!;
    expect(adhd).toBeDefined();
    expect(adhd.score).toBeCloseTo(2, 5);
    expect(out.discrepancies.some((d) => d.includes('بیش‌فعالی') && d.includes('هم‌رأی نیست'))).toBe(true);
    expect(out.conflictFa).toBeTruthy();
    const adhdAtoms = out.atoms.filter((a) => a.targetKey === 'adhd');
    expect(adhdAtoms.length).toBeGreaterThanOrEqual(2);
    expect(adhdAtoms.some((a) => a.informantId === 'chat-p' && a.polarity === 'support')).toBe(true);
    expect(adhdAtoms.some((a) => a.informantId === 'chat-t' && a.polarity === 'against')).toBe(true);
    expect(adhd.atomIds).toEqual(adhdAtoms.map((a) => a.id));
  });

  it('شاهد BIF وکسلر و سیگنال sparse شرح‌حال → اتم‌های ویژه با diagnosticAllowed درست', () => {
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
    const slow = out.ranked.find((h) => h.targetKey === 'slow_learner')!;
    expect(slow).toBeDefined();
    expect(slow.score).toBeCloseTo(2, 5);
    const bifAtom = out.atoms.find((a) => String(a.summaryFa).includes('شاهد دیرآموزی (BIF)'));
    expect(bifAtom).toBeDefined();
    expect(bifAtom!.dependencyGroupId).toBe('dg:id.path');
    expect(bifAtom!.diagnosticAllowed).toBe(true);
    expect(bifAtom!.eventId).toBe('w4-profile');
    const sparseAtom = out.atoms.find((a) => String(a.summaryFa).includes('دامنه افت تحصیلی'));
    expect(sparseAtom).toBeDefined();
    expect(sparseAtom!.diagnosticAllowed).toBe(false);
    expect(sparseAtom!.eventId).toBe('anam-3');
    expect(sparseAtom!.informantId).toBe('web:anam');
  });

  it('سازگاری داده قدیم: دو رویداد بی‌هویت → رفتار slice(1) با متن هم‌رأیی دست‌نخورده؛ هویت متفاوت → همان منطق فعلی', () => {
    const legacy = runInference([
      sldRead('e2', SLD_DANGER, { occurredAt: '2026-10-02T08:00:00.000Z' }),
      sldRead('e1', SLD_DANGER, { occurredAt: '2026-10-01T08:00:00.000Z' })
    ]);
    const dysLegacy = legacy.ranked.find((h) => h.targetKey === 'dyslexia')!;
    expect(dysLegacy.score).toBeCloseTo(6, 5);
    expect(dysLegacy.evidenceFa.some((e) => e.includes('خانه و مدرسه') && e.includes('وزن شواهد بیشتر'))).toBe(true);
    expect(legacy.conflictFa).toBeNull();

    const distinct = runInference([
      sldRead('e2', SLD_DANGER, { informantId: 'web:t', occurredAt: '2026-10-02T08:00:00.000Z' }),
      sldRead('e1', SLD_DANGER, { informantId: 'web:p', occurredAt: '2026-10-01T08:00:00.000Z' })
    ]);
    expect(distinct.ranked.find((h) => h.targetKey === 'dyslexia')!.score).toBeCloseTo(6, 5);

    const sameId = runInference([
      sldRead('e2', SLD_DANGER, { informantId: 'web:madar', occurredAt: '2026-10-02T08:00:00.000Z' }),
      sldRead('e1', SLD_DANGER, { informantId: 'web:madar', occurredAt: '2026-10-01T08:00:00.000Z' })
    ]);
    const dysSame = sameId.ranked.find((h) => h.targetKey === 'dyslexia')!;
    expect(dysSame.score).toBeCloseTo(4, 5);
    expect(dysSame.evidenceFa.some((e) => e.includes('خانه و مدرسه'))).toBe(false);
    expect(sameId.discrepancies.some((d) => d.includes('هم‌رأی نیست'))).toBe(false);
    expect(sameId.atoms.filter((a) => a.targetKey === 'dyslexia')).toHaveLength(2);
  });

  it('قاعده فرم کوتاه ODD در rules ثبت است و با گروه الگوی ODD هم‌گروه می‌شود', () => {
    const rule = rulesOf('odd')!.evidence.find((r) => r.toolKey === 'ce-odd-criteria-v2')!;
    expect(rule.subscaleId).toBe('main');
    expect(rule.band).toBe('danger');
    expect(rule.weight).toBe(EVIDENCE_WEIGHTS.instrumentWarn);
    expect(rule.fa).toContain('فرم کوتاه نافرمانی');
  });
});

describe('موج ۳ — ماندگاری ران تحلیل و تصمیم متخصص (harness)', () => {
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
    const s = await createStudent(therapist, { first_name: 'آوا', last_name: 'موج‌سوم' });
    studentId = s.id;
    const types = await therapist.get('/api/case-events/types');
    for (const t of (types.body as { data: { id: string; key: string }[] }).data) typeIds[t.key] = t.id;
  });

  it('سناریو ۲: مادر دوبار ce-sld-read-v1 پر کرده (POST واقعی + پر شدن وب) → نه هم‌رأی، نه ناهم‌رأی', async () => {
    expect(typeIds['ce-sld-read-v1']).toBeTruthy();
    const first = await therapist.post(`/api/students/${studentId}/case-events`, { eventTypeId: typeIds['ce-sld-read-v1'], values: {} });
    const second = await therapist.post(`/api/students/${studentId}/case-events`, { eventTypeId: typeIds['ce-sld-read-v1'], values: {} });
    expect(first.status).toBe(201);
    expect(second.status).toBe(201);
    const firstId = (first.body as { data: { id: string } }).data.id;
    const secondId = (second.body as { data: { id: string } }).data.id;
    await fillEvent(firstId, SLD_DANGER);
    await fillEvent(secondId, SLD_DANGER);

    const ids = [firstId, secondId];
    const rowsBefore = ids.map((id) => (A.sql.prepare(`SELECT informant_id FROM case_events WHERE id = ?`).get(id) as { informant_id: string }).informant_id);
    expect(rowsBefore[0]).toMatch(/^web:/);
    expect(rowsBefore[1]).toMatch(/^web:/);
    for (const id of ids) {
      A.sql.prepare(`UPDATE case_events SET informant_id = 'web:madar-1' WHERE id = ?`).run(id);
    }

    const res = await therapist.get(`/api/students/${studentId}/clinical-insights`);
    expect(res.status).toBe(200);
    const body = res.body as { data: { ranked: { targetKey: string; evidenceFa: string[]; score: number }[]; discrepancies: string[] } };
    const dys = body.data.ranked.find((h) => h.targetKey === 'dyslexia')!;
    expect(dys).toBeDefined();
    expect(dys.score).toBeCloseTo(4, 5);
    expect(dys.evidenceFa.some((e) => e.includes('گزارش خانه و مدرسه هم‌رأی است'))).toBe(false);
    expect(body.data.discrepancies.some((d) => d.includes('هم‌رأی نیست'))).toBe(false);
  });

  it('سناریو ۶: دو getInsights پشت‌سرهم بدون تغییر داده → فقط یک ران با همان runId', async () => {
    const s = await createStudent(therapist, { first_name: 'پویا', last_name: 'دوران' });
    const created = await therapist.post(`/api/students/${s.id}/case-events`, { eventTypeId: typeIds['ce-snap-iv-p-v1'], values: {} });
    const eventId = (created.body as { data: { id: string } }).data.id;
    const answers = Object.fromEntries(Array.from({ length: 26 }, (_, i) => [`s${String(i + 1).padStart(2, '0')}`, 2]));
    await fillEvent(eventId, answers);

    const first = await therapist.get(`/api/students/${s.id}/clinical-insights`);
    expect(first.status).toBe(200);
    const runId1 = (first.body as { data: { runId: string | null } }).data.runId;
    expect(runId1).toBeTruthy();
    const second = await therapist.get(`/api/students/${s.id}/clinical-insights`);
    const runId2 = (second.body as { data: { runId: string | null } }).data.runId;
    expect(runId2).toBe(runId1);
    const count = (A.sql.prepare(`SELECT COUNT(*) AS n FROM case_analysis_runs WHERE student_id = ?`).get(s.id) as { n: number }).n;
    expect(count).toBe(1);
  });

  it('سناریو ۹: تصمیم متخصص پس از تغییر داده می‌ماند؛ ران قبلی superseded و هیچ ردیفی حذف نمی‌شود', async () => {
    const s = await createStudent(therapist, { first_name: 'نیما', last_name: 'گردش' });
    const created = await therapist.post(`/api/students/${s.id}/case-events`, { eventTypeId: typeIds['ce-snap-iv-p-v1'], values: {} });
    const eventId = (created.body as { data: { id: string } }).data.id;
    const answers = Object.fromEntries(Array.from({ length: 26 }, (_, i) => [`s${String(i + 1).padStart(2, '0')}`, 2]));
    await fillEvent(eventId, answers);

    const before = await therapist.get(`/api/students/${s.id}/clinical-insights`);
    const runId1 = (before.body as { data: { runId: string | null } }).data.runId!;
    const atomsBefore = (A.sql.prepare(`SELECT COUNT(*) AS n FROM evidence_atoms`).get() as { n: number }).n;

    const decision = await therapist.post(`/api/students/${s.id}/clinical-decisions`, {
      decision_key: 'target:adhd',
      action: 'confirm',
      note_fa: 'با مشاهده جلسه هم‌خوان است'
    });
    expect(decision.status).toBe(201);
    expect((decision.body as { data: { decisionKey: string; action: string } }).data.decisionKey).toBe('target:adhd');

    const patched = await therapist.patch(`/api/case-events/${eventId}`, { values: { ...answers, s01: 1 } });
    expect(patched.status).toBe(200);

    const after = await therapist.get(`/api/students/${s.id}/clinical-insights`);
    const body = after.body as { data: { runId: string | null; decisions: { decisionKey: string; action: string; noteFa: string | null }[] } };
    expect(body.data.runId).toBeTruthy();
    expect(body.data.runId).not.toBe(runId1);
    expect(body.data.decisions.some((d) => d.decisionKey === 'target:adhd' && d.action === 'confirm')).toBe(true);

    const runs = (A.sql.prepare(`SELECT id, superseded FROM case_analysis_runs WHERE student_id = ? ORDER BY created_at`).all(s.id) as { id: string; superseded: number }[]);
    expect(runs).toHaveLength(2);
    expect(runs[0].id).toBe(runId1);
    expect(runs[0].superseded).toBe(1);
    expect(runs[1].id).toBe(body.data.runId);
    expect(runs[1].superseded).toBe(0);
    const atomsAfter = (A.sql.prepare(`SELECT COUNT(*) AS n FROM evidence_atoms`).get() as { n: number }).n;
    expect(atomsAfter).toBeGreaterThan(atomsBefore);

    const list = await therapist.get(`/api/students/${s.id}/analysis-runs`);
    expect(list.status).toBe(200);
    const runsList = (list.body as { data: { id: string; superseded: boolean; atomCount: number }[] }).data;
    expect(runsList).toHaveLength(2);
    expect(runsList[0].id).toBe(body.data.runId);
    expect(runsList[0].superseded).toBe(false);

    const detail = await therapist.get(`/api/students/${s.id}/analysis-runs/${runId1}`);
    expect(detail.status).toBe(200);
    const detailBody = detail.body as { data: { id: string; superseded: boolean; output: { ranked?: unknown[] } | null; atoms: unknown[] } };
    expect(detailBody.data.id).toBe(runId1);
    expect(detailBody.data.superseded).toBe(true);
    expect(Array.isArray(detailBody.data.atoms)).toBe(true);
    expect(detailBody.data.atoms.length).toBeGreaterThan(0);
    expect(Array.isArray(detailBody.data.output?.ranked ?? [])).toBe(true);

    const decisions = await therapist.get(`/api/students/${s.id}/clinical-decisions`);
    expect(decisions.status).toBe(200);
    const decisionList = (decisions.body as { data: { decisionKey: string; actorName: string | null }[] }).data;
    expect(decisionList).toHaveLength(1);
    expect(decisionList[0].decisionKey).toBe('target:adhd');
    expect(decisionList[0].actorName).toBeTruthy();
  });

  it('سناریو ۷ (نقش‌ها): منشی اجازه ثبت تصمیم ندارد؛ درمانگر فهرست ران‌ها را می‌بیند', async () => {
    const secretary = await asRole(A, 'secretary');
    const denied = await secretary.post(`/api/students/${studentId}/clinical-decisions`, { decision_key: 'target:adhd', action: 'note' });
    expect(denied.status).toBe(403);
    const list = await therapist.get(`/api/students/${studentId}/analysis-runs`);
    expect(list.status).toBe(200);
    expect(Array.isArray((list.body as { data: unknown[] }).data)).toBe(true);
  });
});
