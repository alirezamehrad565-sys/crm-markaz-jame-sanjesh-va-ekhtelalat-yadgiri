import type { EvidenceEvent } from '../types';
import type { DxTallyInput, DxTallyResult } from './types';

const FA_DIGITS = '۰۱۲۳۴۵۶۷۸۹';
const AR_DIGITS = '٠١٢٣٤٥٦٧٨٩';

function faNum(s: string | number): string {
  return String(s).replace(/[0-9]/g, (d) => FA_DIGITS[Number(d)]);
}

function hasRegionalDigits(s: string): boolean {
  return /[۰-۹٠-٩]/.test(s);
}

function scoreOf(value: string | null): number | null {
  if (value === null || value === '') return null;
  const n = Number(
    String(value)
      .replace(/[۰-۹]/g, (d) => String(FA_DIGITS.indexOf(d)))
      .replace(/[٠-٩]/g, (d) => String(AR_DIGITS.indexOf(d)))
  );
  return Number.isFinite(n) ? n : null;
}

function identityOf(event: EvidenceEvent): { kind: 'id' | 'role'; key: string } | null {
  const id = typeof event.informantId === 'string' ? event.informantId.trim() : '';
  if (id) return { kind: 'id', key: `id:${id}` };
  const role = typeof event.informantRole === 'string' ? event.informantRole.trim() : '';
  if (role) return { kind: 'role', key: `role:${role}` };
  return null;
}

export function symptomTally(input: DxTallyInput): DxTallyResult {
  const events = input.events.filter((e) => e.toolKey === input.toolKey);
  const endorsed = new Set<string>();
  const identities = new Set<string>();
  const roleOnly = new Set<string>();
  const sources: string[] = [];
  let answeredEvents = 0;
  let anonymousAnswered = 0;
  let normalizedSeen = false;

  for (const event of events) {
    const scores = input.itemRefs.map((ref) => {
      const raw = event.payload?.[ref]?.value ?? null;
      if (raw !== null && hasRegionalDigits(raw)) normalizedSeen = true;
      return scoreOf(raw);
    });
    if (!scores.some((s) => s !== null)) continue;
    answeredEvents += 1;
    input.itemRefs.forEach((ref, i) => {
      const s = scores[i];
      if (s !== null && s >= input.passScore) endorsed.add(ref);
    });
    const identity = identityOf(event);
    if (identity === null) anonymousAnswered += 1;
    else if (identity.kind === 'id') identities.add(identity.key);
    else roleOnly.add(identity.key);
    if (!sources.includes(event.typeTitle)) sources.push(event.typeTitle);
  }

  const endorsedItems = input.itemRefs.filter((ref) => endorsed.has(ref));
  const identified = identities.size > 0;
  const distinctInformants = identified ? identities.size : roleOnly.size;
  const anonymousTotal = anonymousAnswered + (identified ? roleOnly.size : 0);
  let basisFa: string;
  if (endorsedItems.length === 0 && answeredEvents === 0) {
    basisFa = 'هیچ پاسخ ثبت‌شده‌ای برای آیتم‌های این ملاک نیست';
  } else {
    const parts = [
      `شمار نشانهٔ تأییدشده: ${faNum(endorsedItems.length)} از ${faNum(input.itemRefs.length)} آیتم`,
      `پرکننده‌های متمایز: ${faNum(distinctInformants)}`
    ];
    if (normalizedSeen) parts.push('نرمال‌سازی ارقام فارسی انجام شد');
    if (identified && roleOnly.size > 0) parts.push('ترکیب رویداد هویت‌دار و نقش‌محور — شمارش مستقل ممکن نیست');
    if (distinctInformants === 0 && anonymousTotal >= 2) {
      const countFa = anonymousTotal === 2 ? 'دو رویداد بی‌هویت' : `${faNum(anonymousTotal)} رویداد بی‌هویت`;
      parts.push(`${countFa} — مطابق قاعدهٔ دو-منبع قدیمی`);
    } else if (distinctInformants === 0 && anonymousTotal === 1) {
      parts.push('یک رویداد بی‌هویت ثبت شده است');
    }
    basisFa = parts.join(' — ');
  }

  return { endorsedItems, distinctInformants, anonymousAnswered: anonymousTotal, sourcesFa: sources, basisFa };
}
