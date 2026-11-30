// تجربهٔ میدان — ثبت بازخورد و تجربهٔ درمانگر روی هر محتوای کتابخانه (فعالیت/تمرین/بازی/مطلب خانواده/مهارت)
// قرارداد سرور (تیم پشته) — پاکت استاندارد {data}:
//   POST /api/library/content-feedback  {content_kind, content_key, verdict, note} → 201 {data}
//   GET  /api/library/content-feedback?content_kind=&content_key= → 200 {data: {items:[{verdict,note,author_name,created_at}], counts:{worked,adjusted,weak}, total}}
import { api } from './api.js';
import { el, icon, openModal, emptyState, skeletonState, toast, lockBtn } from './ui.js';
import { fa } from './format.js';

export const FEEDBACK_KINDS = ['entry', 'exercise', 'game', 'family', 'skill'];

export const VERDICT_LABELS = {
  worked: 'مؤثر بود',
  adjusted: 'با تنظیم مؤثر بود',
  weak: 'هنوز مؤثر نبود'
};

// ─── منطق خالص (آزمون src/__tests__/front-library-feedback-logic.test.ts) ───

/** خلاصهٔ تجربه‌ها: شمار هر حکم + کل + آخرین یادداشت — بدون حدس؛ ورودی تهی = خلاصهٔ صفر */
export function summarizeExperiences(items = []) {
  const list = Array.isArray(items) ? items : [];
  const counts = { worked: 0, adjusted: 0, weak: 0 };
  let lastNote = '';
  for (const it of list) {
    const v = String(it?.verdict ?? '');
    if (v in counts) counts[v] += 1;
    const note = String(it?.note ?? '').trim();
    if (note) lastNote = note;
  }
  return { counts, total: list.length, lastNote };
}

/** متادیتای یک ردیف تجربه — متن‌های رندرشونده آماده؛ یادداشت تهی = بدون یادداشت */
export function experienceRowMeta(item = {}) {
  const verdict = String(item?.verdict ?? '');
  return {
    verdictLabel: VERDICT_LABELS[verdict] ?? '',
    note: String(item?.note ?? '').trim(),
    authorName: String(item?.authorName ?? item?.author_name ?? '').trim()
  };
}

// ─── مودال تجربهٔ میدان: فرم ثبت + فهرست آخرین تجربه‌ها (fetch فقط روی باز شدن) ───
export function openExperienceModal({ kind, contentKey, title, onDone } = {}) {
  const kindKey = String(kind ?? '').trim();
  const key = String(contentKey ?? '').trim();
  if (!FEEDBACK_KINDS.includes(kindKey) || !key) return;

  const listBox = el('div', { class: 'expick-list' });
  let verdict = 'worked';
  const noteInput = el('textarea', {
    class: 'input', rows: '3',
    'aria-label': 'یادداشت تجربه (اختیاری)',
    placeholder: 'در اجرای واقعی چه گذشت؟ چه تنظیمی کمک کرد؟ (اختیاری)'
  });

  function renderList(items) {
    if (!items.length) {
      listBox.replaceChildren(el('div', { class: 'cell-sub' }, 'تجربه‌ای ثبت نشده است.'));
      return;
    }
    listBox.replaceChildren(...items.slice(0, 8).map((it) => {
      const m = experienceRowMeta(it);
      return el('div', { class: 'expick-row' },
        el('div', { class: 'expick-row__main' },
          el('div', { class: 'expick-row__meta' },
            m.verdictLabel ? el('span', { class: 'badge badge--success' }, m.verdictLabel) : null,
            m.authorName ? el('span', { class: 'cell-sub' }, m.authorName) : null),
          m.note ? el('div', { class: 'cell-sub' }, m.note) : null));
    }));
  }

  const summaryBox = el('div', { class: 'expick-summary' });
  // گارد پاسخ کهنه — فقط پاسخِ آخرین درخواست رندر می‌شود؛ ثبت تجربه + بازخوانی هم‌زمان هم امن است
  let loadSeq = 0;
  async function load() {
    const seq = ++loadSeq;
    listBox.replaceChildren(skeletonState('list', 3));
    try {
      const qs = new URLSearchParams({ content_kind: kindKey, content_key: key });
      const res = await api.get(`/api/library/content-feedback?${qs.toString()}`);
      if (seq !== loadSeq) return;
      const items = res?.data?.items ?? [];
      renderList(items);
      const sum = summarizeExperiences(items);
      summaryBox.replaceChildren(
        el('span', { class: 'cell-sub' }, sum.total ? `${fa(sum.total)} تجربهٔ ثبت‌شده` : 'تجربه‌ای ثبت نشده است.'),
        ...Object.entries(sum.counts)
          .filter(([, n]) => n > 0)
          .map(([v, n]) => el('span', { class: 'badge badge--neutral' }, `${VERDICT_LABELS[v]}: ${fa(n)}`)));
    } catch (err) {
      if (seq !== loadSeq || err?.aborted) return; // پاسخ کهنه یا درخواست لغوشدهٔ نما — بی‌صدا
      listBox.replaceChildren(emptyState({
        iconName: 'alert', title: 'خواندن تجربه‌ها ناموفق بود', hint: err?.message ?? ''
      }));
    }
  }

  // ضدِ دوبارسپاری با الگوی واحد سایت (ui.lockBtn): تا پایان کار دکمه aria-busy می‌گیرد و کلیک دوم نادیده است
  const submitBtn = el('button', {
    class: 'btn btn--primary btn--sm', type: 'button',
    onclick: () => lockBtn(submitBtn, async () => {
      try {
        await api.post('/api/library/content-feedback', {
          content_kind: kindKey, content_key: key, verdict, note: noteInput.value.trim()
        });
        toast('تجربهٔ شما ثبت شد — ممنون.');
        noteInput.value = '';
        load();
        onDone?.();
      } catch (err) {
        toast(String(err?.message ?? 'ثبت تجربه ناموفق بود'));
      }
    })
  }, icon('note', 13), 'ثبت تجربه');

  function buildChips() {
    return Object.entries(VERDICT_LABELS).map(([vv, ll]) => el('button', {
      class: `btn btn--sm ${vv === verdict ? 'btn--primary' : 'btn--soft'}`, type: 'button',
      'aria-pressed': String(vv === verdict),
      onclick: () => { verdict = vv; chipsBox.replaceChildren(...buildChips()); }
    }, ll));
  }
  const chipsBox = el('div', { style: { display: 'flex', gap: '8px', flexWrap: 'wrap' } });
  chipsBox.replaceChildren(...buildChips());

  const { close } = openModal({
    title: `تجربهٔ میدان — ${String(title ?? 'محتوا')}`,
    body: el('div', { style: { display: 'flex', flexDirection: 'column', gap: '10px' } },
      el('div', { class: 'cell-sub' }, 'حکم: این محتوا در جلسهٔ واقعی چطور بود؟'),
      chipsBox,
      noteInput,
      el('div', { style: { display: 'flex', justifyContent: 'flex-end' } }, submitBtn),
      el('div', { style: { borderTop: '1px solid var(--border)', paddingTop: '8px' } },
        summaryBox,
        listBox))
  });
  load();
}
