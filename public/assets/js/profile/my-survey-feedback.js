import { api } from '../api.js';
import { el, card, skeletonState } from '../ui.js';
import { fa, formatJalaliDateTime } from '../format.js';

const KIND_LABELS = {
  discharge: 'پایان دوره',
  progress: 'حین درمان',
  general: 'تاریخی'
};

const THEME_LABELS = {
  scheduling: 'نوبت‌دهی و زمان',
  therapist: 'درمانگر و برخورد',
  communication: 'اطلاع‌رسانی و پاسخ‌گویی',
  progress: 'پیشرفت و نتیجه',
  facilities: 'فضا و محیط',
  finance: 'هزینه و شهریه'
};

export const MY_SURVEY_ANON_NOTE_FA = 'نمایش بی‌نام — هویت خانواده و دانش‌آموز پنهان است';
export const MY_SURVEY_NO_ANSWER_FA = 'نظرسنجی ارسال‌شده هنوز پاسخی ندارد — پاسخ‌های بعدی همین‌جا بی‌نام دیده می‌شود';

export function mySurveyFeedbackModel(insights) {
  const cur = insights?.current ?? null;
  const sent = Number(cur?.sent ?? 0);
  if (!insights || !Number.isFinite(sent) || sent === 0) return { visible: false, sent: 0, filled: 0, notes: [] };
  const notes = (Array.isArray(insights.notes) ? insights.notes : []).map((n) => ({
    id: n?.id ?? '',
    kind: n?.kind ?? 'general',
    kindLabel: KIND_LABELS[n?.kind] ?? n?.kind ?? '',
    themeLabels: (Array.isArray(n?.themes) ? n.themes : []).map((t) => THEME_LABELS[t] ?? t),
    negative: Boolean(n?.negative),
    note: String(n?.note ?? ''),
    createdAt: n?.created_at ?? null
  }));
  const rate = cur?.response_rate;
  return {
    visible: true,
    sent,
    filled: Number(cur?.filled ?? 0),
    responseRatePct: rate === null || rate === undefined || !Number.isFinite(Number(rate)) ? null : Math.round(Number(rate) * 100),
    therapistAvg: cur?.therapist_avg ?? null,
    progressAvg: cur?.progress_avg ?? null,
    npsIndex: cur?.nps_index ?? null,
    negativeCount: Number(insights.notes_negative_count ?? 0),
    pendingOpen: Number(insights.pending_open ?? 0) + Number(insights.pending_expired ?? 0),
    notes
  };
}

function kpiTile(label, value, fmt) {
  const has = value !== null && value !== undefined && Number.isFinite(Number(value));
  return el('div', { class: 'kpi' },
    el('div', { class: 'kpi__label' }, label),
    el('div', { class: 'kpi__value' }, has ? fmt(Number(value)) : '—'),
    el('div', { class: 'kpi__sub' }, 'از پاسخ‌های بی‌نام دربارهٔ شما'));
}

function noteRowOf(n) {
  const themeBadges = n.themeLabels.map((label) => el('span', { class: 'badge badge--neutral' }, label));
  return el('div', { style: { display: 'flex', flexDirection: 'column', gap: '4px', padding: '8px 0', borderTop: '1px solid var(--border)' } },
    el('div', { style: { display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' } },
      el('span', { class: 'badge badge--neutral', title: MY_SURVEY_ANON_NOTE_FA }, 'بی‌نام'),
      n.kindLabel ? el('span', { class: 'badge badge--info' }, n.kindLabel) : null,
      ...themeBadges,
      n.negative ? el('span', { class: 'badge badge--error' }, 'نشانه منفی') : null,
      n.createdAt ? el('span', { class: 'cell-sub' }, formatJalaliDateTime(n.createdAt)) : null),
    el('div', { style: { lineHeight: 'var(--lh-body)' } }, n.note));
}

export function mySurveyFeedbackCard(model) {
  const tiles = el('div', { class: 'kpi-grid kpi-grid--rpt', style: { marginBottom: 'var(--sp-3)' } },
    kpiTile('رضایت از درمانگر — شما', model.therapistAvg, (x) => `${fa(Math.round(x))}٪`),
    kpiTile('شاخص توصیه', model.npsIndex, (x) => fa(Math.round(x))),
    kpiTile('نرخ پاسخ', model.responseRatePct, (x) => `${fa(x)}٪`));
  const body = model.filled === 0
    ? el('div', { class: 'cell-sub' }, MY_SURVEY_NO_ANSWER_FA)
    : el('div', { style: { display: 'flex', flexDirection: 'column' } },
      tiles,
      el('div', { class: 'cell-sub', style: { marginBottom: 'var(--sp-1)' } },
        `${fa(model.notes.length)} نظر آزاد — ${fa(model.negativeCount)} با نشانه منفی`),
      ...model.notes.map(noteRowOf));
  return card({
    title: 'بازخورد بی‌نام خانواده‌ها',
    icon: 'heart',
    badge: el('span', { class: 'badge badge--neutral', title: MY_SURVEY_ANON_NOTE_FA }, `${fa(model.sent)} ارسالی`),
    hint: el('span', { class: 'cell-sub' }, MY_SURVEY_ANON_NOTE_FA),
    body,
    bodyStyle: { paddingTop: 'var(--sp-2)', paddingBottom: 'var(--sp-2)' },
    style: { marginBottom: 'var(--sp-4)' }
  });
}

export function mySurveyFeedbackSection() {
  const host = el('div', { dataset: { surveyFeedback: 'pending' } }, skeletonState('cards', 2));
  (async () => {
    let insights = null;
    try {
      insights = (await api.get('/api/case-events/surveys/insights?days=30')).data ?? null;
    } catch {
      host.remove();
      return;
    }
    const model = mySurveyFeedbackModel(insights);
    if (!model.visible) {
      host.remove();
      return;
    }
    host.replaceChildren(mySurveyFeedbackCard(model));
  })();
  return host;
}
