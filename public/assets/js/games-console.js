import { api } from './api.js';
import { fa, formatJalaliDateTime, tehranTodayYmd } from './format.js';
import {
  el, icon, toast, toastError, lockBtn, openModal, confirmModal, formModal,
  dataTable, skeletonState, errorState, kpi, rowMenu
} from './ui.js';
/* آمار توصیفی تمرین‌های مستقل — ماژول خالص هم‌الگو با arcade-lines.js (قابل آزمون در Node) */
import {
  arcadeSlugNameFa, arcadePerSlugSummary, arcadeTrendOf, arcadeTrendFa, arcadeTrendDirOf,
  arcadeTrendMetricLabelFa, arcadeBaselineFa, arcadeRowTimeGateFa, arcadeRowContextFa,
  ARCADE_DOMAIN_TITLES
} from './arcade-report.js';
import qrcode from 'qrcode-generator';

const RX_STATUS = {
  active: { label: 'فعال', cls: 'badge--success' },
  paused: { label: 'متوقف موقت', cls: 'badge--warning' },
  stopped: { label: 'متوقف', cls: 'badge--error' },
  completed: { label: 'تمام‌شده', cls: 'badge--neutral' }
};
const MISSION_STATUS = {
  pending: { label: 'در انتظار', cls: 'badge--warning' },
  in_progress: { label: 'در حال اجرا', cls: 'badge--accent' },
  done: { label: 'انجام شد', cls: 'badge--success' },
  expired: { label: 'منقضی', cls: 'badge--neutral' }
};
const VALIDITY = {
  valid: { label: 'معتبر', cls: 'badge--success' },
  partial: { label: 'ناقص', cls: 'badge--warning' },
  invalid: { label: 'نامعتبر', cls: 'badge--error' }
};
const QUALITY = {
  explainable: { label: 'قابل اتکا', cls: 'badge--success' },
  needs_caution: { label: 'نیازمند احتیاط', cls: 'badge--warning' },
  incomplete_or_invalid: { label: 'ناقص/نامعتبر', cls: 'badge--error' }
};
const PURPOSE_LABEL = { training: 'تمرین', assessment: 'ارزیابی' };
/* موج ممیزی UI — رنگ سنجه‌ها توکن تم است (روشن/تاریک هر دو خوانا)؛ مثل کلاس‌های chart__seg--* در views.css */
const CHART_COLORS = {
  correct_go_pct: 'var(--success)',
  correct_nogo_pct: 'var(--primary)',
  commission_pct: 'var(--warning)',
  omission_pct: 'var(--error)'
};

/* نشت شنودهٔ document — فقط یک شنودهٔ سراسری ثبت می‌شود؛ فیلدهای زنده در Set نگه داشته می‌شوند و
   فیلدهایی که ریشه‌شان از DOM جدا شده در همان تیک پاک‌سازی می‌شوند تا حافظه نریزد. */
const childSearchLive = new Set();
let childSearchDocBound = false;
function registerChildSearchDismiss(wrap, hide) {
  if (!childSearchDocBound) {
    childSearchDocBound = true;
    document.addEventListener('click', (e) => {
      const target = e.target instanceof Node ? e.target : null;
      for (const f of [...childSearchLive]) {
        if (!f.wrap.isConnected) { childSearchLive.delete(f); continue; }
        if (!target || !f.wrap.contains(target)) f.hide();
      }
    });
  }
  childSearchLive.add({ wrap, hide });
}

function badge(label, cls) {
  return el('span', { class: `badge ${cls ?? 'badge--neutral'}` }, label);
}

export function childSearchField({ onPick, placeholder = 'نام دانش‌آموز یا کد ملی…', ariaLabel = 'جستجوی دانش‌آموز', inline = false }) {
  const input = el('input', { class: 'input', type: 'search', placeholder, 'aria-label': ariaLabel, autocomplete: 'off' });
  const results = el('div', {
    style: inline
      ? { display: 'none', marginTop: '6px', overflow: 'hidden', borderRadius: '12px' }
      : { position: 'absolute', zIndex: 'var(--z-dropdown)', top: '100%', right: '0', left: '0', display: 'none', overflow: 'hidden', borderRadius: '12px' },
    class: 'card'
  });
  const wrap = inline
    ? el('div', { style: { width: '100%' } }, input, results)
    : el('div', { style: { position: 'relative', minWidth: '220px', flex: '1', maxWidth: '340px' } }, input, results);
  let timer = null;
  let seq = 0;
  async function search(q) {
    const ticket = ++seq;
    results.style.display = 'block';
    results.replaceChildren(el('p', { class: 'cell-sub', style: { padding: '10px 12px' } }, 'در حال جستجو…'));
    try {
      const res = await api.get(`/api/students?query=${encodeURIComponent(q)}&page=1&pageSize=8`);
      if (ticket !== seq) return;
      const items = res.data?.items ?? res.data ?? [];
      if (!items.length) {
        results.replaceChildren(el('p', { class: 'cell-sub', style: { padding: '10px 12px' } }, 'دانش‌آموزی با این نام یا کد ملی پیدا نشد.'));
        return;
      }
      results.replaceChildren(...items.map((s) => {
        const name = [s.firstName, s.lastName].filter(Boolean).join(' ') || '—';
        return el('button', {
          class: 'search-row',
          type: 'button',
          onclick: () => {
            results.style.display = 'none';
            input.value = name;
            onPick(s);
          }
        }, name);
      }));
    } catch (err) {
      if (ticket === seq) results.replaceChildren(el('p', { class: 'cell-sub', style: { padding: '10px 12px' } }, err.message ?? 'خطا در جستجو'));
    }
  }
  input.addEventListener('input', () => {
    clearTimeout(timer);
    const q = input.value.trim();
    if (q.length < 2) { results.style.display = 'none'; return; }
    timer = setTimeout(() => search(q), 300);
  });
  input.addEventListener('keydown', (e) => { if (e.key === 'Escape') results.style.display = 'none'; });
  registerChildSearchDismiss(wrap, () => { results.style.display = 'none'; });
  return { root: wrap, input };
}

function doseSummary(dose) {
  if (!dose) return 'پیش‌فرض بسته';
  const parts = [];
  if (dose.days_per_week) parts.push(`${fa(dose.days_per_week)} روز/هفته`);
  if (dose.minutes) parts.push(`${fa(dose.minutes)} دقیقه`);
  if (dose.max_missions_per_day) parts.push(`سقف ${fa(dose.max_missions_per_day)}/روز`);
  return parts.join('؛ ');
}

export async function missionsModal(rx, { childName = '', onChanged } = {}) {
  const bodyEl = el('div', {});
  openModal({
    title: 'مأموریت‌ها',
    wide: true,
    body: bodyEl,
    actions: [
      (close) => el('button', { class: 'btn btn--ghost', type: 'button', onclick: close }, 'بستن')
    ]
  });
  bodyEl.replaceChildren(skeletonState('table', 4));

  async function refresh() {
    let missions;
    try {
      missions = (await api.get(`/api/games/missions?prescription_id=${encodeURIComponent(rx.id)}`)).data ?? [];
    } catch (err) {
      bodyEl.replaceChildren(errorState(err, refresh));
      return;
    }
    bodyEl.replaceChildren(renderMissionsBody(rx, missions, { childName, onChanged: refresh }));
    onChanged?.();
  }
  await refresh();
}

function renderMissionsBody(rx, missions, { childName, onChanged }) {
  const head = el('div', { style: { display: 'flex', gap: '10px', flexWrap: 'wrap', alignItems: 'center', marginBottom: '10px' } },
    childName ? el('b', {}, childName) : null,
    el('span', { class: 'badge badge--neutral' }, `${rx.packageId}؛ نسخه ${fa(rx.packageVersion)}`),
    rx.goalId ? el('span', { class: 'cell-sub' }, `هدف: ${rx.goalTitleFa ?? rx.goalId}`) : null,
    el('span', { class: 'cell-sub' }, doseSummary(rx.doseOverride)),
    el('span', { style: { flex: '1' } }),
    rx.status === 'active'
      ? el('button', {
          class: 'btn btn--primary btn--sm', type: 'button',
          onclick: (e) => lockBtn(e.currentTarget, () => openMissionForm(rx, onChanged))
        }, icon('plus', 14), 'مأموریت تازه')
      : badge('ارسال فعال نیست — مأموریت تازه نمی‌گیرد', 'badge--warning')
  );
  const table = dataTable({
    columns: [
      { label: 'مأموریت', render: (m) => el('b', {}, m.title ?? m.missionRef) },
      { label: 'تاریخ', render: (m) => fa(m.scheduledFor) },
      { label: 'وضعیت', render: (m) => {
          const st = MISSION_STATUS[m.status] ?? { label: m.status, cls: 'badge--neutral' };
          return badge(st.label, st.cls);
        } },
      { label: 'لینک زنده', render: (m) => {
          if (!m.link) return el('span', { class: 'cell-sub' }, '—');
          return el('span', { style: { display: 'inline-flex', gap: '6px', alignItems: 'center' } },
            icon('link', 13),
            el('span', { class: 'cell-sub' }, `تا ${formatJalaliDateTime(m.link.expiresAt)}`),
            el('button', {
              class: 'btn btn--ghost btn--sm', type: 'button', title: 'ابطال لینک زنده',
              'aria-label': 'ابطال لینک',
              onclick: (e) => lockBtn(e.currentTarget, async () => {
                const ok = await confirmModal({
                  title: 'ابطال لینک',
                  message: 'لینک زنده این مأموریت بی‌اثر می‌شود؛ اگر والد هنوز تمرین را باز نکرده، باید لینک تازه صادر کنید.',
                  confirmLabel: 'ابطال', danger: true
                });
                if (!ok) return;
                try {
                  await api.post(`/api/games/links/${encodeURIComponent(m.link.jti)}/revoke`, {});
                  toast('لینک باطل شد.', 'success');
                  onChanged?.();
                } catch (err) { toastError(err); }
              })
            }, icon('x', 13))
          );
        } },
      { label: '', render: (m) => {
          if (m.status !== 'pending') return el('span', { class: 'cell-sub' }, '—');
          return el('button', {
            class: 'btn btn--soft btn--sm', type: 'button',
            onclick: (e) => lockBtn(e.currentTarget, () => openLinkIssue(m, onChanged))
          }, icon('link', 13), 'صدور لینک');
        } }
    ],
    rows: missions,
    empty: { iconName: 'gamepad', title: 'هنوز مأموریتی زمان‌بندی نشده', hint: 'با «مأموریت تازه» روزِ اول را تعیین کنید و لینک کودک را صادر کنید.' }
  });
  return el('div', {}, head, table);
}

function openMissionForm(rx, onChanged) {
  (async () => {
    let pkg;
    try {
      const pkgs = (await api.get('/api/games/packages')).data ?? [];
      pkg = pkgs.find((p) => p.id === rx.packageId && p.version === rx.packageVersion);
    } catch (err) {
      toastError(err);
      return;
    }
    const missions = pkg?.body?.missions ?? [];
    if (!missions.length) { toast('بسته این ارسال مأموریتی ندارد.', 'warning'); return; }
    formModal({
      title: 'مأموریت تازه',
      submitLabel: 'زمان‌بندی',
      fields: [
        {
          name: 'mission_ref', label: 'مأموریت', type: 'select', required: true, placeholder: 'انتخاب کنید',
          options: missions.map((m) => ({ value: m.id, label: `${m.title ?? m.id} (${fa(m.items?.length ?? 0)} آزمون)` }))
        },
        {
          name: 'scheduled_for', label: 'تاریخ اجرا', type: 'jalali-date', required: true, value: tehranTodayYmd(),
          hint: 'لینک کودک تا پایان همین روز و حداکثر ۱۲ ساعت اعتبار دارد.'
        }
      ],
      onSubmit: async (values) => {
        if (!/^\d{4}-\d{2}-\d{2}$/.test(values.scheduled_for)) throw new Error('تاریخ نامعتبر است.');
        await api.post('/api/games/missions', {
          prescription_id: rx.id, mission_ref: values.mission_ref, scheduled_for: values.scheduled_for
        });
        toast('مأموریت زمان‌بندی شد — اکنون لینک کودک را صادر کنید.', 'success');
        onChanged?.();
      }
    });
  })();
}

async function openLinkIssue(mission, onChanged) {
  let out;
  try {
    out = (await api.post(`/api/games/missions/${encodeURIComponent(mission.id)}/link`, {})).data;
  } catch (err) {
    toastError(err);
    return;
  }
  const urlInput = el('input', {
    class: 'input', type: 'text', value: out.url, readonly: true, dir: 'ltr',
    style: { fontFamily: 'monospace', fontSize: '12px', width: '100%' }, 'aria-label': 'نشانی لینک کودک',
    onclick: (e) => e.currentTarget.select()
  });
  const qrBox = el('div', {
    style: { display: 'flex', justifyContent: 'center', padding: '10px', background: '#fff', borderRadius: '10px', border: '1px solid var(--surface-3)' },
    'aria-hidden': 'true'
  });
  try {
    const qr = qrcode(0, 'M');
    qr.addData(out.url);
    qr.make();
    const svgText = qr.createSvgTag({ cellSize: 4, margin: 2, scalable: true });
    const doc = new DOMParser().parseFromString(svgText, 'image/svg+xml');
    const svgEl = doc.documentElement;
    svgEl.setAttribute('width', '168');
    svgEl.setAttribute('height', '168');
    qrBox.replaceChildren(svgEl);
  } catch {}

  const copyBtn = el('button', { class: 'btn btn--soft btn--sm', type: 'button' }, icon('copy', 14), 'کپی نشانی');
  copyBtn.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(out.url);
      toast('نشانی کپی شد.', 'success');
    } catch {
      urlInput.select();
      document.execCommand('copy');
      toast('نشانی کپی شد.', 'success');
    }
  });

  openModal({
    title: `لینک کودک — ${mission.title ?? mission.missionRef}`,
    body: el('div', { style: { display: 'grid', gap: '12px' } },
      qrBox,
      urlInput,
      el('div', { style: { display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center' } },
        copyBtn,
        el('span', { class: 'cell-sub' }, `اعتبار تا ${formatJalaliDateTime(out.expiresAt)}`)
      ),
      el('p', { class: 'hint-text' },
        'این نشانی را فقط با والد/کودک همان جلسه در میان بگذارید؛ پس از انقضا یا ابطال بی‌اثر می‌شود و هیچ نسخه ذخیره‌شده‌ای از خودِ نشانی نگه داشته نمی‌شود.')
    ),
    actions: [
      (close) => {
        const btn = el('button', { class: 'btn btn--ghost', type: 'button', style: { color: 'var(--danger)' } }, 'ابطال لینک');
        btn.addEventListener('click', async () => {
          const ok = await confirmModal({
            title: 'ابطال لینک',
            message: 'لینک بی‌اثر می‌شود؛ در صورت نیاز لینک تازه صادر کنید.',
            confirmLabel: 'ابطال', danger: true
          });
          if (!ok) return;
          try {
            await api.post(`/api/games/links/${encodeURIComponent(out.jti)}/revoke`, {});
            toast('لینک باطل شد.', 'success');
            close();
            onChanged?.();
          } catch (err) { toastError(err); }
        });
        return btn;
      },
      (close) => el('button', { class: 'btn btn--primary', type: 'button', onclick: close }, 'پایان')
    ]
  });
  onChanged?.();
}

export function renderRxPanel(container, { childId = null, childName = '', embedded = false } = {}) {
  const state = { childId, childName, status: '' };
  let listWrap;
  const statusSel = el('select', { class: 'select', 'aria-label': 'فیلتر وضعیت' },
    el('option', { value: '' }, 'همه وضعیت‌ها'),
    ...Object.entries(RX_STATUS).map(([k, v]) => el('option', { value: k }, v.label))
  );
  statusSel.addEventListener('change', () => { state.status = statusSel.value; refresh(); });

  const childArea = embedded
    ? el('span', { class: 'badge badge--accent' }, `دانش‌آموز: ${childName || '—'}`)
    : (() => {
        const picker = childSearchField({
          onPick: (s) => {
            state.childId = s.id;
            state.childName = [s.firstName, s.lastName].filter(Boolean).join(' ');
          },
          placeholder: 'فیلتر دانش‌آموز — نام یا کد ملی…',
          ariaLabel: 'فیلتر دانش‌آموز'
        });
        picker.input.addEventListener('change', () => { if (!picker.input.value.trim()) { state.childId = null; state.childName = ''; refresh(); } });
        const clearBtn = el('button', {
          class: 'btn btn--ghost', type: 'button', title: 'همه دانش‌آموزان', 'aria-label': 'حذف فیلتر دانش‌آموز',
          onclick: () => {
            state.childId = null; state.childName = '';
            picker.input.value = '';
            refresh();
          }
        }, icon('x', 13));
        /* موج ۱.۲۷.۱۵۸ — استایل inline سه‌خاصیتی این ردیف به کلاس gmk-toolbar__search--rx منتقل شد (views.css) */
        return el('div', { class: 'gmk-toolbar__search gmk-toolbar__search--rx' }, picker.root, clearBtn);
      })();

  const kpiActive = kpi('ارسال فعال', null, 'در جریان تمرین', 'success');
  const kpiLive = kpi('مأموریت در جریان', null, 'لینک زنده صادرشده', 'accent');
  const kpiFollow = kpi('نیازمند پیگیری', null, 'میز پیگیری تبعیت', 'warning');
  const setKpi = (node, v) => {
    const val = node.querySelector('.kpi__value');
    if (val) val.textContent = fa(v);
  };
  const summary = el('div', { class: 'kpi-grid gmk-rxsummary', 'data-rx-summary': '' }, kpiActive, kpiLive, kpiFollow);

  const toolbar = el('div', { class: 'gmk-toolbar' },
    childArea,
    el('div', { class: 'gmk-toolbar__filters' }, statusSel));
  listWrap = el('div', {});
  const followupsWrap = el('div', { style: { marginBottom: '14px' } });
  container.replaceChildren(summary, toolbar, followupsWrap, listWrap);
  refresh();

  async function refresh() {
    listWrap.replaceChildren(skeletonState('table', 4));
    const params = new URLSearchParams();
    if (state.childId) params.set('child_id', state.childId);
    if (state.status) params.set('status', state.status);
    params.set('limit', '50');
    let rows;
    try {
      rows = (await api.get(`/api/games/prescriptions?${params.toString()}`)).data ?? [];
    } catch (err) {
      listWrap.replaceChildren(errorState(err, refresh));
      loadFollowups();
      return;
    }
    listWrap.replaceChildren(renderRxTable(rows, { onOpenMissions: (rx) => missionsModal(rx, { childName: rx.childName ?? '', onChanged: refresh }), onChanged: refresh }));
    setKpi(kpiActive, rows.filter((r) => r.status === 'active').length);
    setKpi(kpiLive, rows.reduce((acc, r) => acc + (r.missionLive ?? 0), 0));
    if (!state.childId) loadFollowups();
    else followupsWrap.replaceChildren();
  }

  async function loadFollowups() {
    let rows;
    try {
      rows = (await api.get('/api/games/followups')).data ?? [];
    } catch {
      followupsWrap.replaceChildren();
      return;
    }
    followupsWrap.replaceChildren(rows.length > 0 ? renderFollowupsCard(rows) : document.createTextNode(''));
    setKpi(kpiFollow, rows.length);
  }
}

const FOLLOWUP_REASON = {
  never_scheduled: { text: () => 'مأموریتی برنامه‌ریزی نشده', cls: 'badge--warning' },
  stalled: { text: (r) => `${fa(r.idleDays ?? 0)} روز بدون جلسه`, cls: 'badge--error' },
  pending_overdue: { text: (r) => `${fa(r.pendingOverdue)} مأموریتِ تاریخ‌گذشته`, cls: 'badge--warning' },
  today_unlinked: { text: (r) => `${fa(r.todayUnlinked)} مأموریتِ امروز بی‌لینک`, cls: 'badge--accent' }
};

function renderFollowupsCard(rows) {
  const items = rows.map((r) => {
    const open = el('button', {
      class: 'btn btn--ghost btn--sm', type: 'button',
      onclick: (e) => lockBtn(e.currentTarget, () => missionsModal(
        {
          id: r.prescriptionId, childName: r.childName ?? '', packageTitleFa: r.packageTitleFa,
          packageId: r.packageId ?? '', packageVersion: r.packageVersion ?? '',
          goalId: r.goalId ?? null, goalTitleFa: r.goalTitleFa,
          status: r.status, doseOverride: null
        },
        { childName: r.childName ?? '' }
      ))
    }, icon('gamepad', 14), 'مأموریت‌ها و لینک');
    return el('div', { class: 'gmk-followup__row' },
      el('span', { class: 'gmk-followup__name' }, r.childName ?? '—'),
      el('span', { class: 'cell-sub' }, r.packageTitleFa ?? ''),
      el('span', { class: 'gmk-fact' }, `${fa(r.missionDone)}/${fa(r.missionTotal)} مأموریت`),
      el('span', { style: { display: 'flex', gap: '4px', flexWrap: 'wrap' } },
        ...r.reasons.map((code) => {
          const def = FOLLOWUP_REASON[code] ?? null;
          return def ? badge(def.text(r), def.cls) : null;
        }).filter(Boolean)),
      el('span', { class: 'gmk-followup__spacer' }),
      open
    );
  });
  return el('div', { class: 'card', style: { borderInlineStart: '3px solid var(--warning)' } },
    el('div', { class: 'card__body' },
      el('div', { style: { display: 'flex', gap: '8px', alignItems: 'center', marginBottom: '4px' } },
        icon('bell', 15),
        el('b', {}, 'نیازمند پیگیری'),
        badge(fa(rows.length), 'badge--warning')),
      el('p', { class: 'hint-text', style: { marginBottom: '8px' } },
        'ارسال‌های فعال که به توجه امروز نیاز دارند — فقط توصیف رفتار داده؛ تفسیر با درمانگر است.'),
      ...items
    )
  );
}

function renderRxTable(rows, { onOpenMissions, onChanged }) {
  return dataTable({
    columns: [
      { label: 'دانش‌آموز', render: (r) => el('b', {}, r.childName ?? '—') },
      { label: 'بسته', render: (r) => el('span', {}, `${r.packageTitleFa ?? r.packageId} `, el('span', { class: 'cell-sub' }, `نسخه ${fa(r.packageVersion)}`)) },
      { label: 'هدف', render: (r) => r.goalTitleFa ?? r.goalId ?? '—' },
      { label: 'دوز', render: (r) => el('span', { class: 'cell-sub' }, doseSummary(r.doseOverride)) },
      { label: 'مأموریت‌ها', render: (r) => el('span', { style: { whiteSpace: 'nowrap' } },
          el('b', {}, `${fa(r.missionDone)}/${fa(r.missionTotal)}`),
          r.missionLive > 0 ? el('span', { class: 'badge badge--accent', style: { marginInlineStart: 'var(--sp-1)' } }, `${fa(r.missionLive)} در جریان`) : null) },
      { label: 'وضعیت', render: (r) => {
          const st = RX_STATUS[r.status] ?? { label: r.status, cls: 'badge--neutral' };
          return badge(st.label, st.cls);
        } },
      { label: 'ثبت', render: (r) => el('span', { class: 'cell-sub' }, r.createdAt ? formatJalaliDateTime(r.createdAt) : '—') },
      { label: '', render: (r) => {
          const items = [
            { label: 'مأموریت‌ها و لینک', icon: 'gamepad', onclick: () => onOpenMissions(r) },
            r.status === 'active' || r.status === 'paused'
              ? { label: r.status === 'active' ? 'توقف موقت' : 'ادامه', icon: r.status === 'active' ? 'pause' : 'check', onclick: () => changeStatus(r, r.status === 'active' ? 'pause' : 'resume', onChanged) }
              : null,
            r.status === 'active' || r.status === 'paused'
              ? { label: 'اتمام ارسال', icon: 'check', onclick: () => changeStatus(r, 'complete', onChanged) }
              : null,
            r.status === 'active'
              ? { sep: true }
              : null,
            r.status === 'active'
              ? { label: 'توقف قطعی', icon: 'x', danger: true, onclick: () => changeStatus(r, 'stop', onChanged) }
              : null
          ].filter(Boolean);
          return rowMenu({ items });
        } }
    ],
    rows,
    empty: {
      iconName: 'gamepad',
      title: 'هنوز ارسالی ثبت نشده',
      hint: 'سابقه ارسال‌های درمانی همین‌جا می‌آید — ارسال تازه از حالت جلسه ماژول بازی‌های تعاملی انجام می‌شود.'
    }
  });
}

async function changeStatus(rx, action, onChanged) {
  const labels = { pause: 'توقف موقت', resume: 'ادامه', stop: 'توقف قطعی', complete: 'اتمام' };
  const ok = await confirmModal({
    title: `${labels[action]} ارسال`,
    message: `وضعیت ارسال «${rx.childName ?? rx.childId}» به «${labels[action]}» تغییر می‌کند.`,
    confirmLabel: labels[action],
    danger: action === 'stop'
  });
  if (!ok) return;
  try {
    await api.post(`/api/games/prescriptions/${encodeURIComponent(rx.id)}/status`, { action });
    toast(`ارسال ${labels[action]} شد.`, 'success');
    onChanged?.();
  } catch (err) { toastError(err); }
}

function lineChart(seriesList, { height = 190, yMax = null, unit = '' } = {}) {
  const W = 560;
  const H = height;
  const padL = 40, padR = 14, padT = 14, padB = 26;
  const allVals = seriesList.flatMap((s) => s.points.map((p) => p.y));
  const dataMax = allVals.length ? Math.max(...allVals) : 1;
  const top = yMax ?? Math.max(Math.ceil(dataMax / 10) * 10, 10);
  const n = Math.max(...seriesList.map((s) => s.points.length), 1);
  const xAt = (i) => padL + (n <= 1 ? (W - padL - padR) / 2 : (i * (W - padL - padR)) / (n - 1));
  const yAt = (v) => padT + (1 - v / top) * (H - padT - padB);
  const NS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  svg.setAttribute('width', '100%');
  svg.setAttribute('role', 'img');
  svg.setAttribute('dir', 'ltr');
  const gridCount = 4;
  for (let g = 0; g <= gridCount; g += 1) {
    const v = (top * g) / gridCount;
    const y = yAt(v);
    const line = document.createElementNS(NS, 'line');
    line.setAttribute('x1', padL); line.setAttribute('x2', W - padR);
    line.setAttribute('y1', y); line.setAttribute('y2', y);
    /* stroke به‌جای attribute تا var() تم روی تاریک هم درست حل شود */
    line.setAttribute('stroke-width', '1'); line.style.stroke = 'var(--line)';
    svg.appendChild(line);
    const lbl = document.createElementNS(NS, 'text');
    lbl.setAttribute('x', padL - 6); lbl.setAttribute('y', y + 4);
    lbl.setAttribute('text-anchor', 'end'); lbl.setAttribute('font-size', '10');
    lbl.style.fill = 'var(--text-3)';
    lbl.textContent = fa(Math.round(v));
    svg.appendChild(lbl);
  }
  for (const s of seriesList) {
    if (s.points.length < 1) continue;
    const pts = s.points.map((p, i) => `${xAt(p.x ?? i)},${yAt(p.y)}`).join(' ');
    if (s.points.length > 1) {
      const poly = document.createElementNS(NS, 'polyline');
      poly.setAttribute('points', pts);
      poly.setAttribute('fill', 'none');
      poly.setAttribute('stroke-width', '2');
      poly.style.stroke = s.color;
      poly.setAttribute('stroke-linejoin', 'round');
      svg.appendChild(poly);
    }
    for (let i = 0; i < s.points.length; i += 1) {
      const c = document.createElementNS(NS, 'circle');
      c.setAttribute('cx', xAt(s.points[i].x ?? i)); c.setAttribute('cy', yAt(s.points[i].y));
      c.setAttribute('r', '3.2'); c.style.fill = s.color;
      const t = document.createElementNS(NS, 'title');
      t.textContent = `${s.label}: ${fa(s.points[i].y)}${unit ? ' ' + unit : ''}`;
      c.appendChild(t);
      svg.appendChild(c);
    }
  }
  const xStep = Math.max(1, Math.ceil(n / 8));
  for (let i = 0; i < n; i += xStep) {
    const lbl = document.createElementNS(NS, 'text');
    lbl.setAttribute('x', xAt(i)); lbl.setAttribute('y', H - 8);
    lbl.setAttribute('text-anchor', 'middle'); lbl.setAttribute('font-size', '10');
    lbl.style.fill = 'var(--text-3)';
    lbl.textContent = fa(i + 1);
    svg.appendChild(lbl);
  }
  const legend = el('div', { style: { display: 'flex', gap: '12px', flexWrap: 'wrap', marginTop: '6px' } },
    seriesList.map((s) => el('span', { style: { display: 'inline-flex', alignItems: 'center', gap: '5px', fontSize: '12px' } },
      el('span', { style: { width: '10px', height: '10px', borderRadius: '3px', background: s.color, display: 'inline-block' } }),
      s.label)));
  return el('div', { style: { marginTop: '8px' } }, svg, legend);
}

async function fetchReportBlob(childId, format) {
  return api.fetchBlob(`/api/games/children/${encodeURIComponent(childId)}/report?format=${format}`, {
    accept: format === 'csv' ? 'text/csv' : 'text/html'
  });
}

function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = el('a', { href: url, download: filename });
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

export function renderGamesReportPanel(container, { childId = null, childName = '' } = {}) {
  const panel = el('div', {});
  container.replaceChildren(panel);
  if (!childId) {
    const guideCard = (iconName, title, text) => el('div', { class: 'card gmk-guide' },
      el('span', { class: 'gmk-guide__icon', 'aria-hidden': 'true' }, icon(iconName, 17)),
      el('div', {},
        el('p', { class: 'gmk-guide__title' }, title),
        el('p', { class: 'gmk-guide__text' }, text)));
    let picker;
    /* موج ۱.۲۷.۱۵۸ — «جای سرچ دانش‌آموز به لبه کارت چسبیده»: ریشه کلاس غلط card-body (بدون پدینگ) بود؛
       به card__body استاندارد اپ (پدینگ sp-5 در components.css) در تمام کنسول اصلاح شد —
       فاصله hint تا فیلد با توکن sp-2 و عرض فیلد همان سقف ۳۴۰px الگوی docs-search می‌ماند. */
    panel.replaceChildren(
      el('div', { class: 'card' },
        el('div', { class: 'card__body' },
          el('p', { class: 'hint-text', style: { marginBottom: 'var(--sp-2)' } }, 'دانش‌آموز را انتخاب کنید تا گزارش جلسه‌های تمرین او نمایش داده شود.'),
          (picker = childSearchField({ onPick: (s) => {
            const name = [s.firstName, s.lastName].filter(Boolean).join(' ');
            renderGamesReportPanel(container, { childId: s.id, childName: name });
          } })).root
        )
      ),
      el('div', { class: 'gmk-guides' },
        guideCard('trendingUp', 'چه چیزی گزارش می‌شود',
          'جلسه‌های تمرین کودک با اعتبار، حکم کیفیت، سنجه‌های گو/نوگو و روند زمان واکنش — فقط داده و پرچم، بدون هیچ تفسیر بالینی خودکار.'),
        guideCard('shield', 'سه سنجه کیفیت جلسه',
          'اعتبار جلسه (معتبر/ناقص/نامعتبر)، حکم کیفیت (قابل اتکا/نیازمند احتیاط/ناقص) و ستاره‌های مسیر مرحله‌به‌مرحله تمرین.'),
        guideCard('printer', 'خروجی برای پرونده',
          'نمای چاپی مرتب برای پیوست پرونده و CSV برای بررسی دقیق‌تر — هر دو از همین صفحه در دسترس است.'))
    );
    return;
  }
  loadReportInto(panel, childId, childName);
}

async function loadReportInto(panel, childId, childName) {
  panel.replaceChildren(skeletonState('table', 5));
  let report;
  try {
    report = (await api.get(`/api/games/children/${encodeURIComponent(childId)}/report`)).data;
  } catch (err) {
    panel.replaceChildren(errorState(err, () => loadReportInto(panel, childId, childName)));
    return;
  }
  /* تمرین‌های مستقل از نقطه خواندن موجود arcade-results می‌آیند — شکست یا خالی بودن این فراخوانی
     فقط بخش خودش را خالی می‌کند و هرگز گزارش نشست‌ها را نمی‌شکند */
  let arcadeRows = [];
  try {
    arcadeRows = (await api.get(`/api/games/children/${encodeURIComponent(childId)}/arcade-results`)).data ?? [];
  } catch {
    arcadeRows = [];
  }
  /* خلاصه دامنه‌ها (مدل §۶) از endpoint موجود پیشرفت — شکستش فقط بخش خودش را خالی می‌کند */
  let progressData = null;
  try {
    progressData = (await api.get(`/api/games/children/${encodeURIComponent(childId)}/progress`)).data ?? null;
  } catch {
    progressData = null;
  }
  panel.replaceChildren(buildReportBody(report, childId, childName, arcadeRows, progressData));
}

/* بخش «خلاصه دامنه‌ها» — جدول §۶ سند نردبان: پوشش هر دامنه تمرین روی داده endpoint پیشرفت؛
   بدون رنگ خوب/بد و بدون تفسیر — فقط جلسات، دقیقه‌ها و آخرین اجرا. */
function domainSectionOf(progressData) {
  const byDomain = Array.isArray(progressData?.by_domain) ? progressData.by_domain : [];
  const rows = byDomain.filter((d) => d && typeof d.group === 'string' && (d.runs > 0 || d.group === 'legacy'));
  if (rows.length === 0) return null;
  const table = dataTable({
    columns: [
      { label: 'دامنه', render: (d) => el('b', {}, ARCADE_DOMAIN_TITLES[d.group] ?? (d.group === 'legacy' ? 'میراث (بیرون کاتالوگ)' : d.group)) },
      { label: 'جلسات', render: (d) => fa(d.runs) },
      { label: 'دقیقه (۱۲ هفته اخیر)', render: (d) => fa(d.minutes_total) },
      { label: 'آخرین اجرا', render: (d) => el('span', { class: 'cell-sub' }, d.last_run_at ? formatJalaliDateTime(d.last_run_at) : '—') }
    ],
    rows,
    empty: { iconName: 'gamepad', title: 'اجرایی ثبت نشده', hint: 'پس از اولین جلسه، پوشش هر دامنه همین‌جا می‌آید.' }
  });
  return el('div', { class: 'card', style: { marginBottom: '14px' } },
    el('div', { class: 'card__body' },
      el('b', {}, icon('layers', 16), ' خلاصه دامنه‌ها'),
      el('p', { class: 'hint-text' },
        'پوشش هر دامنه تمرین در پنجره ۱۲ هفته اخیر (جلسات و دقیقه‌ها) — پایه مقایسه فردی؛ تفسیر با درمانگر است.'),
      table));
}

/* پیوست سنجه خام برای درمانگر — کلیدها و مقادیر واقعی هر تمرین، بدون برچسب‌گذاری تازه */
function rawAppendixOf(arcadeRows) {
  const rows = Array.isArray(arcadeRows) ? arcadeRows : [];
  const bySlug = new Map();
  for (const r of rows) {
    const slug = typeof r?.game_slug === 'string' && r.game_slug !== '' ? r.game_slug : null;
    if (!slug) continue;
    if (!bySlug.has(slug)) bySlug.set(slug, []);
    bySlug.get(slug).push(r);
  }
  if (bySlug.size === 0) return null;
  const items = [];
  for (const [slug, list] of bySlug) {
    const detail = el('div', { style: { display: 'grid', gap: '4px', marginTop: '6px' } },
      ...list.slice().reverse().map((r) => {
        let metrics = {};
        try {
          const parsed = typeof r.metrics_json === 'string' && r.metrics_json !== '' ? JSON.parse(r.metrics_json) : r.metrics_json;
          if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) metrics = parsed;
        } catch { metrics = {}; }
        const cells = Object.entries(metrics).map(([k, v]) =>
          el('span', { dir: 'ltr', style: { display: 'inline-block', fontFamily: 'monospace', fontSize: '12px', background: 'var(--surface-2)', borderRadius: '6px', padding: '1px 6px', margin: '2px' } }, `${k}: ${String(v)}`));
        return el('div', {},
          el('span', { class: 'cell-sub' }, `${formatJalaliDateTime(r.created_at)}؛ ${r.end_state === 'completed' ? 'کامل' : 'ناتمام'}`),
          el('div', {}, ...(cells.length ? cells : [el('span', { class: 'cell-sub' }, 'بی‌سنجه')])));
      }));
    items.push(el('details', { style: { margin: '6px 0' } },
      el('summary', { style: { cursor: 'pointer', fontWeight: 'bold' } }, `${arcadeSlugNameFa(slug)} — ${fa(list.length)} اجرا`),
      detail));
  }
  return el('div', { class: 'card', style: { marginBottom: '14px' } },
    el('div', { class: 'card__body' },
      el('b', {}, icon('archive', 16), ' پیوست سنجه خام'),
      el('p', { class: 'hint-text' },
        'کلیدها و مقادیر واقعی ثبت‌شده هر اجرا برای بررسی دقیق درمانگر — هیچ گردش یا تفسیری روی آن‌ها انجام نشده است.'),
      ...items));
}

/* بخش «تمرین‌های مستقل» — فقط داده و آمار توصیفی؛ بدون رنگ خوب/بد و بدون آستانه.
   جهت فلش روند فقط جهت تغییر عدد است (trendingDown در اطلس نیست؛ همان گلیف با بازتاب عمودی). */
function arcadeTrendCell(trend) {
  if (!trend) return '—';
  const dir = arcadeTrendDirOf(trend);
  const arrow = dir === 'flat' ? null : el('span', {
    'aria-hidden': 'true',
    style: { display: 'inline-flex', transform: dir === 'down' ? 'scaleY(-1)' : 'none' }
  }, icon('trendingUp', 14));
  return el('span', { style: { display: 'inline-flex', alignItems: 'center', gap: '6px', whiteSpace: 'nowrap' } },
    arrow,
    el('span', { class: 'cell-sub' }, `${arcadeTrendMetricLabelFa(trend.metric)}: ${arcadeTrendFa(trend)}`));
}

function renderArcadeSection(arcadeRows) {
  const rows = Array.isArray(arcadeRows) ? arcadeRows : [];
  const summaries = arcadePerSlugSummary(rows);
  const trendBySlug = new Map(arcadeTrendOf(rows).map((t) => [t.slug, t]));
  const rowsBySlug = new Map();
  for (const r of rows) {
    const slug = typeof r?.game_slug === 'string' && r.game_slug !== '' ? r.game_slug : null;
    if (!slug) continue;
    if (!rowsBySlug.has(slug)) rowsBySlug.set(slug, []);
    rowsBySlug.get(slug).push(r);
  }
  const latestRowOf = (slug) => (rowsBySlug.get(slug) ?? [])
    .slice()
    .sort((a, b) => String(a?.created_at ?? '').localeCompare(String(b?.created_at ?? '')))
    .pop();
  const table = dataTable({
    columns: [
      { label: 'تمرین', render: (s) => el('b', {}, s.humanName || arcadeSlugNameFa(s.slug)) },
      { label: 'جلسات', render: (s) => fa(s.sessions) },
      { label: 'کامل/ناتمام', render: (s) => `${fa(s.done)} / ${fa(s.abandoned + s.idle)}` },
      { label: 'آخرین اجرا', render: (s) => el('span', { class: 'cell-sub' }, s.lastPlayedIso ? formatJalaliDateTime(s.lastPlayedIso) : '—') },
      { label: 'آخرین سنجه', render: (s) => s.lastMetricFa
        ? el('span', { class: 'cell-sub' }, s.lastMetricFa)
        : '—' },
      { label: 'خط پایه فردی', render: (s) => el('span', { class: 'cell-sub' }, arcadeBaselineFa(trendBySlug.get(s.slug))) },
      { label: 'روند', render: (s) => arcadeTrendCell(trendBySlug.get(s.slug)) },
      { label: 'نسخه و بافت', render: (s) => el('span', { class: 'cell-sub' }, latestRowOf(s.slug) ? arcadeRowContextFa(latestRowOf(s.slug)) : '—') },
      { label: 'گیت زمان', render: (s) => el('span', { class: 'cell-sub' }, latestRowOf(s.slug) ? arcadeRowTimeGateFa(latestRowOf(s.slug)) : '—') }
    ],
    rows: summaries,
    empty: {
      iconName: 'gamepad',
      title: 'اجرای مستقلی ثبت نشده',
      hint: 'پس از اجرای تمرین‌های مستقل، خلاصه هر تمرین همین‌جا می‌آید.'
    }
  });
  return el('div', { class: 'card', style: { marginBottom: '14px' } },
    el('div', { class: 'card__body' },
      el('b', {}, icon('gamepad', 16), ' تمرین‌های مستقل'),
      el('p', { class: 'hint-text' },
        'آمار جلسه‌ها و سرعت‌های تمرین‌های مستقل فقط برای درمانگر است — هیچ تفسیر بالینی خودکاری انجام نمی‌شود؛ تفسیر با درمانگر است. فلش روند فقط جهت تغییر عدد را نشان می‌دهد و روند تنها با دست‌کم دو اجرای کامل درون یک نسخه سنجه ساخته می‌شود؛ خط پایه فردی = نخستین اجرای کاملِ حامل سنجه.'),
      table));
}

/* قاعده بازنگری تجویز (G2) — ردیف‌های صادره سرور با message_fa؛ خالی → بدون بخش */
function reviewSectionOf(report) {
  const review = (Array.isArray(report?.review) ? report.review : [])
    .filter((r) => typeof r?.message_fa === 'string' && r.message_fa !== '');
  if (review.length === 0) return null;
  const disclaimer = typeof report?.review_rules?.disclaimer_fa === 'string' ? report.review_rules.disclaimer_fa : '';
  return el('div', { class: 'card', style: { marginBottom: '14px' } },
    el('div', { class: 'card__body' },
      el('b', {}, icon('alert', 16), ' پیشنهاد بازنگری تجویز'),
      disclaimer ? el('p', { class: 'hint-text' }, disclaimer) : null,
      ...review.map((r) => el('p', { style: { margin: '6px 0 0' } },
        r.stage_title ? el('b', {}, `${String(r.stage_title)} — `) : null,
        String(r.message_fa)))));
}

function buildReportBody(report, childId, childName, arcadeRows = [], progressData = null) {
  const sessions = report.sessions ?? [];
  const validCount = sessions.filter((s) => s.computed?.validity === 'valid').length;
  const last = sessions[sessions.length - 1];
  const starsTotal = sessions.reduce((acc, s) => acc + (typeof s.computed?.summary?.stage?.stars === 'number' ? s.computed.summary.stage.stars : 0), 0);
  const lastQ = last?.computed?.quality_verdict ? QUALITY[last.computed.quality_verdict] : null;

  const kpis = el('div', { style: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: '10px', margin: '10px 0 16px' } },
    kpi('جلسه‌ها', sessions.length),
    kpi('جلسات معتبر', validCount, 'برای گذار مرحله و ارزیابی'),
    kpi('مجموع ستاره‌ها', starsTotal, 'مسیر مرحله‌به‌مرحله تمرین'),
    kpi('کیفیت آخرین جلسه', lastQ ? badge(lastQ.label, lastQ.cls) : '—')
  );

  const sessionIndex = new Map(sessions.map((s, i) => [s.session_id, i]));
  const METRIC_LABELS = {
    correct_go_pct: 'گو درست ٪',
    correct_nogo_pct: 'نوگو درست ٪',
    commission_pct: 'خطای پاسخ به غیرهدف (کمیسیون) ٪',
    omission_pct: 'خطای حذف (اومیشن) ٪',
    median_rt: 'میانه زمان واکنش (RT)'
  };
  const pctSeries = [];
  const rtSeries = [];
  for (const m of report.comparison?.by_metric ?? []) {
    const points = m.points
      .map((p) => ({ x: sessionIndex.get(p.session_id) ?? 0, y: p.value }))
      .sort((a, b) => a.x - b.x);
    if (!points.length) continue;
    const entry = { label: METRIC_LABELS[m.metric_id] ?? 'سنجه جانبی', color: CHART_COLORS[m.metric_id] ?? 'var(--primary)', points };
    if (m.metric_id === 'median_rt' || m.unit === 'ms') rtSeries.push(entry);
    else pctSeries.push(entry);
  }

  const chartCard = (title, node, hint) => node
    ? el('div', { class: 'card', style: { marginBottom: '14px' } },
        el('div', { class: 'card__body' },
          el('b', {}, title),
          hint ? el('p', { class: 'hint-text' }, hint) : null,
          node))
    : null;

  const table = dataTable({
    columns: [
      { label: 'مأموریت', render: (s) => el('span', { style: { display: 'inline-flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' } },
          el('b', {}, s.mission_title || s.mission_ref || '—'),
          (Array.isArray(s.computed?.metrics) ? s.computed.metrics : []).some((m) => m && m.injected === false)
            ? el('span', { class: 'badge badge--warning', title: 'این سنجه در مسیر درمانی ثبت نشده است' }, 'سنجه ثبت نشد')
            : null) },
      { label: 'تاریخ', render: (s) => el('span', { class: 'cell-sub' }, s.started_at ? formatJalaliDateTime(s.started_at) : '—') },
      { label: 'حالت', render: (s) => PURPOSE_LABEL[s.purpose] ?? s.purpose ?? '—' },
      { label: 'اعتبار', render: (s) => {
          const v = VALIDITY[s.computed?.validity];
          return v ? badge(v.label, v.cls) : '—';
        } },
      { label: 'کیفیت', render: (s) => {
          const q = QUALITY[s.computed?.quality_verdict];
          return q ? badge(q.label, q.cls) : '—';
        } },
      { label: 'آزمون', render: (s) => {
          const n = s.computed?.summary?.totals?.total ?? s.raw?.attempt_count;
          return n == null ? '—' : `${fa(n)} آزمون`;
        } },
      { label: 'گو٪', render: (s) => fa(s.computed?.summary?.pct?.correct_go ?? '—') },
      { label: 'نوگو٪', render: (s) => fa(s.computed?.summary?.pct?.correct_nogo ?? '—') },
      { label: 'خطای پاسخ به غیرهدف (کمیسیون)٪', render: (s) => fa(s.computed?.summary?.pct?.commission ?? '—') },
      { label: 'خطای حذف (اومیشن)٪', render: (s) => fa(s.computed?.summary?.pct?.omission ?? '—') },
      { label: 'میانه زمان واکنش (RT)', render: (s) => {
          const rt = s.computed?.summary?.rt?.median;
          return rt == null ? '—' : `${fa(rt)} میلی‌ثانیه`;
        } },
      { label: 'مرحله', render: (s) => {
          const st = s.computed?.summary?.stage;
          if (!st || typeof st.stars !== 'number') return '—';
          /* ستاره برداری از اطلس آیکون — نویسه متنی ★ جایگزین شد */
          return el('span', {}, `${st.title_fa ?? ''} `,
            st.passed
              ? el('span', { role: 'img', 'aria-label': `${fa(st.stars)} ستاره` },
                ...Array.from({ length: st.stars }, () => icon('star', 13)))
              : el('span', { class: 'cell-sub' }, '—'));
        } },
      { label: 'پله کالیبراسیون', render: (s) => {
          const cal = s.computed?.summary?.calibration;
          if (!cal || typeof cal.title_fa !== 'string' || cal.title_fa === '') return '—';
          const idx = typeof cal.stage_index === 'number' ? `؛ پله ${fa(cal.stage_index)}` : '';
          return el('span', { title: 'پله ثابتِ سنجش زنجیره سه‌نشستی — نشست سوم ارزیابی روی همین پله هم‌تراز می‌شود' }, `${cal.title_fa}${idx}`);
        } }
    ],
    rows: sessions,
    empty: { iconName: 'gamepad', title: 'هنوز جلسه‌ای ثبت نشده', hint: 'پس از اجرای کودک، جلسه‌ها همین‌جا با کیفیت و سنجه‌ها دیده می‌شوند.' }
  });

  return el('div', {},
    el('div', { class: 'gmk-report__head' },
      el('h3', { style: { margin: '0' } }, icon('gamepad', 18), ` گزارش تمرین — ${childName || 'کودک'}`),
      el('span', { style: { flex: '1' } }),
      el('button', {
        class: 'btn btn--soft btn--sm', type: 'button',
        onclick: (e) => lockBtn(e.currentTarget, async () => {
          try {
            const blob = await fetchReportBlob(childId, 'html');
            const url = URL.createObjectURL(blob);
            window.open(url, '_blank', 'noopener');
            setTimeout(() => URL.revokeObjectURL(url), 60000);
          } catch (err) { toastError(err); }
        })
      }, icon('printer', 14), 'نمای چاپی'),
      el('button', {
        class: 'btn btn--soft btn--sm', type: 'button',
        onclick: (e) => lockBtn(e.currentTarget, async () => {
          try {
            const blob = await fetchReportBlob(childId, 'csv');
            downloadBlob(blob, `games-report-${childId.slice(0, 8)}.csv`);
            toast('CSV بارگیری شد.', 'success');
          } catch (err) { toastError(err); }
        })
      }, icon('download', 14), 'CSV')
    ),
    el('p', { class: 'hint-text' },
      'این گزارش فقط داده و پرچم کیفیت است — هیچ تفسیر بالینی خودکاری انجام نمی‌شود؛ تفسیر با درمانگر است.'),
    kpis,
    domainSectionOf(progressData),
    chartCard('روند سنجه‌های درصدی (قدیمی → جدید)', pctSeries.length ? lineChart(pctSeries, { yMax: 100, unit: '٪' }) : null),
    chartCard('روند میانه زمان واکنش (RT) بر حسب میلی‌ثانیه', rtSeries.length ? lineChart(rtSeries, { unit: 'ms' }) : null, 'زمان واکنش پایین‌تر و پایدارتر معمولاً به معنای پردازش روان‌تر است — قضاوت با شما.'),
    el('div', { class: 'card' }, el('div', { class: 'card__body' }, table)),
    renderArcadeSection(arcadeRows),
    reviewSectionOf(report),
    rawAppendixOf(arcadeRows),
    el('p', { class: 'cell-sub', style: { marginTop: '8px' } }, `تولید ${formatJalaliDateTime(report.generated_at)}؛ شناسه کودک ${fa(childId.slice(0, 8))}`)
  );
}
