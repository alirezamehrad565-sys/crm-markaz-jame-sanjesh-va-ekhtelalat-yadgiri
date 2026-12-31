import { CONFIDENCE_THRESHOLDS } from './rules';

export const CONFIDENCE_BASIS = { mediumAt: CONFIDENCE_THRESHOLDS.medium, highAt: CONFIDENCE_THRESHOLDS.high } as const;

function faNum(n: number): string {
  return String(n)
    .replace(/[0-9]/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[Number(d)])
    .replace('.', '٫');
}

export function confidenceBasisFaOf(score: number, exclusionPenalty: number, evidenceCount: number, criteriaMet: number): string {
  const factors = [`${faNum(evidenceCount)} قاعدهٔ فعال`];
  if (exclusionPenalty > 0) factors.push(`جریمهٔ استثنا ${faNum(exclusionPenalty)} فقط در رتبه‌بندی`);
  const verdict =
    score >= CONFIDENCE_BASIS.highAt
      ? 'امتیاز از هر دو آستانه گذشته است'
      : score >= CONFIDENCE_BASIS.mediumAt
        ? 'امتیاز از آستانهٔ «متوسط» گذشته ولی به آستانهٔ «زیاد» نرسیده است'
        : 'امتیاز به آستانهٔ «متوسط» نرسیده است';
  return `امتیاز ${faNum(score)} (${factors.join('، ')}) — آستانهٔ «متوسط» ${faNum(CONFIDENCE_BASIS.mediumAt)} و «زیاد» ${faNum(CONFIDENCE_BASIS.highAt)}؛ ${verdict}؛ ${faNum(criteriaMet)} ملاک تحقق‌یافته`;
}
