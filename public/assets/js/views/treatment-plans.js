import { api } from '../api.js';
import { el, icon, toast, toastError, confirmModal, openModal, emptyState, skeletonState, errorState } from '../ui.js';
import { fa } from '../format.js';
import { session } from '../api.js';
import { cardListEditor } from '../plan-cards.js';
import { SESSION_ITEM_TYPES, SESSION_ITEM_LABELS } from '../clinical-content.js';

const PROTOCOL_LABELS = { rehab: 'توانبخشی', learning: 'اختلال یادگیری', slow_learner: 'دیرآموز', mental_ot: 'کاردرمانی ذهنی' };

// برچسب فارسی نوع آیتم‌هایی که کلید رویداد/فرم‌اند (نمایش‌محور — قرارداد سرور تغییر نمی‌کند)
const EVENT_KEY_ITEM_LABELS = {
  'ce-sld-read-v1': 'چک‌لیست مهارت خواندن',
  'ce-sld-wri-v1': 'چک‌لیست نوشتن و املا',
  'ce-sld-calc-v1': 'چک‌لیست ریاضی',
  'ce-probe-read-v1': 'آزمون کوتاه روان‌خوانی',
  'ce-probe-write-v1': 'آزمون کوتاه نوشتن',
  'ce-probe-calc-v1': 'آزمون کوتاه حساب'
};
export function sessionItemLabel(it) {
  return SESSION_ITEM_TYPES.find((x) => x.key === it?.type)?.label
    ?? EVENT_KEY_ITEM_LABELS[String(it?.type ?? '')]
    ?? (it?.type ? 'رویداد (فرم/پرسش‌نامه)' : '');
}
// نمایش‌محور: کلید فنی ابزار داخل متنِ آیتم‌های نشستهٔ سیستمی با عنوان فارسی نشان داده شود
export function sessionItemText(it) {
  const raw = String(it?.text ?? '');
  return raw.replace(/ce-[a-z0-9]+(?:-[a-z0-9]+)*-v[0-9]+/g, (k) => EVENT_KEY_ITEM_LABELS[k] ?? k);
}

const KEY_RE = /^[a-z0-9][a-z0-9-]{3,59}$/;
function autoTemplateKey() {
  const now = new Date();
  const dayOfYear = Math.floor((now - new Date(now.getFullYear(), 0, 0)) / 86400000);
  const stamp = `${String(now.getFullYear()).slice(2)}${String(dayOfYear).padStart(3, '0')}`;
  let rand = '';
  for (let i = 0; i < 6; i += 1) rand += 'abcdefghijklmnopqrstuvwxyz0123456789'[Math.floor(Math.random() * 36)];
  return `tpl-${stamp}-${rand}`;
}

function canUse() {
  return Boolean(session.user && ['manager', 'therapist'].includes(session.user.role));
}

function openEditor(tpl, targets, { onSaved }) {
  const isNew = !tpl;
  const copyMode = Boolean(tpl && tpl.__copy);
  const source = tpl;
  const editing = copyMode ? null : tpl;

  const sessionBlocks = el('div', { class: 'tpl-sessions' });
  let dragKey = null;
  const renumber = () => {
    [...sessionBlocks.querySelectorAll('.tpl-session__num')].forEach((n, i) => { n.textContent = `جلسهٔ ${fa(i + 1)}`; });
  };

  const addSessionBlock = (data = {}, { open = false } = {}) => {
    const titleInput = el('input', { class: 'input', placeholder: 'مثلاً: ارزیابی پایهٔ خواندن و تنظیم هدف', 'aria-label': 'عنوان جلسه' });
    titleInput.value = data.title ?? '';
    const planTa = el('textarea', { class: 'textarea', rows: 2, placeholder: 'هدف این جلسه چیست؟ (مثلاً: تفکیک آواهای اول واژه با ۸۰٪ درستی)', 'aria-label': 'هدف جلسه' });
    planTa.value = data.plan ?? '';
    const critTa = el('textarea', { class: 'textarea', rows: 2, placeholder: 'معیار تسلط — چطور بفهمیم جلسه موفق بود؟ (مثلاً: ۸۰٪ ایتم‌های پراپ، دو جلسهٔ پیاپی)', 'aria-label': 'معیار تسلط جلسه' });
    critTa.value = data.criterion ?? '';
    const cards = cardListEditor({ items: data.items ?? [], showDone: false, canEdit: true });

    const ttlPreview = el('span', { class: 'tpl-session__ttl' }, titleInput.value.trim() || 'بدون عنوان');
    titleInput.addEventListener('input', () => { ttlPreview.textContent = titleInput.value.trim() || 'بدون عنوان'; });

    const moveUpBtn = el('button', { class: 'btn btn--ghost btn--sm tpl-session__move', type: 'button', title: 'انتقال به بالا', 'aria-label': `انتقال جلسه «${titleInput.value.trim() || 'بدون عنوان'}» به بالا`,
      onclick: () => { const p = block.previousElementSibling; if (p) { sessionBlocks.insertBefore(block, p); renumber(); } } }, icon('chevU', 13));
    const moveDownBtn = el('button', { class: 'btn btn--ghost btn--sm tpl-session__move', type: 'button', title: 'انتقال به پایین', 'aria-label': `انتقال جلسه «${titleInput.value.trim() || 'بدون عنوان'}» به پایین`,
      onclick: () => { const n = block.nextElementSibling; if (n) { sessionBlocks.insertBefore(n, block); renumber(); } } }, icon('chevD', 13));
    const delBtn = el('button', { class: 'btn btn--ghost btn--sm tpl-session__del', type: 'button', title: 'حذف این جلسه از طرح', 'aria-label': `حذف جلسه «${titleInput.value.trim() || 'بدون عنوان'}» از طرح`,
      onclick: () => { block.remove(); renumber(); } }, icon('trash', 13));
    const syncRowLabels = () => {
      const t = titleInput.value.trim() || 'بدون عنوان';
      moveUpBtn.setAttribute('aria-label', `انتقال جلسه «${t}» به بالا`);
      moveDownBtn.setAttribute('aria-label', `انتقال جلسه «${t}» به پایین`);
      delBtn.setAttribute('aria-label', `حذف جلسه «${t}» از طرح`);
    };
    titleInput.addEventListener('input', syncRowLabels);

    const block = el('div', { class: `tpl-session${open ? ' is-open' : ''}`, draggable: true },
      el('div', { class: 'tpl-session__head' },
        el('span', { class: 'tpl-session__grip', title: 'جابه‌جایی جلسه' }, icon('grip', 14)),
        el('button', { class: 'tpl-session__toggle', type: 'button', title: 'نمایش/بستن فیلدهای این جلسه', 'aria-expanded': String(open),
          onclick: (ev) => {
            block.classList.toggle('is-open');
            ev.currentTarget.setAttribute('aria-expanded', block.classList.contains('is-open') ? 'true' : 'false');
          } },
          el('span', { class: 'tpl-session__num' }, ''),
          ttlPreview,
          el('span', { class: 'tpl-session__chev', 'aria-hidden': 'true' }, icon('chevL', 14))),
        moveUpBtn,
        moveDownBtn,
        delBtn),
      el('div', { class: 'tpl-session__body' },
        el('div', { class: 'field' }, el('label', { class: 'field__label' }, 'عنوان جلسه'), titleInput),
        el('div', { class: 'field' }, el('label', { class: 'field__label' }, 'هدف جلسه'), planTa),
        el('div', { class: 'field' }, el('label', { class: 'field__label' }, 'معیار تسلط'), critTa),
        el('div', { class: 'field' }, el('label', { class: 'field__label' }, 'کارت‌های جلسه'), cards.el))
    );
    block._collect = () => ({
      title: titleInput.value.trim(),
      plan: planTa.value.trim() || null,
      criterion: critTa.value.trim() || null,
      items: cards.collect()
    });
    if (sessionBlocks.children.length >= 100) { toast('حداکثر ۱۰۰ جلسه در هر طرح جا می‌شود — برای ادامه، یکی از جلسه‌های پایین را حذف کنید'); return; }

    block.addEventListener('dragstart', (e) => {
      dragKey = block;
      block.classList.add('is-dragging');
      e.dataTransfer.effectAllowed = 'move';
      try { e.dataTransfer.setData('text/plain', 'tpl-session'); } catch {}
    });
    block.addEventListener('dragend', () => { block.classList.remove('is-dragging'); });
    block.addEventListener('dragover', (e) => {
      if (!dragKey || dragKey === block) return;
      e.preventDefault();
      const rect = block.getBoundingClientRect();
      const above = e.clientY < rect.top + rect.height / 2;
      sessionBlocks.insertBefore(dragKey, above ? block : block.nextSibling);
    });
    block.addEventListener('drop', (e) => { e.preventDefault(); renumber(); });

    sessionBlocks.appendChild(block);
    renumber();
  };

  const titleInput = el('input', { class: 'input', placeholder: 'مثلاً: خواندن — چرخهٔ هشت‌جلسه‌ای آگاهی واجی', 'aria-label': 'عنوان طرح' });
  titleInput.value = copyMode ? `${source.title} — کپی` : (editing?.title ?? '');
  const descTa = el('textarea', { class: 'textarea', rows: 2, placeholder: 'توضیح کوتاه طرح — برای انتخاب بین طرح‌های مشابه', 'aria-label': 'توضیح طرح' });
  descTa.value = source?.description ?? '';
  const protocolSel = el('select', { class: 'select', 'aria-label': 'پروتکل' },
    el('option', { value: '' }, 'بدون پروتکل'),
    ...Object.entries(PROTOCOL_LABELS).map(([k, v]) => el('option', { value: k }, v)));
  protocolSel.value = source?.protocol ?? '';
  const targetSel = el('select', { class: 'select', 'aria-label': 'هدف پیش‌فرض' },
    el('option', { value: '' }, 'بدون هدف پیش‌فرض — انتخاب هنگام ساخت مسیر'),
    ...targets.map((t) => el('option', { value: t.key }, t.title)));
  targetSel.value = source?.targetKey ?? '';

  const body = el('div', { style: { display: 'flex', flexDirection: 'column', gap: 'var(--sp-3)' } },
    el('div', { class: 'form-grid' },
      el('div', { class: 'field span-2' }, el('label', { class: 'field__label' }, 'عنوان طرح', el('span', { class: 'req' }, ' *')), titleInput),
      el('div', { class: 'field span-2' }, el('label', { class: 'field__label' }, 'توضیح'), descTa),
      el('div', { class: 'field' }, el('label', { class: 'field__label' }, 'پروتکل'), protocolSel),
      el('div', { class: 'field' }, el('label', { class: 'field__label' }, 'هدف پیش‌فرض'), targetSel)
    ),
    el('div', { class: 'clx-sub__title', style: { display: 'flex', alignItems: 'center', gap: 'var(--sp-2)' } },
      'پروتکل جلسه به جلسه'),
    sessionBlocks,
    el('div', { class: 'tpl-sessions__add' },
      el('button', { class: 'btn btn--ghost btn--sm', type: 'button', onclick: () => addSessionBlock({}, { open: true }) },
        icon('plus', 13), 'افزودن جلسه'))
  );

  let closeModal = null;
  const saveBtn = el('button', { class: 'btn btn--primary', type: 'button', onclick: onSave }, 'ذخیره طرح');
  async function onSave() {
    if (saveBtn.disabled) return;
    const title = titleInput.value.trim();
    if (title.length < 2) { toast('عنوان طرح را بنویسید'); titleInput.setAttribute('aria-invalid', 'true'); titleInput.focus(); return; }
    titleInput.removeAttribute('aria-invalid');
    const collected = [...sessionBlocks.children].map((b) => b._collect());
    const skipped = collected.filter((s) => !s.title && (s.plan || s.criterion || s.items.length > 0));
    if (skipped.length > 0) {
      const go = await confirmModal({
        title: 'جلسهٔ بی‌عنوان',
        message: `${fa(skipped.length)} جلسهٔ بدون عنوان، ولی با متن یا کارتِ پرشده دارید — این جلسه‌ها در ذخیره نمی‌آیند. عنوانشان را بنویسید یا حذفشان کنید، یا ذخیرهٔ جلسه‌های عنوان‌دار ادامه یابد؟`,
        confirmLabel: 'ذخیرهٔ جلسه‌های عنوان‌دار'
      });
      if (!go) return;
    }
    const sessions = collected.filter((s) => s.title);
    const payload = {
      title,
      description: descTa.value.trim() || null,
      protocol: protocolSel.value || null,
      target_key: targetSel.value || null,
      sessions
    };
    saveBtn.disabled = true;
    try {
      if (isNew) {
        let saved = false, lastErr = null;
        for (let attempt = 0; attempt < 3 && !saved; attempt += 1) {
          const key = autoTemplateKey();
          if (!KEY_RE.test(key)) continue;
          try {
            await api.post('/api/pathway-templates', { key, ...payload });
            saved = true;
          } catch (err) {
            if (err?.status === 409) { lastErr = err; continue; }
            throw err;
          }
        }
          if (!saved) throw lastErr ?? new Error('ثبت طرح ناموفق بود — اتصال را بررسی و دوباره تلاش کنید');
      } else {
        await api.patch(`/api/pathway-templates/${editing.key}`, payload);
      }
      toast('طرح درمان ذخیره شد', 'success');
      if (closeModal) closeModal();
      onSaved();
    } catch (err) {
      toastError(err);
    } finally {
      saveBtn.disabled = false;
    }
  }

  openModal({
    title: isNew ? (copyMode ? `کپی طرح — ${source.title}` : 'طرح درمان جدید') : `ویرایش طرح — ${editing.title}`,
    wide: true,
    body,
    actions: [
      (c) => el('button', { class: 'btn btn--ghost', type: 'button', onclick: c }, 'انصراف'),
      (c) => { closeModal = c; return saveBtn; }
    ]
  });

  (source?.sessions ?? []).forEach((s) => addSessionBlock(s, { open: false }));
  if (!(source?.sessions ?? []).length) addSessionBlock({}, { open: true });
}

export async function renderTreatmentPlans(container) {
  if (!canUse()) {
    container.replaceChildren(emptyState({ iconName: 'alert', title: 'دسترسی مجاز نیست', hint: 'این بخش برای مدیر و درمانگر (معلم LD) فعال است.' }));
    return;
  }
  container.replaceChildren(skeletonState('cards', 3));

  let targets;
  try {
    targets = (await api.get('/api/clinical-targets')).data ?? [];
  } catch (err) {
    container.replaceChildren(errorState(err, () => renderTreatmentPlans(container)));
    return;
  }

  const head = el('div', { class: 'page-head' },
    el('div', {},
      el('div', { class: 'page-head__title' }, 'طرح درمان'),
      el('div', { class: 'page-head__desc' },
        'طرح جلسه‌به‌جلسه با هدف و معیار تسلط — پایهٔ ساخت مسیر دانش‌آموز.'
      )
    ),
    el('button', { class: 'btn btn--primary', onclick: () => openEditor(null, targets, { onSaved: refresh }) },
      icon('plus', 16), 'طرح جدید')
  );

  const zone = el('div', { class: 'data-zone', style: { display: 'flex', flexDirection: 'column', gap: 'var(--sp-3)' } });
  container.replaceChildren(head, zone);

  async function load() {
    zone.setAttribute('aria-busy', 'true');
    zone.classList.add('is-loading');
    let templates;
    try {
      const tplRes = await api.get('/api/pathway-templates');
      templates = tplRes.data ?? [];
    } catch (err) {
      if (!zone.isConnected) return;
      zone.classList.remove('is-loading');
      zone.removeAttribute('aria-busy');
      zone.replaceChildren(errorState(err, () => load()));
      return;
    }
    if (!zone.isConnected) return;
    zone.classList.remove('is-loading');
    zone.removeAttribute('aria-busy');
    zone.replaceChildren(...buildList(templates, targets, refresh));
  }

  function refresh() { load(); }

  await load();
}

function buildList(templates, targets, refresh) {
  const cards = templates.map((t) => {
    const itemsCount = (t.sessions ?? []).reduce((sum, s) => sum + (s.items?.length ?? 0), 0);
    const linkedCount = (t.sessions ?? []).reduce((sum, s) => sum + (s.items ?? []).filter((it) => it.linkId).length, 0);
    return el('div', { class: 'card tpl-card' },
      el('div', { class: 'tpl-card__main' },
        el('div', { class: 'tpl-card__title' }, t.title),
        el('div', { class: 'tpl-card__meta' },
          t.protocol ? el('span', { class: 'badge badge--info' }, PROTOCOL_LABELS[t.protocol] ?? t.protocol) : null,
          t.targetKey ? el('span', { class: 'badge badge--neutral' }, 'هدف پیش‌فرض') : null,
          el('span', { class: 'badge badge--neutral' }, `${fa((t.sessions ?? []).length)} جلسه`),
          itemsCount ? el('span', { class: 'badge badge--neutral' }, `${fa(itemsCount)} کارت`) : null,
          linkedCount ? el('span', { class: 'badge badge--accent' }, `${fa(linkedCount)} پیوسته به بانک تمرین‌ها`) : null),
        t.description ? el('div', { class: 'cell-sub' }, t.description) : null,
        (t.sessions ?? []).length ? el('div', { class: 'tpl-card__sessions' },
          ...t.sessions.map((s, i) => el('div', { class: 'tpl-card__session' },
            el('b', {}, `جلسهٔ ${fa(i + 1)} — ${s.title}`),
            ...(s.items ?? []).map((it) => el('span', { class: `path-session__item path-session__item--${it.type}` },
              sessionItemLabel(it), sessionItemText(it)))))
        ) : null),
      el('div', { class: 'tpl-card__actions' },
        el('button', { class: 'btn btn--soft btn--sm', onclick: () => openEditor(t, targets, { onSaved: refresh }) },
          icon('edit', 13), 'ویرایش'),
        el('button', { class: 'btn btn--soft btn--sm', title: 'ساخت طرح جدید بر پایهٔ این طرح — برای انتخاب بین نسخه‌های مشابه',
          onclick: () => openEditor({ ...t, __copy: true }, targets, { onSaved: refresh }) },
          icon('copy', 13), 'کپی'),
        el('button', {
          class: 'btn btn--danger-ghost btn--sm',
          onclick: async () => {
            const ok = await confirmModal({
              title: 'غیرفعال‌سازی طرح',
              message: `«${t.title}» از فهرست طرح‌ها و ساخت مسیر حذف می‌شود. مسیرهای ساخته‌شدهٔ قبلی سالم می‌مانند.`,
              confirmLabel: 'غیرفعال‌سازی',
              danger: true
            });
            if (!ok) return;
            try {
              await api.patch(`/api/pathway-templates/${t.key}`, { title: t.title, active: false });
              toast('طرح غیرفعال شد', 'success');
              refresh();
            } catch (err) { toastError(err); }
          }
        }, icon('pause', 13), 'غیرفعال‌سازی'))
    );
  });
  return [
    ...cards,
    ...(templates.length ? [] : [emptyState({
      iconName: 'clipboard',
      title: 'هنوز طرحی نوشته نشده',
      hint: 'با «طرح جدید» اولین طرح درمان را بسازید — هدف و معیار هر جلسه + کارت‌ها از کارت‌های آماده.'
    })])
  ];
}
