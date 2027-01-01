import { describe, expect, it } from 'vitest';
import type { EvidenceEvent } from '../../types';
import { activateComplaints, dxAnamnesisFactsOf } from '../complaints';
import { DX_SCREEN_NODES } from '../screen-nodes';
import { DX_REFERRAL_RULE_ID } from '../types';
import { treeViewOf } from '../view';

interface EvOpts {
  informantId?: string | null;
  informantRole?: string | null;
  analysis?: EvidenceEvent['analysis'];
}

function ev(toolKey: string, payload: Record<string, { value: string; label: string }>, opts: EvOpts = {}): EvidenceEvent {
  return {
    eventId: `evt-${toolKey}-${Math.random().toString(36).slice(2, 8)}`,
    toolKey,
    typeTitle: toolKey,
    status: 'completed',
    occurredAt: '2026-12-20T10:00:00.000Z',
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

function structured(values: Record<string, number>, informantId = 'parent-1'): EvidenceEvent {
  const payload: Record<string, { value: string; label: string }> = {};
  for (const [key, score] of Object.entries(values)) payload[key] = { value: String(score), label: key };
  return ev('ce-dx-structured-v1', payload, { informantId, informantRole: 'parent' });
}

function scaredSubscale(id: string, score: number): EvidenceEvent {
  return ev('ce-scared-p-v2', {}, {
    informantId: 'parent-1',
    analysis: {
      score: 34,
      band: 'danger',
      answered: 39,
      total: 39,
      maxScore: 117,
      subscaleScores: [{ id, name: id, score, max: 27, band: 'خطر', color: 'danger' }]
    }
  });
}

function scaredTotal(score: number): EvidenceEvent {
  return ev('ce-scared-p-v2', {}, {
    informantId: 'parent-1',
    analysis: { score, band: score >= 25 ? 'danger' : 'ok', answered: 41, total: 41, maxScore: 82, subscaleScores: [] }
  });
}

function screenOf(output: ReturnType<typeof treeViewOf>, nodeId: string) {
  return output.screens.find((s) => s.nodeId === nodeId) ?? null;
}

function nodeIdsOf(chiefFa: string): string[] {
  return activateComplaints({ anam: dxAnamnesisFactsOf(anamnesisEvent(chiefFa)) }).nodeIds;
}

describe('فعال‌سازی گره‌های سطح دوم با شرط ورود — استرس حاد (dx-f-asd-trauma)', () => {
  it('رویداد تروماتیک تازه با کلیدواژهٔ زمانی، in-emotion و گره استرس حاد را فعال می‌کند و تاریخ رویداد را الزامی اعلام می‌کند', () => {
    const output = treeViewOf([anamnesisEvent('هفتهٔ گذشته تصادف کرده و شب‌ها کابوس می‌بیند')]);
    expect(output.complaints.map((c) => c.code)).toEqual(['in-emotion']);
    expect(output.complaints[0].basisFa).toContain('تصادف');
    expect(output.complaints[0].basisFa).toContain('هفتهٔ گذشته');
    const asd = screenOf(output, 'dx-f-asd-trauma');
    expect(asd).not.toBeNull();
    expect(asd?.status).toBe('candidate');
    expect(asd?.basisFa).toContain('تاریخ رویداد');
    expect(output.noteFa.join(' ')).toContain('تاریخ رویداد دادهٔ الزامی');
    expect(nodeIdsOf('هفتهٔ گذشته تصادف کرده و شب‌ها کابوس می‌بیند')).toContain('dx-f-asd-trauma');
  });

  it('کلیدواژه‌های رویداد (مرگ، فوت، خشونت خانگی، سوءاستفاده، تنبیه شدید) با کلیدواژهٔ زمانی فعال می‌شوند و نرمال‌سازی نویسه و نیم‌فاصله را می‌گیرند', () => {
    expect(nodeIdsOf('اخیراً مرگ پدرش را ديده و مضطرب است')).toContain('dx-f-asd-trauma');
    expect(nodeIdsOf('تازه فوت مادربزرگ شده و بی‌قرار است')).toContain('dx-f-asd-trauma');
    expect(nodeIdsOf('همین ماه خشونت خانگی دیده و می‌ترسد')).toContain('dx-f-asd-trauma');
    expect(nodeIdsOf('اخیراً سوء' + 'استفاده شده و ترس دارد')).toContain('dx-f-asd-trauma');
    expect(nodeIdsOf('دیروز تنبیه شدید شده و می‌ترسد')).toContain('dx-f-asd-trauma');
    expect(nodeIdsOf('هفتهٔ گذشته مرگ پدربزرگ را دیده و نگرانی دارد')).toContain('dx-f-asd-trauma');
  });

  it('رویداد بدون کلیدواژهٔ زمانی یا کلیدواژهٔ زمانی بدون رویداد، گره استرس حاد را فعال نمی‌کند', () => {
    expect(nodeIdsOf('تصادف کرده و می‌ترسد')).not.toContain('dx-f-asd-trauma');
    expect(nodeIdsOf('ترس دارد و حالش اخیراً بد شده')).not.toContain('dx-f-asd-trauma');
    expect(nodeIdsOf('هفتهٔ گذشته فوتبال بازی کرده و نگرانی دارد')).not.toContain('dx-f-asd-trauma');
    const output = treeViewOf([anamnesisEvent('ترس دارد و حالش اخیراً بد شده')]);
    expect(output.complaints.map((c) => c.code)).toEqual(['in-emotion']);
    expect(screenOf(output, 'dx-f-asd-trauma')).toBeNull();
  });

  it('شکایت هیجانی معمولی بدون رویداد تازه، گره استرس حاد را در نمای درخت نشان نمی‌دهد', () => {
    const output = treeViewOf([anamnesisEvent('نگرانی دارد و نمی‌تواند تمرکز کند')]);
    expect(output.complaints.map((c) => c.code)).toContain('in-emotion');
    expect(screenOf(output, 'dx-f-asd-trauma')).toBeNull();
    expect(screenOf(output, 'dx-f-adjustment')).toBeNull();
  });
});

describe('فعال‌سازی گره‌های سطح دوم با شرط ورود — واکنش سازگاری (dx-f-adjustment)', () => {
  it('شکایت آغازشده پس از رویداد مشخص (انتقال شهر) با کد شکایت تحصیلی، گره واکنش سازگاری را فعال می‌کند', () => {
    const output = treeViewOf([anamnesisEvent('پس از انتقال به شهر دیگری افت تحصیلی دارد')]);
    expect(output.complaints.map((c) => c.code)).toEqual(['in-academic', 'in-emotion']);
    const emotion = output.complaints.find((c) => c.code === 'in-emotion');
    expect(emotion?.basisFa).toContain('انتقال');
    expect(emotion?.basisFa).toContain('پس از');
    const adjustment = screenOf(output, 'dx-f-adjustment');
    expect(adjustment).not.toBeNull();
    expect(adjustment?.status).toBe('candidate');
    expect(adjustment?.basisFa).toContain('فعال‌سازی از شکایت');
    expect(adjustment?.basisFa).toContain('سه ماه');
    expect(output.noteFa.join(' ')).toContain('ظرف سه ماه');
    expect(nodeIdsOf('پس از انتقال به شهر دیگری افت تحصیلی دارد')).toContain('dx-f-adjustment');
    expect(nodeIdsOf('از وقتی که به شهر دیگری منتقل شدیم افت تحصیلی دارد')).toContain('dx-f-adjustment');
  });

  it('رویدادهای طلاق، فوت، تغییر مدرسه و مهاجرت با «پس از» یا «بعد از» از کد شکایت رفتاری هم فعال می‌شوند', () => {
    expect(nodeIdsOf('پس از طلاق پرخاشگری دارد')).toContain('dx-f-adjustment');
    expect(nodeIdsOf('بعد از فوت پدرش مخالفت می‌کند')).toContain('dx-f-adjustment');
    expect(nodeIdsOf('از وقتی که مهاجرت کردند افت درس‌ها داشته')).toContain('dx-f-adjustment');
    const output = treeViewOf([anamnesisEvent('پس از تغییر مدرسه پرخاشگری دارد')]);
    expect(output.complaints.map((c) => c.code)).toEqual(['in-emotion', 'in-behavior']);
    expect(screenOf(output, 'dx-f-adjustment')).not.toBeNull();
  });

  it('رویداد بدون عبارت آغاز یا عبارت آغاز بدون رویداد مشخص، گره واکنش سازگاری را فعال نمی‌کند', () => {
    expect(nodeIdsOf('خانه‌شان را تغییر داده‌اند و نگرانی دارد')).not.toContain('dx-f-adjustment');
    expect(nodeIdsOf('از وقتی که مدرسه باز شده ترس دارد')).not.toContain('dx-f-adjustment');
    expect(nodeIdsOf('بعد از مدرسه ترس دارد')).not.toContain('dx-f-adjustment');
    const output = treeViewOf([anamnesisEvent('بعد از مدرسه ترس دارد')]);
    expect(output.complaints.map((c) => c.code)).toEqual(['in-emotion']);
    expect(screenOf(output, 'dx-f-adjustment')).toBeNull();
  });
});

describe('شرط ورود گره‌های سایر — dx-b8-other و dx-e-other', () => {
  const b8Node = DX_SCREEN_NODES.find((n) => n.id === 'dx-b8-other');
  const eOtherNode = DX_SCREEN_NODES.find((n) => n.id === 'dx-e-other');

  it('با شکایت هیجانی و بدون عبور B1 تا B7، dx-b8-other ظاهر می‌شود؛ همیشه ارجاع، ارجاع به روان‌پزشک و شرط ورود در raiseFa', () => {
    const output = treeViewOf([anamnesisEvent('نگرانی دارد')]);
    const b8 = screenOf(output, 'dx-b8-other');
    expect(b8).not.toBeNull();
    expect(b8?.status).toBe('candidate');
    expect(b8?.raiseFa).toContain('ورود فقط پس از عبورنکردن گره‌های B1 تا B7');
    expect(b8?.raiseFa).toContain('نیازمند بررسی بیشتر');
    expect(b8?.basisFa).toContain('هیچ‌یک از گره‌های B1 تا B7 عبور نکرد');
    expect(b8?.referToFa).toContain('روان‌پزشک کودک');
    expect(b8Node?.alwaysRefer).toBe(true);
  });

  it('عبور dx-b5-gad از مسیر SCARED، dx-b8-other را از نمای درخت حذف می‌کند', () => {
    const output = treeViewOf([anamnesisEvent('نگرانی دارد'), scaredSubscale('gad', 10)]);
    expect(screenOf(output, 'dx-b5-gad')?.status).toBe('under_evaluation');
    expect(screenOf(output, 'dx-b8-other')).toBeNull();
  });

  it('عبور dx-b3-phobia از مسیر نمرهٔ کل SCARED هم dx-b8-other را حذف می‌کند', () => {
    const output = treeViewOf([anamnesisEvent('نگرانی دارد'), scaredTotal(30)]);
    expect(screenOf(output, 'dx-b3-phobia')?.status).toBe('under_evaluation');
    expect(screenOf(output, 'dx-b8-other')).toBeNull();
  });

  it('بدون شکایت هیجانی، dx-b8-other ظاهر نمی‌شود حتی اگر غربال اضطراب ثبت شده باشد', () => {
    const output = treeViewOf([anamnesisEvent('حواس‌پرتی دارد'), scaredSubscale('gad', 5)]);
    expect(screenOf(output, 'dx-b8-other')).toBeNull();
  });

  it('با شکایت هیجانی و بدون عبور گره‌های شاخهٔ E، dx-e-other ظاهر می‌شود و شرط ورود را می‌نویسد', () => {
    const output = treeViewOf([anamnesisEvent('فکر مزاحم دارد')]);
    expect(screenOf(output, 'dx-e-ocd')?.status).toBe('candidate');
    const eOther = screenOf(output, 'dx-e-other');
    expect(eOther).not.toBeNull();
    expect(eOther?.status).toBe('candidate');
    expect(eOther?.raiseFa).toContain('ورود فقط پس از عبورنکردن گره‌های شاخهٔ E');
    expect(eOther?.basisFa).toContain('عبور نکرد');
    expect(eOther?.referToFa).toContain('روان‌پزشک کودک');
    expect(eOtherNode?.alwaysRefer).toBe(true);
  });

  it('عبور dx-e-ocd از مسیر بخش وسواس مصاحبهٔ ساختاریافته، dx-e-other را حذف می‌کند', () => {
    const output = treeViewOf([anamnesisEvent('نگرانی دارد'), structured({ oA1: 2, oA3: 2, oA2: 0, oA4: 0, oA5: 0 })]);
    expect(screenOf(output, 'dx-e-ocd')?.status).toBe('referred_out');
    expect(screenOf(output, 'dx-e-other')).toBeNull();
    expect(screenOf(output, 'dx-b8-other')).not.toBeNull();
  });
});

describe('شناسهٔ قاعدهٔ ارجاع (rule-09) روی همهٔ ارجاع‌های درخت', () => {
  it('ارجاع هشدار، ارجاع غربال و ارجاع گفتاردرمانگر همگی ruleId «rule-09» حمل می‌کنند', () => {
    const output = treeViewOf([
      anamnesisEvent('تأخیر گفتار', { morning_somatic: 'بیشتر روزها — بدون علت پزشکی' }),
      structured({ oA1: 2, oA3: 2, oA2: 0, oA4: 0, oA5: 0 })
    ]);
    expect(output.warnings.length).toBeGreaterThanOrEqual(2);
    expect(output.referrals.length).toBeGreaterThanOrEqual(4);
    for (const r of output.referrals) expect(r.ruleId).toBe(DX_REFERRAL_RULE_ID);
    expect(output.referrals.some((r) => r.nodeId === null)).toBe(true);
    expect(output.referrals.some((r) => r.nodeId === 'dx-e-ocd')).toBe(true);
    expect(output.referrals.some((r) => r.nodeId === 'dx-a6-lang' && r.targetFa === 'گفتاردرمانگر')).toBe(true);
  });

  it('در حالت توقف هم ارجاع هشدار rule-09 دارد', () => {
    const output = treeViewOf([anamnesisEvent('خودکشی')]);
    expect(output.referrals).toHaveLength(1);
    expect(output.referrals[0].ruleId).toBe('rule-09');
    expect(output.referrals[0].nodeId).toBeNull();
  });
});

describe('گیت سنی dx-a2-gdd', () => {
  const chief = 'تأخیر رشدی دارد و حرف نمی‌زند';

  it('در ۷۲ ماه (بالای ۵ سال) raiseFa ممنوعیت تبدیل خودکار به A1 و لزوم بازارزیابی را اعلام می‌کند', () => {
    const output = treeViewOf([anamnesisEvent(chief)], { studentAgeMonths: 72 });
    const gdd = screenOf(output, 'dx-a2-gdd');
    expect(gdd).not.toBeNull();
    expect(gdd?.status).toBe('candidate');
    expect(gdd?.raiseFa).toContain('۷۲ ماه');
    expect(gdd?.raiseFa).toContain('تبدیل خودکار به ناتوانی هوشی (A1) ممنوع');
    expect(gdd?.raiseFa).toContain('بازارزیابی لازم است');
  });

  it('در ۴۸ ماه و بدون سن، یادداشت گیت سنی در raiseFa نیست و فعال‌سازی تغییر نمی‌کند', () => {
    for (const studentAgeMonths of [48, undefined]) {
      const output = treeViewOf([anamnesisEvent(chief)], studentAgeMonths === undefined ? {} : { studentAgeMonths });
      const gdd = screenOf(output, 'dx-a2-gdd');
      expect(gdd, String(studentAgeMonths)).not.toBeNull();
      expect(gdd?.status, String(studentAgeMonths)).toBe('candidate');
      expect(gdd?.raiseFa, String(studentAgeMonths)).not.toContain('تبدیل خودکار');
      expect(gdd?.raiseFa, String(studentAgeMonths)).not.toContain('بازارزیابی لازم است');
    }
  });
});

describe('کلیدواژه‌های زمانی — بدون فعال‌سازی کاذب', () => {
  it('عبارت «از وقتی که» شکایت تیک ایجاد نمی‌کند', () => {
    const facts = dxAnamnesisFactsOf(anamnesisEvent('از وقتی که به مدرسهٔ جدید منتقل شده نگران است'));
    const activation = activateComplaints({ anam: facts });
    expect(activation.complaints.map((c) => c.code)).not.toContain('in-tic');
  });
});
