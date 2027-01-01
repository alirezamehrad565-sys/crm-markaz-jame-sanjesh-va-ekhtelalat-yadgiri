import { el, icon, emptyState, skeletonState, errorState } from '../ui.js';
import { api } from '../api.js';
import { fa } from '../format.js';
import { toneBadgeOf } from './evidence-drawer.js';

export const DX_TREE_EMPTY_FA = 'هیچ شاخهٔ فعالی در این پرونده ثبت نشده است';

const STOP_LABELS_FA = { halt: 'توقف کامل', suspend: 'تعلیق', conditional: 'شرطی' };
const STOP_TONE = { halt: 'danger', suspend: 'warn', conditional: 'info' };
const STOP_RANK = { halt: 0, suspend: 1, conditional: 2 };

const STATUS_LABELS_FA = {
  not_considered: 'بررسی‌نشده',
  candidate: 'مطرح‌شده',
  under_evaluation: 'در حال ارزیابی',
  supported: 'پشتیبانی‌شده',
  criteria_met_pending_review: 'ملاک‌ها کامل — منتظر تأیید متخصص',
  confirmed_by_clinician: 'تأیید متخصص',
  not_supported: 'پشتیبانی نمی‌شود',
  ruled_out: 'کنار گذاشته‌شده',
  insufficient_information: 'اطلاعات ناکافی',
  deferred: 'معلق',
  referred_out: 'ارجاع‌شده به بیرون'
};

const STATUS_TONE = {
  not_considered: 'neutral',
  candidate: 'info',
  under_evaluation: 'info',
  supported: 'ok',
  criteria_met_pending_review: 'warn',
  confirmed_by_clinician: 'ok',
  not_supported: 'neutral',
  ruled_out: 'neutral',
  insufficient_information: 'warn',
  deferred: 'neutral',
  referred_out: 'accent'
};

const CRITERION_VALUE_FA = {
  present: 'برآورده',
  absent: 'برآورده‌نشده',
  uncertain: 'نامشخص',
  not_assessed: 'ارزیابی‌نشده',
  not_applicable: 'بی‌ربط'
};

const CRITERION_TONE = {
  present: 'ok',
  absent: 'neutral',
  uncertain: 'warn',
  not_assessed: 'neutral',
  not_applicable: 'neutral'
};

export const SECTION_TITLES_FA = {
  warnings: 'الف) هشدارها',
  hypotheses: 'ب) فرضیه‌های سطح اول',
  nextSteps: 'ب-۲) گام بعدی ارزیابی',
  screens: 'ج) غربال‌های سطح دوم',
  referrals: 'د) ارجاع‌ها',
  coverage: 'ه) پوشش و شکاف‌ها'
};

export const DX_TREE_NO_STEP_FA = 'گام ارزیابی مشخصی در این وضعیت نیست';

const DX_STEP_CAP = 4;
const DX_STEP_GUIDES_FA = {
  onsetDuration: 'شرح‌حال نسخهٔ ۴ (شروع و مدت)',
  impairment: 'بررسی اختلال کارکردی',
  exclusion: 'گزارش بیرونی و استثناهای هشت‌گانه',
  multiSetting: 'چک‌لیست دوم از پرکنندهٔ دیگر (مدرسه)',
  symptom: 'چک‌لیست ملاک‌محور همان حوزه از پرکنندهٔ دوم'
};

const SUPPORT_PREFIX_FA = 'شاهد موافق';
const AGAINST_PREFIX_FA = 'شاهد مخالف';
const RULE_PREFIX_FA = 'قاعدهٔ فعال';
const REFER_PREFIX_FA = 'ارجاع';
const RAISE_PREFIX_FA = 'شرط مطرح‌شدن';
const TARGET_PREFIX_FA = 'مقصد ارجاع';
const KNOWLEDGE_PREFIX_FA = 'نسخهٔ دانش';

export function dxTreeModelOf(payload) {
  const src = payload && typeof payload === 'object' ? payload : {};
  const rows = (v) => (Array.isArray(v) ? v : []).filter((x) => x && typeof x === 'object');
  const text = (v) => (typeof v === 'string' ? v : '');
  const lines = (v) => (Array.isArray(v) ? v.filter((x) => typeof x === 'string' && x) : []);
  const warnings = rows(src.warnings)
    .map((w) => ({
      code: text(w.code),
      titleFa: text(w.titleFa),
      stop: text(w.stop),
      stopFa: STOP_LABELS_FA[w.stop] ?? text(w.stop),
      tone: STOP_TONE[w.stop] ?? 'neutral',
      referToFa: text(w.referToFa)
    }))
    .sort((a, b) => (STOP_RANK[a.stop] ?? 9) - (STOP_RANK[b.stop] ?? 9));
  const hypotheses = rows(src.hypotheses).map((h) => ({
    titleFa: text(h.titleFa),
    status: text(h.status),
    statusFa: STATUS_LABELS_FA[h.status] ?? text(h.status),
    statusTone: STATUS_TONE[h.status] ?? 'neutral',
    activeRule: typeof h.activeRule === 'string' && h.activeRule ? h.activeRule : null,
    criteria: rows(h.criteria).map((c) => ({
      textFa: text(c.textFa),
      value: text(c.value),
      valueFa: CRITERION_VALUE_FA[c.value] ?? text(c.value),
      tone: CRITERION_TONE[c.value] ?? 'neutral'
    })),
    supportsFa: lines(h.supportsFa),
    againstFa: lines(h.againstFa),
    noteFa: text(h.noteFa)
  }));
  const screens = rows(src.screens).map((s) => ({
    titleFa: text(s.titleFa),
    statusFa: STATUS_LABELS_FA[s.status] ?? text(s.status),
    statusTone: STATUS_TONE[s.status] ?? 'neutral',
    raiseFa: text(s.raiseFa),
    referToFa: text(s.referToFa)
  }));
  const referrals = rows(src.referrals).map((r) => ({
    reasonFa: text(r.reasonFa),
    targetFa: text(r.targetFa)
  }));
  return {
    knowledgeVersion: text(src.knowledgeVersion),
    warnings,
    hypotheses,
    nextSteps: nextStepsOf(src),
    screens,
    referrals,
    coverageFa: lines(src.coverageFa),
    noteFa: lines(src.noteFa),
    empty: hypotheses.length === 0 && screens.length === 0
  };
}

function stepGuideOf(group) {
  const g = typeof group === 'string' ? group : '';
  if (g.includes('شروع') || g.includes('مدت')) return DX_STEP_GUIDES_FA.onsetDuration;
  if (g.includes('تبیین')) return DX_STEP_GUIDES_FA.exclusion;
  if (g.includes('چندمحیطی')) return DX_STEP_GUIDES_FA.multiSetting;
  if (g.includes('اختلال') || g.includes('تداخل')) return DX_STEP_GUIDES_FA.impairment;
  return DX_STEP_GUIDES_FA.symptom;
}

export function nextStepsOf(payload) {
  const src = payload && typeof payload === 'object' ? payload : {};
  const rows = (v) => (Array.isArray(v) ? v : []).filter((x) => x && typeof x === 'object');
  const text = (v) => (typeof v === 'string' ? v : '');
  const blocks = [];
  for (const h of rows(src.hypotheses)) {
    const linesFa = [];
    for (const c of rows(h.criteria)) {
      if (linesFa.length >= DX_STEP_CAP) break;
      if (c.value !== 'not_assessed' && c.value !== 'uncertain') continue;
      linesFa.push(`ملاک «${text(c.textFa)}» هنوز ارزیابی نشده — ${stepGuideOf(c.group)}`);
    }
    if (linesFa.length) blocks.push({ titleFa: text(h.titleFa), linesFa });
  }
  return blocks;
}

function sectionOf(titleFa, iconName, ...rows) {
  return el('div', { class: 'clx-sub' },
    el('div', { class: 'clx-sub__title' }, icon(iconName, 14), titleFa),
    ...rows);
}

function subLineOf(prefixFa, text) {
  return text ? el('div', { class: 'cell-sub' }, `${prefixFa}: ${text}`) : null;
}

function warningRowOf(w) {
  return el('div', { class: 'clx-plan__item' },
    el('div', { class: 'clx-hyp__head' },
      el('strong', { class: 'clx-hyp__title' }, w.titleFa),
      toneBadgeOf(w.stopFa, w.tone),
      w.code ? el('span', { class: 'badge badge--neutral' }, w.code) : null),
    subLineOf(REFER_PREFIX_FA, w.referToFa));
}

function criterionChipOf(c) {
  return toneBadgeOf(`${c.textFa} — ${c.valueFa}`, c.tone);
}

function pointOf(prefixFa, text) {
  return el('div', { class: 'cell-sub' }, `${prefixFa} — ${text}`);
}

function hypothesisRowOf(h, i) {
  return el('div', { class: 'clx-plan__item' },
    el('div', { class: 'clx-hyp__head' },
      el('span', { class: 'clx-hyp__rank' }, fa(i + 1)),
      el('strong', { class: 'clx-hyp__title' }, h.titleFa),
      toneBadgeOf(h.statusFa, h.statusTone)),
    subLineOf(RULE_PREFIX_FA, h.activeRule),
    h.criteria.length ? el('div', { class: 'clx-chips' }, ...h.criteria.map(criterionChipOf)) : null,
    ...h.supportsFa.map((t) => pointOf(SUPPORT_PREFIX_FA, t)),
    ...h.againstFa.map((t) => pointOf(AGAINST_PREFIX_FA, t)),
    h.noteFa ? el('div', { class: 'cell-sub' }, h.noteFa) : null);
}

function screenRowOf(s) {
  return el('div', { class: 'clx-plan__item' },
    el('div', { class: 'clx-hyp__head' },
      el('strong', { class: 'clx-hyp__title' }, s.titleFa),
      toneBadgeOf(s.statusFa, s.statusTone)),
    subLineOf(RAISE_PREFIX_FA, s.raiseFa),
    subLineOf(REFER_PREFIX_FA, s.referToFa));
}

function nextStepRowOf(block) {
  return el('div', { class: 'clx-plan__item' },
    el('div', { class: 'clx-hyp__head' },
      el('strong', { class: 'clx-hyp__title' }, block.titleFa),
      toneBadgeOf(`${fa(block.linesFa.length)} گام`, 'info')),
    ...block.linesFa.map((t) => el('div', { class: 'cell-sub' }, t)));
}

function nextStepsSectionOf(model) {
  const rows = model.nextSteps.length
    ? model.nextSteps.map(nextStepRowOf)
    : [el('div', { class: 'cell-sub' }, DX_TREE_NO_STEP_FA)];
  return sectionOf(SECTION_TITLES_FA.nextSteps, 'checklist', ...rows);
}

function referralRowOf(r) {
  return el('div', { class: 'clx-plan__item' },
    el('div', {}, r.reasonFa),
    subLineOf(TARGET_PREFIX_FA, r.targetFa));
}

function coverageLineOf(text) {
  return el('div', { class: 'cell-sub' }, text);
}

function footerOf(model) {
  const lines = [model.knowledgeVersion ? `${KNOWLEDGE_PREFIX_FA}: ${model.knowledgeVersion}` : null, ...model.noteFa]
    .filter(Boolean);
  if (!lines.length) return null;
  return el('div', { class: 'cell-sub', style: { borderTop: '1px dashed var(--border)', paddingTop: 'var(--sp-2)' } },
    ...lines.map((t) => el('div', {}, t)));
}

export function dxTreeCardOf(model) {
  const sections = [];
  if (model.warnings.length) sections.push(sectionOf(SECTION_TITLES_FA.warnings, 'alert', ...model.warnings.map(warningRowOf)));
  if (model.hypotheses.length) {
    sections.push(sectionOf(SECTION_TITLES_FA.hypotheses, 'target', ...model.hypotheses.map(hypothesisRowOf)));
    sections.push(nextStepsSectionOf(model));
  }
  if (model.screens.length) sections.push(sectionOf(SECTION_TITLES_FA.screens, 'search', ...model.screens.map(screenRowOf)));
  if (model.referrals.length) sections.push(sectionOf(SECTION_TITLES_FA.referrals, 'send', ...model.referrals.map(referralRowOf)));
  if (model.coverageFa.length) sections.push(sectionOf(SECTION_TITLES_FA.coverage, 'compass', ...model.coverageFa.map(coverageLineOf)));
  if (!sections.length) {
    return emptyState({
      iconName: 'target',
      title: DX_TREE_EMPTY_FA,
      hint: 'با ثبت شکایت و تکمیل ابزارهای ارزیابی، فرضیه‌ها، غربال‌ها و ارجاع‌های فعال اینجا دیده می‌شوند.'
    });
  }
  return el('div', { style: { display: 'flex', flexDirection: 'column', gap: 'var(--sp-2)' } },
    ...sections,
    footerOf(model));
}

export async function renderDxTreeCard(box, student) {
  const studentId = student?.id;
  if (!box || !studentId) return;
  box.replaceChildren(skeletonState('list', 2));
  let payload = null;
  try {
    payload = (await api.get(`/api/students/${studentId}/dx-tree`)).data ?? null;
  } catch (err) {
    box.replaceChildren(errorState(err, () => { renderDxTreeCard(box, student); }));
    return;
  }
  box.replaceChildren(dxTreeCardOf(dxTreeModelOf(payload)));
}
