import { api, session } from '../api.js';
import { el, icon, emptyState, errorState, progressRing, skeletonState, card, sparkChart } from '../ui.js';
import { fa, formatJalaliNumeric, tehranTimeOfIso, tehranYmdOfIso } from '../format.js';
import { mySurveyFeedbackSection } from '../profile/my-survey-feedback.js';


export async function renderMyStats(container) {
  container.replaceChildren(skeletonState('cards', 4));
  let stats = null;
  try {
    stats = (await api.get('/api/dashboard/me'))?.data ?? null;
  } catch {
    stats = null;
  }
  if (!stats) {
    container.replaceChildren(errorState(new Error('بارگذاری آمار ناموفق بود'), () => renderMyStats(container)));
    return;
  }
  const retry = () => renderMyStats(container);
  const nodes = [
    pageHead(retry),
    heroCard(stats),
    missingNotesCard(stats, retry),
    nextAppointmentCard(stats),
    scoreTilesRow(stats),
    historyCard(stats, retry)
  ];
  if (session.user?.role === 'therapist') nodes.push(mySurveyFeedbackSection());
  container.replaceChildren(...nodes);
}

function pageHead(onRefresh) {
  return el(
    'div',
    { class: 'page-head' },
    el('div', { class: 'page-head__title' }, 'آمار من'),
    el('button', { class: 'btn btn--ghost btn--sm', type: 'button', onclick: onRefresh }, icon('refresh', 16), 'به‌روزرسانی')
  );
}

function heroCard(stats) {
  const histScores = Array.isArray(stats.history) ? stats.history.map((h) => h.score) : [];
  const best = Math.max(1, stats.score, ...histScores);
  const diff = stats.score - stats.scorePrev;
  return el(
    'div',
    { class: 'hero-score', style: { marginBottom: 'var(--sp-4)' } },
    el(
      'div',
      { class: 'hero-score__ring' },
      progressRing(stats.score, best, { size: 96, stroke: 9 }),
      el('div', { class: 'ring-center' }, el('b', {}, fa(stats.score)), el('span', {}, 'امتیاز'))
    ),
    el(
      'div',
      { class: 'hero-score__main' },
      el('div', { class: 'hero-score__label' }, 'امتیاز کل شما'),
      stats.from && stats.to
        ? el('div', { class: 'cell-sub', style: { marginTop: 'var(--sp-1)' } }, `${formatJalaliNumeric(stats.from)} تا ${formatJalaliNumeric(stats.to)}`)
        : null,
      el(
        'div',
        { class: `score-tile__prev${diff > 0 ? ' is-up' : diff < 0 ? ' is-down' : ''}`, style: { marginTop: 'var(--sp-1)' } },
        `ماه قبل: ${fa(stats.scorePrev)}`,
        diff !== 0 ? el('span', {}, diff > 0 ? ` (+${fa(diff)})` : ` (−${fa(Math.abs(diff))})`) : null
      )
    ),
    rankChipEl(stats)
  );
}

function rankChipEl(stats) {
  const rank = stats.rank ?? null;
  const isGold = rank?.position === 1 && stats.score > 0;
  return el(
    'div',
    { class: `hero-score__rank${isGold ? ' hero-score__rank--gold' : ''}` },
    icon(isGold ? 'trophy' : 'users', 18),
    el(
      'div',
      { class: 'hero-score__rank-text' },
      rank ? el('b', {}, isGold ? 'صدرنشین تابلوی پیشرفت' : `رتبه ${fa(rank.position)}`) : el('b', {}, '—'),
      rank
        ? el('span', {}, isGold ? `با ${fa(stats.score)} امتیاز` : `از ${fa(rank.of)} همکار`)
        : el('span', {}, 'هنوز رتبه‌ای در تابلوی پیشرفت ثبت نشده')
    )
  );
}

function missingNotesCard(stats, retry) {
  const n = typeof stats.missingNotes === 'number' ? stats.missingNotes : null;
  if (n === null) {
    return el(
      'div',
      { class: 'alert alert--warning', style: { marginBottom: 'var(--sp-4)' } },
      icon('edit', 18),
      el(
        'div',
        { class: 'alert__body' },
        el('span', {}, 'شمار جلسه‌های بدون گزارش دریافت نشد — '),
        retryChipEl(retry)
      )
    );
  }
  if (n === 0) {
    return el(
      'div',
      { class: 'card', style: { marginBottom: 'var(--sp-4)' } },
      el('div', { class: 'card__head' }, el('div', { class: 'card__title' }, icon('edit', 16), 'گزارش جلسه‌ها'), el('span', { class: 'badge badge--success' }, 'کامل')),
      el(
        'div',
        { class: 'card__body', style: { paddingTop: 'var(--sp-2)', paddingBottom: 'var(--sp-2)' } },
        el('div', { class: 'cell-sub' }, 'همه جلسه‌های برگزارشده این ماه گزارش دارند — گزارشِ نوشته‌شده هم امتیاز رقابت است، هم سند بالینی.')
      )
    );
  }
  return el(
    'div',
    { class: 'alert alert--warning', style: { marginBottom: 'var(--sp-4)' } },
    icon('edit', 18),
    el(
      'div',
      { class: 'alert__body' },
      el('span', {}, `${fa(n)} جلسه برگزارشده این ماه هنوز گزارش جلسه ندارند — گزارشِ نوشته‌شده هم امتیاز رقابت است، هم سند بالینی.`),
      el(
        'div',
        { class: 'alert__actions' },
        el('button', { class: 'btn btn--soft btn--sm', type: 'button', onclick: () => { location.hash = '#/working-day'; } }, icon('edit', 14), 'ثبت گزارش جلسه‌ها')
      )
    )
  );
}

function nextAppointmentCard(stats) {
  const nx = stats.nextAppointment;
  if (!nx) {
    return el(
      'div',
      { class: 'card', style: { marginBottom: 'var(--sp-4)' } },
      el('div', { class: 'card__head' }, el('div', { class: 'card__title' }, icon('clock', 16), 'نوبت بعدی')),
      el('div', { class: 'card__body' }, emptyState({ iconName: 'clock', title: 'نوبت آینده‌ای ثبت نشده است', hint: 'وقتی نوبت جدیدی برای شما ثبت شود، همین‌جا با روز و ساعت دیده می‌شود.' }))
    );
  }
  const when = nx.startAt ? `${formatJalaliNumeric(tehranYmdOfIso(nx.startAt))} — ساعت ${fa(tehranTimeOfIso(nx.startAt))}` : '—';
  const names = Array.isArray(nx.studentNames) && nx.studentNames.length ? ` — ${nx.studentNames.join('، ')}` : '';
  return el(
    'div',
    { class: 'alert alert--info', style: { marginBottom: 'var(--sp-4)', cursor: 'pointer' }, title: 'مشاهده در تقویم نوبت‌ها', onclick: () => { location.hash = '#/appointments'; } },
    icon('clock', 18),
    el('span', {}, `نوبت بعدی: ${when}${names}`)
  );
}

function scoreTilesRow(stats) {
  const tile = (label, value, prev, route) => {
    const diff = value - prev;
    return el(
      'button',
      { class: 'score-tile', type: 'button', onclick: route ? () => { location.hash = route; } : undefined },
      el('div', { class: 'score-tile__label' }, label),
      el('div', { class: 'score-tile__value' }, fa(value)),
      el(
        'div',
        { class: `score-tile__prev${diff > 0 ? ' is-up' : diff < 0 ? ' is-down' : ''}` },
        `ماه قبل: ${fa(prev)}`,
        diff !== 0 ? el('span', {}, diff > 0 ? ` (+${fa(diff)})` : ` (−${fa(Math.abs(diff))})`) : null
      )
    );
  };
  return el(
    'div',
    { class: 'score-tiles', style: { marginBottom: 'var(--sp-4)' } },
    tile('جلسات برگزارشده', stats.sessions, stats.sessionsPrev, '#/working-day'),
    tile('تمرین افزوده به بانک', stats.exercises, stats.exercisesPrev, '#/exercises'),
    tile('رویداد پرونده ثبت‌شده', stats.events, stats.eventsPrev, '#/working-day'),
    tile('پیگیری انجام‌شده', stats.followups, stats.followupsPrev, null)
  );
}

function historyCard(stats, retry) {
  const hist = Array.isArray(stats.history) ? stats.history : [];
  const badge = el('span', { class: 'badge badge--neutral' }, `ماه جاری: ${stats.jalaliLabel ?? '—'}`);
  const hint = el('p', { class: 'hint-text', style: { flexBasis: '100%', margin: '0' } }, 'برای درمانگر، در پایان ماه: تلاشِ کدام ماه‌ها بیشتر بوده تا برنامه ماه بعد روی داده گذاشته شود.');
  if (hist.length === 0) {
    return card({
      title: 'روند ۶ ماه اخیر',
      icon: 'trendingUp',
      badge,
      hint,
      body: el(
        'div',
        { style: { display: 'flex', gap: 'var(--sp-2)', alignItems: 'center', flexWrap: 'wrap' } },
        el('span', { class: 'cell-sub' }, '—'),
        retryChipEl(retry)
      ),
      bodyStyle: { paddingTop: 'var(--sp-2)', paddingBottom: 'var(--sp-2)' },
      style: { marginBottom: 'var(--sp-4)' }
    });
  }
  return card({
    title: 'روند ۶ ماه اخیر',
    icon: 'trendingUp',
    badge,
    hint,
    body: [
      sparkChart(
        hist.map((h) => h.score),
        hist.map((h) => String(h.label ?? '—').split(' ')[0]),
        { colAttrs: (v, i) => ({ role: 'img', 'aria-label': `${hist[i].label} — ${fa(v)} امتیاز`, title: `${hist[i].label} — ${fa(v)} امتیاز` }) }
      ),
      el('div', { class: 'cell-sub', style: { paddingTop: 'var(--sp-2)' } }, 'وزن امتیاز: جلسه ۲؛ تمرین ۳؛ رویداد ۱؛ پیگیری ۱ — امتیاز ماهِ جاری تا امروز است.')
    ],
    style: { marginBottom: 'var(--sp-4)' }
  });
}

function retryChipEl(retry) {
  return el('button', { class: 'btn btn--ghost btn--sm', type: 'button', onclick: retry }, icon('refresh', 14), 'تلاش مجدد');
}
