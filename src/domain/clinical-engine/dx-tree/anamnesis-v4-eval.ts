import { ANAMNESIS_V4_KEY } from '../infer';
import type { EvidenceEvent } from '../types';
import type { DxCriterionRecord } from './types';
import type { CriterionEval } from './view';

const FA_DIGITS = '۰۱۲۳۴۵۶۷۸۹';
const AR_DIGITS = '٠١٢٣٤٥٦٧٨٩';

const ANAM_V4_FIELD_FA: Readonly<Record<string, string>> = {
  onset_before_12: 'شروع پیش از ۱۲ سالگی',
  duration_months: 'مدت نشانه‌ها',
  school_onset: 'شروع در سال‌های دبستان',
  impairment_visible: 'اختلال کارکرد درسی یا اجتماعی'
};

const ANAM_V4_SCALE_LABELS: Readonly<Record<string, readonly string[]>> = {
  onset_before_12: ['نه', 'نمی‌دانم', 'بله'],
  school_onset: ['نه', 'نمی‌دانم', 'بله'],
  impairment_visible: ['آشکار نیست', 'کم و گاهی', 'آشکار و مکرر']
};

export const faNum = (s: string | number): string => String(s).replace(/[0-9]/g, (d) => FA_DIGITS[Number(d)]);

function anamnesisV4EventOf(events: EvidenceEvent[]): EvidenceEvent | null {
  let best: EvidenceEvent | null = null;
  for (const e of events) {
    if (e.toolKey !== ANAMNESIS_V4_KEY) continue;
    if (best === null || String(e.occurredAt ?? '').localeCompare(String(best.occurredAt ?? '')) > 0) best = e;
  }
  return best;
}

function anamV4NumOf(raw: string): number | null {
  const n = Number(
    raw
      .replace(/[۰-۹]/g, (d) => String(FA_DIGITS.indexOf(d)))
      .replace(/[٠-٩]/g, (d) => String(AR_DIGITS.indexOf(d)))
  );
  return Number.isFinite(n) ? n : null;
}

function anamV4UnansweredEval(fieldFa: string): CriterionEval {
  return {
    value: 'not_assessed',
    sourcesFa: [ANAMNESIS_V4_KEY],
    basisFa: `شرح‌حال نسخهٔ ۴ ثبت شده است اما پاسخ معتبری برای «${fieldFa}» در آن نیست`
  };
}

export function anamnesisV4ValueOf(rec: DxCriterionRecord, events: EvidenceEvent[]): CriterionEval {
  const event = anamnesisV4EventOf(events);
  if (event === null || event.payload === null) {
    return {
      value: 'not_assessed',
      sourcesFa: [],
      basisFa: rec.gapFa ?? 'ابزار این ملاک در مرکز موجود نیست'
    };
  }
  const fieldRef = rec.witnessItemRefs[0] ?? '';
  const fieldFa = ANAM_V4_FIELD_FA[fieldRef] ?? fieldRef;
  const entry = event.payload[fieldRef];
  const raw = typeof entry?.value === 'string' ? entry.value.trim() : '';
  if (fieldRef === 'duration_months') {
    const n = raw.length > 0 ? anamV4NumOf(raw) : null;
    if (n === null || n < 0) return anamV4UnansweredEval(fieldFa);
    if (n === 0) {
      return {
        value: 'not_assessed',
        sourcesFa: [ANAMNESIS_V4_KEY],
        basisFa: `شرح‌حال نسخهٔ ۴ — «${fieldFa}»: ۰ ماه — مدت ثبت‌شده برای برش شش‌ماهه قابل استفاده نیست`
      };
    }
    if (n >= 6) {
      return {
        value: 'present',
        sourcesFa: [ANAMNESIS_V4_KEY],
        basisFa: `شرح‌حال نسخهٔ ۴ — «${fieldFa}»: ${faNum(n)} ماه — آستانهٔ حداقل شش ماه محقق است`
      };
    }
    return {
      value: 'absent',
      sourcesFa: [ANAMNESIS_V4_KEY],
      basisFa: `شرح‌حال نسخهٔ ۴ — «${fieldFa}»: ${faNum(n)} ماه — کمتر از آستانهٔ شش ماه است`
    };
  }
  const score = raw.length > 0 ? anamV4NumOf(raw) : null;
  if (score === null || score < 0 || score > 2) return anamV4UnansweredEval(fieldFa);
  const labelFa = ANAM_V4_SCALE_LABELS[fieldRef]?.[score] ?? '';
  return {
    value: score === 2 ? 'present' : score === 1 ? 'uncertain' : 'absent',
    sourcesFa: [ANAMNESIS_V4_KEY],
    basisFa: `شرح‌حال نسخهٔ ۴ — «${fieldFa}»: ${labelFa} (نمره ${faNum(score)})`
  };
}
