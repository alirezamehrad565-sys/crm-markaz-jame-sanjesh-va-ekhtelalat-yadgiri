import { el, icon, openModal, toast, toastError } from './ui.js';
import { api } from './api.js';
import { session } from './api.js';

export const SESSION_TYPES = [
  { key: 'individual', label: 'مداخله فردی', short: 'فردی', durationMin: 45, hint: 'جلسه یک‌به‌یک درمانگر با دانش‌آموز' },
  { key: 'group', label: 'مداخله گروهی', short: 'گروهی', durationMin: 60, hint: 'جلسه گروهی — چند دانش‌آموز با هم' },
  { key: 'family_ed', label: 'آموزش خانواده‌محور', short: 'خانواده', durationMin: 60, hint: 'آموزش و توانمندسازی خانواده' },
  { key: 'teacher_ed', label: 'آموزش آموزگاران', short: 'آموزگاران', durationMin: 50, hint: 'آموزش و توانمندسازی آموزگاران و کارکنان مدارس' },
  { key: 'mental_ot', label: 'کاردرمانی ذهنی', short: 'ذهنی', durationMin: 45, hint: 'توانبخشی شناختی با پروتکل کاردرمانی ذهنی' }
];

export function sessionTypeOf(key) {
  return SESSION_TYPES.find((t) => t.key === key);
}

export function sessionTypeChip(key) {
  const t = sessionTypeOf(key);
  if (!t) return null;
  return el('span', { class: `st-chip st-chip--${t.key}`, title: t.hint, 'aria-label': `${t.label} — ${t.hint}` }, t.short);
}

export function sessionTypeOptions({ withNone = true } = {}) {
  const none = withNone ? [{ value: '', label: 'بدون نوع' }] : [];
  return [...none, ...SESSION_TYPES.map((t) => ({ value: t.key, label: t.label }))];
}

/* حالت برگزاری نوبت — آموزش مجازی (۱.۳۰.۲۱): حضوری پیش‌فرض؛ مجازی برای روزهای تعطیلی حضوری
   (مثل دوره کرونا) که درسنامه و تکلیف با ربات بله ارسال می‌شود */
export const DELIVERY_MODES = [
  { key: 'in_person', label: 'حضوری', icon: 'school', hint: 'در مرکز برگزار می‌شود — پیش‌فرض' },
  { key: 'virtual', label: 'مجازی', icon: 'bot', hint: 'برای روز تعطیلی حضوری؛ درسنامه و تکلیف با ربات بله ارسال می‌شود' }
];

/* بج «مجازی» برای کارت تقویم و شیت جزئیات — حضوری بج نمی‌گیرد تا نویز بصری صفر بماند */
export function deliveryChip(key) {
  if (key !== 'virtual') return null;
  return el('span', { class: 'appt-badge--virtual', title: 'برگزاری به‌صورت مجازی', 'aria-label': 'حالت برگزاری: مجازی' }, icon('bot', 11), 'مجازی');
}

export const STUDENT_PATHWAYS = [
  {
    key: 'learning', label: 'مسیر اختلال یادگیری',
    hint: 'تفسیر بالینی، فرم‌های پیشنهادی و گام‌های مسیر مداخله بر پایهٔ مهارت‌های یادگیری (خواندن، نوشتن، ریاضی) شاخه می‌خورد. پیش‌فرض پرونده‌های بدون انتخاب همین است.'
  },
  {
    key: 'rehab', label: 'مسیر توانبخشی ذهنی-جسمی',
    hint: 'تفسیر بالینی، چک‌لیست کاردرمانی و گام‌های مسیر مداخله بر پایهٔ توانبخشی ذهنی-جسمی (کاردرمانی ذهنی، توجه و حافظه) شاخه می‌خورد.'
  }
];

export function pathwayOf(key) {
  return STUDENT_PATHWAYS.find((p) => p.key === key);
}

/* گزینه‌های مودال انتخاب مسیر — دو مسیر + حالت تعیین‌نشده (پیش‌فرض سامانه). خالص، برای آزمون رفتاری. */
export function pathwayOptions() {
  return [
    ...STUDENT_PATHWAYS.map((p) => ({ value: p.key, label: p.label, hint: p.hint })),
    { value: '', label: 'تعیین‌نشده', hint: 'پیش‌فرض سامانه: مسیر اختلال یادگیری — تا زمانی که انتخاب نکنید، تفسیر بالینی همین پیش‌فرض را می‌گیرد.' }
  ];
}

export function pathwayChip(key) {
  if (!key) return null;
  const p = pathwayOf(key);
  if (!p) return null;
  return el('span', { class: `path-chip path-chip--${p.key}`, title: 'مسیر پرونده' }, p.label);
}

export function canEditPathway(student) {
  const u = session.user;
  if (!u) return false;
  if (['manager', 'secretary'].includes(u.role)) return true;
  return u.role === 'therapist' && Boolean(student.ownerStaffId) && student.ownerStaffId === u.staffId;
}

/* انتخاب مسیر با کارت‌های انتخابی بزرگ (۱.۳۰.۱۹ — درخواست کارفرما: «انتخاب مسیر دکمه بزرگ‌تری بگیرد»):
   یک انتخاب، دو مسیر + حالت تعیین‌نشده؛ رادیوکارت با کیبورد، ذخیره با دکمهٔ اصلی. */
export function openPathwayModal(student, onSaved) {
  const current = student.pathway ?? '';
  const options = pathwayOptions();
  let picked = current;
  const group = el('div', { class: 'path-choice', role: 'radiogroup', 'aria-label': 'مسیر پرونده' });
  const paint = () => {
    for (const b of group.children) {
      b.setAttribute('aria-checked', String(b.dataset.value === picked));
      /* roving tabindex — الگوی ARIA radiogroup: فقط گزینهٔ انتخاب‌شده در Tab می‌ماند، بقیه با فلش */
      b.tabIndex = b.dataset.value === picked ? 0 : -1;
    }
  };
  group.replaceChildren(...options.map((o) => {
    const b = el('button', {
      class: 'path-choice__opt', type: 'button', role: 'radio', dataset: { value: o.value },
      onclick: () => { picked = o.value; paint(); }
    },
      el('span', { class: 'path-choice__radio', 'aria-hidden': 'true' }),
      el('span', { class: 'path-choice__text' },
        el('span', { class: 'path-choice__label' }, o.label),
        el('span', { class: 'path-choice__hint' }, o.hint)));
    return b;
  }));
  paint();
  /* ناوبری کیبورد رادیوگروه (ممیزی a11y موج ۲۰): فلش‌ها جابه‌جایی + انتخاب، Home/End — چون کارت‌ها
     عمودی‌اند Up/Down مرجع و Left/Right هم‌مسیر؛ در RTL هم ترتیب DOM مرجع است نه جهت بصری. */
  group.addEventListener('keydown', (e) => {
    const opts = [...group.children];
    const cur = opts.findIndex((b) => b.dataset.value === picked);
    const step = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key];
    let n = step !== undefined ? (cur + step + opts.length) % opts.length
      : e.key === 'Home' ? 0 : e.key === 'End' ? opts.length - 1 : null;
    if (n === null || cur < 0) return;
    e.preventDefault();
    picked = opts[n].dataset.value;
    paint();
    opts[n].focus();
  });
  const { close } = openModal({
    title: 'انتخاب مسیر پرونده',
    body: el('div', { style: { display: 'flex', flexDirection: 'column', gap: 'var(--sp-3)' } },
      el('p', { class: 'cell-sub', style: { margin: 0 } }, `مسیر پروندهٔ ${student.firstName} ${student.lastName} — بعداً هم از همین‌جا قابل تغییر است.`),
      group),
    actions: [
      (c) => el('button', { class: 'btn btn--ghost', type: 'button', onclick: c }, 'انصراف'),
      (c) => el('button', {
        class: 'btn btn--primary', type: 'button',
        onclick: async (e) => {
          const btn = e.currentTarget;
          btn.disabled = true;
          try {
            await api.patch(`/api/students/${student.id}/pathway`, { pathway: picked || null });
            toast(picked ? 'مسیر پرونده ذخیره شد' : 'مسیر پرونده به پیش‌فرض برگشت', 'success');
            c();
            onSaved?.();
          } catch (err) {
            toastError(err);
            btn.disabled = false;
          }
        }
      }, icon('check', 16), 'ذخیره مسیر')
    ]
  });
  void close;
}
