import { el, icon, emptyState, skeletonState, errorState, toast } from '../ui.js';
import { api } from '../api.js';
import { fa } from '../format.js';
import { toneBadgeOf } from './evidence-drawer.js';

export const DX_TREE_EMPTY_FA = 'هنوز چیزی برای مرور نیست — با ثبت شکایت و ابزارها فعال می‌شود';

const DECISION_ACTION_LABELS_FA = { confirm: 'تأیید متخصص', reject: 'رد متخصص', note: 'یادداشت متخصص' };
const DECISION_ACTION_TONE = { confirm: 'ok', reject: 'danger', note: 'info' };
const DECISION_ACTIONS = ['confirm', 'reject', 'note'];
const DECISION_BUTTONS_FA = { confirm: 'تأیید فرضیه', reject: 'رد فرضیه', note: 'ثبت یادداشت' };
const DECISION_STALE_FA = 'نیازمند بازبینی تصمیم';
const DECISION_REASON_PREFIX_FA = 'شرح تصمیم';
const DECISION_NOTE_PREFIX_FA = 'یادداشت';
const DECISION_NOTE_PLACEHOLDER_FA = 'یادداشت اختیاری (حداکثر ۵۰۰ نویسه)';
const DECISION_NOTE_MAX = 500;
const DECISION_SUCCESS_FA = 'تصمیم متخصص ثبت شد';
const DECISION_FAIL_FA = 'ثبت تصمیم ناموفق بود';

const STOP_LABELS_FA = { halt: 'متوقف', suspend: 'نیمه‌کاره', conditional: 'مشروط' };
const STOP_TONE = { halt: 'danger', suspend: 'warn', conditional: 'info' };
const STOP_RANK = { halt: 0, suspend: 1, conditional: 2 };

export const COMPLAINT_LABELS_FA = {
  'in-read': 'مشکل خواندن، کندخوانی، غلط‌خوانی، درک مطلب',
  'in-write': 'مشکل املا، دست‌خط، جمله‌سازی، نوشتن',
  'in-math': 'مشکل عدد، محاسبه، حل مسئله',
  'in-academic': 'افت چنددرسی یا افت ناگهانی',
  'in-attn': 'حواس‌پرتی، بی‌قراری، تکانشگری',
  'in-lang': 'تأخیر گفتار، ضعف فهم یا بیان',
  'in-social': 'دشواری تعامل اجتماعی یا رفتار تکراری',
  'in-dev': 'تأخیر چندحوزه‌ای یا نگرانی رشد کلی',
  'in-motor': 'ناهماهنگی، دست‌خط دشوار',
  'in-emotion': 'نگرانی، ترس، اجتناب، خلق پایین',
  'in-behavior': 'مخالفت، پرخاشگری، قانون‌شکنی',
  'in-sleep': 'خواب ناکافی یا خواب‌آلودگی روزانه',
  'in-regression': 'از دست‌دادن مهارت‌های قبلی',
  'in-multi': 'چند شکایت هم‌زمان یا تصویر نامشخص',
  'in-tic': 'حرکت یا صدای ناگهانی تکرارشونده'
};

const WARN_TITLES_FA = {
  'wrn-01': 'پسرفت و از دست‌دادن مهارت‌های قبلی',
  'wrn-02': 'تغییر ناگهانی شناختی، رفتاری یا حرکتی',
  'wrn-03': 'تشنج، اختلال هوشیاری یا علائم عصبی جدید',
  'wrn-04': 'مشکل جدی و ارزیابی‌نشدهٔ بینایی یا شنوایی',
  'wrn-05': 'نگرانی جدی دربارهٔ ایمنی کودک یا دیگران',
  'wrn-06': 'نشانهٔ جسمی نیازمند بررسی پزشک',
  'wrn-07': 'گزارش آزار، غفلت یا وضعیت حفاظتی نگران‌کننده'
};

const RULE_LABELS_FA = {
  'rule-01': 'شکایت یا غربال، شاخه‌های مرتبط را مطرح کرد',
  'rule-02': 'اولین مقدار ملاک ثبت شد',
  'rule-03': 'نیمی یا بیشتر از ملاک‌های ضروری از منابع مستقل محقق است و استثنای تعیین‌کننده فعال نیست',
  'rule-04': 'همهٔ ملاک‌های ضروری محقق و شروع و مدت و بافت و اختلال عملکرد بررسی شده است — منتظر تأیید متخصص',
  'rule-05': 'تصمیم متخصص ثبت شده است',
  'rule-06': 'ملاک‌های هسته محقق‌نشده‌اند یا استثنای تعیین‌کننده فعال است',
  'rule-07': 'رد صریح با شاهد مثبت ثبت شده است',
  'rule-08': 'ملاک‌های ضروری عمدتاً نامشخص یا ارزیابی‌نشده‌اند و ابزار پاسخ‌گو نیست',
  'rule-09': 'قاعدهٔ ارجاع گره فعال شد',
  'rule-10': 'ملاک نامشخص یا ارزیابی‌نشده مانع احراز کامل است',
  'rule-11': 'شاهد جدید وضعیت را عقب برد — با ثبت قاعده و شواهد'
};

export const STATUS_LABELS_FA = {
  not_considered: 'مطرح نشده',
  candidate: 'نامزد بررسی',
  under_evaluation: 'در حال بررسی',
  supported: 'شواهد مثبت',
  criteria_met_pending_review: 'ملاک‌ها کامل — منتظر نظر شما',
  confirmed_by_clinician: 'تأیید شما',
  not_supported: 'شواهد کافی نیست',
  ruled_out: 'کنار گذاشته شد',
  insufficient_information: 'اطلاعات ناکافی',
  deferred: 'به بعد موکول شد',
  referred_out: 'ارجاع به بیرون'
};

export const STATUS_TONE = {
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
  present: 'دارد',
  absent: 'ندارد',
  uncertain: 'نامشخص',
  not_assessed: 'هنوز بررسی نشده',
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
  warnings: 'هشدارهای مهم',
  complaints: 'شکایت‌های فعلی',
  hypotheses: 'فرضیه‌های اصلی',
  nextSteps: 'گام بعدی ارزیابی',
  informants: 'پاسخ‌گوها',
  screens: 'بررسی‌های تکمیلی',
  referrals: 'ارجاع‌ها',
  coverage: 'وضعیت داده‌ها'
};

export const DX_TREE_NO_STEP_FA = 'در این وضعیت، گام ارزیابی خاصی لازم نیست';

const DX_STEP_CAP = 4;
const DX_STEP_GUIDES_FA = {
  onsetDuration: 'شرح‌حال (شروع و مدت علائم)',
  impairment: 'بررسی سازگاری و کارکرد روزمره',
  exclusion: 'گزارش بیرونی (آزمون‌گاه یا مدرسه)',
  multiSetting: 'همان چک‌لیست از پرکنندهٔ دوم (مدرسه)',
  symptom: 'چک‌لیست ملاک‌ها از پرکنندهٔ دوم'
};

const COMPLAINT_TOOLS_PENDING_FA = 'ثبت شده و منتظر نتیجه: ';
const COMPLAINT_TOOLS_SUGGESTED_FA = 'ابزار پیشنهادی: ';
const COMPLAINT_UNASSESSED_FA = 'هنوز ارزیابی نشده — ';

const INFORMANT_ANSWERED_PREFIX_FA = 'پاسخ داده';
const INFORMANT_MISSING_PREFIX_FA = 'هنوز پاسخ نداده';

const SUPPORT_PREFIX_FA = 'به نفع';
const AGAINST_PREFIX_FA = 'به ضرر';
const RULE_PREFIX_FA = 'قاعدهٔ فعال';
const REFER_PREFIX_FA = 'ارجاع';
const RAISE_PREFIX_FA = 'چه زمانی مطرح می‌شود';
const TARGET_PREFIX_FA = 'ارجاع به';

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
    nodeId: text(h.nodeId),
    decision: (h.decision && typeof h.decision === 'object') ? {
      action: DECISION_ACTIONS.includes(h.decision.action) ? h.decision.action : null,
      actionFa: DECISION_ACTION_LABELS_FA[h.decision.action] ?? null,
      stale: h.decision.stale === true,
      reasonFa: text(h.decision.reasonFa),
      actorName: text(h.decision.actorName) || null,
      createdAt: text(h.decision.createdAt),
      noteFa: text(h.decision.noteFa) || null
    } : null,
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
  const complaints = rows(src.complaints).map((c) => ({
    code: text(c.code),
    titleFa: COMPLAINT_LABELS_FA[c.code] ?? text(c.code),
    basisFa: text(c.basisFa)
  }));
  const informants = rows(src.informants?.rows).map((r) => ({
    nodeId: text(r.nodeId),
    titleFa: text(r.titleFa),
    answeredFa: lines(r.answeredFa),
    missingFa: lines(r.missingFa),
    basisFa: text(r.basisFa)
  }));
  const referrals = rows(src.referrals).map((r) => ({
    reasonFa: text(r.reasonFa),
    targetFa: text(r.targetFa)
  }));
  return {
    knowledgeVersion: text(src.knowledgeVersion),
    warnings,
    complaints,
    hypotheses,
    nextSteps: nextStepsOf(src),
    informants,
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

function faList(v) {
  return Array.isArray(v) ? v.filter((x) => typeof x === 'string' && x) : [];
}

function opportunityBlockOf(op) {
  const text = (v) => (typeof v === 'string' ? v : '');
  const titleFa = text(op.titleFa);
  const items = Array.isArray(op.items) ? op.items.filter((x) => x && typeof x === 'object') : [];
  const recordedFa = [...faList(op.recordedFa), ...items.flatMap((it) => faList(it.recordedFa))];
  const toolsFa = [...faList(op.toolsFa), ...items.flatMap((it) => faList(it.toolsFa))];
  if (op.kind === 'screen') {
    let lineFa;
    if (recordedFa.length) lineFa = `برای عبور از غربال «${titleFa}» ${COMPLAINT_TOOLS_PENDING_FA}${recordedFa.join('، ')}`;
    else if (toolsFa.length) lineFa = `برای عبور از غربال «${titleFa}» ${COMPLAINT_TOOLS_SUGGESTED_FA}${toolsFa.join('، ')}`;
    else lineFa = `غربال «${titleFa}» نیاز به شواهد ابزار دارد`;
    return { titleFa, linesFa: [lineFa] };
  }
  const linesFa = [];
  for (const item of items) {
    if (linesFa.length >= DX_STEP_CAP) break;
    const criterionTextFa = text(item.criterionTextFa);
    const itemRecorded = faList(item.recordedFa);
    const itemTools = faList(item.toolsFa);
    if (itemRecorded.length) linesFa.push(`ملاک «${criterionTextFa}» — ${COMPLAINT_TOOLS_PENDING_FA}${itemRecorded.join('، ')}`);
    else if (itemTools.length) linesFa.push(`ملاک «${criterionTextFa}» — ${COMPLAINT_TOOLS_SUGGESTED_FA}${itemTools.join('، ')}`);
    else linesFa.push(`ملاک «${criterionTextFa}» ${COMPLAINT_UNASSESSED_FA}${DX_STEP_GUIDES_FA.symptom}`);
  }
  return { titleFa, linesFa };
}

export function nextStepsOf(payload) {
  const src = payload && typeof payload === 'object' ? payload : {};
  const rows = (v) => (Array.isArray(v) ? v : []).filter((x) => x && typeof x === 'object');
  const text = (v) => (typeof v === 'string' ? v : '');
  const opportunities = rows(src.opportunities);
  if (opportunities.length) {
    return opportunities.map(opportunityBlockOf).filter((b) => b.linesFa.length > 0);
  }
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
      WARN_TITLES_FA[w.code] ? el('span', { class: 'badge badge--neutral' }, WARN_TITLES_FA[w.code]) : null),
    subLineOf(REFER_PREFIX_FA, w.referToFa));
}

function criterionChipOf(c) {
  return toneBadgeOf(`${c.textFa} — ${c.valueFa}`, c.tone);
}

function pointOf(prefixFa, text) {
  return el('div', { class: 'cell-sub' }, `${prefixFa} — ${text}`);
}

function decisionBadgesOf(d) {
  const badges = [];
  if (d.actionFa) badges.push(toneBadgeOf(d.actionFa, DECISION_ACTION_TONE[d.action] ?? 'neutral'));
  if (d.stale) badges.push(toneBadgeOf(DECISION_STALE_FA, 'warn'));
  return badges;
}

export function decisionControlsOf(h, ctx) {
  const noteInput = el('input', {
    class: 'input',
    type: 'text',
    placeholder: DECISION_NOTE_PLACEHOLDER_FA,
    maxlength: DECISION_NOTE_MAX,
    style: { flex: '1', minWidth: '12rem' }
  });
  const buttons = DECISION_ACTIONS.map((action) => el('button', {
    class: 'btn btn--soft btn--sm',
    type: 'button',
    onclick: () => {
      for (const b of buttons) b.disabled = true;
      ctx.onDecide(action, h.nodeId, noteInput.value, () => {
        for (const b of buttons) b.disabled = false;
      });
    }
  }, DECISION_BUTTONS_FA[action]));
  return el('div', { class: 'clx-chips' }, ...buttons, noteInput);
}

function hypothesisRowOf(h, i, ctx) {
  const d = h.decision;
  return el('div', { class: 'clx-plan__item' },
    el('div', { class: 'clx-hyp__head' },
      el('span', { class: 'clx-hyp__rank' }, fa(i + 1)),
      el('strong', { class: 'clx-hyp__title' }, h.titleFa),
      toneBadgeOf(h.statusFa, h.statusTone),
      ...(d ? decisionBadgesOf(d) : [])),
    h.activeRule && RULE_LABELS_FA[h.activeRule] ? subLineOf(RULE_PREFIX_FA, RULE_LABELS_FA[h.activeRule]) : null,
    h.criteria.length ? el('div', { class: 'clx-chips' }, ...h.criteria.map(criterionChipOf)) : null,
    ...h.supportsFa.map((t) => pointOf(SUPPORT_PREFIX_FA, t)),
    ...h.againstFa.map((t) => pointOf(AGAINST_PREFIX_FA, t)),
    h.noteFa ? el('div', { class: 'cell-sub' }, h.noteFa) : null,
    d && d.reasonFa ? subLineOf(DECISION_REASON_PREFIX_FA, d.reasonFa) : null,
    d && d.noteFa ? subLineOf(DECISION_NOTE_PREFIX_FA, d.noteFa) : null,
    ctx?.canDecide ? decisionControlsOf(h, ctx) : null);
}

function complaintRowOf(c) {
  return el('div', { class: 'clx-plan__item' },
    el('div', { class: 'clx-hyp__head' },
      el('strong', { class: 'clx-hyp__title' }, c.titleFa),
      COMPLAINT_LABELS_FA[c.code] ? el('span', { class: 'badge badge--neutral' }, COMPLAINT_LABELS_FA[c.code]) : null),
    c.basisFa ? el('div', { class: 'cell-sub' }, c.basisFa) : null);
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

function informantRowOf(r) {
  const chips = [
    ...r.answeredFa.map((t) => toneBadgeOf(`${t} — ${INFORMANT_ANSWERED_PREFIX_FA}`, 'ok')),
    ...r.missingFa.map((t) => toneBadgeOf(`${t} — ${INFORMANT_MISSING_PREFIX_FA}`, 'warn'))
  ];
  return el('div', { class: 'clx-plan__item' },
    el('div', { class: 'clx-hyp__head' },
      el('strong', { class: 'clx-hyp__title' }, r.titleFa)),
    chips.length ? el('div', { class: 'clx-chips' }, ...chips) : null,
    r.basisFa ? el('div', { class: 'cell-sub' }, r.basisFa) : null);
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
  const lines = [...model.noteFa].filter(Boolean);
  if (!lines.length) return null;
  return el('div', { class: 'cell-sub', style: { borderTop: '1px dashed var(--border)', paddingTop: 'var(--sp-2)' } },
    ...lines.map((t) => el('div', {}, t)));
}

export function dxTreeCardOf(model, ctx = null) {
  const sections = [];
  if (model.warnings.length) sections.push(sectionOf(SECTION_TITLES_FA.warnings, 'alert', ...model.warnings.map(warningRowOf)));
  if (model.complaints.length) sections.push(sectionOf(SECTION_TITLES_FA.complaints, 'clipboard', ...model.complaints.map(complaintRowOf)));
  if (model.hypotheses.length) {
    sections.push(sectionOf(SECTION_TITLES_FA.hypotheses, 'target', ...model.hypotheses.map((h, i) => hypothesisRowOf(h, i, ctx))));
    sections.push(nextStepsSectionOf(model));
    if (model.informants.length) sections.push(sectionOf(SECTION_TITLES_FA.informants, 'user', ...model.informants.map(informantRowOf)));
  }
  if (model.screens.length) sections.push(sectionOf(SECTION_TITLES_FA.screens, 'search', ...model.screens.map(screenRowOf)));
  if (model.referrals.length) sections.push(sectionOf(SECTION_TITLES_FA.referrals, 'send', ...model.referrals.map(referralRowOf)));
  if (model.coverageFa.length) sections.push(sectionOf(SECTION_TITLES_FA.coverage, 'compass', ...model.coverageFa.map(coverageLineOf)));
  if (!sections.length) {
    return emptyState({
      iconName: 'target',
      title: DX_TREE_EMPTY_FA,
      hint: 'با ثبت شکایت و نتیجهٔ ابزارها، فرضیه‌ها و ارجاع‌های فعال اینجا می‌آید.'
    });
  }
  return el('div', { style: { display: 'flex', flexDirection: 'column', gap: 'var(--sp-2)' } },
    ...sections,
    footerOf(model));
}

export async function renderDxTreeCard(box, student, options = {}) {
  const studentId = student?.id;
  if (!box || !studentId) return;
  const canDecide = options?.canDecide === true;
  box.replaceChildren(skeletonState('list', 2));
  let payload = null;
  try {
    payload = (await api.get(`/api/students/${studentId}/dx-tree`)).data ?? null;
  } catch (err) {
    box.replaceChildren(errorState(err, () => { renderDxTreeCard(box, student, options); }));
    return;
  }
  box.replaceChildren(dxTreeCardOf(dxTreeModelOf(payload), {
    canDecide,
    onDecide: async (action, nodeId, noteText, done) => {
      try {
        await api.post(`/api/students/${studentId}/dx-tree/decision`, { hypothesis_id: nodeId, action, note_fa: noteText || null });
        toast(DECISION_SUCCESS_FA, 'success');
        renderDxTreeCard(box, student, options);
      } catch (err) {
        toast(err?.message || DECISION_FAIL_FA, 'error');
        if (typeof done === 'function') done();
      }
    }
  }));
}
