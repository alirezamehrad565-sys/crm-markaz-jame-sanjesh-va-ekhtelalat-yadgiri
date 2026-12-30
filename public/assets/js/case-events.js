import { api } from './api.js';
import { fa, tehranTodayYmd, formatJalaliDateTime, formatJalaliNumeric } from './format.js';
import { el, icon, openModal, formModal, confirmModal, toast, toastError, statusBadge, scienceNote, copyText } from './ui.js';
import { TOOL_GUIDES } from './clinical-content.js';
import { jalaliDateInput } from './jalali-picker.js';
import { session } from './api.js';
import { typeIconNode } from './case-event-icons.js';
import { wechslerEventAnalysisSection } from './wechsler-profile.js';
const STATUS_LABELS = { draft: 'پیش‌نویس', completed: 'ثبت‌شده', pending_family: 'در انتظار خانواده', cancelled: 'لغوشده' };

function studentLabel(student) {
  return [student?.firstName, student?.lastName].filter(Boolean).join(' ').trim() || 'دانش‌آموز';
}

function lastTypeKey() {
  return `cs.caseEventLastType:${session.user?.staffId ?? 'anon'}`;
}

function readLastTypeId() {
  try { return localStorage.getItem(lastTypeKey()); } catch { return null; }
}

function writeLastTypeId(typeId) {
  try { localStorage.setItem(lastTypeKey(), typeId); } catch {}
}

export async function fetchCaseEventTypes(activeOnly = true) {
  const res = await api.get(`/api/case-events/types${activeOnly ? '?active=true' : ''}`);
  return res.data ?? [];
}

export function fillTargetOf(type) {
  if (type?.category === 'checklist' && type?.familyFillable) {
    if (type.audience === 'teacher') {
      return { key: 'teacher', group: 'teacher', label: 'معلم', badge: 'فرم معلم — با بله', badgeClass: 'badge--warning' };
    }
    if (type.audience === 'both') {
      return { key: 'family_teacher', group: 'family', label: 'خانواده و معلم', badge: 'فرم خانواده و معلم — با بله', badgeClass: 'badge--accent' };
    }
    return { key: 'family', group: 'family', label: 'خانواده', badge: 'فرم خانواده — با بله', badgeClass: 'badge--accent' };
  }
  return { key: 'therapist', group: 'therapist', label: 'درمانگر', badge: 'فرم درمانگر — همین‌جا در سایت', badgeClass: 'badge--info' };
}

const INFORMANT_LEGACY_PARENT_LABEL = 'پاسخ خانواده';
const INFORMANT_UNKNOWN_LABEL = 'منبع پاسخ نامشخص';
const TOOL_SOURCE_LABEL_MAX = 48;

function cleanText(value) {
  const s = String(value ?? '').replace(/\s+/g, ' ').trim();
  return s || null;
}

function informantNameOf(ev) {
  return cleanText(ev?.payload?.['teacher_binding']?.name)
    ?? cleanText(ev?.payload?.['teacher_name']?.value)
    ?? null;
}

export function informantBadgeOf(ev) {
  if (!ev) return null;
  const role = ev.informantRole;
  const name = informantNameOf(ev);
  if (role === 'parent') return { tone: 'accent', label: 'پاسخ والد' };
  if (role === 'teacher') return { tone: 'warning', label: name ? `پاسخ معلم: ${name}` : 'پاسخ معلم' };
  if (role === 'clinician') return { tone: 'info', label: 'ثبت متخصص' };
  if (role === undefined) {
    if (!ev.filledByChatId) return null;
    return { tone: 'accent', label: name ? `پاسخ معلم: ${name}` : INFORMANT_LEGACY_PARENT_LABEL };
  }
  return { tone: 'neutral', label: INFORMANT_UNKNOWN_LABEL };
}

export function informantBadgeNode(ev) {
  const badge = informantBadgeOf(ev);
  if (!badge) return null;
  return el('span', { class: `badge badge--${badge.tone}`, style: { fontSize: 'var(--fs-2xs)', padding: '1px 8px' } }, badge.label);
}

export function toolSourceBadgeOf(source) {
  const full = cleanText(source);
  if (!full) return null;
  const lead = full.split(/\s*—\s*/)[0].trim();
  const short = lead.length > TOOL_SOURCE_LABEL_MAX ? `${lead.slice(0, TOOL_SOURCE_LABEL_MAX - 1).trimEnd()}…` : lead;
  return { label: `مبدأ ابزار: ${short}`, title: full };
}

export function toolSourceBadgeNode(source) {
  const badge = toolSourceBadgeOf(source);
  if (!badge) return null;
  return el('span', {
    class: 'badge badge--neutral',
    title: badge.title,
    style: { fontSize: 'var(--fs-2xs)', padding: '1px 8px', fontWeight: 400 }
  }, badge.label);
}

let toolTypeMemo = { at: 0, list: [] };

async function toolSourceOfEvent(event, type = null) {
  const direct = cleanText(event?.toolSource) ?? cleanText(event?.typeToolSource) ?? cleanText(type?.toolSource);
  if (direct) return direct;
  if (type || (!event?.eventTypeId && !event?.typeKey)) return null;
  let list = toolTypeMemo.list;
  if (!list.length || Date.now() - toolTypeMemo.at > 60000) {
    try {
      list = await fetchCaseEventTypes(false);
      toolTypeMemo = { at: Date.now(), list };
    } catch {
      return null;
    }
  }
  const found = list.find((t) => event.eventTypeId && t.id === event.eventTypeId)
    ?? list.find((t) => event.typeKey && t.key === event.typeKey)
    ?? null;
  return cleanText(found?.toolSource);
}

export function canCreateCaseEvents() {
  return Boolean(session.user && ['manager', 'therapist'].includes(session.user.role));
}

export async function openCaseEventForm({ student, appointmentId = null, onSaved, defaultTypeId = null, defaultTypeKey = null, occurredYmd = null, onlyKeys = null, pickerTitle = null, previousEventRef = null }) {
  let types = [];
  try {
    types = await fetchCaseEventTypes(true);
  } catch (err) {
    toastError(err);
    return;
  }
  if (types.length === 0) {
    toast('هنوز نوعی رویداد ساخته نشده — مدیر از «فرم‌ها و پرسش‌نامه‌ها» نوع بسازد.');
    return;
  }
  const previousEvent = previousEventRef
    ? (() => {
        const t = types.find((x) => x.id === previousEventRef.eventTypeId) ?? null;
        return {
          at: previousEventRef.at,
          payload: previousEventRef.payload ?? {},
          typeName: t?.title ?? null,
          fields: t?.fields ?? []
        };
      })()
    : null;
  if (onlyKeys && onlyKeys.length > 0) {
    const allowed = new Set(onlyKeys);
    const filtered = types.filter((t) => allowed.has(t.key));
    if (filtered.length === 0) {
      toast('فرم مورد نظر در کتابخانه فعال نیست');
      return;
    }
    openTypePicker({ student, appointmentId, onSaved, allTypes: filtered, occurredYmd, pickerTitle, lockTypePick: false, previousEvent });
    return;
  }

  try {
    const wanted = defaultTypeId
      ? (types.find((t) => t.id === defaultTypeId) ?? null)
      : defaultTypeKey
        ? (types.find((t) => t.key === defaultTypeKey) ?? null)
        : (types.find((t) => t.id === readLastTypeId()) ?? null);
    const preferred = wanted && fillTargetOf(wanted).group === 'therapist' ? wanted : null;
    if (preferred) {
      openDynamicForm({
        student,
        type: preferred,
        occurredYmd: occurredYmd || tehranTodayYmd(),
        appointmentId,
        onSaved,
        allTypes: types,
        previousEvent
      });
      return;
    }

    openTypePicker({ student, appointmentId, onSaved, allTypes: types, occurredYmd, previousEvent });
  } catch (err) {
    toastError(err);
  }
}

function openTypePicker({ student, appointmentId = null, onSaved, allTypes, occurredYmd = null, pickerTitle = null, previousEvent = null }) {
  const types = allTypes ?? [];

  const rank = { session: 0, checklist: 1, note: 2 };
  const ordered = [...types].sort((a, b) => (rank[a.category] ?? 3) - (rank[b.category] ?? 3));
  const byTarget = { therapist: [], family: [], teacher: [] };
  for (const t of ordered) byTarget[fillTargetOf(t).group].push(t);

  const searchInput = el('input', {
    class: 'input', type: 'search', placeholder: 'جستجوی فرم…',
    style: { marginBottom: 'var(--sp-3)', width: '100%' }, autocomplete: 'off'
  });

  const therapistList = byTarget.therapist;
  const dateCtl = therapistList.length > 0 ? jalaliDateInput({ value: occurredYmd || tehranTodayYmd() }) : null;
  const hiddenYmd = dateCtl?.hiddenInput ?? null;
  const dateWrap = dateCtl
    ? el('div', { class: 'field', style: { maxWidth: '260px', marginBottom: 'var(--sp-3)' } },
        el('label', { class: 'field__label' }, 'تاریخ وقوع (فرم‌های درمانگر)'),
        dateCtl.root
      )
    : null;

  const sendByBale = (t) => {
    close();
    openChecklistSendModal({ student, typeId: t.id, onSent: (created) => onSaved?.(created) });
  };

  const groups = [
    {
      key: 'therapist',
      title: 'پر کردن توسط درمانگر — همین‌جا در سایت باز می‌شود',
      tone: 'info',
      list: therapistList,
      before: dateWrap,
      pick: (t) => openDynamicForm({
        student, type: t,
        occurredYmd: hiddenYmd?.value || occurredYmd || tehranTodayYmd(),
        appointmentId, onSaved, allTypes: types, previousEvent
      })
    },
    {
      key: 'family',
      title: 'پر کردن توسط خانواده — پیام بله برای ولیّ ارسال می‌شود',
      tone: 'accent',
      list: byTarget.family,
      before: null,
      pick: sendByBale
    },
    {
      key: 'teacher',
      title: 'پر کردن توسط معلم — پیام بله به چت کلاس ارسال می‌شود',
      tone: 'warning',
      list: byTarget.teacher,
      before: null,
      pick: sendByBale
    }
  ];

  const PURPOSE = {
    session: 'فرم ثبت جلسه/سنجش — پر کردن توسط شما',
    checklist: 'پرسش‌نامه رفتاری — پاسخ‌دهی با علامت زدن',
    note: 'یادداشت آزاد پرونده'
  };

  const gridWrap = el('div', { class: 'typegrid' });
  const modalRef = openModal({
    title: pickerTitle || `انتخاب فرم — ${studentLabel(student)}`,
    wide: true,
    body: el('div', {}, searchInput, gridWrap),
    actions: [(c) => el('button', { class: 'btn btn--ghost', onclick: c }, 'انصراف')]
  });
  const close = modalRef.close;

  const renderGrid = (query) => {
    const q = (query ?? '').trim().toLowerCase();
    gridWrap.replaceChildren();
    let shown = 0;
    for (const g of groups) {
      const list = !q
        ? g.list
        : g.list.filter((t) =>
            t.title.toLowerCase().includes(q) ||
            (t.description ?? '').toLowerCase().includes(q) ||
            (t.key ?? '').toLowerCase().includes(q));
      if (list.length === 0) continue;
      shown += list.length;
      gridWrap.appendChild(
        el('div', { class: 'typegrid__group' },
          el('div', { class: 'typegrid__group-title' },
            el('span', { class: `badge badge--${g.tone}` }, fillTargetOf(g.list[0]).label),
            g.title
          ),
          ...(g.before ? [g.before] : []),
          el('div', { class: 'typegrid__grid' },
            ...list.map((t) =>
              el('div', { class: 'typegrid__cell' },
                el('button', {
                  class: 'typegrid__item',
                  onclick: () => g.pick(t)
                },
                el('span', { class: 'typegrid__icon' }, typeIconNode(t.category, t.icon, 19)),
                el('span', { class: 'typegrid__text' },
                  el('b', {}, t.title),
                  el('span', { class: 'cell-sub' }, t.description || PURPOSE[t.category] || '')),
                el('span', { class: `badge ${fillTargetOf(t).badgeClass} typegrid__badge` }, fillTargetOf(t).label)
                ),
                scienceNote(TOOL_GUIDES[t.key])
              )
            )
          )
        )
      );
    }
    if (shown === 0) {
      gridWrap.appendChild(el('div', { class: 'cell-sub', style: { padding: 'var(--sp-4) 0', textAlign: 'center' } }, 'فرمی با این نام پیدا نشد'));
    }
  };
  renderGrid('');
  searchInput.addEventListener('input', () => renderGrid(searchInput.value));
}

function openDynamicForm({ student, type, occurredYmd, appointmentId, onSaved, allTypes = null, previousEvent = null }) {
  const fields = (type.fields ?? []).map((f) => fieldToForm(f));
  const target = fillTargetOf(type);
  const submitLabel = 'ثبت روی خط زمانی';
  const titleNode = el('span', { style: { display: 'inline-flex', alignItems: 'center', gap: '7px' } },
    typeIconNode(type.category, type.icon, 18),
    `${type.title} — ${studentLabel(student)}`);
  formModal({
    title: titleNode,
    wide: true,
    submitLabel,
    fields,
    secondary: {
      label: 'ذخیره پیش‌نویس',
      onClick: (values) => submitEvent({ student, type, occurredYmd, appointmentId, values, draft: true, onSaved })
    },
    onSubmit: async (values) => {
      await submitEvent({ student, type, occurredYmd, appointmentId, values, draft: false, onSaved });
      return true;
    }
  });

  try {
    const grids = document.querySelectorAll('.modal .form-grid');
    const form = grids[grids.length - 1];
    if (form) {
      const intro = (type.description ?? '').trim();
      if (intro) {
        form.prepend(el('div', { class: 'form-intro', style: { gridColumn: '1 / -1' } }, intro));
      }
      const guideNode = scienceNote(TOOL_GUIDES[type.key]);
      if (guideNode) {
        guideNode.style.gridColumn = '1 / -1';
        const introEl = form.querySelector('.form-intro');
        if (introEl) introEl.after(guideNode);
        else form.prepend(guideNode);
      }
      const changeBtn = allTypes && allTypes.length > 1
        ? el('button', {
            class: 'btn btn--ghost btn--sm',
            type: 'button',
            onclick: () => {
              const overlay = form.closest('.modal-overlay');
              if (overlay) {
                const xBtn = overlay.querySelector('.modal__head .btn--icon');
                if (xBtn) xBtn.click();
              }
              openTypePicker({ student, appointmentId, onSaved, allTypes, occurredYmd });
            }
          }, 'تغییر نوع فرم')
        : null;
      const bar = el('div', {
        class: 'muted form-grid__bar',
        style: { display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', fontSize: 'var(--fs-xs)', margin: '0 0 var(--sp-2)' }
      },
        icon('calendar', 13),
        el('span', {}, `تاریخ وقوع: ${fa(formatJalaliNumeric(occurredYmd || tehranTodayYmd()))}`),
        el('span', { class: `badge ${target.badgeClass}` }, `پرکننده: ${target.label}`),
        el('span', { style: { flex: 1 } }),
        changeBtn
      );
      form.prepend(bar);
      if (previousEvent) {
        const values = previousEvent.payload ?? {};
        const val = (k) => { const raw = values[k]?.value ?? values[k]; return (raw == null || String(raw).trim() === '') ? null : String(raw); };
        const prevRows = (previousEvent.fields ?? []).filter((f) => f.type !== 'heading').map((f) => {
          const v = val(f.key);
          return v ? el('div', { style: { display: 'flex', gap: '8px', flexWrap: 'wrap' } },
            el('span', { style: { fontWeight: 600 } }, `${f.label}:`),
            el('span', { class: 'cell-sub' }, v)) : null;
        }).filter(Boolean);
        const applyBtn = el('button', {
          class: 'btn btn--soft btn--sm', type: 'button',
          onclick: () => {
            let n = 0;
            for (const f of previousEvent.fields ?? []) {
              if (f.type === 'heading') continue;
              const v = val(f.key);
              if (!v) continue;
              const input = form.elements[f.key];
              if (!input || input.value) continue;
              const it = (input.type || '').toLowerCase();
              if (input.tagName === 'TEXTAREA' || input.tagName === 'SELECT' || it === 'text' || it === 'number') {
                input.value = v;
                input.dispatchEvent(new Event('input', { bubbles: true }));
                input.dispatchEvent(new Event('change', { bubbles: true }));
                n += 1;
              }
            }
            toast(n > 0 ? `${fa(n)} پاسخ از جلسه قبل آورده شد — مرور و به‌روز کنید` : 'فیلدها از قبل پر بودند — چیزی جایگزین نشد');
          }
        }, icon('clock', 14), 'بردن مقادیر جلسه قبل به فرم');
        bar.after(el('details', { style: { gridColumn: '1 / -1', background: 'var(--surface-2)', borderRadius: 'var(--radius-md)', padding: '10px 12px', marginBottom: 'var(--sp-2)' } },
          el('summary', { style: { cursor: 'pointer', fontWeight: 600 } },
            `ادامه از جلسه قبل — ${previousEvent.typeName ?? 'گزارش'} ثبت‌شده در ${formatJalaliNumeric(String(previousEvent.at).slice(0, 10))}`),
          prevRows.length > 0
            ? el('div', { style: { display: 'flex', flexDirection: 'column', gap: '4px', padding: '8px 0' } }, prevRows)
            : el('div', { class: 'cell-sub', style: { padding: '8px 0' } }, 'در گزارش قبلی پاسخی ثبت نشده بود.'),
          applyBtn));
      }
      const countable = (type.fields ?? []).filter((f) => f.type !== 'heading');
      if (countable.length >= 8) {
        const progressText = el('span', { style: { fontWeight: '600' } });
        const progressBar = el('div', { class: 'form-progress__bar' }, el('div', { class: 'form-progress__fill' }));
        const progress = el('div', { class: 'form-progress', style: { gridColumn: '1 / -1' } }, progressText, progressBar);
        const update = () => {
          let answered = 0;
          for (const f of countable) {
            const input = form.elements[f.key];
            if (input && input.value && String(input.value).trim() !== '') answered += 1;
          }
          progressText.textContent = `پاسخ داده‌شده: ${fa(answered)} از ${fa(countable.length)}`;
          progressBar.firstChild.style.transform = `scaleX(${Math.round((answered * 100) / countable.length) / 100})`;
        };
        form.addEventListener('change', update);
        form.addEventListener('input', update);
        form.prepend(progress);
        update();
      }
    }
  } catch {}
}

async function submitEvent({ student, type, occurredYmd, appointmentId, values, draft, onSaved }) {
  const body = { eventTypeId: type.id, values: {}, draft };
  if (occurredYmd) body.occurredAt = `${occurredYmd}T12:00:00.000Z`;
  if (appointmentId) body.appointmentId = appointmentId;
  for (const f of type.fields) {
    const raw = values[f.key];
    if (raw === undefined || raw === null || String(raw).trim() === '') {
      body.values[f.key] = null;
    } else if (f.type === 'number' || f.type === 'scale') {
      body.values[f.key] = Number(raw);
    } else {
      body.values[f.key] = String(raw).trim();
    }
  }
  const res = await api.post(`/api/students/${student.id}/case-events`, body);
  if (!draft) writeLastTypeId(type.id);
  toast(draft ? 'پیش‌نویس ذخیره شد — بعداً از جزئیات نهایی کنید' : 'گزارش روی خط زمانی ثبت شد');
  onSaved?.(res.data);
}

function fieldToForm(f) {
  if (f.type === 'heading') {
    return { name: f.key, label: f.label, type: 'heading', span: 2 };
  }
  const base = { name: f.key, label: f.label + (f.required ? '' : ' (اختیاری)'), required: Boolean(f.required), span: 2 };
  switch (f.type) {
    case 'longtext':
      return { ...base, type: 'textarea', rows: 4 };
    case 'text':
      return { ...base, type: 'text' };
    case 'number':
      return { ...base, type: 'number' };
    case 'scale':
      if (f.scaleLabels && f.scaleLabels.length > 0) {
        return { ...base, type: 'chips', labels: f.scaleLabels, hint: 'یکی از گزینه‌ها را انتخاب کنید' };
      }
      return { ...base, type: 'number', min: 0, max: f.scaleMax ?? 3, hint: `نمره ۰ تا ${fa(f.scaleMax ?? 3)}` };
    case 'select':
      return {
        ...base,
        type: 'select',
        options: (f.options ?? []).map((o) => ({ value: o, label: o }))
      };
    default:
      return { ...base, type: 'text' };
  }
}

function renderFilesSection(event, canEdit, onChanged) {
  const wrap = el('div', {});
  const listWrap = el('div', {});
  wrap.appendChild(el('div', { style: { margin: '14px 0 6px', fontWeight: '600', display: 'flex', alignItems: 'center', gap: '6px' } }, icon('clip', 15), 'پیوست‌ها'));

  async function reload() {
    let files = [];
    try {
      files = (await api.get(`/api/case-events/${event.id}/files`)).data ?? [];
    } catch {
      files = [];
    }
    listWrap.replaceChildren(
      ...(files.length === 0
        ? [el('p', { class: 'cell-sub' }, 'پیوستی ثبت نشده است.')]
        : files.map((f) =>
            el('div', { style: { display: 'flex', alignItems: 'center', gap: '8px', padding: '6px 0', borderBottom: '1px solid var(--line)' } },
              el('span', { style: { flex: '1', display: 'inline-flex', alignItems: 'center', gap: '6px', minWidth: '0' } }, icon('file', 14), el('span', { style: { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } }, f.filename)),
              el('span', { class: 'cell-sub' }, `${fa(Math.max(1, Math.round(f.sizeBytes / 1024)))} KB`),
              el('a', { class: 'btn btn--ghost btn--sm', href: `/api/case-events/${event.id}/files/${f.id}`, target: '_blank', rel: 'noopener' }, 'دانلود'),
              canEdit
                ? el('button', {
                    class: 'btn btn--danger btn--sm',
                    onclick: async () => {
                      const ok = await confirmModal({ title: 'حذف پیوست', message: `«${f.filename}» حذف شود؟`, confirmLabel: 'حذف', danger: true });
                      if (!ok) return;
                      try {
                        await api.del(`/api/case-events/${event.id}/files/${f.id}`);
                        toast('پیوست حذف شد');
                        reload();
                        onChanged?.();
                      } catch (err) {
                        toastError(err);
                      }
                    }
                  }, 'حذف')
                : null
            )
          ))
    );
  }

  if (canEdit && event.status !== 'cancelled') {
    const fileInput = el('input', { type: 'file', style: { display: 'none' }, accept: '.pdf,.png,.jpg,.jpeg,.webp,.doc,.docx,.xls,.xlsx,.txt,.csv' });
    const upBtn = el('button', { class: 'btn btn--ghost btn--sm', style: { marginBottom: '8px' } }, icon('plus', 14), 'افزودن پیوست');
    upBtn.addEventListener('click', () => fileInput.click());
    fileInput.addEventListener('change', async () => {
      const file = fileInput.files?.[0];
      if (!file) return;
      if (file.size > 512 * 1024) {
        toast('حجم فایل بیش از ۵۱۲ کیلوبایت است', 'warning');
        fileInput.value = '';
        return;
      }
      upBtn.disabled = true;
      try {
        const b64 = await new Promise((resolve, reject) => {
          const r = new FileReader();
          r.onload = () => resolve(String(r.result));
          r.onerror = reject;
          r.readAsDataURL(file);
        });
        await api.post(`/api/case-events/${event.id}/files`, {
          filename: file.name,
          mime_type: file.type || 'application/octet-stream',
          content_b64: b64
        });
        toast('پیوست افزوده شد');
        reload();
        onChanged?.();
      } catch (err) {
        toastError(err);
      } finally {
        upBtn.disabled = false;
        fileInput.value = '';
      }
    });
    wrap.appendChild(upBtn);
    wrap.appendChild(fileInput);
  }

  wrap.appendChild(listWrap);
  reload();
  return wrap;
}

function surveyConcernTone(level) {
  return level === 'high' ? 'error' : level === 'medium' ? 'warning' : 'success';
}

function surveyAnalysisSection(sv) {
  const wrap = el('div', { style: { display: 'flex', flexDirection: 'column', gap: '10px', marginBottom: '12px' } });
  if (sv.level) wrap.appendChild(el('div', {
    class: `badge badge--${surveyConcernTone(sv.level)}`,
    style: { fontSize: 'var(--fs-xs)', padding: '8px 12px', whiteSpace: 'normal', textAlign: 'right', lineHeight: 'var(--lh-body)' }
  }, `تحلیل توصیفی پاسخ خانواده: ${fa(sv.concerning)} نشانه از ${fa(sv.answered)} پاسخ (${fa(sv.concern_pct)}٪) — سطح کلی: ${sv.level_label}`));
  if (sv.interpretation) wrap.appendChild(el('div', {
    style: { background: 'var(--surface-2)', borderRadius: 'var(--radius-md)', padding: '12px 14px', whiteSpace: 'pre-wrap', fontSize: 'var(--fs-xs)', lineHeight: 'var(--lh-relaxed)' }
  }, el('b', { style: { display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '4px' } }, icon('compass', 14), 'تفسیر توصیفی سامانه'), sv.interpretation));
  if (sv.grouped_by !== 'none' && sv.domains && sv.domains.length > 0) {
    const domWrap = el('div', { style: { display: 'flex', flexDirection: 'column', gap: '8px' } },
      el('b', { style: { fontSize: 'var(--fs-xs)' } }, 'نرخ نشانه‌ها به تفکیک بخش فرم'));
    for (const d of sv.domains) {
      const barColor = d.concern_pct >= 50 ? 'var(--danger)' : d.concern_pct >= 20 ? 'var(--warning)' : 'var(--success)';
      domWrap.appendChild(el('div', {},
        el('div', { style: { display: 'flex', justifyContent: 'space-between', gap: '8px', fontSize: 'var(--fs-2xs)', marginBottom: '3px' } },
          el('span', {}, d.name),
          el('span', { class: 'cell-sub' }, `${fa(d.concerning)} از ${fa(d.answered)} — ${fa(d.concern_pct)}٪`)),
        el('div', { style: { height: '7px', borderRadius: '4px', background: 'var(--surface-2)', overflow: 'hidden' } },
          el('div', { style: { height: '100%', width: `${d.concern_pct}%`, borderRadius: '4px', background: barColor } }))));
    }
    wrap.appendChild(domWrap);
  }
  if (sv.flagged && sv.flagged.length > 0) {
    const flagWrap = el('div', { style: { background: 'var(--surface-2)', borderRadius: 'var(--radius-md)', padding: '12px 14px' } },
      el('b', { style: { fontSize: 'var(--fs-xs)', marginBottom: '6px', display: 'block' } }, `گویه‌های نشانه‌دار (${fa(sv.flagged.length)} مورد)`));
    for (const fl of sv.flagged) {
      flagWrap.appendChild(el('div', { style: { display: 'flex', alignItems: 'baseline', gap: '8px', padding: '5px 0', borderBottom: '1px solid var(--line)', fontSize: 'var(--fs-xs)' } },
        el('span', { style: { flex: '1', minWidth: '0' } }, fl.question),
        el('span', { class: 'cell-sub', style: { whiteSpace: 'nowrap' } }, `«${fl.answer}»`)));
    }
    wrap.appendChild(flagWrap);
  }
  return wrap;
}

export function openCaseEventDetail(event, { onChanged, type = null } = {}) {
  const canEdit = Boolean(session.user && ['manager', 'therapist'].includes(session.user.role));
  const body = el('div', {});

  const toolSlot = el('span', {});
  const head = el('div', { style: { display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap', marginBottom: '10px' } },
    (() => {
      const STATUS_TONE = { draft: 'warning', completed: 'success', pending_family: 'primary', cancelled: 'error' };
      return el('span', { class: `badge badge--${STATUS_TONE[event.status] ?? 'neutral'}` }, STATUS_LABELS[event.status] ?? event.status);
    })(),
    el('span', { class: 'cell-sub' }, formatJalaliDateTime(event.occurredAt)),
    informantBadgeNode(event),
    toolSlot,
    event.staffName ? el('span', { class: 'cell-sub' }, `ثبت: ${event.staffName}`) : null
  );
  body.appendChild(head);
  toolSourceOfEvent(event, type).then((src) => {
    const node = toolSourceBadgeNode(src);
    if (node) toolSlot.replaceWith(node);
  });

  const a = event.analysis;
  if (a && a.survey) {
    body.appendChild(surveyAnalysisSection(a.survey));
  }
  if (event.analysis) {
    const maxTotal = event.analysis.maxScore ?? event.analysis.total * 3;
    const bandTone = (event.analysis.band ?? '').includes('جدی') ? 'error' : (event.analysis.band ?? '').includes('توجه') ? 'warning' : 'success';
    if (!a.survey) {
      body.appendChild(el('div', {
        class: `badge badge--${bandTone}`,
        style: { fontSize: 'var(--fs-xs)', padding: '8px 12px', marginBottom: '12px' }
      }, `امتیاز تحلیل: ${fa(event.analysis.score)} از ${fa(maxTotal)}${event.analysis.band ? ` — ${event.analysis.band}` : ''}`));
    }

    if (a.interpretation && !a.survey) {
      body.appendChild(el('div', {
        style: { background: 'var(--surface-2)', borderRadius: 'var(--radius-md)', padding: '12px 14px', marginBottom: '12px', whiteSpace: 'pre-wrap', fontSize: 'var(--fs-xs)', lineHeight: 'var(--lh-relaxed)' }
      },
      el('b', { style: { display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '4px' } }, icon('compass', 14), 'تفسیر خودکار سامانه'),
      a.interpretation));
    }
    if (!a.survey && a.subscaleScores && a.subscaleScores.length > 0) {
      const subWrap = el('div', { style: { display: 'flex', flexDirection: 'column', gap: '8px', marginBottom: '12px' } },
        el('b', { style: { fontSize: 'var(--fs-xs)' } }, 'نیمرخ زیرمقیاس‌ها'));
      for (const s of a.subscaleScores) {
        const pct = s.max > 0 ? Math.round((s.score / s.max) * 100) : 0;
        const barColor = s.color === 'danger' ? 'var(--danger)' : s.color === 'warn' ? 'var(--warning)' : 'var(--success)';
        subWrap.appendChild(el('div', {},
          el('div', { style: { display: 'flex', justifyContent: 'space-between', fontSize: 'var(--fs-2xs)', marginBottom: '3px' } },
            el('span', {}, s.name),
            el('span', { class: 'cell-sub' }, `${fa(s.score)} از ${fa(s.max)}${s.band ? ` — ${s.band}` : ''}`)),
          el('div', { style: { height: '7px', borderRadius: '4px', background: 'var(--surface-2)', overflow: 'hidden' } },
            el('div', { style: { height: '100%', width: `${pct}%`, borderRadius: '4px', background: barColor } }))
        ));
      }
      body.appendChild(subWrap);
    }
    if (a.flags && a.flags.length > 0) {
      body.appendChild(el('div', { class: 'badge badge--error', style: { fontSize: 'var(--fs-2xs)', padding: '7px 10px', marginBottom: '12px', whiteSpace: 'normal', textAlign: 'right', lineHeight: 'var(--lh-body)' } },
        `آیتم بحرانی (${fa(a.flags.length)}): ${a.flags.map((fl) => fl.label).join('، ')}`));
    }

    if (event.typeKey === 'ce-home-monitor-v2') {
      let focus = null;
      try {
        const raw = event.payload?.['_monitor_focus']?.value;
        if (raw) focus = JSON.parse(String(raw));
      } catch {}
      if (focus && Array.isArray(focus.items) && focus.items.length > 0) {
        const subById = new Map((a.subscaleScores ?? []).map((s) => [s.id, s]));
        const rows = focus.items.map((f) => {
          const sub = subById.get(f.key);
          const verdict = !sub
            ? { label: 'در این دوره پاسخ نیامده', cls: 'badge--neutral' }
            : sub.color === 'danger'
              ? { label: 'هم‌سو — خانه هم پررنگ گزارش کرده', cls: 'badge--error' }
              : sub.color === 'warn'
                ? { label: 'در حد گزارش — قابل قبول', cls: 'badge--warning' }
                : { label: 'خانه آرام‌تر گزارش می‌کند — بازبینی جمع‌بندی', cls: 'badge--success' };
          return el('div', { style: { display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', padding: '7px 0', borderBottom: '1px solid var(--line)' } },
            el('b', { style: { flex: '1', minWidth: '0', fontSize: 'var(--fs-xs)' } }, f.titleFa ?? f.key),
            el('span', { class: 'badge badge--neutral' }, `جمع‌بندی: ${f.level}`),
            sub ? el('span', { class: 'cell-sub' }, `${fa(sub.score)} از ${fa(sub.max)}${sub.band ? ` — ${sub.band}` : ''}`) : null,
            el('span', { class: `badge ${verdict.cls}` }, verdict.label)
          );
        });
        body.appendChild(el('div', { style: { background: 'var(--surface-2)', borderRadius: 'var(--radius-md)', padding: '12px 14px', marginBottom: '12px' } },
          el('b', { style: { display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '4px' } }, icon('target', 14), 'هم‌سویی با جمع‌بندی تشخیصی'),
          el('div', { class: 'cell-sub', style: { marginBottom: '6px' } }, focus.coherence ? `انسجام آخرین جمع‌بندی: ${focus.coherence}` : null),
          ...rows
        ));
      }
    }
  }

  if (event.status === 'pending_family') {
    body.appendChild(el('div', { class: 'badge badge--warning', style: { marginBottom: '12px' } }, 'در انتظار پاسخ خانواده — با دکمه «چک‌لیست‌های من» بات پر می‌شود'));
  }
  if (event.status === 'draft') {
    body.appendChild(el('div', { class: 'badge badge--warning', style: { marginBottom: '12px' } }, 'پیش‌نویس — پس از تکمیل فیلدهای الزامی نهایی کنید'));
  }

  const payload = event.payload ?? {};
  const hasEngineOutput = 'engine_output' in payload && String(payload['engine_output']?.value ?? '').length > 0;
  let wEng = null;
  if (hasEngineOutput) {
    try {
      const c = JSON.parse(String(payload['engine_output'].value));
      if (c && c.ok) wEng = c;
    } catch {}
  }
  const keys = Object.keys(payload).filter((k) => k !== 'engine_output' && !k.startsWith('_') && payload[k] && String(payload[k].value ?? '').length > 0);
  if (wEng) {
    const wSection = wechslerEventAnalysisSection(wEng);
    if (wSection) body.appendChild(wSection);
    body.appendChild(el('div', { style: { display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '10px' } },
      el('span', { class: 'badge badge--accent' }, 'تحلیل خودکار وکسلر ۴ ثبت شد')
    ));
  } else if (hasEngineOutput) {
    body.appendChild(el('div', { style: { display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '10px' } },
      el('span', { class: 'badge badge--accent' }, 'تحلیل خودکار وکسلر ۴ ثبت شد'),
      el('span', { class: 'cell-sub' }, 'شاخص‌ها و نیم‌رخ در تب تفسیر بالینی نمایش داده می‌شود')
    ));
  }
  if (keys.length === 0) {
    body.appendChild(el('p', { class: 'cell-sub' }, hasEngineOutput ? 'نمره خام ثبت و تحلیل خودکار انجام شد.' : 'هنوز پاسخی ثبت نشده است.'));
  } else {
    const list = el('div', { class: 'info-list' });
    for (const k of keys) {
      list.appendChild(el('div', { style: { padding: '8px 0', borderBottom: '1px solid var(--line)' } },
        el('div', { style: { fontSize: 'var(--fs-2xs)', color: 'var(--muted)', marginBottom: '2px' } }, payload[k].label),
        el('div', { style: { whiteSpace: 'pre-wrap' } }, payload[k].value)
      ));
    }
    body.appendChild(list);
  }

  body.appendChild(renderFilesSection(event, canEdit, onChanged));

  const detailTitle = el('span', { style: { display: 'inline-flex', alignItems: 'center', gap: '7px' } },
    typeIconNode(event.typeCategory, event.typeIcon, 18),
    `رویداد: ${event.typeTitle}`);
  openModal({
    title: detailTitle,
    wide: true,
    body,
    actions: [
      canEdit && event.status === 'draft'
        ? (close) =>
            el('button', {
              class: 'btn btn--primary',
              onclick: async () => {
                try {
                  await api.post(`/api/case-events/${event.id}/finalize`, {});
                  toast('گزارش نهایی شد و روی خط زمانی ثبت شد');
                  onChanged?.();
                  close();
                } catch (err) {
                  toastError(err);
                }
              }
            }, icon('check', 15), 'نهایی‌سازی گزارش')
        : null,
      canEdit && event.status !== 'cancelled'
        ? (close) =>
            el('button', {
              class: 'btn btn--danger',
              onclick: async () => {
                const ok = await confirmModal({
                  title: 'لغو رویداد',
                  message: 'رویداد لغو شود؟ رویدادهای لغوشده با حالت کم‌رنگ در خط زمانی می‌مانند.',
                  confirmLabel: 'لغو رویداد',
                  danger: true
                });
                if (!ok) return;
                try {
                  await api.post(`/api/case-events/${event.id}/cancel`, {});
                  toast('رویداد لغو شد');
                  onChanged?.();
                  close();
                } catch (err) {
                  toastError(err);
                }
              }
            }, 'لغو رویداد')
        : null,
      session.user?.role === 'manager'
        ? (close) =>
            el('button', {
              class: 'btn btn--danger',
              onclick: async () => {
                const ok = await confirmModal({
                  title: 'حذف رویداد (مدیر)',
                  message: 'رویداد برای همیشه از پرونده حذف شود؟ از همه فهرست‌ها و خط زمانی پنهان می‌شود و این عمل در گزارش رخدادها ثبت می‌گردد.',
                  confirmLabel: 'حذف رویداد',
                  danger: true
                });
                if (!ok) return;
                try {
                  await api.del(`/api/case-events/${event.id}`);
                  toast('رویداد حذف شد');
                  onChanged?.();
                  close();
                } catch (err) {
                  toastError(err);
                }
              }
            }, 'حذف (مدیر)')
        : null,
      (close) => el('button', { class: 'btn btn--ghost', onclick: close }, 'بستن')
    ].filter(Boolean)
  });
}

export async function openChecklistSendModal({ student, typeId = null, onSent }) {
  if (!canCreateCaseEvents()) {
    toast('ثبت چک‌لیست برای نقش شما فعال نیست');
    return;
  }
  let suggestions = [];
  try {
    suggestions = (await api.get(`/api/students/${student.id}/case-events/suggest`)).data ?? [];
  } catch (err) {
    toastError(err);
    return;
  }
  const checklists = suggestions.filter(
    (s) => s.type.familyFillable && s.type.category === 'checklist'
  );
  if (checklists.length === 0) {
    toast('هنوز چک‌لیست قابل ارسالی در کتابخانه نیست — از «رویدادساز» اضافه کنید');
    return;
  }

  let teachers = [];
  try {
    teachers = (await api.get(`/api/students/${student.id}/teachers`)).data ?? [];
  } catch { teachers = []; }

  const preselected = checklists.find((s) => s.type.id === typeId) ?? null;
  const matchedCount = checklists.filter((s) => s.score > 0).length;
  const typeOptions = checklists.map((s) => ({
    value: s.type.id,
    label:
      s.type.title +
      (s.score > 0 ? ` — مناسب: ${s.matched.map((m) => m.name).join('، ')}` : '')
  }));

  const isTeacherFlow = (typeIdVal, audienceVal) => {
    const chosen = checklists.find((s) => s.type.id === typeIdVal);
    if (!chosen) return false;
    return chosen.type.audience === 'teacher' || audienceVal === 'teacher';
  };

  const teacherOptions = [
    ...teachers.map((t) => ({ value: t.id, label: `${t.name}${t.classLabel ? ` — ${t.classLabel}` : ''}` })),
    { value: '__new__', label: '＋ معلم تازه…' }
  ];

  formModal({
    title: `ارسال چک‌لیست — ${studentLabel(student)}`,
    wide: true,
    submitLabel: 'ارسال با بله',
    fields: [
      {
        name: 'type_id',
        label: matchedCount > 0 ? 'قالب چک‌لیست (گزینه‌های «مناسب» مطابق برچسب‌های او پیشنهاد شده‌اند)' : 'قالب چک‌لیست',
        type: 'select',
        required: true,
        options: typeOptions,
        value: preselected?.type.id ?? checklists[0]?.type.id,
        span: 2,
        onChange: (val, inputs) => {
          const show = isTeacherFlow(val, inputs.audience?.value) ? '' : 'none';
          for (const k of ['teacher_pick', 'teacher_new_name', 'teacher_new_class', 'teacher_new_contact']) {
            const field = inputs[k]?.closest('.field');
            if (field) field.style.display = show;
          }
          if (show === 'none' && inputs.teacher_pick) inputs.teacher_pick.value = '';
        }
      },
      {
        name: 'audience',
        label: 'گیرنده',
        type: 'select',
        required: true,
        options: [
          { value: 'family', label: 'خانواده (ولیّ‌های متصل بله)' },
          { value: 'teacher', label: 'معلم کلاس (چت متصل کلاس)' },
          { value: 'both', label: 'خانواده و معلم' }
        ],
        value: preselected?.type.audience ?? checklists[0]?.type.audience ?? 'family',
        hint: 'پیام بله شامل لینک امن فرم است — پاسخ‌دهنده بدون ورود به پنل، فرم را وب پر می‌کند.',
        span: 2,
        onChange: (val, inputs) => {
          const show = isTeacherFlow(inputs.type_id?.value, val) ? '' : 'none';
          for (const k of ['teacher_pick', 'teacher_new_name', 'teacher_new_class', 'teacher_new_contact']) {
            const field = inputs[k]?.closest('.field');
            if (field) field.style.display = show;
          }
          if (show === 'none' && inputs.teacher_pick) inputs.teacher_pick.value = '';
        }
      },
      {
        name: 'teacher_pick',
        label: 'انتخاب معلم — هر معلم لینک مستقل خودش را می‌گیرد',
        type: 'select',
        options: teacherOptions,
        placeholder: '— معلم را انتخاب کنید —',
        value: teachers.length === 1 ? teachers[0].id : '',
        hint: 'پاسخ فرم با نام همین معلم روی پرونده ثبت می‌شود («پاسخ معلم: نام معلم»).',
        span: 2,
        onChange: (val, inputs) => {
          const isNew = val === '__new__';
          for (const k of ['teacher_new_name', 'teacher_new_class', 'teacher_new_contact']) {
            const field = inputs[k]?.closest('.field');
            if (field) field.style.display = isNew ? '' : 'none';
          }
          if (isNew && inputs.teacher_new_name) inputs.teacher_new_name.focus();
        }
      },
      { name: 'teacher_new_name', label: 'نام و نام خانوادگی معلم تازه', type: 'text', span: 2, maxlength: 120 },
      { name: 'teacher_new_class', label: 'کلاس/درس (اختیاری — مثل «چهارم ب — ریاضی»)', type: 'text', span: 2, maxlength: 120 },
      { name: 'teacher_new_contact', label: 'راه ارتباطی معلم (اختیاری — تلفن/بله)', type: 'text', span: 2, maxlength: 60, ltr: true },
      {
        name: 'note',
        label: 'یادداشت برای گیرنده (اختیاری)',
        type: 'textarea',
        rows: 2,
        span: 2
      }
    ],
    onSubmit: async (v) => {
      const chosen = checklists.find((s) => s.type.id === v.type_id);
      if (!chosen) throw new Error('قالب نامعتبر است');
      const teacherFlow = isTeacherFlow(v.type_id, v.audience);
      let teacherName = null;
      let teacherId = null;
      if (teacherFlow) {
        if (v.teacher_pick === '__new__') {
          if (!v.teacher_new_name || v.teacher_new_name.trim().length < 2) {
            throw new Error('نام و نام خانوادگی معلم تازه را بنویسید');
          }
          const added = await api.post(`/api/students/${student.id}/teachers`, {
            name: v.teacher_new_name,
            class_label: v.teacher_new_class || undefined,
            contact: v.teacher_new_contact || undefined
          });
          teacherName = added.data.name;
          teacherId = added.data.id;
        } else if (v.teacher_pick) {
          const t = teachers.find((x) => x.id === v.teacher_pick);
          if (!t) throw new Error('معلم انتخابی پیدا نشد');
          teacherName = t.name;
          teacherId = t.id;
        } else {
          throw new Error('معلم فرم را انتخاب کنید — هر معلم لینک مستقل خودش را می‌گیرد');
        }
      }

      const created = await api.post(`/api/students/${student.id}/case-events`, {
        eventTypeId: chosen.type.id,
        values: {},
        draft: false
      });
      let send = null;
      let link = null;
      try {
        send = await api.post(`/api/case-events/${created.data.id}/send`, {
          audience: v.audience,
          note: v.note || null,
          teacher_name: teacherName,
          teacher_id: teacherId
        });
        link = send.data?.link ?? null;
        if (send.data.sent > 0) {
          toast(`پیام بله برای ${fa(send.data.sent)} نفر ارسال شد — نتیجه خودکار به پرونده برمی‌گردد`);
        } else {
          toast('همین حالا ارسال شده — برای یادآوری مجدد یک دقیقه بعد تلاش کنید', 'warning');
        }
      } catch (err) {
        if (!teacherName) throw err;
        const issued = await api.post(`/api/case-events/${created.data.id}/teacher-link`, {
          teacher_name: teacherName,
          teacher_id: teacherId
        });
        link = issued.data?.link ?? null;
        toast('چت کلاس در بله متصل نیست — لینک فرم آماده است؛ آن را کپی کنید و برای معلم بفرستید', 'warning');
      }
      onSent?.(created.data, send?.data ?? { sent: 0, targets: [], link });
      if (teacherName && link) openTeacherLinkResult({ link, teacherName, student });
      return true;
    }
  });

  try {
    const grids = document.querySelectorAll('.modal .form-grid');
    const form = grids[grids.length - 1];
    if (form) {
      const wrap = el('div', { style: { gridColumn: '1 / -1' } });
      const idToKey = new Map(checklists.map((s) => [s.type.id, s.type.key]));
      const renderGuide = () => {
        const sel = form.elements['type_id'];
        const guide = scienceNote(idToKey.has(sel?.value) ? TOOL_GUIDES[idToKey.get(sel.value)] : null);
        wrap.replaceChildren(...(guide ? [guide] : []));
      };
      renderGuide();
      const anchor = form.elements['type_id']?.closest('.field');
      if (anchor) anchor.after(wrap);
      else form.prepend(wrap);
      form.addEventListener('change', renderGuide);
    }
  } catch {}
}

function openTeacherLinkResult({ link, teacherName, student }) {
  const copyBtn = el('button', { class: 'btn btn--soft btn--sm' }, icon('copy', 15), 'کپی لینک');
  copyBtn.addEventListener('click', async () => {
    await copyText(link, 'لینک فرم کپی شد — برای معلم بفرستید', 'کپی خودکار ممکن نشد — لینک را دستی انتخاب کنید');
  });
  openModal({
    title: `لینک فرم معلم — ${teacherName}`,
    body: el('div', {},
      el('div', { class: 'cell-sub', style: { marginBottom: 'var(--sp-2)' } },
        `فرم «${studentLabel(student)}» برای این معلم ساخته شد؛ پاسخش با نام او روی پرونده ثبت می‌شود.`),
      el('div', { class: 'field', style: { marginBottom: 'var(--sp-2)' } },
        el('input', { class: 'input', type: 'text', readonly: true, dir: 'ltr', value: link, onclick: (e) => e.target.select() })),
      el('div', { class: 'cell-sub' }, 'چند معلم = چند لینک مستقل — برای هر معلم، ارسال را تکرار کنید.')
    ),
    actions: [
      () => copyBtn,
      (close) => el('button', { class: 'btn btn--primary', onclick: close }, 'بستن')
    ]
  });
}

export async function openChecklistBatchSendModal({ student, types, onDone }) {
  if (!canCreateCaseEvents()) {
    toast('ثبت چک‌لیست برای نقش شما فعال نیست');
    return;
  }
  const candidates = (types ?? []).filter((t) => t && t.familyFillable && t.category === 'checklist');
  if (candidates.length === 0) {
    toast('فرم قابل ارسالی در فهرست نیست');
    return;
  }

  let teachers = [];
  try {
    teachers = (await api.get(`/api/students/${student.id}/teachers`)).data ?? [];
  } catch { teachers = []; }

  const checked = new Map(candidates.map((t) => [t.id, true]));
  const audienceOf = (t) => (t.audience === 'teacher' ? 'teacher' : t.audience === 'both' ? 'both' : 'family');
  const needsTeacher = () => [...checked.values()].some(Boolean) &&
    candidates.some((t) => checked.get(t.id) && audienceOf(t) !== 'family');

  const listWrap = el('div', { class: 'batch-send__list', style: { display: 'flex', flexDirection: 'column', gap: '6px', margin: '0 0 var(--sp-3)' } });
  const teacherWrap = el('div', {});
  const noteInput = el('textarea', {
    class: 'input', rows: 2,
    placeholder: 'مثلاً: لطفاً تا آخر همین هفته پرش کنید — پاسخ درست و غلط ندارد.'
  });

  const rowOf = (t) => {
    const target = fillTargetOf(t);
    const cb = el('input', { type: 'checkbox', checked: true, style: { width: '17px', height: '17px', accentColor: 'var(--brand)', flex: 'none' } });
    cb.addEventListener('change', () => {
      checked.set(t.id, cb.checked);
      syncTeacher();
      syncFooter();
    });
    return el('label', {
      style: {
        display: 'flex', alignItems: 'flex-start', gap: '9px', padding: '9px 11px',
        background: 'var(--surface-2)', borderRadius: 'var(--radius-sm)', cursor: 'pointer'
      }
    },
      cb,
      el('span', { style: { flex: '1', minWidth: '0' } },
        el('b', { style: { fontSize: '13px', display: 'block' } }, t.title),
        el('span', { class: 'cell-sub', style: { fontSize: 'var(--fs-2xs)' } }, t.description || '')),
      el('span', { class: `badge ${target.badgeClass}`, style: { flex: 'none', alignSelf: 'center' } }, target.label)
    );
  };
  listWrap.append(...candidates.map(rowOf));

  const teacherOptions = [
    ...teachers.map((t) => ({ value: t.id, label: `${t.name}${t.classLabel ? ` — ${t.classLabel}` : ''}` })),
    { value: '__new__', label: '＋ معلم تازه…' }
  ];
  const teacherSel = el('select', { class: 'input' },
    el('option', { value: '' }, '— معلم را انتخاب کنید —'),
    ...teacherOptions.map((o) => el('option', { value: o.value }, o.label)));
  const newName = el('input', { class: 'input', type: 'text', maxlength: 120, placeholder: 'نام و نام خانوادگی معلم' });
  const newClass = el('input', { class: 'input', type: 'text', maxlength: 120, placeholder: 'کلاس/درس (اختیاری)' });
  const newContact = el('input', { class: 'input', type: 'text', maxlength: 60, dir: 'auto', placeholder: 'راه ارتباطی (اختیاری)' });
  const newWrap = el('div', { style: { display: 'none', flexDirection: 'column', gap: '6px', marginTop: '6px' } }, newName, newClass, newContact);
  teacherSel.addEventListener('change', () => {
    newWrap.style.display = teacherSel.value === '__new__' ? 'flex' : 'none';
    if (teacherSel.value === '__new__') newName.focus();
  });

  const syncTeacher = () => {
    const show = needsTeacher();
    teacherWrap.style.display = show ? '' : 'none';
    if (!show) teacherSel.value = '';
  };
  teacherWrap.append(
    el('div', { class: 'field', style: { margin: '0 0 var(--sp-3)' } },
      el('label', { class: 'field__label' }, 'معلم گیرنده فرم‌های مدرسه — هر معلم لینک مستقل خودش را می‌گیرد'),
      teacherSel, newWrap,
      el('div', { class: 'cell-sub', style: { marginTop: '4px' } }, 'پاسخ فرم با نام همین معلم روی پرونده ثبت می‌شود («پاسخ معلم: نام معلم»).')
    )
  );
  syncTeacher();

  const sendBtn = el('button', { class: 'btn btn--primary' }, icon('send', 15), 'ارسال با بله');
  const footNote = el('div', { class: 'cell-sub', style: { marginTop: '6px' } });
  const syncFooter = () => {
    const n = candidates.filter((t) => checked.get(t.id)).length;
    sendBtn.disabled = n === 0;
    footNote.textContent = n === 0 ? 'حداقل یک فرم را انتخاب کنید' : `${fa(n)} فرم انتخاب شده — هر فرم لینک امن و ۷ روز اعتبار خودش را می‌گیرد.`;
  };
  syncFooter();

  const modalRef = openModal({
    title: `ارسال گروهی فرم‌ها — ${studentLabel(student)}`,
    wide: true,
    body: el('div', {},
      el('div', { class: 'cell-sub', style: { margin: '0 0 var(--sp-2)' } }, 'فرم‌های لازم را تیک بزنید — همه یک‌جا ارسال می‌شوند:'),
      listWrap,
      teacherWrap,
      el('div', { class: 'field', style: { margin: '0 0 var(--sp-3)' } },
        el('label', { class: 'field__label' }, 'یادداشت برای گیرنده‌ها (اختیاری — به همه ضمیمه می‌شود)'),
        noteInput),
      footNote
    ),
    actions: [
      () => sendBtn,
      (close) => el('button', { class: 'btn btn--ghost', onclick: close }, 'انصراف')
    ]
  });
  const close = modalRef.close;

  sendBtn.addEventListener('click', async () => {
    const chosen = candidates.filter((t) => checked.get(t.id));
    if (chosen.length === 0) return;

    let teacherName = null;
    let teacherId = null;
    const anyTeacher = chosen.some((t) => audienceOf(t) !== 'family');
    if (anyTeacher) {
      if (teacherSel.value === '__new__') {
        if (!newName.value || newName.value.trim().length < 2) {
          toast('نام و نام خانوادگی معلم تازه را بنویسید', 'warning');
          newName.focus();
          return;
        }
        try {
          const added = await api.post(`/api/students/${student.id}/teachers`, {
            name: newName.value,
            class_label: newClass.value || undefined,
            contact: newContact.value || undefined
          });
          teacherName = added.data.name;
          teacherId = added.data.id;
        } catch (err) {
          toastError(err);
          return;
        }
      } else if (teacherSel.value) {
        const t = teachers.find((x) => x.id === teacherSel.value);
        if (!t) {
          toast('معلم انتخابی پیدا نشد', 'warning');
          return;
        }
        teacherName = t.name;
        teacherId = t.id;
      } else {
        toast('برای فرم‌های مدرسه، معلم را انتخاب کنید', 'warning');
        teacherSel.focus();
        return;
      }
    }

    sendBtn.disabled = true;
    sendBtn.replaceChildren(icon('hourglass', 15), `در حال ارسال ${fa(chosen.length)} فرم…`);
    const note = noteInput.value.trim() || null;
    const results = [];

    for (const t of chosen) {
      const audience = audienceOf(t);
      const item = { type: t, audience, sent: 0, link: null, error: null };
      try {
        const created = await api.post(`/api/students/${student.id}/case-events`, { eventTypeId: t.id, values: {}, draft: false });
        item.eventId = created.data.id;
        try {
          const send = await api.post(`/api/case-events/${created.data.id}/send`, {
            audience,
            note,
            teacher_name: teacherName,
            teacher_id: teacherId
          });
          item.sent = send.data?.sent ?? 0;
          item.link = send.data?.link ?? null;
        } catch (err) {
          if (teacherName && audience !== 'family') {
            const issued = await api.post(`/api/case-events/${created.data.id}/teacher-link`, {
              teacher_name: teacherName,
              teacher_id: teacherId
            });
            item.link = issued.data?.link ?? null;
            item.manual = true;
          } else {
            throw err;
          }
        }
      } catch (err) {
        item.error = err instanceof Error ? err.message : 'ارسال انجام نشد';
      }
      results.push(item);
    }

    const okItems = results.filter((r) => !r.error);
    const failItems = results.filter((r) => r.error);
    const sentCount = okItems.reduce((sum, r) => sum + (r.manual ? 0 : r.sent), 0);
    if (okItems.length > 0) {
      toast(
        sentCount > 0
          ? `${fa(okItems.length)} فرم ساخته شد و پیام بله برای ${fa(sentCount)} نفر رفت — نتیجه هر فرم خودکار به پرونده برمی‌گردد`
          : `${fa(okItems.length)} فرم ساخته شد — لینک‌ها آماده‌اند؛ برای معلم دستی بفرستید`,
        failItems.length ? 'warning' : 'success'
      );
    }
    for (const f of failItems) toastError(new Error(`${f.type.title}: ${f.error}`));

    const resultRows = results.map((r) => el('div', { style: { display: 'flex', alignItems: 'center', gap: '8px', padding: '7px 0', borderBottom: '1px solid var(--line)' } },
      r.error
        ? icon('alert', 15)
        : (r.manual ? icon('copy', 15) : icon('check', 15)),
      el('span', { style: { flex: '1', minWidth: '0' } },
        el('b', { style: { fontSize: '12.5px', display: 'block' } }, r.type.title),
        el('span', { class: 'cell-sub', style: { fontSize: 'var(--fs-2xs)' } },
          r.error ? r.error
            : r.manual ? 'چت کلاس متصل نیست — لینک زیر را دستی برای معلم بفرستید'
              : r.sent > 0 ? `پیام بله برای ${fa(r.sent)} نفر ارسال شد`
                : 'ساخته شد — برای یادآوری مجدد بعداً از «در انتظار خانواده» بفرستید')),
      r.link && r.manual
        ? el('button', {
            class: 'btn btn--soft btn--sm',
            onclick: async () => {
              await copyText(r.link, 'لینک کپی شد', 'کپی نشد — لینک را دستی بردارید');
            }
          }, 'کپی لینک')
        : null
    ));

    openModal({
      title: 'نتیجه ارسال گروهی',
      body: el('div', {},
        okItems.length ? el('div', { class: 'badge badge--success', style: { marginBottom: '10px' } }, `${fa(okItems.length)} از ${fa(results.length)} فرم با موفقیت رفت`) : null,
        ...resultRows
      ),
      actions: [
        (c) => el('button', { class: 'btn btn--primary', onclick: () => { c(); } }, 'بستن')
      ]
    });
    close();
    onDone?.(results);
  });
}
