import { api, qs } from '../api.js';
import { fa, faNormalize, gradeLabel, isPlaceholderNid } from '../format.js';
import { el, icon, confirmModal, toast, toastError, statusBadge, skeletonState, emptyState, callBadge, collapseRemove, flashNode, lockBtn, ddOpen } from '../ui.js';
import { illoStudents } from '../illustrations.js';
import { fetchTags, tagChipsPreview, openTagEditor } from '../tagging.js';
import { openFocusEditor } from '../student-focus.js';
import { openStudentForm } from '../student-form.js';
import { openStudentDelete } from '../student-delete.js';
import { hueClass, hueDot } from '../staff-hue.js';
import { session } from '../api.js';
import { createStudentsSort, loadStoredSort, storeSort, loadStoredView, storeView } from './students-sort.js';

const local = {
  query: '',
  schoolId: '',
  tagId: '',
  ownerId: '',
  sort: loadStoredSort() ?? (session.user?.role === 'therapist' ? 'newest' : 'name'),
  page: 1,
  pageSize: 20,
  schools: [],
  tags: [],
  classes: [],
  staff: []
};

function isOffice() {
  return session.user?.role === 'manager' || session.user?.role === 'secretary';
}

function canCreateStudent() {
  return isOffice() || session.user?.role === 'therapist';
}

async function ensureMeta() {
  if (local.schools.length === 0 && local.tags.length === 0 && local.classes.length === 0) {
    const [schoolsRes, tagsRes, classesRes] = await Promise.all([
      api.get('/api/schools').catch(() => ({ data: [] })),
      fetchTags(),
      api.get('/api/classes?active=true').catch(() => ({ data: [] }))
    ]);
    local.schools = schoolsRes.data;
    local.tags = tagsRes;
    local.classes = classesRes.data;
  }
  if (isOffice() && local.staff.length === 0) {
    try {
      const staffRes = await api.get('/api/staff');
      local.staff = (staffRes.data ?? []).filter((s) => s.active !== false);
    } catch {
      local.staff = [];
    }
  }
}

export async function renderStudents(container, ctx) {
  if (ctx?.query?.tab === 'waitlist') {
    const carry = [];
    if (ctx.query.q) carry.push(`q=${encodeURIComponent(ctx.query.q)}`);
    if (ctx.query.prefill) carry.push(`prefill=${encodeURIComponent(ctx.query.prefill)}`);
    location.replace(`#/waitlist${carry.length ? `?${carry.join('&')}` : ''}`);
    return;
  }

  if (ctx?.query && 'tag_id' in ctx.query) local.tagId = ctx.query.tag_id || '';
  if (ctx?.query && 'school_id' in ctx.query) local.schoolId = ctx.query.school_id || '';

  container.replaceChildren(skeletonState('table', 6));

  try {
    await ensureMeta();
  } catch {
    local.schools = [];
    local.tags = [];
    local.classes = [];
  }

  let result;
  try {
    result = await fetchPage();
  } catch (err) {
    container.replaceChildren(emptyState({ iconName: 'alert', title: 'خطا در بارگذاری', hint: err.message }));
    return;
  }


  const schoolName = (id) => local.schools.find((s) => s.id === id)?.name ?? '—';
  const classInfo = (s) => {
    const cls = local.classes.find((c) => c.id === s.classId);
    if (!cls && !s.className) return null;
    const name = s.className ?? cls?.name ?? '';
    const teacher = s.teacherName ?? cls?.teacherName ?? '';
    return teacher ? `${name} — ${teacher}` : name;
  };
  const ownerName = (id) => local.staff.find((s) => s.id === id)?.fullName ?? null;
  const ownerBadgeLabel = (id) => (id === session.user?.staffId ? 'خود شما' : ownerName(id) ?? 'همکار');
  const hasFilter = () => Boolean(local.query || local.schoolId || local.tagId || local.ownerId);

  function matchesListFilter(s) {
    if (local.schoolId && String(s.schoolId ?? '') !== String(local.schoolId)) return false;
    if (local.ownerId && String(s.ownerStaffId ?? '') !== String(local.ownerId)) return false;
    if (local.tagId && !(s.tags ?? []).some((t) => String(t?.id ?? t) === String(local.tagId))) return false;
    if (local.query) {
      const q = faNormalize(local.query);
      const name = faNormalize(`${s.firstName ?? ''} ${s.lastName ?? ''}`);
      const nid = faNormalize(String(s.nationalId ?? ''));
      const guardian = faNormalize(`${s.guardianName ?? ''} ${s.guardianPhone ?? ''}`);
      if (!name.includes(q) && !nid.includes(q) && !guardian.includes(q)) return false;
    }
    return true;
  }

  const CASE_STATUS_LABELS = {
    identified: 'شناسایی‌شده',
    awaiting_assessment: 'در انتظار ارزیابی',
    in_intervention: 'در مداخله',
    monitoring: 'پایش',
    archived: 'بایگانی'
  };

  const columns = [
    {
      key: 'name', label: 'نام',
      render: (s) => el('div', {},
        el('div', { class: 'cell-main' }, `${s.firstName} ${s.lastName}`),
        s.grade ? el('div', { class: 'cell-sub' }, gradeLabel(s.grade)) : null
      )
    },
    { key: 'nationalId', label: 'کد ملی', render: (s) => el('span', { dir: 'ltr' }, isPlaceholderNid(s.nationalId) ? '—' : fa(s.nationalId)) },
    {
      key: 'schoolId', label: 'مدرسه / کلاس',
      render: (s) => el('div', {},
        el('div', { class: 'cell-main' }, schoolName(s.schoolId)),
        classInfo(s) ? el('div', { class: 'cell-sub' }, classInfo(s)) : null
      )
    },
    { key: 'tags', label: 'برچسب‌ها', render: (s) => tagChipsPreview(s.tags, 2) },
    {
      key: 'owner', label: 'مسئول پرونده',
      render: (s) => s.ownerStaffId
        ? el('span', { class: 'cell-owner', title: 'پرونده به این همکار سپرده شده — در لیست دانش‌آموزهای او دیده می‌شود' },
            hueDot(s.ownerStaffId, 8),
            el('span', { class: 'badge badge--accent' }, ownerBadgeLabel(s.ownerStaffId)))
        : el('span', { class: 'cell-sub', title: 'هنوز مسئولی تعیین نشده' }, '—')
    },
    { key: 'guardianPhone', label: 'ولیّ', render: (s) => (s.guardianName || s.guardianPhone)
      ? el('div', {},
          s.guardianName ? el('div', { class: 'cell-main' }, s.guardianName) : null,
          s.guardianPhone
            ? el('div', { class: 'cell-sub' },
                el('span', { dir: 'ltr' }, fa(s.guardianPhone)),
                callBadge(s.guardianPhone, `تماس با ولیّ ${s.firstName} ${s.lastName} — ${fa(s.guardianPhone)}`))
            : null)
      : el('span', { class: 'cell-sub' }, '—') },
    {
      key: 'assessmentCount', label: 'رویداد', align: 'center',
      render: (s) => (s.assessmentCount ?? 0) > 0
        ? el('span', {
            class: 'badge badge--accent',
            title: `${fa(s.assessmentCount)} رویداد/گزارش ثبت‌شده برای این دانش‌آموز`
          }, fa(s.assessmentCount))
        : el('span', { class: 'cell-sub', title: 'هنوز رویدادی ثبت نشده' }, '—')
    },
    {
      key: 'active', label: 'وضعیت',
      render: (s) => el('div', { style: { display: 'flex', gap: 'var(--sp-1)', alignItems: 'center', justifyContent: 'center' } },
        s.caseStatus && CASE_STATUS_LABELS[s.caseStatus]
          ? el('span', { class: 'badge badge--neutral', title: 'وضعیت پرونده' }, CASE_STATUS_LABELS[s.caseStatus])
          : null,
        statusBadge(s.active ? 'active' : 'inactive')
      )
    }
  ];

  const officeActionButtons = (s) => {
    const rowCircle = (iconName, label, onclick, danger = false) =>
      el('button', {
        class: `icon-circle${danger ? ' icon-circle--danger' : ''}`,
        type: 'button', title: label, 'aria-label': label,
        onclick: (e) => lockBtn(e.currentTarget, onclick)
      }, icon(iconName, 14));
    return [
      rowCircle('edit', 'ویرایش', () => openStudentForm({ student: s, onSaved: () => ctl.quietSync() })),
      rowCircle('tag', 'برچسب‌ها', () => openRowTagEditor(s, ctl)),
      rowCircle('target', 'هدف‌های شناختی', () => openRowFocusEditor(s)),
      s.active
        ? rowCircle('archive', 'انتقال به آرشیو — سابقهٔ پرونده حفظ می‌شود', () => archiveStudent(s))
        : rowCircle('check', 'بازگشت به چرخهٔ فعال', () => activateStudent(s)),
      rowCircle('trash', 'حذف کامل پرونده', () => openStudentDelete(s, { onDeleted: () => ctl.remove(s.id) }), true)
    ];
  };

  if (isOffice()) {
    columns.push({
      key: 'actions', label: 'عملیات', align: 'end',
      render: (s) => el('div', { class: 'cell-actions row-circles', role: 'group', 'aria-label': `اقدامات ${s.firstName} ${s.lastName}` }, officeActionButtons(s))
    });
  }

  async function archiveStudent(s) {
    if (!(await confirmModal({ title: 'انتقال به آرشیو', message: `«${s.firstName} ${s.lastName}» از چرخهٔ فعال خارج و به «آرشیو» (دیتابیس شهر) منتقل می‌شود. سابقهٔ پرونده حفظ می‌شود.`, confirmLabel: 'به آرشیو ببر', danger: true }))) return;
    try {
      const res = await api.post(`/api/students/${s.id}/deactivate`);
      toast('به آرشیو منتقل شد — در ماژول «آرشیو» دیده می‌شود', 'success');
      ctl.patch(res.data);
    } catch (err) { toastError(err); }
  }

  async function activateStudent(s) {
    try {
      const res = await api.post(`/api/students/${s.id}/activate`);
      toast('دانش‌آموز دوباره فعال شد', 'success');
      ctl.patch(res.data);
    } catch (err) { toastError(err); }
  }

  const NUM_COL = { key: 'rownum', label: 'ردیف', align: 'center' };
  const colCount = columns.length + 1;
  const thead = el('thead', {}, el('tr', {}, [NUM_COL, ...columns].map((c) => el('th', { scope: 'col', style: c.align ? { textAlign: c.align } : null, dataset: { label: c.label } }, c.label))));
  const tbody = el('tbody');
  const table = el('div', { class: 'table-wrap' }, el('table', { class: 'table' }, thead, tbody));
  const cardZone = el('div', { class: 'stu-cards' });
  const legendZone = el('div', {});
  const pagerZone = el('div', {});
  const tableZone = el('div', {}, legendZone, el('div', { class: 'card card__body--flush card--table cv-block' }, table, cardZone, pagerZone));
  const countBadge = el('span', { class: 'badge badge--neutral' });
  let filtersBtn = null;
  let filtersCount = null;
  let view = loadStoredView() ?? (window.matchMedia?.('(max-width: 640px)').matches ? 'card' : 'table');
  const VIEW_META = [
    { key: 'table', label: 'جدول' },
    { key: 'card', label: 'کارت' },
    { key: 'compact', label: 'فشرده' }
  ];
  const viewBtns = VIEW_META.map((v) => el('button', {
    class: `chip chip--view${view === v.key ? ' is-active' : ''}`,
    type: 'button', 'aria-pressed': String(view === v.key), title: `نمای ${v.label}`,
    onclick: () => { view = v.key; storeView(view); renderTbody(result); }
  }, v.label));
  const viewToggle = el('div', { class: 'view-toggle', role: 'group', 'aria-label': 'نمای نمایش لیست' }, ...viewBtns);
  function paintViewChrome() {
    for (let i = 0; i < VIEW_META.length; i += 1) {
      viewBtns[i].classList.toggle('is-active', view === VIEW_META[i].key);
      viewBtns[i].setAttribute('aria-pressed', String(view === VIEW_META[i].key));
    }
    table.classList.toggle('table--compact', view === 'compact');
    table.parentElement.classList.toggle('card--as-grid', view === 'card');
  }
  function paintFiltersToggle() {
    if (!filtersBtn || !filtersCount) return;
    const n = [local.schoolId, local.tagId, local.ownerId].filter(Boolean).length;
    filtersCount.hidden = n === 0;
    filtersCount.textContent = n > 0 ? fa(n) : '';
    filtersBtn.classList.toggle('is-active', n > 0);
  }

  const sortCtl = createStudentsSort({ local, hasFilter, countBadge, getResult: () => result, onSortChange: () => renderTbody(result) });

  function fetchPage() {
    return api.get(`/api/students${qs({
      query: local.query || undefined,
      school_id: local.schoolId || undefined,
      tag_id: local.tagId || undefined,
      owner_id: local.ownerId || undefined,
      sort: local.sort || undefined,
      page: local.page,
      page_size: local.pageSize
    })}`);
  }

  function rowNumber(idx) { return ((result?.meta?.page ?? 1) - 1) * local.pageSize + idx + 1; }

  function rowEl(s, idx = 0) {
    return el(
      'tr',
      {
        class: ['is-clickable', s.ownerStaffId ? hueClass(s.ownerStaffId) : null].filter(Boolean).join(' ') || null,
        dataset: { id: String(s.id) },
        tabindex: '0',
        onkeydown: (e) => {
          if (e.target !== e.currentTarget) return;
          if (e.key !== 'Enter' && e.key !== ' ') return;
          e.preventDefault();
          location.hash = `#/students/${s.id}`;
        },
        onclick: (e) => {
          if (e.target.closest('button, a, input, select, textarea, label, [role="button"]')) return;
          location.hash = `#/students/${s.id}`;
        }
      },
      el('td', { class: 'cell-rownum', style: { textAlign: 'center' }, 'aria-label': `ردیف ${fa(rowNumber(idx))}` }, fa(rowNumber(idx))),
      columns.map((c) =>
        el('td', { style: c.align ? { textAlign: c.align } : null, dataset: { label: c.label } }, c.render ? c.render(s) : s[c.key] ?? '—')
      )
    );
  }

  function cardEl(s) {
    return el('div', {
      class: ['stu-card', 'is-clickable', s.ownerStaffId ? hueClass(s.ownerStaffId) : null].filter(Boolean).join(' ') || null,
      dataset: { id: String(s.id) },
      tabindex: '0',
      onkeydown: (e) => {
        if (e.target !== e.currentTarget) return;
        if (e.key !== 'Enter' && e.key !== ' ') return;
        e.preventDefault();
        location.hash = `#/students/${s.id}`;
      },
      onclick: (e) => {
        if (e.target.closest('button, a, input, select, textarea, label, [role="button"]')) return;
        location.hash = `#/students/${s.id}`;
      }
    },
      el('div', { class: 'stu-card__head' },
        el('div', { style: { minWidth: 0 } },
          el('div', { class: 'cell-main' }, `${s.firstName} ${s.lastName}`),
          s.grade ? el('div', { class: 'cell-sub' }, gradeLabel(s.grade)) : null),
        statusBadge(s.active ? 'active' : 'inactive')
      ),
      el('div', { class: 'stu-card__row' },
        s.caseStatus && CASE_STATUS_LABELS[s.caseStatus]
          ? el('span', { class: 'badge badge--neutral', title: 'وضعیت پرونده' }, CASE_STATUS_LABELS[s.caseStatus])
          : null,
        s.ownerStaffId
          ? el('span', { class: 'badge badge--accent', title: 'مسئول پرونده' }, hueDot(s.ownerStaffId, 8), ownerBadgeLabel(s.ownerStaffId))
          : null,
        (s.assessmentCount ?? 0) > 0
          ? el('span', { class: 'badge badge--neutral', title: 'تعداد رویداد/گزارش ثبت‌شده' }, `رویداد: ${fa(s.assessmentCount)}`)
          : null
      ),
      el('div', { class: 'cell-sub' }, `${schoolName(s.schoolId)}${classInfo(s) ? ` — ${classInfo(s)}` : ''}`),
      s.guardianPhone
        ? el('div', { class: 'stu-card__row' },
            el('span', { class: 'cell-sub' }, s.guardianName ?? 'ولیّ'),
            el('span', { dir: 'ltr', class: 'cell-sub' }, fa(s.guardianPhone)),
            callBadge(s.guardianPhone, `تماس با ولیّ ${s.firstName} ${s.lastName} — ${fa(s.guardianPhone)}`))
        : null,
      tagChipsPreview(s.tags, 3),
      isOffice() ? el('div', { class: 'stu-card__actions row-circles', role: 'group', 'aria-label': `اقدامات ${s.firstName} ${s.lastName}` }, officeActionButtons(s)) : null
    );
  }

  function emptyBlock() {
    return emptyState({
      illo: hasFilter() ? null : illoStudents,
      iconName: 'student',
      title: hasFilter() ? 'نتیجه‌ای پیدا نشد' : (session.user?.role === 'therapist' ? 'هنوز دانش‌آموزی در لیست شما نیست' : 'هنوز دانش‌آموزی ثبت نشده'),
      hint: hasFilter()
        ? 'جستجو یا فیلتر را تغییر دهید.'
        : (session.user?.role === 'therapist'
          ? 'دانش‌آموزهای سپرده‌شده به شما یا دارای سابقهٔ جلسه این‌جا دیده می‌شوند — با «دانش‌آموز جدید برای من» پروندهٔ فعال بسازید.'
          : 'اولین دانش‌آموز را با کد ملی معتبر اضافه کنید؛ پشت‌نوبتی‌ها در ماژول «لیست انتظار» ثبت می‌شوند.'),
      actionLabel: hasFilter() || !canCreateStudent() ? undefined : 'دانش‌آموز جدید',
      onAction: () => openStudentForm({ onSaved: () => ctl.quietSync() })
    });
  }

  function emptyRow() {
    return el('tr', {}, el('td', { colspan: colCount, style: { padding: 'var(--sp-2)' } }, emptyBlock()));
  }

  function paintLegend(rows) {
    let legend = null;
    if (isOffice()) {
      const ownerIds = [...new Set(rows.filter((s) => s.ownerStaffId).map((s) => s.ownerStaffId))];
      const noOwner = rows.filter((s) => !s.ownerStaffId).length;
      if (ownerIds.length >= 2) {
        legend = el('div', { class: 'appt-legend' },
          el('span', { class: 'appt-legend__name' }, 'رنگ ردیف = درمانگرِ مسئول پرونده'),
          ownerIds.map((id) => el('span', { class: 'appt-legend__item' }, hueDot(id, 8), ownerName(id) ?? 'همکار')),
          noOwner > 0
            ? el('span', { class: 'appt-legend__item' }, el('span', { class: 'appt-legend__none', 'aria-hidden': 'true' }), 'بدون مسئول')
            : null
        );
      }
    }
    legendZone.replaceChildren(...(legend ? [legend] : []));
  }

  function renderTbody(res) {
    result = res;
    const rows = sortCtl.sortRows(res.data ?? []);
    const meta = res.meta ?? { page: 1, totalPages: 1, total: rows.length };
    sortCtl.noteServerTotal(meta.total);
    sortCtl.paintCount(meta.total);
    sortCtl.syncTotalAll();
    paintViewChrome();
    if (view === 'card') {
      tbody.replaceChildren();
      legendZone.replaceChildren();
      cardZone.replaceChildren(...(rows.length ? rows.map((s) => cardEl(s)) : [el('div', { style: { padding: 'var(--sp-2)' } }, emptyBlock())]));
    } else {
      cardZone.replaceChildren();
      tbody.replaceChildren(...(rows.length ? rows.map((s, i) => rowEl(s, i)) : [emptyRow()]));
      paintLegend(rows);
    }
    paintFiltersToggle();

    pagerZone.replaceChildren(
      ...(meta.totalPages > 1
        ? [el('div', { class: 'pager' },
            el('span', {}, `صفحه ${fa(meta.page)} از ${fa(meta.totalPages)} · ${fa(meta.total)} نفر`),
            el('button', { class: 'btn btn--ghost btn--sm', disabled: meta.page <= 1, onclick: () => { local.page -= 1; refreshRows(); } }, 'قبلی'),
            el('button', { class: 'btn btn--ghost btn--sm', disabled: meta.page >= meta.totalPages, onclick: () => { local.page += 1; refreshRows(); } }, 'بعدی'))]
        : [])
    );
  }

  let gen = 0;
  async function refreshRows() {
    const myGen = ++gen;
    try {
      const r = await fetchPage();
      if (myGen !== gen || !tbody.isConnected) return;
      renderTbody(r);
    } catch (err) {
      if (myGen !== gen || !tbody.isConnected) return;
      tbody.replaceChildren(el('tr', {}, el('td', { colspan: colCount, style: { padding: 'var(--sp-2)' } },
        emptyState({ iconName: 'alert', title: 'خطا در بارگذاری', hint: err.message }))));
    }
  }

  function viewZone() { return view === 'card' ? cardZone : tbody; }

  function ensureNonEmptyPaint() {
    setTimeout(() => {
      if (!tbody.isConnected || viewZone().querySelector('[data-id]')) return;
      if ((result?.meta?.page ?? 1) > 1) {
        local.page -= 1;
        refreshRows();
        return;
      }
      renderTbody(result);
    }, 320);
  }

  const ctl = {
    patch(s) {
      if (!s?.id || !tbody.isConnected) { ctl.quietSync(); return; }
      const stillMatches = matchesListFilter(s);
      const list = result?.data ?? [];
      const idx = list.findIndex((r) => String(r.id) === String(s.id));
      if (idx >= 0) list[idx] = s;
      const old = viewZone().querySelector(`[data-id="${CSS.escape(String(s.id))}"]`);
      if (!old) { ctl.quietSync(); return; }
      if (!stillMatches) {
        if (result) {
          result = {
            ...result,
            data: (result.data ?? []).filter((r) => String(r.id) !== String(s.id)),
            meta: { ...(result.meta ?? {}), total: Math.max(0, (result.meta?.total ?? 1) - 1) }
          };
        }
        collapseRemove(old);
        ensureNonEmptyPaint();
        ctl.quietSyncCount();
        return;
      }
      const rowIdx = (result.data ?? []).findIndex((r) => String(r.id) === String(s.id));
      const fresh = view === 'card' ? cardEl(s) : rowEl(s, Math.max(0, rowIdx));
      old.replaceWith(fresh);
      flashNode(fresh);
    },
    remove(id) {
      if (result?.data) {
        result = {
          ...result,
          data: (result.data ?? []).filter((s) => String(s.id) !== String(id)),
          meta: { ...(result.meta ?? {}), total: Math.max(0, (result.meta?.total ?? 1) - 1) }
        };
      }
      const old = viewZone().querySelector(`[data-id="${CSS.escape(String(id))}"]`);
      if (old) { collapseRemove(old); ensureNonEmptyPaint(); }
      ctl.quietSyncCount();
    },
    quietSync: refreshRows,
    quietSyncCount: () => sortCtl.quietSyncCount()
  };

  const searchInput = el('input', { class: 'input', type: 'search', placeholder: 'جستجو: نام یا کد ملی…', 'aria-label': 'جستجوی نام یا کد ملی', value: local.query });
  let searchTimer = null;

  function runSearch() {
    const v = searchInput.value.trim();
    if (v === local.query) return;
    local.query = v;
    local.page = 1;
    if (v.length === 1) {
      countBadge.textContent = '—';
      tbody.replaceChildren(el('tr', {}, el('td', { colspan: colCount, style: { padding: 'var(--sp-2)' } },
        emptyState({ iconName: 'search', title: 'حداقل ۲ نویسه بنویسید…', hint: 'بخشی از نام خانوادگی یا کد ملی را وارد کنید.' }))));
      return;
    }
    refreshRows();
  }

  searchInput.addEventListener('input', () => {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(runSearch, 300);
  });
  searchInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') { e.preventDefault(); clearTimeout(searchTimer); runSearch(); }
    else if (e.key === 'Escape' && searchInput.value) { searchInput.value = ''; clearTimeout(searchTimer); runSearch(); }
  });

  const schoolSel = el('select', { class: 'select', 'aria-label': 'فیلتر مدرسه', onchange: (e) => { local.schoolId = e.target.value; local.page = 1; refreshRows(); } },
    el('option', { value: '' }, 'همه مدارس'),
    local.schools.map((s) => el('option', { value: s.id, selected: s.id === local.schoolId }, s.name))
  );

  let ownerChips = null;
  if (isOffice() && local.staff.length > 0) {
    const pickOwner = (id, btn) => {
      local.ownerId = id;
      local.page = 1;
      for (const b of (btn?.parentElement?.querySelectorAll('button.staff-chip') ?? [])) {
        b.setAttribute('aria-pressed', String(b === btn));
      }
      refreshRows();
    };
    if (local.staff.length > 5) {
      ownerChips = buildOwnerDropdown();
    } else {
      ownerChips = el('div',
        {
          class: 'staff-chips',
          role: 'group',
          'aria-label': 'فیلتر مسئول پرونده'
        },
        el('button', { class: `staff-chip${local.ownerId === '' ? ' is-active' : ''}`, 'aria-pressed': String(local.ownerId === ''), onclick: (e) => pickOwner('', e.currentTarget) }, 'همه'),
        local.staff.map((s) =>
          el('button',
            { class: `staff-chip ${hueClass(s.id)}${local.ownerId === s.id ? ' is-active' : ''}`, 'aria-pressed': String(local.ownerId === s.id), onclick: (e) => pickOwner(s.id, e.currentTarget) },
            hueDot(s.id, 10),
            `${s.fullName ?? s.full_name ?? ''}`.trim() || s.id
          )
        )
      );
    }
  }

  const activeTag = local.tagId ? local.tags.find((t) => t.id === local.tagId) : null;
  const tagFilter = local.tags.length > 0 ? buildTagDropdown() : null;

  filtersCount = el('span', { class: 'badge badge--neutral stu-filter-count', hidden: true });
  filtersBtn = el('button', {
    class: 'btn btn--soft btn--sm toolbar__filters-toggle', type: 'button',
    'aria-expanded': 'false', 'aria-controls': 'students-filters', title: 'فیلترهای مدرسه، مسئول و برچسب',
    onclick: (e) => {
      const open = filtersWrap.classList.toggle('is-open');
      e.currentTarget.setAttribute('aria-expanded', String(open));
    }
  }, icon('filter', 15), el('span', {}, 'فیلترها'), filtersCount);
  const filtersWrap = el('div', { class: 'toolbar__filters', id: 'students-filters' }, schoolSel, ownerChips, tagFilter);

  const toolbar = el('div', { class: 'toolbar toolbar--students' },
    searchInput,
    viewToggle,
    filtersBtn,
    filtersWrap,
    sortCtl.sortSel,
    el('div', { class: 'spacer' }),
    canCreateStudent()
      ? el('button', { class: 'btn btn--primary btn--sm', onclick: () => openStudentForm({ onSaved: () => ctl.quietSync() }) }, icon('plus', 16), isOffice() ? 'دانش‌آموز جدید' : 'دانش‌آموز جدید برای من')
      : null
  );

  function buildOwnerDropdown() {
    const panel = el('div', { class: 'dd__panel', style: { display: 'none' } });
    const dotSlot = el('span', { style: { display: local.ownerId ? 'inline-flex' : 'none' } }, local.ownerId ? hueDot(local.ownerId, 10) : null);
    const btnLabel = el('span', {}, local.ownerId ? (ownerName(local.ownerId) ?? 'مسئول پرونده') : 'مسئول پرونده: همه');
    const btn = el('button', { class: `btn btn--soft btn--sm${local.ownerId ? ' is-active' : ''}`, type: 'button', 'aria-haspopup': 'listbox', 'aria-expanded': 'false', title: 'فیلتر مسئول پرونده', onclick: toggle },
      dotSlot,
      btnLabel,
      icon('chevL', 13)
    );
    const root = el('div', { class: 'dd' }, btn, panel);

    function drawPanel() {
      const items = [
        el('button', {
          class: `dd__item dd__all${!local.ownerId ? ' is-on' : ''}`,
          onclick: () => pick('')
        }, 'همه درمانگرها')
      ];
      for (const s of local.staff) {
        const isOn = local.ownerId === s.id;
        items.push(el('button', {
          class: `dd__item${isOn ? ' is-on' : ''}`,
          onclick: () => pick(isOn ? '' : s.id)
        },
          hueDot(s.id, 10),
          `${s.fullName ?? s.full_name ?? ''}`.trim() || s.id
        ));
      }
      panel.replaceChildren(...items);
    }

    function ddEsc(e) {
      if (e.key !== 'Escape') return;
      panel.style.display = 'none';
      btn.setAttribute('aria-expanded', 'false');
      document.removeEventListener('keydown', ddEsc, true);
      document.removeEventListener('mousedown', outside, true);
      btn.focus();
    }
    function toggle() {
      const open = panel.style.display !== 'none';
      if (open) { panel.style.display = 'none'; btn.setAttribute('aria-expanded', 'false'); document.removeEventListener('mousedown', outside, true); document.removeEventListener('keydown', ddEsc, true); }
      else { drawPanel(); ddOpen(btn, panel); document.addEventListener('mousedown', outside, true); document.addEventListener('keydown', ddEsc, true); }
    }

    function outside(e) {
      if (!root.contains(e.target)) { panel.style.display = 'none'; btn.setAttribute('aria-expanded', 'false'); document.removeEventListener('mousedown', outside, true); document.removeEventListener('keydown', ddEsc, true); }
    }

    function pick(id) {
      panel.style.display = 'none';
      document.removeEventListener('mousedown', outside, true);
      local.ownerId = id;
      local.page = 1;
      btn.classList.toggle('is-active', Boolean(local.ownerId));
      dotSlot.style.display = local.ownerId ? 'inline-flex' : 'none';
      if (local.ownerId) dotSlot.replaceChildren(hueDot(local.ownerId, 10));
      btnLabel.textContent = local.ownerId ? (ownerName(local.ownerId) ?? 'مسئول پرونده') : 'مسئول پرونده: همه';
      refreshRows();
    }

    return root;
  }

  function buildTagDropdown() {
    const panel = el('div', { class: 'dd__panel', style: { display: 'none' } });
    const btnLabel = el('span', {}, activeTag ? activeTag.name : 'همه برچسب‌ها');
    const btn = el('button', { class: `btn btn--soft btn--sm${activeTag ? ' is-active' : ''}`, type: 'button', 'aria-haspopup': 'listbox', 'aria-expanded': 'false', onclick: toggle },
      icon('tag', 15),
      btnLabel,
      icon('chevL', 13)
    );
    const root = el('div', { class: 'dd' }, btn, panel);

    const CAT_LABELS = { disorder: 'نوع اختلال', grade: 'پایه تحصیلی', school_type: 'نوع مدرسه', custom: 'سفارشی' };
    const catOrder = ['disorder', 'grade', 'school_type', 'custom'];
    const ordered = [...local.tags].sort((a, b) => catOrder.indexOf(a.category) - catOrder.indexOf(b.category));

    function drawPanel() {
      const groups = new Map();
      for (const t of ordered) {
        if (!groups.has(t.category)) groups.set(t.category, []);
        groups.get(t.category).push(t);
      }
      const items = [
        el('button', {
          class: `dd__item dd__all${!local.tagId ? ' is-on' : ''}`,
          onclick: () => pick('')
        }, 'همه برچسب‌ها')
      ];
      for (const [cat, tags] of groups) {
        items.push(el('div', { class: 'dd__group' }, CAT_LABELS[cat] ?? cat));
        for (const t of tags) {
          const isOn = local.tagId === t.id;
          items.push(el('button', {
            class: `dd__item${isOn ? ' is-on' : ''}`,
            onclick: () => pick(isOn ? '' : t.id)
          },
            el('span', { class: 'tag-chip__dot', style: { background: t.color ?? 'var(--primary)' }, 'aria-hidden': 'true' }),
            t.name,
            t.usageCount !== undefined ? el('span', { class: 'count' }, `${fa(t.usageCount)} نفر`) : null
          ));
        }
      }
      panel.replaceChildren(...items);
    }

    function ddEsc(e) {
      if (e.key !== 'Escape') return;
      panel.style.display = 'none';
      btn.setAttribute('aria-expanded', 'false');
      document.removeEventListener('keydown', ddEsc, true);
      document.removeEventListener('mousedown', outside, true);
      btn.focus();
    }
    function toggle() {
      const open = panel.style.display !== 'none';
      if (open) { panel.style.display = 'none'; btn.setAttribute('aria-expanded', 'false'); document.removeEventListener('mousedown', outside, true); document.removeEventListener('keydown', ddEsc, true); }
      else { drawPanel(); ddOpen(btn, panel); document.addEventListener('mousedown', outside, true); document.addEventListener('keydown', ddEsc, true); }
    }

    function outside(e) {
      if (!root.contains(e.target)) { panel.style.display = 'none'; btn.setAttribute('aria-expanded', 'false'); document.removeEventListener('mousedown', outside, true); document.removeEventListener('keydown', ddEsc, true); }
    }

    function pick(tagId) {
      local.tagId = tagId;
      local.page = 1;
      panel.style.display = 'none';
      document.removeEventListener('mousedown', outside, true);
      btn.classList.toggle('is-active', Boolean(local.tagId));
      btnLabel.textContent = local.tagId ? (local.tags.find((t) => t.id === local.tagId)?.name ?? 'همه برچسب‌ها') : 'همه برچسب‌ها';
      refreshRows();
    }

    return root;
  }

  container.replaceChildren(
    el('div', { class: 'page-head' },
      el('div', { class: 'page-head__title' }, 'دانش‌آموزان'),
      countBadge,
      el('p', { class: 'page-head__desc' },
        session.user?.role === 'therapist'
          ? 'لیست دانش‌آموزهای شما — پرونده‌هایی که مسئولشان هستید یا سابقهٔ جلسه با شما دارند.'
          : 'دانش‌آموزان فعال مرکز؛ پشت‌نوبتی‌ها در ماژول «لیست انتظار» و خروجی‌ها در «آرشیو» نگه داشته می‌شوند.')
    ),
    toolbar,
    tableZone
  );

  renderTbody(result);
}

function openRowTagEditor(student, ctl) {
  openTagEditor({
    student,
    tags: local.tags,
    current: student.tags ?? [],
    canCreateTag: session.user?.role === 'manager',
    onSaved: (newTags) => {
      student.tags = newTags;
      ctl.patch(student);
    }
  });
}

function openRowFocusEditor(student) {
  openFocusEditor({ student, onSaved: () => {} });
}
