import { describe, it, expect } from 'vitest';
import type { EvidenceEvent } from '../../types';
import type { DxAnamnesisFacts } from '../types';
import { DX_COMPLAINT_FA } from '../knowledge';
import { activateComplaints, dxAnamnesisFactsOf, emptyDxAnamnesisFacts } from '../complaints';

function anamEventOf(payload: Record<string, string>, toolKey = 'ce-anamnesis-v3'): EvidenceEvent {
  const p: NonNullable<EvidenceEvent['payload']> = {};
  for (const [k, v] of Object.entries(payload)) p[k] = { value: v, label: k };
  return {
    eventId: 'anam-1',
    toolKey,
    typeTitle: 'گفت‌وگوی اول — شرح‌حال کودک',
    status: 'completed',
    occurredAt: '2026-10-01T08:00:00.000Z',
    payload: p,
    analysis: null,
    bands: null,
    subscales: null
  };
}

function factsOf(patch: Partial<DxAnamnesisFacts>): DxAnamnesisFacts {
  return { ...emptyDxAnamnesisFacts(), ...patch };
}

function codesOf(anam: DxAnamnesisFacts): string[] {
  return activateComplaints({ anam }).complaints.map((hit) => hit.code);
}

describe('dxAnamnesisFactsOf', () => {
  it('رویداد undefined همهٔ بولی‌ها را false و متن را خالی و یادداشت‌ها را null می‌دهد', () => {
    expect(dxAnamnesisFactsOf(undefined)).toEqual(emptyDxAnamnesisFacts());
    const facts = dxAnamnesisFactsOf(undefined);
    expect(facts.complaintTextFa).toBe('');
    expect(facts.seizures).toBe(false);
    expect(facts.medicalNoteFa).toBeNull();
    expect(facts.prevInterventionFa).toBeNull();
    expect(facts.onsetNoteFa).toBeNull();
  });

  it('رویداد شرح‌حال v3 فیلدهای واقعی را با کلیدهای درست می‌خواند', () => {
    const facts = dxAnamnesisFactsOf(anamEventOf({
      chief_complaint: 'خواندنش خیلی کند است',
      seizures: 'دارد',
      medical: 'صرع تحت درمان با کاربامازپین',
      sensory_issue: 'مشکوک — بررسی نشده',
      sensory_concern: 'متوسط',
      prev_intervention: 'داشته — ادامه دارد',
      onset_note: 'از سه ماه پیش',
      crisis_event: 'بله — برای خود کودک'
    }));
    expect(facts.complaintTextFa).toBe('خواندنش خیلی کند است');
    expect(facts.seizures).toBe(true);
    expect(facts.medicalNoteFa).toBe('صرع تحت درمان با کاربامازپین');
    expect(facts.sensoryIssue).toBe(true);
    expect(facts.prevInterventionFa).toBe('داشته — ادامه دارد');
    expect(facts.onsetNoteFa).toBe('از سه ماه پیش');
    expect(facts.crisisSignal).toBe(true);
  });

  it('گزینهٔ «مشکوک — بررسی نشده» تشنج را هم فعال می‌کند و «ندارد» نه', () => {
    expect(dxAnamnesisFactsOf(anamEventOf({ seizures: 'مشکوک — بررسی نشده' })).seizures).toBe(true);
    expect(dxAnamnesisFactsOf(anamEventOf({ seizures: 'ندارد' })).seizures).toBe(false);
    expect(dxAnamnesisFactsOf(anamEventOf({ crisis_event: 'نه' })).crisisSignal).toBe(false);
  });

  it('بدون فیلد پزشکی، نشانهٔ جسمی صبحگاهی ثبت‌شده حامل wrn-06 می‌شود', () => {
    const facts = dxAnamnesisFactsOf(anamEventOf({
      chief_complaint: 'نگران است',
      morning_somatic: 'بیشتر روزها — بدون علت پزشکی'
    }));
    expect(facts.medicalNoteFa).not.toBeNull();
    expect(facts.medicalNoteFa).toContain('نشانهٔ جسمی');
  });

  it('رویداد شرح‌حال v2 فقط متن شکایت را می‌خواند', () => {
    const facts = dxAnamnesisFactsOf(anamEventOf({
      chief_complaint: 'افت در همه درس‌ها',
      seizures: 'دارد',
      medical: 'نباید خوانده شود'
    }, 'ce-anamnesis-v2'));
    expect(facts.complaintTextFa).toBe('افت در همه درس‌ها');
    expect(facts.seizures).toBe(false);
    expect(facts.medicalNoteFa).toBeNull();
    expect(facts.onsetNoteFa).toBeNull();
    expect(facts.crisisSignal).toBe(false);
  });

  it('سیگنال‌های متنی پسرفت، شروع ناگهانی، ایمنی، قلدری و وقفهٔ تنفس از متن شکایت برمی‌خیزند', () => {
    expect(dxAnamnesisFactsOf(anamEventOf({ chief_complaint: 'مهارت‌هایش را از دست داده و پسرفت کرده' })).regressionSignal).toBe(true);
    expect(dxAnamnesisFactsOf(anamEventOf({ chief_complaint: 'مشکلش ناگهان شروع شد' })).suddenOnsetSignal).toBe(true);
    expect(dxAnamnesisFactsOf(anamEventOf({ chief_complaint: 'خودآسیبی می‌کند' })).safetySignal).toBe(true);
    expect(dxAnamnesisFactsOf(anamEventOf({ chief_complaint: 'در مدرسه قلدری می‌شود' })).bullySignal).toBe(true);
    expect(dxAnamnesisFactsOf(anamEventOf({ chief_complaint: 'شب‌ها خروپف می‌کند و وقفه تنفس دارد' })).sleepApneaSignal).toBe(true);
    expect(dxAnamnesisFactsOf(anamEventOf({ chief_complaint: 'دلسوزی دارد اما مشکل خاصی ندارد' })).regressionSignal).toBe(false);
  });
});

describe('activateComplaints — پذیرش ۱', () => {
  it('متن خواندن کد in-read را می‌دهد و تابع هیچ وضعیت تأییدی صادر نمی‌کند', () => {
    const anam = dxAnamnesisFactsOf(anamEventOf({ chief_complaint: 'خواندنش خیلی کند است، غلط می‌خواند و درک مطلب ندارد' }));
    const result = activateComplaints({ anam });
    expect(Object.keys(result)).toEqual(['complaints', 'nodeIds', 'noteFa']);
    expect(result.complaints.map((hit) => hit.code)).toEqual(['in-read']);
    for (const hit of result.complaints) {
      expect(Object.keys(hit)).toEqual(['code', 'basisFa']);
      expect(hit.basisFa).toContain('از کلیدواژهٔ شکایت');
    }
    expect(result.nodeIds).toEqual(['dx-a1-id', 'dx-a3-adhd', 'dx-a5-read', 'dx-a6-lang']);
  });
});

describe('activateComplaints — پذیرش ۲۰', () => {
  it('پلک‌زدن مکرر و تکان شانه کد in-tic با گره‌های A11 و A12 می‌دهد و A10 ندارد', () => {
    const anam = dxAnamnesisFactsOf(anamEventOf({ chief_complaint: 'پلک‌زدن مکرر و تکان شانه دارد' }));
    const result = activateComplaints({ anam });
    expect(result.complaints.map((hit) => hit.code)).toEqual(['in-tic']);
    expect(result.nodeIds).toEqual(['dx-a11-tic', 'dx-a12-smd', 'dx-a3-adhd']);
    expect(result.nodeIds).not.toContain('dx-a10-dcd');
  });
});

describe('activateComplaints — مسیر کلیدواژهٔ اضافهٔ این نسخه', () => {
  it('گفتار انتخابی در مدرسه در برابر خانه به in-emotion با dx-b2-mutism می‌رسد', () => {
    const anam = dxAnamnesisFactsOf(anamEventOf({ chief_complaint: 'در مدرسه حرف نمی‌زند ولی در خانه صحبت می‌کند' }));
    const result = activateComplaints({ anam });
    expect(result.complaints.map((hit) => hit.code)).toEqual(['in-emotion']);
    expect(result.complaints[0].basisFa).toContain('حرف نمی‌زند');
    expect(result.complaints[0].basisFa).toContain('از کلیدواژهٔ شکایت');
    expect(result.nodeIds).toContain('dx-b2-mutism');
  });

  it('دو کلیدواژه از دو کد دو hit مستقل می‌دهد', () => {
    const anam = dxAnamnesisFactsOf(anamEventOf({ chief_complaint: 'لکنت دارد و پلک‌زدن مکرر می‌کند' }));
    const result = activateComplaints({ anam });
    expect(result.complaints.map((hit) => hit.code)).toEqual(['in-lang', 'in-tic']);
    expect(result.complaints).toHaveLength(2);
    expect(result.nodeIds).toContain('dx-a8-fluency');
    expect(result.nodeIds).toContain('dx-a11-tic');
  });

  it('نرمال‌سازی نویسهٔ عربی کلیدواژه را می‌گیرد', () => {
    const anam = dxAnamnesisFactsOf(anamEventOf({ chief_complaint: 'بچه‌مان لكنت صدايي دارد' }));
    const result = activateComplaints({ anam });
    expect(result.complaints.map((hit) => hit.code)).toContain('in-lang');
    expect(result.nodeIds).toContain('dx-a8-fluency');
  });

  it('کلیدواژه‌های اختصاصی گره‌های E را از مسیر in-emotion فعال می‌کنند', () => {
    const trich = activateComplaints({ anam: dxAnamnesisFactsOf(anamEventOf({ chief_complaint: 'موهایش را می‌کند و مژه‌هایش را می‌کند' })) });
    expect(trich.nodeIds).toContain('dx-e-trich');
    const skinpick = activateComplaints({ anam: dxAnamnesisFactsOf(anamEventOf({ chief_complaint: 'پوست انگشتانش را می‌کند و انگشت‌هایش زخم شده است' })) });
    expect(skinpick.nodeIds).toContain('dx-e-skinpick');
    const bdd = activateComplaints({ anam: dxAnamnesisFactsOf(anamEventOf({ chief_complaint: 'مدام به نقص ظاهرش فکر می‌کند و آینه بازی می‌کند' })) });
    expect(bdd.nodeIds).toContain('dx-e-bdd');
    const ocd = activateComplaints({ anam: dxAnamnesisFactsOf(anamEventOf({ chief_complaint: 'فکر مزاحم دارد و مدام دست‌هایش را می‌شوید و مدام چک می‌کند' })) });
    expect(ocd.nodeIds).toContain('dx-e-ocd');
  });
});

describe('activateComplaints — مسیر سیگنال ساختاریافته', () => {
  it('پسرفت کد in-regression را می‌دهد و هیچ گرهی فعال نمی‌شود', () => {
    const result = activateComplaints({ anam: factsOf({ regressionSignal: true }) });
    expect(result.complaints.map((hit) => hit.code)).toEqual(['in-regression']);
    expect(result.complaints[0].basisFa).toBe('از سیگنال ساختاریافتهٔ شرح‌حال');
    expect(result.nodeIds).toEqual([]);
  });

  it('شروع ناگهانی به in-academic و قلدری به in-emotion می‌رود و یادداشت می‌نویسد', () => {
    const sudden = activateComplaints({ anam: factsOf({ suddenOnsetSignal: true }) });
    expect(sudden.complaints.map((hit) => hit.code)).toEqual(['in-academic']);
    const bully = activateComplaints({ anam: factsOf({ bullySignal: true }) });
    expect(bully.complaints.map((hit) => hit.code)).toEqual(['in-emotion']);
    expect(bully.noteFa.join(' ')).toContain('حساسیت بالا');
  });

  it('وقفهٔ تنفس به in-sleep با یادداشت گوش‌حلق‌بینی می‌رسد', () => {
    const result = activateComplaints({ anam: factsOf({ sleepApneaSignal: true }) });
    expect(result.complaints.map((hit) => hit.code)).toEqual(['in-sleep']);
    expect(result.nodeIds).toEqual(['dx-a3-adhd', 'dx-c1-mdd']);
    expect(result.noteFa.join(' ')).toContain('گوش‌حلق‌بینی');
  });

  it('ایمنی و بحران و تشنج کد شکایت صادر نمی‌کنند و یادداشت هشدار می‌نویسند', () => {
    expect(codesOf(factsOf({ safetySignal: true }))).toEqual([]);
    expect(codesOf(factsOf({ crisisSignal: true }))).toEqual([]);
    expect(codesOf(factsOf({ seizures: true }))).toEqual([]);
    const safety = activateComplaints({ anam: factsOf({ safetySignal: true }) });
    expect(safety.noteFa.join(' ')).toContain('wrn-05');
    const seizures = activateComplaints({ anam: factsOf({ seizures: true }) });
    expect(seizures.noteFa.join(' ')).toContain('wrn-03');
    expect(seizures.nodeIds).toEqual([]);
  });

  it('سه کد شکایت هم‌زمان in-multi را با بن دانش اضافه می‌کند', () => {
    const anam = dxAnamnesisFactsOf(anamEventOf({ chief_complaint: 'خواندنش خیلی کند است، املایش غلط است و ریاضی‌اش ضعیف است' }));
    const result = activateComplaints({ anam });
    expect(result.complaints.map((hit) => hit.code)).toEqual(['in-read', 'in-write', 'in-math', 'in-multi']);
    expect(result.complaints[3].basisFa).toBe(DX_COMPLAINT_FA['in-multi']);
    expect(result.noteFa).toContain('غربالگری جامع چندحوزه‌ای — همهٔ گره‌های دارای دادهٔ غربال بررسی می‌شوند.');
  });

  it('متن خالی با رویداد undefined بدون خطا و بدون hit است', () => {
    const result = activateComplaints({ anam: dxAnamnesisFactsOf(undefined) });
    expect(result.complaints).toEqual([]);
    expect(result.nodeIds).toEqual([]);
    expect(result.noteFa).toEqual([]);
  });
});
