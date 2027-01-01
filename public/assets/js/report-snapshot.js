/* «گزارش دوره مداخله» (گزارش قطعی) — ماژول مشترک پرونده و تب بالینی.
   خانهٔ صدور همین گزارش کارتِ هر مسیر در «تفسیر بالینی» است (جایی که مسیر زندگی می‌کند)؛
   تاریخچهٔ پرونده هم برای رویدادهای گزارش‌های خروجی همان مودال را باز می‌کند.
   قرارداد ۱.۳۰.۱۹: هدر پرونده دیگر دکمهٔ صدور ندارد — یک ورودی، یک منبع. */
import { api } from './api.js';
import { fa, formatJalaliDateTime, formatJalaliNumeric, gradeLabel, tehranYmdOfIso, tehranTimeOfIso } from './format.js';
import { el, icon, openModal, confirmModal, toast, toastError, statusBadge, dataTable, lockBtn } from './ui.js';
import { PATH_STATUS_LABEL, PATH_STATUS_BADGE } from './clinical-content.js';

function row(key, val) {
  return el('div', { class: 'info-list__row' }, el('span', { class: 'info-list__key' }, key), el('span', { class: 'info-list__val' }, val));
}

const AUDIENCE_LABEL = { clinical: 'برای مخاطب: متخصص', family: 'برای مخاطب: خانواده', school: 'برای مخاطب: مدرسه' };
/* عنوان سند به‌ازای هر مخاطب (ممیزی چاپ موج ۲۰): هر نسخه عنوان خودش را دارد نه فقط یک خط کوچک مخاطب. */
const VARIANT_TITLE = { clinical: 'گزارش دوره مداخله', family: 'گزارش دوره مداخله — نسخهٔ خانواده', school: 'گزارش دوره مداخله — نسخهٔ مدرسه' };
/* حریم سند چاپی: برای خانواده/مدرسه کد ملی ماسک می‌شود — نسخهٔ متخصص کامل می‌ماند. */
function nidForPrint(variant, nid) {
  const raw = String(nid ?? '');
  if (!raw) return '—';
  if (variant === 'clinical' || raw.length < 7) return fa(raw);
  return `${fa(raw.slice(0, 3))}******${fa(raw.slice(-3))}`;
}
/* تاریخ قطعی سند شماره‌دار باید سال داشته باشد — formatJalaliDateTime سال را نمی‌گذارد (ممیزی چاپ موج ۲۰). */
function definitiveDateFa(iso) {
  if (!iso) return '—';
  const ymd = tehranYmdOfIso(iso);
  const time = tehranTimeOfIso(iso);
  return `${formatJalaliNumeric(ymd)}${time ? ` — ${fa(time)}` : ''}`;
}

export function printSnapshot(student, rec, variant, contentNode) {
  let root = document.getElementById('print-root');
  if (!root) { root = el('div', { id: 'print-root' }); document.body.appendChild(root); }
  root.replaceChildren(
    el('div', { class: 'print-doc' },
      el('div', { class: 'print-doc__head' },
        el('div', { class: 'print-doc__title' }, VARIANT_TITLE[variant] ?? 'گزارش دوره مداخله'),
        el('div', {}, `${student.firstName} ${student.lastName} — کد ملی: ${nidForPrint(variant, student.nationalId)}${student.grade ? ` — پایه ${gradeLabel(student.grade)}` : ''}`),
        el('div', {}, `شماره گزارش: ${fa(rec.reportNo)} — تاریخ قطعی: ${definitiveDateFa(rec.createdAt)}${rec.signedName ? ` — امضا: ${rec.signedName}${rec.signedRole ? ` (${rec.signedRole})` : ''}` : ''}`),
        rec.contentHash ? el('div', { class: 'print-doc__hash' }, `کد کنترل اصالت: ${fa(String(rec.contentHash).slice(0, 16))}…`) : null,
        el('div', {}, AUDIENCE_LABEL[variant] ?? '')
      ),
      contentNode.cloneNode(true),
      /* بلوک امضا پای سند (ممیزی چاپ موج ۲۰) — کادر خالی برای امضای مکتوب و مهر مرکز */
      el('div', { class: 'print-doc__sign' },
        el('div', { class: 'print-doc__sign-box' },
          el('div', {}, 'نام و امضای درمانگر:'),
          el('div', { style: { color: 'var(--print-warm-ink)' } }, rec.signedName ? `${rec.signedName}${rec.signedRole ? ` (${rec.signedRole})` : ''}` : '—'),
          el('div', { style: { height: '16mm' } })),
        el('div', { class: 'print-doc__sign-box' },
          el('div', {}, 'تاریخ و مهر مرکز:'),
          el('div', { style: { height: '22mm' } })))
    )
  );
  const cleanup = () => { root.replaceChildren(); document.body.classList.remove('printing-doc'); window.removeEventListener('afterprint', cleanup); };
  window.addEventListener('afterprint', cleanup);
  document.body.classList.add('printing-doc');
  window.print();
}

export async function openSnapshotModal(student, sid, { onChanged } = {}) {
  let rec;
  try {
    rec = (await api.get(`/api/students/${student.id}/report-snapshots/${sid}`)).data;
  } catch (err) {
    toastError(err);
    return;
  }
  let variant = 'clinical';
  const content = el('div', {});
  const variantRow = el('div', { class: 'tl-filters' });
  function paintVariant() {
    variantRow.replaceChildren(...[
      { key: 'clinical', label: 'متخصص' },
      { key: 'family', label: 'خانواده' },
      { key: 'school', label: 'مدرسه' }
    ].map((v) => el('button', { class: `chip${variant === v.key ? ' is-active' : ''}`, type: 'button', 'aria-pressed': String(variant === v.key), onclick: () => { variant = v.key; paintVariant(); } }, v.label)));
    renderSnapshotBody(content, rec, variant);
  }
  paintVariant();
  openModal({
    title: `گزارش دوره مداخله — شماره ${fa(rec.reportNo)}`,
    wide: true,
    body: el('div', { style: { display: 'flex', flexDirection: 'column', gap: 'var(--sp-3)' } },
      el('div', { style: { display: 'flex', gap: 'var(--sp-2)', flexWrap: 'wrap', alignItems: 'center' } },
        el('div', { style: { flex: 1, minWidth: 0 } },
          el('b', {}, rec.sections?.pathway?.targetTitle ?? 'گزارش دوره مداخله'),
          el('div', { class: 'cell-sub' }, `تاریخ قطعی: ${definitiveDateFa(rec.createdAt)}${rec.signedName ? ` — امضا: ${rec.signedName}${rec.signedRole ? ` (${rec.signedRole})` : ''}` : ''}`),
          rec.contentHash
            ? el('div', { class: 'cell-sub', dir: 'ltr', style: { userSelect: 'all', wordBreak: 'break-all' } }, rec.contentHash)
            : null),
        rec.hashVerified === true
          ? el('span', { class: 'badge badge--success', title: `محتوای سند مو‌به‌مو با لحظه صدور یکی است` }, 'اصالت سند: تأیید')
          : el('span', { class: 'badge badge--error' }, 'اصالت سند: هم‌خوان نیست'),
        el('button', { class: 'btn btn--soft btn--sm', type: 'button', onclick: () => printSnapshot(student, rec, variant, content) }, icon('printer', 14), 'چاپ A4')
      ),
      variantRow,
      content
    )
  });
  void onChanged;
}

/* صدور برای یک مسیر مشخص (از کارت مسیر در تب بالینی) یا بدون مسیر (فهرست مسیرها — پیوند عمیق action=definite). */
export async function openSnapshotBuilder(student, { path = null, onIssued } = {}) {
  let paths = path ? [path] : [];
  if (!path) {
    try {
      paths = (await api.get(`/api/students/${student.id}/clinical-paths`)).data ?? [];
    } catch (err) {
      toastError(err);
      return;
    }
  }
  if (!Array.isArray(paths) || paths.length === 0) {
    const { close } = openModal({
      title: 'پیش‌نیاز گزارش: مسیر مداخله',
      body: el('div', { style: { display: 'flex', flexDirection: 'column', gap: 'var(--sp-3)' } },
        el('p', { style: { margin: 0, lineHeight: '1.9' } },
          'گزارش دوره مداخله جمع‌بندی جلسات، کارت‌ها و سنجش‌های یک مسیر است. این پرونده هنوز مسیری ندارد — اول در «تفسیر بالینی» مسیر مداخله را بسازید و تأیید کنید؛ بعد از کارت همان مسیر گزارش با شماره و تاریخ قطعی صادر می‌شود.'),
        el('div', { style: { display: 'flex', gap: 'var(--sp-2)', flexWrap: 'wrap' } },
          el('button', { class: 'btn btn--primary btn--sm', type: 'button', onclick: () => { close(); location.hash = `#/students/${student.id}?tab=clinical`; } }, icon('brain', 14), 'رفتن به تفسیر بالینی'),
          el('button', { class: 'btn btn--ghost btn--sm', type: 'button', onclick: () => close() }, 'بعداً')
        )
      )
    });
    void close;
    return;
  }
  const issue = (p, btn) => lockBtn(btn, async () => {
    try {
      const res = await api.post(`/api/students/${student.id}/report-snapshots`, { path_id: p.id });
      const rec = res.data;
      toast(`گزارش شماره ${fa(rec.reportNo)} صادر و قطعی شد — ردپایش در «گزارش‌های خروجی» تاریخچه است`, 'success');
      onIssued?.(rec);
      openSnapshotModal(student, rec.id);
    } catch (err) {
      toastError(err);
    }
  });
  if (path) {
    const ok = await confirmModal({
      title: `صدور گزارش دوره — ${path.targetTitle ?? path.title ?? 'مسیر مداخله'}`,
      message: `گزارش همین لحظه شماره می‌گیرد، ثبت قطعی می‌شود و نام شما کنارش می‌ماند. ${fa(path.sessions?.length ?? 0)} جلسه در این مسیر ثبت شده است.`,
      confirmLabel: 'صدور و قطعی‌کردن'
    });
    if (!ok) return;
    await issue(path, null);
    return;
  }
  const rows = paths.map((p) => el('div', { style: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 'var(--sp-2)', flexWrap: 'wrap', border: '1px solid var(--border)', borderRadius: 'var(--radius-sm)', padding: 'var(--sp-2) var(--sp-3)' } },
    el('div', {},
      el('div', { style: { fontWeight: 600 } }, p.targetTitle ?? p.title ?? 'مسیر مداخله'),
      el('div', { style: { display: 'flex', gap: 'var(--sp-1)', flexWrap: 'wrap', alignItems: 'center' } },
        p.templateTitle ? el('span', { class: 'cell-sub' }, p.templateTitle) : null,
        el('span', { class: `badge ${PATH_STATUS_BADGE[p.status] ?? 'badge--neutral'}` }, PATH_STATUS_LABEL[p.status] ?? p.status),
        el('span', { class: 'cell-sub' }, `${fa(p.sessions?.length ?? 0)} جلسه ثبت‌شده در این مسیر`))),
    el('button', {
      class: 'btn btn--primary btn--sm', type: 'button',
      onclick: (ev) => issue(p, ev.currentTarget)
    }, icon('file', 14), 'صدور گزارش قطعی')
  ));
  const { close } = openModal({
    title: 'صدور گزارش دوره مداخله',
    body: el('div', { style: { display: 'flex', flexDirection: 'column', gap: 'var(--sp-3)' } },
      el('p', { class: 'cell-sub', style: { margin: 0 } },
        'این گزارش همان لحظه شماره می‌گیرد (شماره سالانه مرکز)، ثبت قطعی می‌شود و نام صادرکننده کنارش می‌ماند. بعداً هرچه در پرونده عوض شود، این گزارش همان می‌ماند که روز صدور بود. ردپایش هم در تاریخچه، فیلتر «گزارش‌های خروجی» می‌ماند.'),
      rows
    )
  });
  void close;
}

export function renderSnapshotBody(content, rec, variant) {
  const sec = rec.sections ?? {};
  const s = sec.summary ?? {};
  const m = sec.monitoring ?? {};
  const sessions = Array.isArray(sec.sessions) ? sec.sessions : [];
  const kv = (k, v) => row(k, v ?? '—');
  const fmtJal = (v) => (v ? formatJalaliNumeric(String(v).slice(0, 10)) : '—');
  const pctOf = (v) => (v === null || v === undefined) ? '—' : `${fa(v)}٪`;

  if (variant === 'family') {
    const p = sec.parent ?? {};
    content.replaceChildren(
      el('div', { class: 'card' },
        el('div', { class: 'card__body' },
          p.headline ? el('h3', { style: { margin: '0 0 var(--sp-2)', fontSize: '15px' } }, p.headline) : null,
          ...(p.paragraphs ?? []).map((t) => el('p', { style: { margin: '0 0 var(--sp-2)', lineHeight: '1.9' } }, t)),
          Array.isArray(p.tips) && p.tips.length > 0
            ? el('div', { style: { marginTop: 'var(--sp-2)' } },
                el('div', { class: 'card__title', style: { fontSize: '13px', marginBottom: 'var(--sp-1)' } }, 'توصیه‌ها'),
                ...p.tips.map((t) => el('div', { class: 'cell-sub', style: { margin: '0 0 var(--sp-1)' } }, `• ${t}`)))
            : null,
          sec.familySummary ? el('p', { class: 'cell-sub', style: { marginTop: 'var(--sp-3)', lineHeight: '1.9' } }, sec.familySummary) : null
        )
      )
    );
    return;
  }

  if (variant === 'school') {
    const sc = sec.school ?? {};
    content.replaceChildren(
      el('div', { class: 'card' },
        el('div', { class: 'card__body' },
          sc.headline ? el('h3', { style: { margin: '0 0 var(--sp-2)', fontSize: '15px' } }, sc.headline) : null,
          ...(sc.performance ?? []).map((t) => el('p', { style: { margin: '0 0 var(--sp-2)', lineHeight: '1.9' } }, t)),
          Array.isArray(sc.actions) && sc.actions.length > 0
            ? el('div', { style: { marginTop: 'var(--sp-2)' } },
                el('div', { class: 'card__title', style: { fontSize: '13px', marginBottom: 'var(--sp-1)' } }, 'اقدام‌های پیشنهادی'),
                ...sc.actions.map((t) => el('div', { class: 'cell-sub', style: { margin: '0 0 var(--sp-1)' } }, `• ${t}`)))
            : null
        )
      )
    );
    return;
  }

  content.replaceChildren(
    el('div', { class: 'card' },
      el('div', { class: 'card__head' }, el('div', { class: 'card__title' }, 'جمع‌بندی دوره')),
      el('div', { class: 'card__body' },
        el('div', { class: 'info-list' },
          kv('هدف مداخله', sec.pathway?.targetTitle),
          kv('هدف مکتوب', sec.pathway?.goal ? sec.pathway.goal : null),
          kv('قالب', sec.pathway?.templateTitle),
          kv('جلسات برگزار', `${fa(s.sessionsDone ?? 0)} از ${fa(s.sessionsTotal ?? 0)}${s.sessionsSkipped ? ` — ${fa(s.sessionsSkipped)} اجرا نشده` : ''}`),
          kv('کارت‌های انجام‌شده', `${fa(s.cardsDone ?? 0)} از ${fa(s.cardsTotal ?? 0)}${s.cardsDonePct != null ? ` (${fa(s.cardsDonePct)}٪)` : ''}`),
          kv('بازه نتایج', `${fmtJal(s.doneDateFirst)} تا ${fmtJal(s.doneDateLast)}`),
          kv('سنجه پایش', m.metricTitle),
          kv('تسلط آخرین سنجش', m.masteryPct != null ? `${pctOf(m.masteryPct)}${m.masteryAchieved ? ' — به هدف رسیده' : ''}` : null),
          kv('شیب به‌ازای جلسه', m.slopePerSession != null ? fa(m.slopePerSession) : null),
          kv('پایبندی دوز', m.doseAdherencePct != null ? pctOf(m.doseAdherencePct) : null),
          kv('وفاداری اجرا', m.fidelityPct != null ? pctOf(m.fidelityPct) : null),
          kv('تصمیم پایش', m.decisionLabel ?? null)
        ),
        sec.familySummary ? el('p', { class: 'cell-sub', style: { marginTop: 'var(--sp-3)', lineHeight: '1.9' } }, sec.familySummary) : null
      )
    ),
    el('div', { class: 'card card--break', style: { marginTop: 'var(--sp-3)' } },
      el('div', { class: 'card__head' }, el('div', { class: 'card__title' }, `جلسات (${fa(sessions.length)})`)),
      el('div', { class: 'card__body' },
        sessions.length === 0
          ? el('div', { class: 'cell-sub' }, 'جلسه‌ای در این دوره ثبت نشده بود — بخش خالی صیدقانه می‌گوید، جای‌نگهدار نیست.')
          : dataTable({
              columns: [
                { key: 'ord', label: '#', render: (r) => fa(r.ord) },
                { key: 'title', label: 'جلسه', render: (r) => r.title ?? '—' },
                { key: 'status', label: 'وضعیت', render: (r) => statusBadge(r.status) },
                { key: 'doneAt', label: 'انجام', render: (r) => fmtJal(r.doneAt) },
                { key: 'cards', label: 'کارت‌ها', render: (r) => `${fa(r.cardsDone ?? 0)}/${fa(r.cardsTotal ?? 0)}` },
                { key: 'outcome', label: 'نتیجه', render: (r) => r.outcome ?? '—' }
              ],
              rows: sessions
            })
      )
    )
  );
}
