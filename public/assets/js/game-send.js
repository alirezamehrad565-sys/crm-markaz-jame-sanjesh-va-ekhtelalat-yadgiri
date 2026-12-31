/*
  game-send.js — مودال «ارسال بازی برای خانواده» (موج DEV-2-b — ارسال تمرین مستقل آرکید)
  الگوی ساخت عین exercise-send.js (openExerciseSendModal) است: همهٔ خواندنی‌ها پیش از گشودن
  مودال و موازی گرفته می‌شوند، دکمهٔ ثبت حین POST قفل می‌شود، نتیجه با toast اعلام و
  onSent?.() فراخوانی و مودال بسته می‌شود.
  قرارداد اندپوینت‌ها (با گِرِپ مسیرهای کارگر src/domain/games/routes.ts هم‌بایت شده):
  - GET  /api/games/goals                                  → { data: [{ id, title_fa, package_id, metric_id, age_min, age_max }] }
  - GET  /api/games/children/:childId/arcade-results       → { data: ArcadeResultRow[] } — سرور خودش ۵۰ ردیف تازهٔ نزولی می‌دهد؛ پارامتر limit ندارد
  - GET  /api/students/:id/appointments?limit=50           → { data: [...] } — همان سبک fetchProfileAuxData در پروفایل
  - POST /api/games/session-links                          → { data: { session_id, token, seq, expires_at } }
  - POST /api/games/session-links/:id/send                 → { data: { sent, targets, url } } — اندپوینت هم‌موج ساخته می‌شود
  توابع خالص (gameSendPayload، gameSendMessageLines، describeGameResult، goalOptionGroups)
  برای آزمون رفتاری export شده‌اند — هرگز fetch نمی‌کنند و Promise برنمی‌گردانند.
*/

import { api, qs } from './api.js';
import { el, icon, toast, toastError, openModal, copyText, errorState } from './ui.js';
import { fa, faNormalize, formatJalaliNumeric, tehranYmdOfIso, tehranTimeOfIso, iranianWeekdayOfYmd, WEEKDAY_NAMES } from './format.js';
import { ARCADE_GAMES } from './rehacom.js';
import { arcadeLineOf } from './arcade-lines.js';

const NO_RESULT_LINE = 'بدون نتیجهٔ ثبت‌شده';
const DASH = '—';

function studentLabelOf(student) {
  return `${student?.firstName ?? ''} ${student?.lastName ?? ''}`.trim() || 'دانش‌آموز';
}

function gameTitleOf(slug) {
  return ARCADE_GAMES.find((g) => g?.slug === slug)?.titleFa ?? String(slug ?? DASH);
}

/* پیشوند تاریخ ردیف نتیجه — عین الگوی arcadeDateFa پروفایل؛ ردیف بی‌تاریخ «—» */
function datePrefixOf(iso) {
  const raw = typeof iso === 'string' ? iso.trim() : '';
  if (!/^\d{4}-\d{2}-\d{2}/.test(raw)) return DASH;
  return formatJalaliNumeric(tehranYmdOfIso(raw));
}

/* مهلت اجرا با تاریخ جلالی و ساعت تهران — برای خط پیام خانواده */
function expiryLineOf(iso) {
  const raw = typeof iso === 'string' ? iso.trim() : '';
  if (!/^\d{4}-\d{2}-\d{2}/.test(raw)) return DASH;
  return `${formatJalaliNumeric(tehranYmdOfIso(raw))} ساعت ${fa(tehranTimeOfIso(raw))}`;
}

function durationPartFa(ms) {
  if (ms < 60000) return `زمان ${fa(Math.max(1, Math.round(ms / 1000)))} ثانیه`;
  return `زمان ${fa(Math.round(ms / 60000))} دقیقه`;
}

/* ─────────────── توابع خالص (آزمون‌پذیر بدون DOM) ─────────────── */

/* بدنهٔ POST /api/games/session-links — ترتیب کلیدها قرارداد آزمون است.
   «order» برای الگوی SessionLinkItemSchema سرور لازم است (int ۰ تا ۵) و «type» سندِ نیت است
   که سرور با transform می‌ریزد؛ goal_id/appointment_id اختیاری‌اند و در نبودشان کلیدشان حذف می‌شود. */
export function gameSendPayload(studentId, slug, { goalId, appointmentId } = {}) {
  const game = ARCADE_GAMES.find((g) => g?.slug === slug);
  if (!game) throw new Error('بازی نامعتبر است');
  const payload = {
    child_id: String(studentId ?? ''),
    items: [{ slot: 'main', type: 'arcade', ref: slug, order: 0 }]
  };
  if (String(goalId ?? '').trim() !== '') payload.goal_id = goalId;
  if (String(appointmentId ?? '').trim() !== '') payload.appointment_id = appointmentId;
  return payload;
}

/* خط‌های پیام آماده برای فرستادن دستی در بله — لینک همیشه در سطر خودش؛ هر بخش تهی «—» می‌گیرد. */
export function gameSendMessageLines({ studentName, gameTitle, url, expiresAtIso, note } = {}) {
  return [
    `بازی «${gameTitle ?? DASH}» برای ${studentName ?? DASH} آماده است.`,
    `مهلت اجرا: ${expiryLineOf(expiresAtIso)}`,
    `یادداشت: ${String(note ?? '').trim() || DASH}`,
    String(url ?? '').trim() || DASH
  ];
}

/* خط یک‌سطری نتیجهٔ تازه‌ترین اجرای هر بازی برای کارت انتخاب — ردیف بی‌معیار هم خط تمیز می‌دهد.
   قطعه‌های معیار از تابع خالص مشترک arcadeLineOf (arcade-lines.js) می‌آید تا خط کارت با خط
   پروفایل و خلاصهٔ جلسه واگرا نشود؛ ردیف فقیر (فقط score_raw/duration_ms) با قطعه‌های عمومی
   تکمیل می‌شود و شکل ردیف (ArcadeResultRow کارگر) عین همان قرارداد است:
   end_state، score_raw، duration_ms، created_at و در نسخهٔ کامل metrics_json. */
export function describeGameResult(row, gameTitle) {
  if (!row || typeof row !== 'object') return NO_RESULT_LINE;
  const title = gameTitle ?? DASH;
  const date = datePrefixOf(row.created_at);
  if (row.end_state === 'abandoned') return `${date}؛ ${title} — ناتمام`;
  const parts = [...arcadeLineOf(row.end_state, row.metrics_json).parts];
  if (Number.isFinite(row.score_raw)) parts.push(`امتیاز ${fa(row.score_raw)}`);
  if (Number.isFinite(row.duration_ms) && row.duration_ms > 0) parts.push(durationPartFa(row.duration_ms));
  if (parts.length === 0) return `${date}؛ ${title}`;
  return [date, title, ...parts].join('؛ ');
}

/* گروه‌بندی اهداف برای select با optgroup — برچسب از title_fa (شکل واقعی پاسخ سرور) و
   پشتیبانی اختیاری از فیلد group؛ چینش فارسی با نرمال‌سازی ی/ک (faNormalize ماژول format). */
export function goalOptionGroups(goals) {
  const rows = Array.isArray(goals) ? goals.filter((g) => g && g.id !== undefined && g.id !== null) : [];
  const labelOf = (g) => String(g.title_fa ?? g.title ?? '').trim() || DASH;
  const groupTitleOf = (g) => String(g.group ?? g.group_title ?? '').trim() || 'همهٔ اهداف';
  const byGroup = new Map();
  for (const g of rows) {
    const gt = groupTitleOf(g);
    if (!byGroup.has(gt)) byGroup.set(gt, []);
    byGroup.get(gt).push({ id: g.id, label: labelOf(g) });
  }
  return [...byGroup.entries()]
    .sort((a, b) => faNormalize(a[0]).localeCompare(faNormalize(b[0]), 'fa'))
    .map(([groupTitle, options]) => ({
      groupTitle,
      options: options.sort((a, b) => faNormalize(a.label).localeCompare(faNormalize(b.label), 'fa'))
    }));
}

/* نوبت‌های پیش‌روی برنامه‌ریزی‌شده — همان معیار «نوبت بعدی» پروفایل: وضعیت scheduled و شروع در آینده */
function upcomingAppointmentsOf(rows) {
  const nowMs = Date.now();
  return rows
    .filter((a) => a?.status === 'scheduled' && Date.parse(a.startAt) > nowMs)
    .sort((a, b) => (a.startAt < b.startAt ? -1 : 1));
}

function appointmentLabelOf(a) {
  const ymd = tehranYmdOfIso(a.startAt);
  const weekday = WEEKDAY_NAMES[iranianWeekdayOfYmd(ymd)] ?? '';
  return `${weekday} ${formatJalaliNumeric(ymd)} — ${fa(tehranTimeOfIso(a.startAt))}`;
}

/* ─────────────── مودال ─────────────── */

export async function openGameSendModal({ student, onSent } = {}) {
  const target = student ?? null;
  if (!target?.id) return;
  const targetLabel = studentLabelOf(target);
  const childId = encodeURIComponent(target.id);

  /* همهٔ خواندنی‌ها موازی و پیش از گشودن مودال — شکست هر فیلد مستقل ثبت می‌شود تا
     در بدنهٔ مودال errorState با «تلاش مجدد» ببیند، نه فهرست خاموشِ خالی */
  const [goalsRes, resultsRes, apptsRes] = await Promise.allSettled([
    api.get('/api/games/goals'),
    api.get(`/api/games/children/${childId}/arcade-results`),
    api.get(`/api/students/${childId}/appointments${qs({ limit: 50 })}`)
  ]);

  const fields = {
    goals: {
      path: '/api/games/goals',
      data: goalsRes.status === 'fulfilled' ? (goalsRes.value?.data ?? []) : [],
      error: goalsRes.status === 'fulfilled' ? null : goalsRes.reason
    },
    results: {
      path: `/api/games/children/${childId}/arcade-results`,
      data: resultsRes.status === 'fulfilled' ? (resultsRes.value?.data ?? []) : [],
      error: resultsRes.status === 'fulfilled' ? null : resultsRes.reason
    },
    appts: {
      path: `/api/students/${childId}/appointments${qs({ limit: 50 })}`,
      data: apptsRes.status === 'fulfilled' ? (apptsRes.value?.data ?? []) : [],
      error: apptsRes.status === 'fulfilled' ? null : apptsRes.reason
    }
  };

  async function refetchField(key) {
    const f = fields[key];
    try {
      const res = await api.get(f.path);
      f.data = res?.data ?? [];
      f.error = null;
    } catch (err) {
      f.error = err;
      toastError(err);
    }
    drawBody();
  }

  /* خط وضعیت پنهان با aria-live — گذر میان دو گام و انتخاب بازی را اعلام می‌کند */
  const live = el('p', { class: 'sr-only', role: 'status', 'aria-live': 'polite' });
  let announcedStep = 1;
  live.textContent = 'گام ۱ — انتخاب بازی';
  function announceStep(n) {
    if (announcedStep === n) return;
    announcedStep = n;
    live.textContent = n === 1 ? 'گام ۱ — انتخاب بازی' : 'گام ۲ — اتصال به هدف و پیوند جلسه';
  }

  const bodyBox = el('div', { style: { display: 'flex', flexDirection: 'column', gap: 'var(--sp-3)' } });
  const manualZone = el('div', {});
  let cards = [];
  let picked = ARCADE_GAMES[0]?.slug ?? null;
  let goalSel = null;
  let apptSel = null;
  const note = el('textarea', {
    class: 'textarea',
    rows: 2,
    maxlength: 500,
    id: 'gs-note',
    'aria-label': 'یادداشت برای خانواده (اختیاری)',
    placeholder: 'یادداشت برای خانواده (اختیاری — مثل «روزی ۱۰ دقیقه») …'
  });

  function buildCards() {
    /* تازه‌ترین نتیجهٔ هر بازی — ردیف‌های سرور نزولیِ created_atاند؛ نخستین ردیف هر اسلاگ همان تازه‌ترین است */
    const lastRowBySlug = new Map();
    for (const row of Array.isArray(fields.results.data) ? fields.results.data : []) {
      if (typeof row?.game_slug === 'string' && !lastRowBySlug.has(row.game_slug)) lastRowBySlug.set(row.game_slug, row);
    }
    if (!ARCADE_GAMES.some((g) => g.slug === picked)) picked = ARCADE_GAMES[0]?.slug ?? null;

    const group = el('div', { class: 'path-choice', role: 'radiogroup', 'aria-label': 'انتخاب بازی' });
    cards = [];

    function paint() {
      for (const c of cards) {
        const on = c.dataset.slug === picked;
        c.setAttribute('aria-checked', String(on));
        c.tabIndex = on ? 0 : -1;
      }
    }

    function selectGame(slug, { moveFocus = false } = {}) {
      if (picked !== slug) {
        picked = slug;
        paint();
        live.textContent = `بازی «${gameTitleOf(slug)}» انتخاب شد`;
      }
      if (moveFocus) cards.find((c) => c.dataset.slug === slug)?.focus();
    }

    function onRadioKey(e, slug) {
      const idx = cards.findIndex((c) => c.dataset.slug === slug);
      let next = null;
      /* RTL: چپ = گام بعد (خوانش راست‌به‌چپ)، راست = گام پیش؛ بالا/پایین همیشه حرکت عمودی */
      if (e.key === 'ArrowDown' || e.key === 'ArrowLeft') next = (idx + 1) % cards.length;
      else if (e.key === 'ArrowUp' || e.key === 'ArrowRight') next = (idx - 1 + cards.length) % cards.length;
      else if (e.key === 'Home') next = 0;
      else if (e.key === 'End') next = cards.length - 1;
      else return;
      e.preventDefault();
      const targetCard = cards[next];
      if (targetCard) selectGame(targetCard.dataset.slug, { moveFocus: true });
    }

    for (const g of ARCADE_GAMES) {
      const row = lastRowBySlug.get(g.slug) ?? null;
      const resultLine = row ? describeGameResult(row, g.titleFa) : NO_RESULT_LINE;
      const minutes = g.minutes ? `${fa(g.minutes.min)} تا ${fa(g.minutes.max)} دقیقه` : null;
      cards.push(el('button', {
        class: 'path-choice__opt',
        type: 'button',
        role: 'radio',
        'aria-checked': 'false',
        tabIndex: -1,
        dataset: { slug: g.slug },
        onclick: () => selectGame(g.slug),
        onkeydown: (e) => onRadioKey(e, g.slug)
      },
        el('span', { class: 'path-choice__radio', 'aria-hidden': 'true' }),
        el('span', { class: 'path-choice__text' },
          el('span', { class: 'path-choice__label' }, g.titleFa, minutes ? el('span', { class: 'cell-sub' }, ` — ${minutes}`) : null),
          el('span', { class: 'path-choice__hint' }, g.desc ?? ''),
          el('span', { class: 'cell-sub' }, resultLine)
        )
      ));
    }
    group.replaceChildren(...cards);
    paint();
    return group;
  }

  function goalSelectOf() {
    const sel = el('select', { class: 'select', id: 'gs-goal' },
      el('option', { value: '' }, '— بدون هدف —'),
      goalOptionGroups(fields.goals.data).map((grp) =>
        el('optgroup', { label: grp.groupTitle },
          grp.options.map((o) => el('option', { value: String(o.id) }, o.label))))
    );
    goalSel = sel;
    return sel;
  }

  function apptSelectOf() {
    const upcoming = upcomingAppointmentsOf(Array.isArray(fields.appts.data) ? fields.appts.data : []);
    const sel = el('select', { class: 'select', id: 'gs-appt' },
      el('option', { value: '' }, '— بدون پیوند —'),
      upcoming.map((a) => el('option', { value: String(a.appointmentId ?? a.id ?? '') }, appointmentLabelOf(a)))
    );
    apptSel = sel;
    return { sel, count: upcoming.length };
  }

  function stepNode(title, kids, stepNo) {
    return el('div', {
      class: 'field',
      style: { display: 'flex', flexDirection: 'column', gap: 'var(--sp-2)', marginTop: 'var(--sp-2)' },
      onfocusin: () => announceStep(stepNo)
    },
      el('div', { class: 'field__label' }, title),
      ...kids
    );
  }

  function drawBody() {
    const listWrap = el('div', { style: { maxHeight: '320px', overflowY: 'auto', paddingInlineEnd: 'var(--sp-1)' } }, buildCards());
    const resultsPart = fields.results.error
      ? errorState(fields.results.error, () => refetchField('results'))
      : null;
    const goalsPart = fields.goals.error
      ? errorState(fields.goals.error, () => refetchField('goals'))
      : goalSelectOf();
    const { sel: apptSelNode, count: apptCount } = apptSelectOf();
    const apptsPart = fields.appts.error
      ? errorState(fields.appts.error, () => refetchField('appts'))
      : [apptSelNode, apptCount === 0 ? el('div', { class: 'cell-sub' }, 'جلسهٔ برنامه‌ریزی‌شده‌ای پیش‌رو نیست — پیوند جلسه اختیاری است.') : null];

    bodyBox.replaceChildren(
      live,
      stepNode('۱. انتخاب بازی', [listWrap, resultsPart], 1),
      stepNode('۲. اتصال به هدف', [
        el('div', { class: 'field' },
          el('label', { class: 'field__label', for: 'gs-goal' }, 'اتصال به هدف (اختیاری)'),
          goalsPart
        ),
        el('div', { class: 'field' },
          el('label', { class: 'field__label', for: 'gs-appt' }, 'پیوند با جلسه (اختیاری)'),
          /* append آرایه/المان هر دو را می‌پذیرد — بدون spread تا شاخهٔ خطا (المان تنها) نترکد */
          apptsPart
        ),
        el('div', { class: 'field' }, note)
      ], 2),
      manualZone
    );
  }

  const submitBtn = el('button', { class: 'btn btn--primary', type: 'button' }, icon('send', 16), 'ارسال با بله');

  function showManualLink(info, createdData) {
    /* نشست همین حالا ثبت شده — ثبت دوباره لینک تکراری می‌سازد؛ دکمهٔ بسته می‌ماند */
    submitBtn.disabled = true;
    const url = String(info?.url ?? '').trim();
    const lines = gameSendMessageLines({
      studentName: targetLabel,
      gameTitle: gameTitleOf(picked),
      url: url || null,
      expiresAtIso: info?.expires_at ?? createdData?.expires_at ?? null,
      note: note.value.trim() || null
    });
    const urlInput = el('input', {
      class: 'input',
      dir: 'ltr',
      readonly: true,
      value: url,
      'aria-label': 'لینک بازی برای خانواده',
      style: { flex: '1', minWidth: '0', fontSize: 'var(--fs-sm)', fontFamily: 'monospace' },
      onclick: (e) => e.target.select()
    });
    const box = el('div', { class: 'token-box', style: { marginTop: 'var(--sp-2)' } },
      el('span', { style: { display: 'block', marginBottom: 'var(--sp-2)', fontSize: 'var(--fs-sm)', color: 'var(--text-2)' } },
        'لینک بازی (دستی برای خانواده بفرستید):'),
      url
        ? el('div', { style: { display: 'flex', gap: '6px', alignItems: 'stretch' } },
            urlInput,
            el('button', {
              class: 'btn btn--soft btn--sm',
              type: 'button',
              style: { whiteSpace: 'nowrap' },
              onclick: () => copyText(url, 'لینک کپی شد — برای خانواده بفرستید', 'کپی نشد — لینک را دستی انتخاب کنید')
            }, icon('copy', 14), 'کپی'))
        : el('div', { class: 'cell-sub' }, 'لینکی از سرور دریافت نشد — نشست در پرونده ثبت شد.'),
      el('div', { class: 'cell-sub', style: { marginTop: 'var(--sp-2)', whiteSpace: 'pre-line' } }, lines.join('\n')),
      el('button', {
        class: 'btn btn--ghost btn--sm',
        type: 'button',
        style: { marginTop: 'var(--sp-2)' },
        onclick: () => copyText(lines.join('\n'), 'پیام کپی شد — در بله بفرستید', 'کپی نشد — متن را دستی انتخاب کنید')
      }, icon('copy', 14), 'کپی پیام')
    );
    manualZone.replaceChildren(box);
  }

  submitBtn.addEventListener('click', async () => {
    if (submitBtn.disabled) return;
    if (!picked) {
      toast('یک بازی انتخاب کنید', 'warning');
      return;
    }
    submitBtn.disabled = true;
    let created = null;
    try {
      const payload = gameSendPayload(target.id, picked, {
        goalId: goalSel?.value || undefined,
        appointmentId: apptSel?.value || undefined
      });
      created = await api.post('/api/games/session-links', payload);
      const sessionId = created?.data?.session_id ?? created?.data?.id;
      if (!sessionId) throw new Error('نشست بازی ساخته نشد — پاسخ سرور ناقص بود');
      /* یادداشت فقط در پاس ارسال می‌رود؛ یادداشتِ خالی یعنی بدنهٔ {} — عین الگوی ارسال تمرین */
      const sendRes = await api.post(
        `/api/games/session-links/${encodeURIComponent(sessionId)}/send`,
        { note: note.value.trim() || undefined }
      );
      const info = sendRes?.data ?? {};
      if (info.sent) {
        toast('لینک بازی برای خانواده ارسال شد', 'success');
        onSent?.(created?.data, info);
        closeModal?.();
      } else {
        showManualLink(info, created?.data);
        toast('ثبت شد ولی بات متصل نیست — لینک را دستی بفرستید', 'warning');
      }
    } catch (err) {
      toastError(err);
      submitBtn.disabled = false;
    }
  });

  let closeModal = null;

  drawBody();
  const modal = openModal({
    title: `ارسال بازی برای خانواده — ${targetLabel}`,
    body: bodyBox,
    actions: [
      (c) => el('button', { class: 'btn btn--ghost', type: 'button', onclick: c }, 'انصراف'),
      () => submitBtn
    ]
  });
  closeModal = modal.close;

  /* فوکوس روی کارت انتخاب‌شده/نخستین رادیو — پس از فوکوس خودکار openModal (۶۰ms) جای آن را می‌گیرد */
  setTimeout(() => {
    (cards.find((c) => c.dataset.slug === picked) ?? cards[0])?.focus();
  }, 90);
}
