import { api } from '../api.js';
import { fa, formatJalaliNumeric, tehranYmdOfIso } from '../format.js';
import { el, icon, formModal, confirmModal, toast, toastError, statusBadge, loadingState, emptyState, errorState, phoneCell, collapseRemove, flashNode, lockBtn } from '../ui.js';
import { renderProgressBoardCard } from './progress-board.js';
import { invalidateStudentFormMeta } from '../student-form.js';
import { openBotLinkModal } from '../bot-link.js';

let filter = '';

export async function renderStaff(container) {
  container.replaceChildren(loadingState('بارگذاری کارکنان…'));

  let rows;
  try {
    const staffRes = await api.get(`/api/staff${filter ? `?active=${filter}` : ''}`);
    rows = staffRes.data;
  } catch (err) {
    container.replaceChildren(errorState(err, () => renderStaff(container)));
    return;
  }


  const columns = [
    {
      key: 'fullName',
      label: 'نام',
      render: (s) => el('div', {},
        el('div', { class: 'cell-main' }, s.fullName),
        el('div', { class: 'cell-sub', dir: 'ltr', style: { textAlign: 'end' } }, `@${s.username ?? '—'}`)
      )
    },
    {
      key: 'contact',
      label: 'تلفن / کد ملی',
      render: (s) => el('div', { class: 'cell-sub' },
        s.phone
          ? el('div', { dir: 'ltr', style: { textAlign: 'end' } }, phoneCell(s.phone, `تماس با همکار ${s.fullName} — ${fa(s.phone)}`))
          : el('div', { dir: 'ltr', style: { textAlign: 'end' } }, '—'),
        el('div', { dir: 'ltr', style: { textAlign: 'end' } }, fa(s.nationalId ?? '—'))
      )
    },
    { key: 'role', label: 'نقش', render: (s) => statusBadge(s.role) },
    { key: 'notify', label: 'اعلان بله', render: (s) => el('span', { class: `badge ${s.notifyEnabled ? 'badge--success' : 'badge--neutral'}` }, s.notifyEnabled ? 'دریافت می‌کند' : 'دریافت نمی‌کند') },
    { key: 'active', label: 'وضعیت', render: (s) => statusBadge(s.active ? 'active' : 'inactive') },
    { key: 'createdAt', label: 'تاریخ ایجاد', render: (s) => (s.createdAt ? formatJalaliNumeric(tehranYmdOfIso(s.createdAt)) : '—') },
    {
      key: 'actions',
      label: 'عملیات',
      align: 'end',
      render: (s) =>
        el('div', { class: 'cell-actions' },
          el('button', { class: 'btn btn--ghost btn--sm', title: 'بازه‌های کاری', 'aria-label': 'بازه‌های کاری', onclick: () => { location.hash = `#/settings?tab=staff-hours&staff=${s.id}`; } }, icon('clock', 15)),
          el('button', { class: 'btn btn--ghost btn--sm', title: 'کد اتصال بات', 'aria-label': 'کد اتصال بات', onclick: () => createBotLink(s) }, icon('link', 15)),
          el('button', { class: 'btn btn--ghost btn--sm', title: 'ویرایش', 'aria-label': 'ویرایش', onclick: () => openStaffForm(s, ctl) }, icon('edit', 15)),
          s.active
            ? el('button', {
                class: 'btn btn--danger btn--sm', title: 'غیرفعال‌سازی', 'aria-label': 'غیرفعال‌سازی',
                onclick: async (e) => lockBtn(e.currentTarget, async () => {
                  if (!(await confirmModal({ title: 'غیرفعال‌سازی کارمند', message: `«${s.fullName}» غیرفعال می‌شود و دیگر نمی‌تواند وارد شود.`, confirmLabel: 'غیرفعال کن', danger: true }))) return;
                  try {
                    const res = await api.post(`/api/staff/${s.id}/deactivate`);
                    invalidateStudentFormMeta();
                    toast('کارمند غیرفعال شد', 'success');
                    ctl.patch(res.data);
                  } catch (err) { toastError(err); }
                })
              }, icon('x', 15))
            : el('button', {
                class: 'btn btn--soft btn--sm', title: 'فعال‌سازی', 'aria-label': 'فعال‌سازی',
                onclick: async (e) => lockBtn(e.currentTarget, async () => {
                  try {
                    const res = await api.post(`/api/staff/${s.id}/activate`);
                    invalidateStudentFormMeta();
                    toast('کارمند فعال شد', 'success');
                    ctl.patch(res.data);
                  } catch (err) { toastError(err); }
                })
              }, icon('check', 15)),
          el('button', {
            class: 'btn btn--danger btn--sm', title: 'حذف کامل — فقط اگر هیچ سابقه‌ای نداشته باشد', 'aria-label': 'حذف کامل — فقط اگر هیچ سابقه‌ای نداشته باشد',
            onclick: async (e) => lockBtn(e.currentTarget, async () => {
              if (!(await confirmModal({ title: 'حذف کامل همکار', message: `«${s.fullName}» به‌کلی پاک می‌شود و دیگر وارد نمی‌شود — برای ثبت‌های اشتباه یا تکراری. اگر نوبت/سابقهٔ کاری دارد حذف ممکن نیست (از «غیرفعال‌سازی» استفاده کنید). برگشت ندارد.`, confirmLabel: 'حذف کن', danger: true }))) return;
              try {
                await api.del(`/api/staff/${s.id}`);
                toast('همکار حذف شد', 'success');
                ctl.remove(s.id);
              } catch (err) { toastError(err); }
            })
          }, icon('trash', 15))
        )
    }
  ];
  const colCount = columns.length;
  const thead = el('thead', {}, el('tr', {}, columns.map((c) => el('th', { scope: 'col', align: c.align ? c.align : null, style: c.align ? { textAlign: c.align } : null }, c.label))));
  const tbody = el('tbody');
  const table = el('div', { class: 'table-wrap' }, el('table', { class: 'table' }, thead, tbody));

  function matchesFilter(s) {
    if (filter === 'true') return Boolean(s.active);
    if (filter === 'false') return !s.active;
    return true;
  }

  function rowEl(s) {
    return el(
      'tr',
      { dataset: { id: String(s.id) } },
      columns.map((c) =>
        el('td', { style: c.align ? { textAlign: c.align } : null, dataset: { label: c.label } }, c.render ? c.render(s) : s[c.key] ?? '—')
      )
    );
  }

  function emptyRow() {
    return el('tr', {}, el('td', { colspan: colCount, style: { padding: 'var(--sp-2)' } },
      emptyState({
        iconName: 'users',
        title: 'هنوز کارمندی ثبت نشده',
        hint: 'اولین کارمند (مدیر، درمانگر یا منشی) را اضافه کنید.',
        actionLabel: 'همکار جدید',
        onAction: () => openStaffForm(null, ctl)
      })));
  }

  function renderTbody(list) {
    rows = list;
    const visible = list.filter(matchesFilter);
    countBadge.textContent = `نتیجه: ${fa(visible.length)} نفر`;
    tbody.replaceChildren(...(visible.length ? visible.map((s) => rowEl(s)) : [emptyRow()]));
  }

  function updateCountBadge() {
    countBadge.textContent = `نتیجه: ${fa(rows.filter(matchesFilter).length)} نفر`;
  }

  let gen = 0;
  async function refreshRows() {
    const myGen = ++gen;
    try {
      const res = await api.get(`/api/staff${filter ? `?active=${filter}` : ''}`);
      if (myGen !== gen || !tbody.isConnected) return;
      renderTbody(res.data ?? []);
    } catch (err) {
      if (myGen !== gen || !tbody.isConnected) return;
      tbody.replaceChildren(el('tr', {}, el('td', { colspan: colCount, style: { padding: 'var(--sp-2)' } },
        emptyState({ iconName: 'alert', title: 'خطا در بارگذاری', hint: err?.message ?? 'خطای نامشخص' }))));
    }
  }

  function ensureNonEmptyPaint() {
    setTimeout(() => {
      if (tbody.isConnected && !tbody.querySelector('tr[data-id]')) renderTbody(rows);
    }, 320);
  }

  const ctl = {
    patch(s) {
      if (!s?.id || !tbody.isConnected) { ctl.quietSync(); return; }
      rows = rows.map((r) => (r.id === s.id ? s : r));
      const old = tbody.querySelector(`tr[data-id="${CSS.escape(String(s.id))}"]`);
      if (!old) { ctl.quietSync(); return; }
      if (!matchesFilter(s)) { collapseRemove(old); updateCountBadge(); ensureNonEmptyPaint(); return; }
      const fresh = rowEl(s);
      old.replaceWith(fresh);
      flashNode(fresh);
    },
    remove(id) {
      rows = rows.filter((r) => r.id !== id);
      const old = tbody.querySelector(`tr[data-id="${CSS.escape(String(id))}"]`);
      if (old) { collapseRemove(old); updateCountBadge(); ensureNonEmptyPaint(); }
    },
    quietSync: refreshRows
  };

  const countBadge = el('span', { class: 'badge badge--neutral', title: 'شمار نتیجهٔ فیلتر فعلی' });

  const toolbar = el(
    'div',
    { class: 'toolbar' },
    el('select', { class: 'select', 'aria-label': 'فیلتر وضعیت کارکنان', onchange: (e) => { filter = e.target.value; refreshRows(); } },
      el('option', { value: '', selected: filter === '' }, 'همه کارکنان'),
      el('option', { value: 'true', selected: filter === 'true' }, 'فقط فعال'),
      el('option', { value: 'false', selected: filter === 'false' }, 'فقط غیرفعال')
    ),
    el('div', { class: 'spacer' }),
    el('button', { class: 'btn btn--primary btn--sm', onclick: () => openStaffForm(null, ctl) }, icon('plus', 16), 'همکار جدید')
  );

  const boardMount = el('div', {});

  container.replaceChildren(
    el('div', { class: 'page-head' },
      el('h2', { class: 'page-head__title' }, 'کارکنان'),
      countBadge
    ),
    toolbar,
    el('div', { class: 'card card__body--flush card--table' }, table),
    el('div', { class: 'page-head', style: { marginTop: 'var(--sp-5)' } },
      el('div', { class: 'page-head__title' }, icon('trophy', 18), ' تابلوی پیشرفت درمانگران'),
      el('span', { class: 'cell-sub' }, 'امتیاز سراسری از فعالیت واقعی و محتوای تولیدشده — محاسبهٔ زنده')),
    boardMount
  );
  renderProgressBoardCard(boardMount);
  renderTbody(rows);
}

function openStaffForm(member, ctl) {
  const isSupervisorRole = (r) => r === 'supervisor';
  const phoneField = {
    name: 'phone', label: 'شماره تلفن', type: 'tel', ltr: true,
    required: !isSupervisorRole(member?.role),
    value: member?.phone, hint: 'مثلاً ۰۹۱۲۱۲۳۴۵۶۷ — برای نقش ناظر اختیاری است', placeholder: '09121234567'
  };
  const nidField = {
    name: 'national_id', label: 'کد ملی', type: 'text', ltr: true,
    required: !isSupervisorRole(member?.role),
    value: member?.nationalId, hint: '۱۰ رقم — با checksum اعتبارسنجی می‌شود؛ برای نقش ناظر اختیاری است', placeholder: 'XXXXXXXXXX', maxlength: 10
  };
  formModal({
    title: member ? 'ویرایش کارمند' : 'همکار جدید',
    fields: [
      { name: 'full_name', label: 'نام و نام خانوادگی', required: true, value: member?.fullName },
      phoneField,
      nidField,
      { name: 'username', label: 'نام کاربری ورود', required: true, ltr: true, value: member?.username, hint: 'فقط حروف لاتین، عدد و نقطه، خط تیره و زیرخط', placeholder: 'manager' },
      {
        name: 'password',
        label: member ? 'رمز عبور جدید (اختیاری)' : 'رمز عبور (اختیاری)',
        type: 'password',
        ltr: true,
        hint: member ? 'خالی = رمز فعلی حفظ می‌شود' : 'خالی = رمز تصادفی ساخته می‌شود — هر وقت خواستید از «ویرایش» تعیینش کنید'
      },
      {
        name: 'role', label: 'نقش', type: 'select', required: true,
        options: [
          { value: 'manager', label: 'مدیر' },
          { value: 'therapist', label: 'درمانگر' },
          { value: 'secretary', label: 'منشی' },
          { value: 'supervisor', label: 'ناظر — فقط مشاهده (نام کاربری و رمز کافی است)' }
        ],
        value: member?.role ?? 'therapist',
        onChange: (val) => {
          const sup = isSupervisorRole(val);
          phoneField.required = !sup;
          nidField.required = !sup;
        }
      },
      member
        ? { name: 'notify_enabled', label: 'دریافت اعلان بله (نوبت جدید/تغییر/لغو)', type: 'switch', value: member.notifyEnabled }
        : null
    ].filter(Boolean),
    onSubmit: async (values) => {
      const base = {
        full_name: values.full_name,
        phone: values.phone || undefined,
        national_id: values.national_id || undefined,
        username: values.username,
        role: values.role
      };
      if (member) {
        const res = await api.patch(`/api/staff/${member.id}`, {
          ...base,
          notify_enabled: values.notify_enabled,
          password: values.password ? values.password : undefined
        });
        invalidateStudentFormMeta();
        toast('تغییرات ذخیره شد', 'success');
        ctl.patch(res.data);
      } else {
        await api.post('/api/staff', {
          ...base,
          password: values.password ? values.password : undefined
        });
        invalidateStudentFormMeta();
        toast('کارمند اضافه شد', 'success');
        ctl.quietSync();
      }
    }
  });
}

async function createBotLink(member) {
  try {
    const res = await api.post('/api/notifications/staff-links', { staff_id: member.id });
    await openBotLinkModal(res.data.code, {
      intro: `این کد/لینک را به ${member.fullName} بدهید تا گفتگوی باتش متصل شود:`,
      extraHint: 'پس از اتصال، اعلان نوبت‌ها و برنامه کلاس‌ها (/today و /week) دریافت می‌کند.'
    });
  } catch (err) {
    toastError(err);
  }
}
