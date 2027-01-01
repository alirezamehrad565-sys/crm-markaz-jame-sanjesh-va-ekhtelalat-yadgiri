import { el, icon, openModal } from '../ui.js';
import { api } from '../api.js';
import { fa, formatJalaliDateTime, formatJalaliNumeric } from '../format.js';
import { lineChart } from '../charts.js';
import { jalaliDateInput } from '../jalali-picker.js';
import { openCaseEventForm } from '../case-events.js';
import { openExerciseSendModal } from '../exercise-send.js';
import { toneBadgeOf } from './evidence-drawer.js';

export function sensoryBandBadge(text, color) {
  return toneBadgeOf(text, color);
}
export const SENSORY_CHIP_LEVELS = ['بدون حساسیت', 'حساسیت جزئی', 'حساسیت آزارنده'];

export function sensoryModalitiesOf(payload) {
  const idxOf = (label) => SENSORY_CHIP_LEVELS.indexOf(String(label ?? ''));
  const mods = [
    { key: 'sound', label: 'صدا' },
    { key: 'light', label: 'نور' },
    { key: 'touch', label: 'لمس' }
  ];
  const known = mods.filter((m) => payload?.[m.key]?.value != null && String(payload[m.key].value).length > 0);
  if (known.length === 0) return { elevated: [], patternLabel: null, reminder: null };
  const elevated = mods.filter((m) => idxOf(payload?.[m.key]?.value) >= 1);
  const patternLabel = elevated.length >= 2 ? 'الگوی چندمجرا' : elevated.length === 1 ? 'الگوی تک‌مجرا' : 'بدون مجرای برجسته';
  const reminder = elevated.length > 0 ? 'بررسی زمینهٔ حسی' : null;
  return { elevated: elevated.map((m) => m.label), patternLabel, reminder };
}
export function probeEventOf(area, events, typesById) {
  const typeId = typesById.get(area.typeKey)?.id ?? null;
  if (!typeId) return null;
  return (events ?? []).find((e) => e.eventTypeId === typeId && e.status !== 'cancelled') ?? null;
}
export const PROBE_V2_AREAS = [
  {
    key: 'read', typeKey: 'ce-probe-read-v2', icon: 'book',
    title: 'آزمون کوتاه خواندن — نسخهٔ دوم',
    desc: 'اجرای دوباره بدون محدودیت — فیلدها از فرم نسخهٔ دوم کتابخانه می‌آید و نتیجه به‌صورت تخمین داخلی باند می‌گیرد.'
  },
  {
    key: 'write', typeKey: 'ce-probe-write-v2', icon: 'edit',
    title: 'آزمون کوتاه نوشتن — نسخهٔ دوم',
    desc: 'اجرای دوباره بدون محدودیت — فیلدها از فرم نسخهٔ دوم کتابخانه می‌آید و نتیجه به‌صورت تخمین داخلی باند می‌گیرد.'
  },
  {
    key: 'calc', typeKey: 'ce-probe-calc-v2', icon: 'grid',
    title: 'آزمون کوتاه حساب — نسخهٔ دوم',
    desc: 'اجرای دوباره بدون محدودیت — فیلدها از فرم نسخهٔ دوم کتابخانه می‌آید و نتیجه به‌صورت تخمین داخلی باند می‌گیرد.'
  }
];
export const PROBE_LIMITATION_FA = 'تخمین داخلی — رتبه رسمی نیست';
export const PROBE_TREND_EMPTY_FA = 'دو اجرا برای روند لازم است';
export const PROBE_BRIDGE_CONFIRM_FA = 'پیشنهاد کمکی — نیاز به تأیید متخصص';
export const PROBE_BRIDGE_BADGE_FA = 'پیشنهاد کمکی';
export const PROBE_BRIDGE_ACTION_FA = 'انتقال به بانک تمرین';

export function probeBridgeOf(event) {
  const chip = event?.payload?.chip_bridge_exercise;
  if (!chip?.value) return null;
  return { value: String(chip.value), label: String(chip.label || PROBE_BRIDGE_CONFIRM_FA) };
}

function probeBridgeRow(bridge, { student, refresh, canDecide }) {
  return el('div', {
    class: 'clx-probe__bridge',
    style: { display: 'flex', alignItems: 'center', gap: 'var(--sp-2)', flexWrap: 'wrap', marginTop: 'var(--sp-2)' },
    title: bridge.label
  },
    el('span', { class: 'badge badge--info' }, PROBE_BRIDGE_BADGE_FA),
    el('span', { class: 'cell-sub', style: { flex: '1', minWidth: '10rem' } }, bridge.value),
    canDecide
      ? el('button', {
        class: 'btn btn--soft btn--sm', type: 'button',
        title: `${PROBE_BRIDGE_ACTION_FA} — ${PROBE_BRIDGE_CONFIRM_FA}`,
        onclick: () => openExerciseSendModal({ student, onSent: refresh })
      }, icon('zap', 13), PROBE_BRIDGE_ACTION_FA)
      : null);
}
export const PROBE_TREND_KEYS = [
  'ce-probe-read-v1', 'ce-probe-write-v1', 'ce-probe-calc-v1',
  'ce-probe-read-v2', 'ce-probe-write-v2', 'ce-probe-calc-v2'
];
export function openProbeV2RunModal({ area, student, onDone }) {
  const dateCtl = jalaliDateInput({});
  const body = el('div', { style: { display: 'flex', flexDirection: 'column', gap: '10px' } },
    el('div', { class: 'cell-sub' }, 'فیلدهای اجرا در گام بعد باز می‌شود؛ اگر اجرا در روز دیگری انجام شده است، تاریخش را وارد کنید.'),
    el('div', { class: 'field', style: { maxWidth: '280px' } },
      el('label', { class: 'field__label' }, 'تاریخ اجرا — اختیاری'),
      dateCtl.root));
  openModal({
    title: `${area.title} — اجرای دوباره`,
    body,
    actions: [
      (close) => el('button', { class: 'btn btn--ghost', onclick: close }, 'انصراف'),
      (close) => el('button', {
        class: 'btn btn--primary',
        onclick: () => {
          const ymd = dateCtl.hiddenInput?.value ?? '';
          close();
          openCaseEventForm({
            student,
            defaultTypeKey: area.typeKey,
            occurredYmd: ymd || undefined,
            onSaved: onDone
          });
        }
      }, 'ادامه')
    ]
  });
}

export function probeV2CardOf(area, { student, events, typesById, canDecide, refresh }) {
  const existing = probeEventOf(area, events, typesById);
  const typeDef = typesById.get(area.typeKey) ?? null;
  const title = typeDef?.title ?? area.title;
  const runBtn = canDecide
    ? el('button', { class: 'btn btn--primary btn--sm', onclick: () => openProbeV2RunModal({ area, student, onDone: refresh }) },
      icon('zap', 14), existing ? 'اجرای دوباره' : 'ثبت آزمون')
    : null;
  if (existing) {
    const bandLabel = existing.analysis?.band ?? existing.payload?.chip_band?.value ?? null;
    const color = ((existing.typeBands ?? []).find((b) => b.label === bandLabel) ?? {}).color ?? null;
    const bridge = probeBridgeOf(existing);
    const metricRows = [];
    for (let i = 1; i <= 6; i++) {
      const m = existing.payload?.[`chip_metric_${i}`];
      if (m?.value) metricRows.push(el('div', { class: 'clx-probe__metric' }, el('span', {}, m.label), el('b', {}, m.value)));
    }
    return el('div', { class: 'card clx-probe is-done' },
      el('div', { class: 'card__body' },
        el('div', { class: 'clx-plan__head' },
          el('strong', { class: 'clx-plan__title' }, icon(area.icon, 15), title),
          sensoryBandBadge(`ثبت شد — ${bandLabel ?? '—'}`, color)),
        existing.payload?.fa_summary?.value
          ? el('div', { class: 'cell-sub clx-probe__summary' }, existing.payload.fa_summary.value)
          : null,
        metricRows.length
          ? el('div', { class: 'clx-probe__metrics' }, ...metricRows)
          : null,
        existing.payload?.norm_fa?.value
          ? el('div', { class: 'cell-sub clx-probe__norm' }, icon('compass', 12), ' ', existing.payload.norm_fa.value)
          : null,
        bridge ? probeBridgeRow(bridge, { student, refresh, canDecide }) : null,
        el('div', { class: 'cell-sub clx-probe__norm' }, icon('compass', 12), ' ', PROBE_LIMITATION_FA),
        existing.occurredAt ? el('div', { class: 'cell-sub' }, `ثبت: ${formatJalaliDateTime(existing.occurredAt)}`) : null,
        runBtn ? el('div', { class: 'clx-actions' }, runBtn) : null));
  }
  return el('div', { class: 'card clx-probe' },
    el('div', { class: 'card__body' },
      el('div', { class: 'clx-plan__head' },
        el('strong', { class: 'clx-plan__title' }, icon(area.icon, 15), title),
        el('span', { class: 'badge badge--neutral' }, 'ثبت نشده')),
      el('div', { class: 'cell-sub' }, typeDef?.description ?? area.desc),
      el('div', { class: 'cell-sub' }, icon('compass', 12), ' ', PROBE_LIMITATION_FA),
      runBtn ? el('div', { class: 'clx-actions' }, runBtn) : null));
}

export function probeTrendSeriesModel(series) {
  const raw = Array.isArray(series?.points) ? series.points : [];
  const points = raw
    .map((p) => ({ x: formatJalaliNumeric(String(p?.takenAt ?? '').slice(0, 10)), y: Number(p?.value), eventId: p?.eventId ?? null }))
    .filter((p) => Number.isFinite(p.y));
  const isV2 = String(series?.key ?? '').endsWith('-v2');
  return {
    key: String(series?.key ?? ''),
    title: series?.metricLabel ?? series?.key ?? '',
    hasTrend: points.length >= 2,
    points,
    limitation: isV2 ? PROBE_LIMITATION_FA : null
  };
}

export function probeTrendNode() {
  return el('div', { class: 'clx-probe-trend', dataset: { probeTrend: 'pending' }, style: { marginTop: 'var(--sp-4)' } },
    el('div', { class: 'cell-sub' }, 'روند اجراها با باز شدن همین بخش بارگذاری می‌شود.'));
}

function probeTrendChartOf(model) {
  const chart = model.hasTrend
    ? lineChart({ points: model.points, yMin: 0, height: 150 })
    : el('div', { class: 'cell-sub', style: { padding: 'var(--sp-3) 0' } }, PROBE_TREND_EMPTY_FA);
  return el('div', { class: 'card clx-probe-trend__series' },
    el('div', { class: 'card__body' },
      el('div', { class: 'clx-plan__head' },
        el('strong', { class: 'clx-plan__title' }, icon('trendingUp', 15), model.title),
        el('span', { class: 'badge badge--neutral' }, `${fa(model.points.length)} اجرا`)),
      chart,
      model.limitation
        ? el('div', { class: 'cell-sub' }, icon('compass', 12), ' ', model.limitation)
        : null));
}

export function wireProbeTrend(box, { student }) {
  const host = box.querySelector('[data-probe-trend]');
  if (!host || host.dataset.probeTrend !== 'pending') return;
  const details = box.querySelector('#clxacc-skills');
  let started = false;
  const load = async () => {
    if (started) return;
    started = true;
    host.dataset.probeTrend = 'done';
    let series = [];
    try {
      const res = await api.get(`/api/students/${student.id}/probe-series?keys=${encodeURIComponent(PROBE_TREND_KEYS.join(','))}`);
      series = Array.isArray(res.data) ? res.data : [];
    } catch { series = []; }
    const models = series.map(probeTrendSeriesModel).filter((m) => m.points.length > 0);
    host.replaceChildren(
      el('div', { class: 'clx-probe-wrap__head' },
        el('strong', {}, icon('trendingUp', 15), 'روند اجراها'),
        el('span', { class: 'cell-sub' }, 'هر سنجه با دو اجرا یا بیشتر خط روند می‌گیرد.')),
      models.length === 0
        ? el('div', { class: 'cell-sub', style: { padding: 'var(--sp-2) 0' } }, PROBE_TREND_EMPTY_FA)
        : el('div', { class: 'clx-probe__grid' }, ...models.map(probeTrendChartOf))
    );
  };
  if (!details) return;
  if (details.open) load();
  else details.addEventListener('toggle', () => { if (details.open) load(); }, { once: true });
}
export function anamnesisSignalRowOf(sig) {
  const v = Number(sig?.value);
  if (!sig || typeof sig.fa !== 'string' || !Number.isFinite(v)) return null;
  const trimmedHead = String(sig.fa).split(':')[0].trim() || sig.fa;
  const levelLabel = v === 0 ? 'سالم'
    : v <= 0.5 ? 'کم'
      : v <= 0.75 ? 'متوسط'
        : 'زیاد';
  const badgeCls = v === 0 ? 'badge--success'
    : v <= 0.5 ? 'badge--neutral'
      : v <= 0.75 ? 'badge--warning'
        : 'badge--error';
  return {
    head: trimmedHead,
    fa: sig.fa,
    levelLabel,
    pct: Math.max(0, Math.min(100, Math.round(v * 100))),
    badgeCls
  };
}

export function anamnesisSignalsCard(insights) {
  const signals = insights?.anamnesisSignals;
  if (!Array.isArray(signals) || signals.length === 0) return null;
  const rows = signals.map(anamnesisSignalRowOf).filter(Boolean);
  if (!rows.length) return null;
  return el('div', { class: 'card clx-anamsig' },
    el('div', { class: 'card__body' },
      el('div', { class: 'clx-plan__head' },
        el('strong', { class: 'clx-plan__title' }, icon('clipboard', 15), 'نشانه‌های شرح‌حال — سیزده سنجه'),
        el('span', { class: 'badge badge--neutral' }, `${fa(rows.length)} سنجه`)),
      el('div', { style: { display: 'flex', flexDirection: 'column', gap: '6px', maxHeight: '260px', overflowY: 'auto' } },
        ...rows.map((r) => el('div', { style: { display: 'flex', alignItems: 'center', gap: '8px' } },
          el('span', { style: { flex: '0 0 9.5rem', fontSize: 'var(--fs-xs)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }, title: r.fa }, r.head),
          el('span', { style: { flex: '1', height: '6px', borderRadius: '4px', background: 'var(--surface-2)', overflow: 'hidden' } },
            el('span', { style: { display: 'block', height: '100%', width: `${r.pct}%`, borderRadius: '4px', background: r.levelLabel === 'سالم' ? 'var(--success)' : 'var(--warning)' } })),
          el('span', { class: `badge ${r.badgeCls}`, style: { minWidth: '3.6rem', justifyContent: 'center' } }, r.levelLabel)))),
      el('div', { class: 'cell-sub' }, 'سطح هر سنجه از گفت‌وگوی شرح‌حال نسخهٔ ۳ — از «سالم» تا «زیاد».')));
}

export function iqScreeningCardModel(iq) {
  if (!iq || (iq.score == null && !iq.verdictLabel)) return null;
  return {
    scoreText: iq.score == null ? null : fa(Math.round(Number(iq.score))),
    verdictLabel: iq.verdictLabel ?? null,
    recordedAt: iq.recordedAt ?? null,
    contradictionFa: iq.contradictionFa ?? null
  };
}

export function iqScreeningCard(iq) {
  const m = iqScreeningCardModel(iq);
  if (!m) return null;
  return el('div', { class: 'card clx-iqscreen' },
    el('div', { class: 'card__body' },
      el('div', { class: 'clx-plan__head' },
        el('strong', { class: 'clx-plan__title' }, icon('shield', 15), 'غربالگری هوش — نتیجهٔ ثبت‌شده'),
        m.recordedAt ? el('span', { class: 'cell-sub' }, `ثبت: ${formatJalaliDateTime(m.recordedAt)}`) : null),
      el('div', { style: { display: 'flex', gap: '6px', flexWrap: 'wrap', margin: '6px 0' } },
        m.scoreText ? el('span', { class: 'badge badge--neutral' }, `نمرهٔ آزمون: ${m.scoreText}`) : null,
        m.verdictLabel ? el('span', { class: 'badge badge--info' }, `نتیجه: ${m.verdictLabel}`) : null),
      m.contradictionFa
        ? el('div', { class: 'badge badge--error', style: { fontSize: 'var(--fs-2xs)', padding: '7px 10px', whiteSpace: 'normal', textAlign: 'right', lineHeight: 'var(--lh-body)' } },
          icon('alert', 12), ' ', m.contradictionFa)
        : null));
}

export const FAMILY_SUMMARY_FA = {
  'اختلالات یادگیری اختصاصی': 'خواندن، نوشتن و حساب با پروب عملکردی و چک‌لیست معلم ملاک‌به‌ملاک بررسی می‌شود؛ هوش سالم است و شکاف مختص همان مهارت.',
  'اختلالات عصبی-رشدی': 'توجه و تکانه، مقابله‌گری، ارتباط و اتیسم، زبان و هماهنگی حرکتی هم‌زمان در دو محیط خانه و مدرسه سنجیده می‌شوند.',
  'سرنخ‌های شناختی': 'دیرآموزی با بازهٔ بهرهٔ مرزی وکسلر و ظرفیت حافظهٔ کاری و سرعت پردازش از نیم‌رخ شاخص‌ها خوانده می‌شود؛ سرنخ، نه برچسب.',
  'احساسی-رفتاری': 'الگوی نگرانی و اجتناب با غربال SCARED، فشار موقعیت ارزشیابی و تجربهٔ شکست مکرر در سه لایه از هم تفکیک می‌شوند.',
  'عوامل زمینه‌ای و آموزشی': 'شکاف فرصت، روتین مطالعه، گذار مقطع، بحران خانواده و تک‌درس با شرح‌حال و سابقه تحصیلی توضیح داده می‌شوند؛ آموزش جبرانی جای برچسب را می‌گیرد.',
  'مسیر مراقبت و ارجاع': 'پلن‌های توانبخشی شناختی و حرکتی و خط قرمز ناتوانی هوشی مسیر ارجاع تخصصی را پیش از هر برچسب آموزشی می‌بندند.'
};
const OTHER_FAMILY_FA = 'سایر فرضیه‌ها';

function familyOrderOf(h) {
  const n = Number(h?.familyOrder);
  return Number.isFinite(n) ? n : null;
}

function familyNameOf(h) {
  return typeof h?.familyFa === 'string' && h.familyFa.trim() ? h.familyFa.trim() : OTHER_FAMILY_FA;
}

function summaryOf(h) {
  return typeof h?.familySummaryFa === 'string' && h.familySummaryFa.trim() ? h.familySummaryFa.trim() : null;
}

export function familyGroupsOf(hypotheses) {
  const groups = [];
  const byName = new Map();
  for (const h of Array.isArray(hypotheses) ? hypotheses : []) {
    if (!h || typeof h !== 'object') continue;
    const name = familyNameOf(h);
    if (!byName.has(name)) {
      const group = { familyFa: name, order: familyOrderOf(h), summaryFa: summaryOf(h), items: [] };
      byName.set(name, group);
      groups.push(group);
    }
    const group = byName.get(name);
    if (group.order === null) group.order = familyOrderOf(h);
    if (!group.summaryFa) group.summaryFa = summaryOf(h);
    group.items.push(h);
  }
  for (const group of groups) if (!group.summaryFa) group.summaryFa = FAMILY_SUMMARY_FA[group.familyFa] ?? null;
  const named = groups.filter((g) => g.familyFa !== OTHER_FAMILY_FA);
  if (named.length === 0) return null;
  named.sort((a, b) => (a.order ?? 1e9) - (b.order ?? 1e9));
  const other = groups.find((g) => g.familyFa === OTHER_FAMILY_FA) ?? null;
  return other ? [...named, other] : named;
}

function familyHeadOf(group) {
  return el('div', { class: 'clx-fam__head', style: { display: 'flex', flexDirection: 'column', gap: '2px', margin: 'var(--sp-1) 0 var(--sp-2)' } },
    el('strong', { class: 'clx-plan__title', style: { fontSize: 'var(--fs-sm)', display: 'flex', alignItems: 'center', gap: 'var(--sp-2)' } },
      icon('layers', 14), group.familyFa),
    group.summaryFa ? el('div', { class: 'cell-sub' }, group.summaryFa) : null);
}

function hypothesisCardLite(h) {
  const title = typeof h?.targetTitle === 'string' && h.targetTitle ? h.targetTitle : String(h?.targetKey ?? '');
  const ev = Array.isArray(h?.evidenceFa) ? h.evidenceFa.filter((x) => typeof x === 'string' && x) : [];
  return el('div', { class: 'card clx-probe' },
    el('div', { class: 'card__body' },
      el('div', { class: 'clx-plan__head' },
        el('strong', { class: 'clx-plan__title' }, icon('sparkles', 15), title),
        h?.confidence ? el('span', { class: 'badge badge--info' }, h.confidence) : null),
      ev[0] ? el('div', { class: 'cell-sub' }, ev[0]) : null,
      ev[1] ? el('div', { class: 'cell-sub' }, ev[1]) : null));
}

function hypothesisNodeOf(h) {
  if (h instanceof Node) return h;
  return h?.node instanceof Node ? h.node : hypothesisCardLite(h);
}

export function renderFamilyGroup(hypotheses, container, cardOf) {
  const items = (Array.isArray(hypotheses) ? hypotheses : []).filter((h) => h && typeof h === 'object').map((h, i) => (cardOf ? { ...h, node: cardOf(h, i) } : h));
  const groups = familyGroupsOf(items);
  const nodes = groups
    ? groups.map((group) => el('div', { class: 'clx-fam' },
        familyHeadOf(group),
        el('div', { class: 'clx-hyps' }, ...group.items.map(hypothesisNodeOf))))
    : [el('div', { class: 'clx-hyps' }, ...items.map(hypothesisNodeOf))];
  if (container) container.replaceChildren(...nodes);
  return nodes;
}
