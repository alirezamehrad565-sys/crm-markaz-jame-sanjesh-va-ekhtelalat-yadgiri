import { el, icon, emptyState, skeletonState, errorState } from '../ui.js';
import { api } from '../api.js';
import { fa, formatJalaliDateTime } from '../format.js';
import { toneBadgeOf } from './evidence-drawer.js';

export const KIND_TITLES_FA = {
  gonogo: 'برو / نرو',
  numline: 'خط عددی',
  scan: 'جست‌وجوی توجه',
  stroop: 'تداخل رنگ-واژه (استروپ)',
  flanker: 'حذف مزاحم (فلانکر)',
  nback: 'حافظه کاری توالی (ان‌بک)',
  corsi: 'بلوک‌های مکان (کورسی)',
  span: 'فراخنای ارقام',
  simon: 'سیمون',
  numcompare: 'مقایسه اعداد',
  mathfacts: 'واقعیت‌های ریاضی'
};

export const LANE_NOTE_FA = 'مشاهدهٔ عملکرد جلسه — خارج از لاین تشخیص';
export const HELPER_BADGE_FA = 'پیشنهاد کمکی';

const FLAG_LABELS_FA = { fatigue: 'خستگی', instability: 'بی‌ثباتی', impulsivity: 'تکانش', disengagement: 'جداشدگی' };
const FLAG_ORDER = ['fatigue', 'instability', 'impulsivity', 'disengagement'];
const FLAG_TONE = { ok: 'ok', watch: 'warn', poor: 'danger' };
const FLAG_VALUE_FA = { ok: 'سالم', watch: 'قابل مشاهده', poor: 'نیازمند توجه' };
const UNIT_SUFFIX_FA = { percent: '٪', pp: ' واحد درصد', ms: ' میلی‌ثانیه' };
const ACTION_TONE = { promote: 'ok', hold: 'warn', review: 'info' };

export function signalValueFa(signal) {
  const v = signal?.value;
  if (v === null || v === undefined || !Number.isFinite(Number(v))) return '—';
  const n = Number(v);
  const rounded = Math.abs(n) >= 100 ? fa(Math.round(n)) : fa(Math.round(n * 100) / 100);
  return `${rounded}${UNIT_SUFFIX_FA[signal?.unit] ?? ''}`;
}

export function gameEvidenceModelOf(payload) {
  const kinds = Array.isArray(payload?.kinds) ? payload.kinds : [];
  return kinds
    .filter((k) => k && typeof k === 'object' && k.dossier && typeof k.dossier === 'object'
      && Array.isArray(k.dossier.signals) && k.dossier.flags && typeof k.dossier.flags === 'object')
    .map((k) => ({
      kind: String(k.kind ?? ''),
      kindFa: KIND_TITLES_FA[k.kind] ?? String(k.kind ?? ''),
      sessionDateFa: k.started_at ? formatJalaliDateTime(k.started_at) : null,
      validity: String(k.validity ?? ''),
      dossier: k.dossier
    }));
}

function flagChipOf(key, on) {
  return on ? toneBadgeOf(FLAG_LABELS_FA[key], 'warn') : toneBadgeOf(`${FLAG_LABELS_FA[key]} — دیده نشد`, 'neutral');
}

function flagsRowOf(dossier) {
  return el('div', { style: { display: 'flex', gap: '6px', flexWrap: 'wrap', margin: 'var(--sp-2) 0' } },
    ...FLAG_ORDER.map((key) => flagChipOf(key, dossier.flags[key] === true)));
}

function signalsListOf(dossier) {
  const signals = Array.isArray(dossier.signals) ? dossier.signals : [];
  if (!signals.length) return el('div', { class: 'cell-sub' }, 'سنجه‌ای برای این جلسه ثبت نشده بود.');
  return el('div', { style: { display: 'flex', flexDirection: 'column', gap: 'var(--sp-1)' } },
    ...signals.map((sig) => {
      const flag = sig?.flag ?? null;
      const tone = flag ? FLAG_TONE[flag] ?? 'neutral' : 'neutral';
      const label = flag && FLAG_VALUE_FA[flag] ? FLAG_VALUE_FA[flag] : 'بی‌داده';
      return el('div', { style: { display: 'flex', alignItems: 'center', gap: '8px' } },
        el('span', { style: { flex: '1', minWidth: '0', fontSize: 'var(--fs-xs)' } }, sig?.title_fa ?? 'سنجه'),
        el('span', { class: 'cell-sub', style: { flex: '0 0 auto' } }, signalValueFa(sig)),
        sig?.note_fa ? el('span', { class: 'cell-sub', title: sig.note_fa, style: { flex: '0 0 auto' } }, icon('compass', 12)) : null,
        toneBadgeOf(label, tone));
    }));
}

function recommendationRowOf(dossier) {
  const rec = dossier.recommendation;
  if (!rec || !rec.reason_fa) return null;
  return el('div', { style: { display: 'flex', flexDirection: 'column', gap: 'var(--sp-1)', borderTop: '1px dashed var(--border)', paddingTop: 'var(--sp-2)' } },
    el('div', { style: { display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' } },
      toneBadgeOf(HELPER_BADGE_FA, ACTION_TONE[rec.action] ?? 'neutral'),
      el('span', { class: 'cell-sub' }, rec.reason_fa)));
}

export function gameEvidenceCardOf(entry) {
  const dossier = entry.dossier;
  return el('div', { class: 'card clx-probe' },
    el('div', { class: 'card__body' },
      el('div', { class: 'clx-plan__head' },
        el('strong', { class: 'clx-plan__title' }, icon('gamepad', 15), entry.kindFa),
        el('span', { class: 'badge badge--accent', title: 'دادهٔ بازی فقط پایش عملکرد است و در هیچ استنتاج تشخیصی وارد نمی‌شود' }, LANE_NOTE_FA)),
      entry.sessionDateFa ? el('div', { class: 'cell-sub' }, `آخرین جلسه: ${entry.sessionDateFa}`) : null,
      flagsRowOf(dossier),
      signalsListOf(dossier),
      recommendationRowOf(dossier)));
}

export async function renderGameEvidenceCard(box, student) {
  const studentId = student?.id;
  if (!box || !studentId) return;
  box.replaceChildren(skeletonState('list', 2));
  let payload = null;
  try {
    payload = (await api.get(`/api/students/${studentId}/game-evidence`)).data ?? null;
  } catch (err) {
    box.replaceChildren(errorState(err, () => { renderGameEvidenceCard(box, student); }));
    return;
  }
  const models = gameEvidenceModelOf(payload);
  if (!models.length) {
    box.replaceChildren(emptyState({ iconName: 'gamepad', title: 'شواهد بازی ثبت نشده', hint: 'با گذر جلسات معتبر مرحله‌محور، دایجست هر نوع بازی با چهار پرچم پایش اینجا می‌آید.' }));
    return;
  }
  box.replaceChildren(el('div', { style: { display: 'flex', flexDirection: 'column', gap: 'var(--sp-4)' } }, ...models.map(gameEvidenceCardOf)));
}
