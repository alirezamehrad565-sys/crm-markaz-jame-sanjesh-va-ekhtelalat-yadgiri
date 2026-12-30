import { el, icon, toast, toastError } from '../ui.js';
import { api } from '../api.js';
import { fa, formatJalaliDateTime } from '../format.js';

const POLARITY_FA = { support: 'موافق', against: 'مخالف', conflict: 'متعارض', sparse: 'کم‌شواهد' };
const POLARITY_TONE = { support: 'ok', against: 'danger', conflict: 'warn', sparse: 'neutral' };
const STRENGTH_FA = { low: 'کم', medium: 'متوسط', high: 'زیاد' };
const STRENGTH_TONE = { low: 'neutral', medium: 'info', high: 'accent' };
const INFORMANT_FA = { parent: 'والد', teacher: 'مدرسه', clinician: 'متخصص', self: 'خود', unknown: 'نامشخص' };
const AGREEMENT_TONE = { 'کم': 'neutral', 'متوسط': 'info', 'زیاد': 'ok' };
const DECISION_ACTION_FA = { confirm: 'تأیید', reject: 'رد', note: 'یادداشت' };
const DECISION_BADGE_CLS = { confirm: 'badge--success', reject: 'badge--error', note: 'badge--info' };

export function toneBadgeOf(text, tone) {
  const cls = tone === 'ok' ? 'badge--success'
    : tone === 'warn' ? 'badge--warning'
      : tone === 'danger' ? 'badge--error'
        : tone === 'info' ? 'badge--info'
          : tone === 'accent' ? 'badge--accent'
            : 'badge--neutral';
  return el('span', { class: `badge ${cls}` }, text);
}

export function agreementBadgeOf(item) {
  const level = AGREEMENT_TONE[item?.level] ? item.level : null;
  if (!level) return null;
  return el('div', { style: { display: 'flex', flexDirection: 'column', gap: 'var(--sp-05)', alignItems: 'flex-start' } },
    toneBadgeOf(`هم‌خوانی: ${level}`, AGREEMENT_TONE[level]),
    item.reasonFa ? el('div', { class: 'cell-sub' }, item.reasonFa) : null);
}

function polarityChipOf(atom) {
  return toneBadgeOf(POLARITY_FA[atom?.polarity] ?? POLARITY_FA.sparse, POLARITY_TONE[atom?.polarity] ?? 'neutral');
}

function strengthBadgeOf(atom) {
  const level = STRENGTH_FA[atom?.strength];
  if (!level) return null;
  return toneBadgeOf(level, STRENGTH_TONE[atom.strength]);
}

function diagnosticBadgeOf(atom) {
  if (atom?.diagnosticAllowed !== false) return null;
  return el('span', { class: 'badge badge--accent', title: 'در شمارش شواهد فرضیه مستقل حساب نمی‌شود' }, 'غیرتشخیصی — سرنخ');
}

function ringOf(n, title, ...content) {
  return el('div', { style: { display: 'flex', gap: 'var(--sp-2)', alignItems: 'flex-start' } },
    el('span', { class: 'clx-hyp__rank', style: { width: '20px', height: '20px', fontSize: 'var(--fs-2xs)' } }, fa(n)),
    el('div', { style: { flex: '1', minWidth: '0', display: 'flex', flexDirection: 'column', gap: 'var(--sp-05)' } },
      el('div', { class: 'clx-sub__title' }, title),
      ...content));
}

function informantLineOf(atom) {
  const role = INFORMANT_FA[atom?.informantRole] ?? INFORMANT_FA.unknown;
  const date = atom?.occurredAt ? formatJalaliDateTime(atom.occurredAt) : null;
  return el('div', {}, role, date ? el('span', { class: 'cell-sub' }, ` — ${date}`) : null);
}

function rawPairsOf(atom) {
  const raw = String(atom?.rawValuesJson ?? '').trim();
  if (!raw) return [];
  let parsed;
  try { parsed = JSON.parse(raw); } catch { return [['متن خام', raw]]; }
  if (Array.isArray(parsed)) return parsed.map((v, i) => [`مورد ${fa(i + 1)}`, v]);
  if (parsed && typeof parsed === 'object') return Object.entries(parsed);
  return [['مقدار', parsed]];
}

function valueFaOf(v) {
  if (typeof v === 'number') return fa(v);
  if (typeof v === 'boolean') return v ? 'بله' : 'خیر';
  return String(v ?? '—');
}

function rawEvidenceContentOf(atom) {
  const ids = Array.isArray(atom?.itemIds) ? atom.itemIds.filter(Boolean) : [];
  const pairs = rawPairsOf(atom);
  if (!ids.length && !pairs.length) return [el('div', { class: 'cell-sub' }, 'آیتم خامی پیوست نیست')];
  return [
    ids.length
      ? el('div', { class: 'clx-chips', style: { marginTop: '0' } }, ...ids.map((id) => el('span', { class: 'badge badge--neutral' }, id)))
      : null,
    ...pairs.map(([k, v]) => el('div', { class: 'cell-sub' }, `${k}: ${valueFaOf(v)}`))
  ];
}

function transparencyLinesOf(atom) {
  return [
    atom?.canonicalKey ? el('div', { class: 'cell-sub' }, `نشانه استاندارد: ${atom.canonicalKey}`) : null,
    atom?.dependencyGroupId ? el('div', { class: 'cell-sub' }, `گروه وابستگی: ${atom.dependencyGroupId}`) : null
  ];
}

function atomRowOf(atom) {
  const extra = transparencyLinesOf(atom).filter(Boolean);
  return el('div', {
    style: {
      border: '1px solid var(--border)', borderRadius: 'var(--radius-md)',
      padding: 'var(--sp-2) var(--sp-3)', display: 'flex', flexDirection: 'column', gap: 'var(--sp-2)'
    }
  },
    el('div', { class: 'clx-hyp__head' }, polarityChipOf(atom), strengthBadgeOf(atom), diagnosticBadgeOf(atom)),
    ringOf(1, 'ابزار', el('div', {}, atom?.typeTitle ?? '—')),
    ringOf(2, 'پرکننده', informantLineOf(atom)),
    ringOf(3, 'شواهد خام', rawEvidenceContentOf(atom)),
    ringOf(4, 'دلیل قاعده',
      el('div', {}, atom?.summaryFa ?? '—'),
      atom?.ruleKey ? el('span', { class: 'cell-sub' }, `قاعده: ${atom.ruleKey}`) : null),
    extra.length
      ? el('div', { style: { borderTop: '1px dashed var(--border)', paddingTop: 'var(--sp-1)', display: 'flex', flexDirection: 'column', gap: 'var(--sp-05)' } }, ...extra)
      : null);
}

export function openEvidenceDrawer({ studentId, hypothesis, atoms, container, runId, rank } = {}) {
  const ids = Array.isArray(hypothesis?.atomIds) ? hypothesis.atomIds : [];
  const byId = new Map((Array.isArray(atoms) ? atoms : []).filter(Boolean).map((a) => [a.id, a]));
  const rows = ids.map((id) => byId.get(id)).filter(Boolean)
    .sort((a, b) => String(a?.occurredAt ?? '').localeCompare(String(b?.occurredAt ?? '')));
  if (!rows.length) return null;
  const drawer = el('details', { class: 'clx-sub', dataset: { evidenceDrawer: '1' } },
    el('summary', { class: 'clx-sub__title', style: { cursor: 'pointer', listStyle: 'revert' } },
      icon('layers', 14),
      'منشأ شواهد',
      el('span', { class: 'badge badge--neutral' }, `${fa(rows.length)} اتم`)),
    el('div', { style: { display: 'flex', flexDirection: 'column', gap: 'var(--sp-2)' } },
      el('div', { style: { display: 'flex', alignItems: 'baseline', gap: 'var(--sp-2)', flexWrap: 'wrap' } },
        el('strong', { style: { fontSize: 'var(--fs-sm)' } }, hypothesis.targetTitle ?? ''),
        rank ? el('span', { class: 'cell-sub' }, `فرضیه ${fa(rank)}`) : null,
        runId ? el('span', { class: 'cell-sub' }, `اجرا: ${runId}`) : null),
      ...rows.map(atomRowOf)));
  if (container) container.appendChild(drawer);
  return drawer;
}

export function decisionPanelOf({ studentId, targetKey, targetTitle, decisions, canDecide } = {}) {
  const list = Array.isArray(decisions) ? decisions : null;
  if (!studentId || !targetKey || !list) return null;
  const decisionKey = `target:${targetKey}`;
  const mine = list.filter((d) => d?.decisionKey === decisionKey)
    .sort((a, b) => String(a?.createdAt ?? '').localeCompare(String(b?.createdAt ?? '')));
  const latest = mine[mine.length - 1] ?? null;
  if (!canDecide && !latest) return null;
  const badgeHost = el('div', { style: { display: 'flex', flexDirection: 'column', gap: 'var(--sp-1)' } });
  const buttons = [];
  const noteInput = canDecide
    ? el('input', {
      class: 'input input--sm', type: 'text', maxlength: '200',
      'aria-label': 'یادداشت تصمیم — اختیاری',
      style: { flex: '1', minWidth: '180px' }
    })
    : null;
  const send = async (action) => {
    const note = String(noteInput?.value ?? '').trim();
    const body = { decisionKey, action };
    if (note) body.noteFa = note;
    for (const b of buttons) b.disabled = true;
    try {
      const res = await api.post(`/api/students/${studentId}/clinical-decisions`, body);
      const row = res?.data && typeof res.data === 'object' ? res.data : body;
      showDecisionBadge(badgeHost, row);
      if (noteInput) noteInput.value = '';
      toast(`تصمیم متخصص ثبت شد — ${DECISION_ACTION_FA[action] ?? action}`, 'success');
    } catch (err) {
      toastError(err);
    } finally {
      for (const b of buttons) b.disabled = false;
    }
  };
  const mkBtn = (label, iconName, cls, action) => {
    const b = el('button', { class: `btn ${cls} btn--sm`, type: 'button', onclick: () => send(action) }, icon(iconName, 14), label);
    buttons.push(b);
    return b;
  };
  mkBtn('تأیید', 'check', 'btn--primary', 'confirm');
  mkBtn('رد', 'x', 'btn--danger-ghost', 'reject');
  mkBtn('یادداشت', 'note', 'btn--soft', 'note');
  const panel = el('div', { class: 'clx-sub', dataset: { decisionPanel: decisionKey } },
    el('div', { class: 'clx-sub__title' }, icon('bookmark', 14), 'تصمیم متخصص'),
    canDecide
      ? el('div', { class: 'clx-actions', style: { alignItems: 'center', flexWrap: 'wrap' } }, el('span', { class: 'cell-sub' }, 'یادداشت:'), noteInput, ...buttons)
      : null,
    badgeHost);
  if (latest) showDecisionBadge(badgeHost, latest);
  return panel;
}

function showDecisionBadge(host, row) {
  const action = DECISION_ACTION_FA[row?.action] ?? '—';
  const who = row?.createdByName ?? null;
  const when = row?.createdAt ? formatJalaliDateTime(row.createdAt) : null;
  host.replaceChildren(
    el('span', {
      class: `badge ${DECISION_BADGE_CLS[row?.action] ?? 'badge--neutral'}`,
      style: { whiteSpace: 'normal', textAlign: 'right', padding: 'var(--sp-1) var(--sp-2)' }
    }, `تصمیم ثبت‌شده — ${action}`),
    who || when ? el('div', { class: 'cell-sub' }, [who, when].filter(Boolean).join(' — ')) : null,
    row?.noteFa ? el('div', { class: 'cell-sub' }, row.noteFa) : null);
}

export function wireEvidenceDrawer(ctx = {}) {
  const body = ctx.card?.querySelector?.('.card__body') ?? null;
  if (!body || !ctx.hypothesis) return null;
  const insights = ctx.insights ?? {};
  const studentId = ctx.studentId ?? ctx.student?.id ?? null;
  const drawer = openEvidenceDrawer({
    studentId,
    hypothesis: ctx.hypothesis,
    atoms: insights.atoms,
    runId: insights.runId,
    rank: ctx.rank
  });
  const actions = body.querySelector('.clx-actions');
  if (drawer) {
    const row = actions ?? el('div', { class: 'clx-actions' });
    if (!actions) body.appendChild(row);
    row.appendChild(el('button', {
      class: 'btn btn--ghost btn--sm', type: 'button',
      onclick: () => { drawer.open = true; }
    }, icon('layers', 14), 'منشأ شواهد'));
    body.insertBefore(drawer, row);
  }
  const panel = decisionPanelOf({
    studentId,
    targetKey: ctx.hypothesis.targetKey,
    targetTitle: ctx.hypothesis.targetTitle,
    decisions: insights.decisions,
    canDecide: Boolean(ctx.canDecide)
  });
  if (panel) body.appendChild(panel);
  return { drawer, panel };
}
