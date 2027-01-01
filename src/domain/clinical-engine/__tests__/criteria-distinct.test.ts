import { describe, it, expect } from 'vitest';
import { criterionStatus, fullCriteriaCount, autismPattern } from '../criteria';
import { rulesOf } from '../rules';
import type { EvidenceEvent, RuleSet } from '../types';

const SNAP_P_TITLE = 'SNAP-IV — فرم والد';
const SNAP_T_TITLE = 'SNAP-IV — فرم معلم';
const ASD_TITLE = 'چک‌لیست ملاکی اتیسم — فرم والد و معلم';

const ctx = { studentAgeMonths: 108 };

type Level = 'none' | 'partial' | 'endorsed';
type Identity = { informantId?: string | null; informantRole?: string | null; omitIdentity?: boolean };

function payloadOf(values: Record<string, string>): EvidenceEvent['payload'] {
  const out: Record<string, { value: string; label: string }> = {};
  for (const [k, v] of Object.entries(values)) out[k] = { value: v, label: k };
  return out;
}

const LEVEL_VALUE: Record<Level, string> = { none: '0', partial: '1', endorsed: '2' };

function snapEvent(
  eventId: string,
  levels: { inattention?: Level; odd?: Level } = {},
  identity: Identity = {},
  extra: { toolKey?: 'ce-snap-iv-p-v1' | 'ce-snap-iv-t-v1'; occurredAt?: string } = {}
): EvidenceEvent {
  const values: Record<string, string> = {};
  for (let i = 1; i <= 26; i++) {
    const group = i <= 9 ? 'inattention' : i >= 19 ? 'odd' : null;
    values[`s${String(i).padStart(2, '0')}`] = LEVEL_VALUE[group ? levels[group] ?? 'none' : 'none'];
  }
  const toolKey = extra.toolKey ?? 'ce-snap-iv-p-v1';
  const event: EvidenceEvent = {
    eventId,
    toolKey,
    typeTitle: toolKey === 'ce-snap-iv-t-v1' ? SNAP_T_TITLE : SNAP_P_TITLE,
    status: 'completed',
    occurredAt: extra.occurredAt ?? '2026-10-04T08:00:00.000Z',
    payload: payloadOf(values),
    analysis: null,
    bands: null,
    subscales: null
  };
  if (!identity.omitIdentity) {
    event.informantId = identity.informantId ?? null;
    event.informantRole = identity.informantRole ?? null;
  }
  return event;
}

const ENDORSED = { inattention: 'endorsed' as Level };

function asdEvent(eventId: string, informantId: string | null, occurredAt: string): EvidenceEvent {
  const values: Record<string, string> = {};
  for (let i = 1; i <= 6; i++) values[`aA${i}`] = '2';
  for (let i = 1; i <= 7; i++) values[`aB${i}`] = '2';
  return {
    eventId,
    toolKey: 'ce-asd-criteria-v1',
    typeTitle: ASD_TITLE,
    status: 'completed',
    occurredAt,
    payload: payloadOf(values),
    analysis: null,
    bands: null,
    subscales: null,
    informantId,
    informantRole: null
  };
}

function perToolOf(events: EvidenceEvent[]): Map<string, EvidenceEvent[]> {
  const map = new Map<string, EvidenceEvent[]>();
  for (const e of events) map.set(e.toolKey, [...(map.get(e.toolKey) ?? []), e]);
  return map;
}

function statusOf(ruleSet: RuleSet, criterionId: string, events: EvidenceEvent[]) {
  return criterionStatus(criterionId, ruleSet, perToolOf(events), ctx);
}

describe('ملاک‌های DSM — شمارش متمایز منبع (رأی اکثریت)', () => {
  const adhd = rulesOf('adhd')!;

  it('(الف) دو رویداد تأییدی از یک informant_id → «ناقص»، نه «برآورده»', () => {
    const first = snapEvent('snap-1', ENDORSED, { informantId: 'chat:madar', informantRole: 'parent' });
    const second = snapEvent('snap-2', ENDORSED, { informantId: 'chat:madar', informantRole: 'parent' }, { occurredAt: '2026-10-05T08:00:00.000Z' });
    const r = statusOf(adhd, 'adhd.a1', [first, second]);
    expect(r.status).toBe('partial');
    expect(r.sources).toEqual([SNAP_P_TITLE]);
  });

  it('(ب) دو رویداد تأییدی با informant_id متفاوت → «برآورده»؛ منابع همان ابزار یکی شمرده می‌شود', () => {
    const parent = snapEvent('snap-p', ENDORSED, { informantId: 'chat:madar', informantRole: 'parent' });
    const teacher = snapEvent('snap-t', ENDORSED, { informantId: 'chat:moallem', informantRole: 'teacher' }, { occurredAt: '2026-10-05T08:00:00.000Z' });
    const same = statusOf(adhd, 'adhd.a1', [parent, teacher]);
    expect(same.status).toBe('met');
    expect(same.sources).toEqual([SNAP_P_TITLE]);

    const teacherForm = snapEvent('snap-t2', ENDORSED, { informantId: 'chat:moallem', informantRole: 'teacher' }, { toolKey: 'ce-snap-iv-t-v1' });
    const cross = statusOf(adhd, 'adhd.a1', [parent, teacherForm]);
    expect(cross.status).toBe('met');
    expect(cross.sources).toEqual([SNAP_P_TITLE, SNAP_T_TITLE]);
  });

  it('(ج) دو رویداد تأییدی بی‌هویت (داده قدیمی) → «برآورده» بدون تغییر', () => {
    const legacy = snapEvent('snap-legacy-1', ENDORSED, { informantId: null, informantRole: null });
    const legacy2 = snapEvent('snap-legacy-2', ENDORSED, { informantId: null, informantRole: null }, { occurredAt: '2026-10-05T08:00:00.000Z' });
    expect(statusOf(adhd, 'adhd.a1', [legacy, legacy2]).status).toBe('met');
    const omitted = statusOf(adhd, 'adhd.a1', [
      snapEvent('snap-omit-1', ENDORSED, { omitIdentity: true }),
      snapEvent('snap-omit-2', ENDORSED, { omitIdentity: true })
    ]);
    expect(omitted.status).toBe('met');
  });

  it('(د) یک رویداد شناسایی‌شده + یک رویداد گمنام → «ناقص» (گمان نمی‌زنیم شخص دیگری است)', () => {
    const identified = snapEvent('snap-id', ENDORSED, { informantId: 'chat:madar', informantRole: 'parent' });
    const anonymous = snapEvent('snap-anon', ENDORSED, { informantId: null, informantRole: null });
    expect(statusOf(adhd, 'adhd.a1', [identified, anonymous]).status).toBe('partial');
    expect(statusOf(adhd, 'adhd.a1', [anonymous, identified]).status).toBe('partial');
    const twoAnonymous = [
      snapEvent('snap-anon-2', ENDORSED, { informantId: null, informantRole: null }),
      snapEvent('snap-anon-3', ENDORSED, { informantId: null, informantRole: null })
    ];
    expect(statusOf(adhd, 'adhd.a1', [identified, ...twoAnonymous]).status).toBe('partial');
  });

  it('(ه) همان informant_role بدون informant_id → یک کلید شناخته‌شده → «ناقص»', () => {
    const first = snapEvent('snap-role-1', ENDORSED, { informantId: null, informantRole: 'parent' });
    const second = snapEvent('snap-role-2', ENDORSED, { informantId: null, informantRole: 'parent' });
    expect(statusOf(adhd, 'adhd.a1', [first, second]).status).toBe('partial');

    const teacher = snapEvent('snap-role-3', ENDORSED, { informantId: null, informantRole: 'teacher' });
    expect(statusOf(adhd, 'adhd.a1', [first, teacher]).status).toBe('met');
  });

  it('informant_id خالی یا فقط‌فاصله به نقش برمی‌گردد و با رویداد فقط‌نقش یکی شمرده می‌شود', () => {
    const emptyId = snapEvent('snap-empty-id', ENDORSED, { informantId: '', informantRole: 'parent' });
    const blankId = snapEvent('snap-blank-id', ENDORSED, { informantId: '   ', informantRole: 'parent' });
    const roleOnly = snapEvent('snap-role-only', ENDORSED, { informantId: null, informantRole: 'parent' });
    expect(statusOf(adhd, 'adhd.a1', [emptyId, roleOnly]).status).toBe('partial');
    expect(statusOf(adhd, 'adhd.a1', [blankId, roleOnly]).status).toBe('partial');

    const noIdentity = snapEvent('snap-no-role', ENDORSED, { informantId: '', informantRole: '' });
    expect(statusOf(adhd, 'adhd.a1', [noIdentity, roleOnly]).status).toBe('partial');
    expect(statusOf(adhd, 'adhd.a1', [noIdentity, snapEvent('snap-no-role-2', ENDORSED, { informantId: '', informantRole: '' })]).status).toBe('met');
  });

  it('(و) سه رویداد پاسخ‌داده‌شدهٔ یک ابزار (دو تأییدی از یک منبع، یکی بدون تأیید) → منابع = ۱', () => {
    const first = snapEvent('snap-1', ENDORSED, { informantId: 'chat:madar', informantRole: 'parent' });
    const second = snapEvent('snap-2', ENDORSED, { informantId: 'chat:madar', informantRole: 'parent' }, { occurredAt: '2026-10-05T08:00:00.000Z' });
    const third = snapEvent('snap-3', {}, { informantId: 'chat:madar', informantRole: 'parent' }, { occurredAt: '2026-10-06T08:00:00.000Z' });
    const r = statusOf(adhd, 'adhd.a1', [first, second, third]);
    expect(r.status).toBe('partial');
    expect(r.sources).toHaveLength(1);
    expect(r.sources).toEqual([SNAP_P_TITLE]);
  });

  it('یک منبع تأییدی (شناسایی‌شده یا گمنام) → «ناقص»؛ همه صفر → «برآورده‌نشده»؛ بدون داده → «نامشخص»', () => {
    expect(statusOf(adhd, 'adhd.a1', [snapEvent('snap-one', ENDORSED, { informantId: 'chat:madar', informantRole: 'parent' })]).status).toBe('partial');
    expect(statusOf(adhd, 'adhd.a1', [snapEvent('snap-one-anon', ENDORSED, { informantId: null, informantRole: null })]).status).toBe('partial');
    const zeros = statusOf(adhd, 'adhd.a1', [
      snapEvent('snap-zero-1', {}, { informantId: 'chat:madar', informantRole: 'parent' }),
      snapEvent('snap-zero-2', {}, { informantId: 'chat:madar', informantRole: 'parent' })
    ]);
    expect(zeros.status).toBe('not_met');
    expect(zeros.sources).toEqual([SNAP_P_TITLE]);
    expect(statusOf(adhd, 'adhd.a1', []).status).toBe('unknown');
    expect(statusOf(adhd, 'adhd.a1', [snapEvent('snap-mid', { inattention: 'partial' }, { informantId: 'chat:madar', informantRole: 'parent' })]).status).toBe('unknown');
  });
});

describe('ODD — مسیر any_distinct دست‌نخورده', () => {
  const odd = rulesOf('odd')!;

  it('(ز) یک رویداد تأییدی → «برآورده»؛ دو رویداد همان منبع هم «برآورده» می‌ماند', () => {
    expect(odd.voteMode).toBe('any_distinct');
    const one = snapEvent('snap-odd-1', { odd: 'endorsed' }, { informantId: 'chat:madar', informantRole: 'parent' });
    const r = statusOf(odd, 'odd.a1', [one]);
    expect(r.status).toBe('met');
    expect(r.sources).toEqual([SNAP_P_TITLE]);
    const two = snapEvent('snap-odd-2', { odd: 'endorsed' }, { informantId: 'chat:madar', informantRole: 'parent' }, { occurredAt: '2026-10-05T08:00:00.000Z' });
    expect(statusOf(odd, 'odd.a1', [one, two]).status).toBe('met');
    expect(statusOf(odd, 'odd.a1', [snapEvent('snap-odd-3', { odd: 'endorsed' }, { informantId: null, informantRole: null })]).status).toBe('met');
    expect(statusOf(odd, 'odd.a1', [snapEvent('snap-odd-4', {}, { informantId: 'chat:madar', informantRole: 'parent' })]).status).toBe('not_met');
    expect(statusOf(odd, 'odd.a1', [snapEvent('snap-odd-5', { odd: 'partial' }, { informantId: 'chat:madar', informantRole: 'parent' })]).status).toBe('unknown');
  });

  it('fullCriteriaCount برای ODD با یک فرم والد همه‌نشانه → ۸', () => {
    const all = snapEvent('snap-odd-all', { odd: 'endorsed' }, { informantId: 'chat:madar', informantRole: 'parent' });
    expect(fullCriteriaCount('odd', perToolOf([all]), ctx)).toBe(8);
  });
});

describe('اتیسم — الگوی A/B با منبع متمایز', () => {
  it('دو فرم از یک informant → allA نادرست؛ دو informant متفاوت یا داده قدیمی → allA درست', () => {
    const same = autismPattern(perToolOf([asdEvent('asd-1', 'web:1', '2026-10-01T08:00:00.000Z'), asdEvent('asd-2', 'web:1', '2026-10-02T08:00:00.000Z')]), ctx);
    expect(same).toEqual({ allA: false, bMet: 0 });
    const distinct = autismPattern(perToolOf([asdEvent('asd-3', 'web:1', '2026-10-01T08:00:00.000Z'), asdEvent('asd-4', 'web:2', '2026-10-02T08:00:00.000Z')]), ctx);
    expect(distinct).toEqual({ allA: true, bMet: 4 });
    const legacy = autismPattern(perToolOf([asdEvent('asd-5', null, '2026-10-01T08:00:00.000Z'), asdEvent('asd-6', null, '2026-10-02T08:00:00.000Z')]), ctx);
    expect(legacy).toEqual({ allA: true, bMet: 4 });
  });
});

describe('فرم کوتاه نافرمانی نسخه ۲ — اتصال ملاک‌های B/C/D', () => {
  const odd = rulesOf('odd')!;

  function oddV2Event(eventId: string, informantId: string | null, informantRole: string | null): EvidenceEvent {
    return {
      eventId,
      toolKey: 'ce-odd-criteria-v2',
      typeTitle: 'چکلیست کوتاه نافرمانی — مکمل SNAP',
      status: 'completed',
      occurredAt: '2026-10-06T08:00:00.000Z',
      payload: { oB1: { value: '2', label: 'oB1' }, oC1: { value: '2', label: 'oC1' }, oD1: { value: '2', label: 'oD1' } },
      analysis: null,
      bands: null,
      subscales: null,
      informantId,
      informantRole
    };
  }

  it('دو فرم کوتاه از دو پرکنندهٔ متمایز ملاک‌های B/C/D را برآورده می‌کند', () => {
    const events = [
      oddV2Event('odd-v2-1', 'chat:madar', 'parent'),
      oddV2Event('odd-v2-2', 'chat:pedar', 'parent')
    ];
    expect(statusOf(odd, 'odd.b', events).status).toBe('met');
    expect(statusOf(odd, 'odd.c', events).status).toBe('met');
    expect(statusOf(odd, 'odd.d', events).status).toBe('met');
  });

  it('یک فرم کوتاه ملاک B را برآورده می‌کند — هم‌ساخت قاعدهٔ any_distinct هدف ODD', () => {
    expect(statusOf(odd, 'odd.b', [oddV2Event('odd-v2-3', 'chat:madar', 'parent')]).status).toBe('met');
  });

  it('نگاشت فرم کوتاه در criteriaMap هدف ODD ثبت شده است', () => {
    const keys = odd.criteriaMap.filter((m) => m.toolKey === 'ce-odd-criteria-v2').map((m) => m.criterionId);
    expect(keys).toEqual(['odd.b', 'odd.c', 'odd.d']);
  });
});
