import { api } from '../api.js';
import { fa, enDigits, tehranTodayYmd, toGregorian, formatJalaliDateTime } from '../format.js';
import {
  el, icon, toast, toastError, lockBtn, confirmModal, openModal,
  emptyState, errorState, skeletonState
} from '../ui.js';
import { AGE_BANDS, ARCADE_GAMES, LEGACY_ARCADE_TITLES, REHACOM_GROUP_BY_ID, rehacomGroupOfGoal, pathwaySuggestOf, ageLayoutOf, childLayoutAgeOf, unsuitableUnder8EntryOf, latestPackageOf } from '../rehacom.js';
import { fetchAllStudents } from '../student-fetch.js';
import { arcadeLineOf } from '../arcade-lines.js';
import { capMinutesOf, childAgeUrlOf } from '../session-child-plan.js';
import { gradeAgeOf } from '../child-grade.js';

const DRAFT_KEY = 'gmk_session_draft';
const LIVE_KEY = 'gmk_session_live';

const SLOT_ORDER = ['warmup', 'main', 'closing'];
const SLOT_LABELS = { warmup: 'گرم‌کردن', main: 'بلوک اصلی', closing: 'خاتمه‌کننده' };
const SLOT_RANGE = { warmup: [2, 4], main: [10, 20], closing: [2, 4] };
const CHILD_PLAN_MAX_AGE = 10;
const SLOT_MINUTES_CHILD = { warmup: [3, 3], main: [18, 18], closing: [3, 3] };
const MAIN_PAUSE_MAX = 2;
const PAUSE_TEXT = 'مکث آرام ۳۰ ثانیه‌ای — بی‌تکلیف، بدون شمارشگر مرئی برای کودک';
const SLOT_CAPACITY = { warmup: 1, main: 2, closing: 1 };
const SESSION_MAX_ITEMS = 6;
const LAST_QUEUE_KEY_PREFIX = 'gmk_session_last_';
const SLOT_RANK = { warmup: 0, main: 1, closing: 2 };
const SLOT_CLS = { warmup: 'gmk-sess__slot--warm', main: 'gmk-sess__slot--main', closing: 'gmk-sess__slot--close' };

const KIND_ROLES = {
  scan: ['main'],
  stroop: ['main'],
  flanker: ['main'],
  nback: ['main'],
  corsi: ['main'],
  span: ['main'],
  numberline: ['main']
};
const KIND_TIER = { scan: 2, stroop: 2, flanker: 2 };
const GOAL_ROLES = {
  scan_attention: ['main'],
  flanker_attention: ['main'],
  stroop_attention: ['main'],
  trail_attention: ['main'],
  numline: ['main'],
  numline_road: ['main'],
  numcompare: ['main'],
  pa: ['main'],
  letter_sound: ['main'],
  adherence: ['main']
};

const ARCADE_FALLBACK = {
  'alertness-fa': { roles: ['warmup'], tier: 0, ages: [4, 15], minutes: [2, 4] },
  'vigilance-fa': { roles: ['main'], tier: 1, ages: [7, 15], minutes: [6, 10] },
  'memory-match-fa': { roles: ['main', 'closing'], tier: null, ages: [4, 12], minutes: [4, 8] },
  'spatial-nback-fa': { roles: ['main'], tier: null, ages: [7, 15], minutes: [5, 10] },
  'tower-fa': { roles: ['main'], tier: null, ages: [7, 15], minutes: [5, 10] },
  'trail-fa': { roles: ['main', 'closing'], tier: null, ages: [7, 15], minutes: [4, 8] },
  'tangram-fa': { roles: ['main', 'closing'], tier: null, ages: [6, 12], minutes: [4, 8] },
  'pursuit-rotor-fa': { roles: ['closing'], tier: null, ages: [5, 12], minutes: [2, 4] },
  'pinball-recall-fa': { roles: ['main'], tier: null, ages: [7, 15], minutes: [5, 8] },
  'train-of-thoughts-fa': { roles: ['main'], tier: null, ages: [7, 15], minutes: [4, 10] },
  '2048-fa': { roles: ['main', 'closing'], tier: null, ages: [8, 15], minutes: [5, 10] },
  'baby-animal-fa': { roles: ['main'], tier: 3, ages: [4, 15], minutes: [2, 4] },
  'frog-memory-fa': { roles: ['main'], tier: 2, ages: [4, 15], minutes: [3, 5] },
  'counting-boxes-fa': { roles: ['main'], tier: 2, ages: [5, 15], minutes: [3, 5] },
  'challenge-10-seconds-fa': { roles: ['main'], tier: 2, ages: [8, 15], minutes: [2, 4] }
};

const SESSION_TEMPLATES = [
  { id: 'focus-mini', title: 'توجه کوتاه', slots: { warmup: ['alertness-fa'], main: [], closing: ['pursuit-rotor-fa'] } },
  { id: 'attention', title: 'توجه و تمرکز', slots: { warmup: ['alertness-fa'], main: ['vigilance-fa', 'train-of-thoughts-fa'], closing: ['pursuit-rotor-fa'] } },
  { id: 'memory', title: 'حافظه کاری', slots: { warmup: [], main: ['spatial-nback-fa', 'pinball-recall-fa'], closing: ['trail-fa'] } },
  { id: 'speed', title: 'سرعت و هماهنگی', slots: { warmup: [], main: ['sd-glance-fa', 'sd-reaction-fa'], closing: ['pursuit-rotor-fa'] } }
];

const SESS_CSS = `
.gmk-sess { display: block; }
.gmk-sess__head { display: flex; align-items: center; justify-content: space-between; gap: var(--sp-2); flex-wrap: wrap; margin-bottom: var(--sp-4); }
.gmk-sess__crumb { display: inline-flex; align-items: center; gap: var(--sp-2); padding: 6px 12px; background: var(--surface-2); border-radius: var(--radius-full); font-size: var(--fs-sm); font-weight: 600; color: var(--text); }
.gmk-sess__crumb .ico { color: var(--primary); }
.gmk-sess__note { margin: 0 0 var(--sp-3); color: var(--text-2); font-size: var(--fs-sm); display: flex; gap: 6px; align-items: center; }
.gmk-sess__searchrow { display: flex; gap: var(--sp-2); max-width: 480px; }
.gmk-sess__searchrow .input { flex: 1; min-height: 48px; }
.gmk-sess__students { display: grid; gap: var(--sp-2); max-width: 560px; margin-top: var(--sp-3); }
.gmk-sess__student { display: flex; align-items: center; justify-content: space-between; gap: var(--sp-3); min-height: 56px; padding: 4px var(--sp-3) 4px var(--sp-2); background: var(--surface); border: 1px solid var(--border); border-radius: var(--radius-md); cursor: pointer; text-align: start; font: inherit; color: var(--text); }
.gmk-sess__student:hover { border-color: var(--primary); }
.gmk-sess__student--on { border-color: var(--primary); box-shadow: inset 0 0 0 1px var(--primary); background: var(--primary-soft); }
.gmk-sess__student__name { font-weight: 700; overflow-wrap: anywhere; }
.gmk-sess__slots { display: grid; grid-template-columns: repeat(3, 1fr); gap: var(--sp-3); align-items: stretch; }
.gmk-sess__slot { display: flex; flex-direction: column; gap: var(--sp-2); padding: var(--sp-3); background: var(--surface); border: 1px solid var(--border); border-radius: var(--radius-lg); min-height: 168px; }
.gmk-sess__slot--warm { border-inline-start: 3px solid var(--accent); }
.gmk-sess__slot--main { border-inline-start: 3px solid var(--primary); }
.gmk-sess__slot--close { border-inline-start: 3px solid var(--success); }
.gmk-sess__slot--empty { border-style: dashed; }
.gmk-sess__slothead { display: flex; align-items: baseline; justify-content: space-between; gap: var(--sp-2); }
.gmk-sess__slothead b { font-size: var(--fs-md); color: var(--text); }
.gmk-sess__slothead span { color: var(--text-3); font-size: var(--fs-xs); white-space: nowrap; }
.gmk-sess__picked { display: flex; align-items: center; gap: var(--sp-1); padding: 4px 4px 4px var(--sp-2); background: var(--surface-2); border-radius: var(--radius-md); font-size: var(--fs-sm); }
.gmk-sess__picked b { flex: 1; min-width: 0; overflow-wrap: anywhere; }
.gmk-sess__picked__rm { flex: none; width: 48px; height: 48px; display: grid; place-items: center; background: transparent; border: none; color: var(--text-3); cursor: pointer; border-radius: var(--radius-md); }
.gmk-sess__picked__rm:hover { color: var(--error); }
.gmk-sess__picked__rm .ico { margin: 0; }
.gmk-sess__pickedwrap { display: flex; flex-direction: column; gap: 6px; }
.gmk-sess__stages { display: flex; flex-wrap: wrap; gap: 4px; }
.gmk-sess__stage { min-height: 44px; padding: 0 var(--sp-2); border-radius: var(--radius-full); border: 1px solid var(--border); background: var(--surface); color: var(--text-2); font: inherit; font-size: var(--fs-xs); font-weight: 600; cursor: pointer; max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.gmk-sess__stage:hover { border-color: var(--primary); color: var(--text); }
.gmk-sess__stage--on { border-color: var(--primary); background: var(--primary-soft); color: var(--on-primary-soft); }
.gmk-sess__advisory { display: inline-flex; align-items: center; gap: 4px; padding: 2px 10px; border-radius: var(--radius-full); background: var(--surface-2); border: 1px dashed var(--border); color: var(--text-2); font-size: var(--fs-xs); }
.gmk-sess__tmplrow { margin-top: var(--sp-2); }
.gmk-sess__tmplcap { margin: 0; color: var(--text-3); font-size: var(--fs-xs); }
.gmk-sess__add { min-height: 48px; }
.gmk-sess__slotcap { color: var(--text-3); font-size: var(--fs-xs); }
.gmk-sess__pause { display: flex; align-items: center; gap: 6px; padding: 6px var(--sp-2); background: var(--surface-2); border: 1px dashed var(--border); border-radius: var(--radius-md); color: var(--text-2); font-size: var(--fs-xs); }
.gmk-sess__pause .ico { flex: none; color: var(--text-3); margin: 0; }
.gmk-sess__validate { min-height: 24px; margin-top: var(--sp-3); display: flex; align-items: center; gap: 6px; color: var(--error); font-size: var(--fs-sm); font-weight: 600; }
.gmk-sess__validate--ok { color: var(--success); }
.gmk-sess__validate--hint { color: var(--text-2); font-weight: 400; }
.gmk-sess__suggestrow { margin-top: var(--sp-4); display: flex; flex-direction: column; align-items: flex-start; gap: var(--sp-2); }
.gmk-sess__bandcap { margin: 0; color: var(--text-2); font-size: var(--fs-sm); }
.gmk-sess__reason-row { margin: 0 0 var(--sp-3); padding: var(--sp-3); border: 1px solid var(--border); border-radius: var(--radius-md); background: var(--surface-2); }
.gmk-sess__reason-head { display: flex; align-items: center; gap: var(--sp-2); flex-wrap: wrap; }
.gmk-sess__reason-slot { font-size: var(--fs-xs); font-weight: 700; color: var(--primary); background: var(--primary-soft); color: var(--on-primary-soft); border-radius: var(--radius-full); padding: 2px 10px; }
.gmk-sess__reason-text { margin: var(--sp-1) 0 0; color: var(--text-2); font-size: var(--fs-sm); }
.gmk-sess__reason-cap { margin: 0 0 var(--sp-3); color: var(--text-2); font-size: var(--fs-sm); }
.gmk-sess__bandchip { display: inline-flex; align-items: center; gap: 6px; min-height: 48px; padding: 0 var(--sp-4); border-radius: var(--radius-full); border: 1px solid var(--border); background: var(--surface-2); color: var(--text); font: inherit; font-weight: 600; cursor: pointer; }
.gmk-sess__bandchip:hover { border-color: var(--primary); background: var(--primary-soft); color: var(--on-primary-soft); }
.gmk-sess__bandchip .ico { color: var(--text-3); }
.gmk-sess__footer { position: sticky; bottom: 0; margin-top: var(--sp-4); display: flex; align-items: center; gap: var(--sp-3); flex-wrap: wrap; padding: var(--sp-3); background: var(--surface); border: 1px solid var(--border); border-radius: var(--radius-lg); box-shadow: var(--shadow-2); }
.gmk-sess__footer b { overflow-wrap: anywhere; }
.gmk-sess__est { color: var(--text-2); font-size: var(--fs-sm); }
.gmk-sess__start { min-height: 52px; margin-inline-start: auto; }
.gmk-sess--fs { position: fixed; inset: 0; z-index: var(--z-modal); background: var(--bg); display: flex; flex-direction: column; }
.gmk-sess__frame { flex: 1; width: 100%; border: 0; background: var(--surface); }
.gmk-sess__handle { position: absolute; bottom: var(--sp-3); inset-inline-start: var(--sp-3); width: 56px; height: 56px; border-radius: 50%; background: var(--surface); color: var(--primary); border: 1px solid var(--border); box-shadow: var(--shadow-2); display: grid; place-items: center; cursor: pointer; }
.gmk-sess__rail { position: absolute; bottom: 0; inset-inline: 0; height: 64px; background: var(--surface); border-top: 1px solid var(--border); box-shadow: var(--shadow-2); display: flex; align-items: center; gap: var(--sp-2); padding: 0 var(--sp-3); direction: rtl; }
.gmk-sess.is-collapsed .gmk-sess__rail { display: none; }
.gmk-sess:not(.is-collapsed) .gmk-sess__handle { display: none; }
.gmk-sess__dots { display: flex; align-items: center; gap: 8px; flex: none; }
.gmk-sess__dot { width: 10px; height: 10px; border-radius: 50%; background: var(--surface-3); border: 1px solid var(--border); }
.gmk-sess__dot--done { background: var(--accent); border-color: var(--accent); }
.gmk-sess__dot--cur { width: 14px; height: 14px; background: transparent; border: 2px solid var(--primary); }
.gmk-sess__now { flex: 1; min-width: 0; font-weight: 700; font-size: var(--fs-sm); color: var(--text); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.gmk-sess__rail .btn { flex: none; min-height: 48px; min-width: 48px; }
.gmk-sess__rail .gmk-sess__next--ready { background: var(--accent-soft); color: var(--on-accent-soft); border-color: transparent; }
.gmk-sess__rail .gmk-sess__end { color: var(--error); border-color: var(--error); }
.gmk-sess__expired { position: absolute; bottom: 0; inset-inline: 0; height: 64px; background: var(--surface); border-top: 1px solid var(--border); box-shadow: var(--shadow-2); display: flex; align-items: center; gap: var(--sp-3); padding: 0 var(--sp-3); direction: rtl; }
.gmk-sess__expired b { color: var(--error); font-size: var(--fs-sm); white-space: nowrap; }
.gmk-sess__expired span { flex: 1; }
.gmk-sess__expired .btn { min-height: 48px; }
.gmk-sess__summary { display: grid; gap: var(--sp-3); max-width: 720px; }
.gmk-sess__sumhead { display: flex; align-items: baseline; gap: var(--sp-3); flex-wrap: wrap; }
.gmk-sess__sumhead b { font-size: var(--fs-lg); color: var(--text); }
.gmk-sess__sumhead span { color: var(--text-2); font-size: var(--fs-sm); }
.gmk-sess__sumcard { display: flex; align-items: center; gap: var(--sp-3); padding: var(--sp-3); background: var(--surface); border: 1px solid var(--border); border-radius: var(--radius-lg); }
.gmk-sess__sumcard--noreg { background: var(--surface-2); border-style: dashed; }
.gmk-sess__sumrank { flex: none; width: 34px; height: 34px; border-radius: 50%; display: grid; place-items: center; background: var(--primary-soft); color: var(--on-primary-soft); font-weight: 700; }
.gmk-sess__sumbody { flex: 1; min-width: 0; display: grid; gap: 4px; }
.gmk-sess__sumbody b { color: var(--text); overflow-wrap: anywhere; }
.gmk-sess__summeta { display: flex; align-items: center; gap: var(--sp-2); flex-wrap: wrap; color: var(--text-2); font-size: var(--fs-xs); }
.gmk-sess__sumstars { display: inline-flex; align-items: center; gap: 2px; color: var(--accent); }
.gmk-sess__sumstars .ico svg { fill: currentColor; }
.gmk-sess__star--off { color: var(--text-3); }
.gmk-sess__star--off .ico svg { fill: none; }
.gmk-sess__summary__actions { display: flex; gap: var(--sp-2); flex-wrap: wrap; margin-top: var(--sp-2); }
.gmk-sess__picklist { display: grid; gap: var(--sp-2); max-height: 46vh; overflow: auto; padding: 2px; }
.gmk-sess__pickrow { display: flex; align-items: center; gap: var(--sp-2); padding: 6px var(--sp-2); background: var(--surface); border: 1px solid var(--border); border-radius: var(--radius-md); }
.gmk-sess__pickrow b { flex: 1; min-width: 0; font-size: var(--fs-sm); overflow-wrap: anywhere; }
.gmk-sess__pickrow .btn { flex: none; min-height: 48px; }
.gmk-sess__pickfilter { margin-bottom: var(--sp-3); }
.gmk-sess__bandrow { display: flex; gap: var(--sp-2); flex-wrap: wrap; }
.gmk-sess__band { min-height: 48px; padding: 0 var(--sp-4); border-radius: var(--radius-full); border: 1px solid var(--border); background: var(--surface); color: var(--text); font: inherit; font-weight: 600; cursor: pointer; }
.gmk-sess__band:hover { border-color: var(--primary); background: var(--primary-soft); color: var(--on-primary-soft); }
.gmk-sess__linkbody { display: flex; flex-direction: column; gap: var(--sp-3); }
.gmk-sess__linkhint { margin: 0; color: var(--text-2); font-size: var(--fs-sm); }
.gmk-sess__linknote { margin: 0; color: var(--text-3); font-size: var(--fs-xs); }
.gmk-sess__linkrow { display: flex; gap: var(--sp-2); align-items: stretch; flex-wrap: wrap; }
.gmk-sess__linkrow .input { flex: 1 1 240px; min-width: 0; font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size: var(--fs-sm); }
.gmk-sess__linkrow .btn { flex: none; min-height: 48px; }
.gmk-sess__stagewrap { position: relative; flex: 1; display: flex; min-height: 0; }
.gmk-sess__loadhint { position: absolute; top: var(--sp-3); inset-inline-start: var(--sp-3); padding: 6px 12px; background: var(--surface); border: 1px solid var(--border); border-radius: var(--radius-full); color: var(--text-2); font-size: var(--fs-sm); box-shadow: var(--shadow-2); }
.gmk-sess__frameerror { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: var(--sp-3); padding: var(--sp-4); background: var(--bg); text-align: center; }
.gmk-sess__frameerror b { color: var(--error); font-size: var(--fs-md); }
.gmk-sess__pausecard { flex: 1; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: var(--sp-3); padding: var(--sp-4); background: var(--bg); text-align: center; }
.gmk-sess__pausecard b { font-size: var(--fs-lg); color: var(--text); max-width: 640px; overflow-wrap: anywhere; }
.gmk-sess__pausecard p { margin: 0; color: var(--text-2); font-size: var(--fs-sm); max-width: 640px; }
@media (max-width: 920px) {
  .gmk-sess__slots { grid-template-columns: 1fr; }
}
@media (max-width: 640px) {
  .gmk-sess__pickrow { flex-wrap: wrap; }
  .gmk-sess__pickrow > b { flex: 1 1 100%; }
  .gmk-sess__pickrow .gmk-chip, .gmk-sess__pickrow .gmk-fact { white-space: normal; max-width: 100%; }
  .gmk-sess__picklist { max-height: 56vh; }
  .gmk-sess__linkrow .btn { flex: 1 1 100%; }
}
`;

let sessCssDone = false;
function ensureSessCss() {
  if (sessCssDone) return;
  sessCssDone = true;
  const style = document.createElement('style');
  style.textContent = SESS_CSS;
  document.head.appendChild(style);
}

const state = {
  childId: null,
  childName: '',
  childBirthDate: null,
  childGrade: null,
  suggestBand: null,
  slots: { warmup: [], main: [], closing: [] },
  catalog: null,
  live: null,
  ready: new Set(),
  results: null,
  resultsSid: null
};

let runTeardown = null;
let host = null;
let startAttempted = false;
let repaintSlots = null;
let suggestRowEl = null;

function normalizeSlot(slot) {
  const map = { warmup: 'warmup', warm: 'warmup', main: 'main', closing: 'closing', closer: 'closing', close: 'closing' };
  return map[slot] ?? null;
}

function normalizeType(type) {
  if (type === 'arcade') return 'arcade';
  if (type === 'pkg' || type === 'package' || type === 'kind') return 'pkg';
  return null;
}

function dataOf(res) {
  const d = res?.data;
  if (d && typeof d === 'object' && !Array.isArray(d)) return d;
  return res ?? {};
}

function allItems() {
  return SLOT_ORDER.flatMap((key) => state.slots[key]);
}

function queueItemsOf(slots = state.slots) {
  const items = [];
  for (const key of SLOT_ORDER) {
    for (const act of slots[key]) {
      items.push({
        ref: act.ref,
        mission_ref: act.mission_ref ?? undefined,
        slot: key,
        order: items.length,
        type: act.type,
        title: act.title,
        stage_id: act.type === 'pkg' && act.stage_id ? act.stage_id : undefined
      });
    }
  }
  return items;
}

function validateSlots(slots = state.slots) {
  const items = queueItemsOf(slots);
  if (items.length > SESSION_MAX_ITEMS) return { ok: false, msg: 'حداکثر شش فعالیت در یک جلسه' };
  const seen = new Set();
  for (const it of items) {
    const key = it.stage_id ? `${it.type}:${it.ref}|${it.stage_id}` : `${it.type}:${it.ref}`;
    if (seen.has(key)) return { ok: false, msg: 'این فعالیت تکراری است' };
    seen.add(key);
  }
  return { ok: true, msg: '' };
}

function slotAdvisoriesOf(slots = state.slots) {
  const items = queueItemsOf(slots);
  const out = [];
  if (items.length === 1) out.push('نشست تک‌فعالیتی است');
  if (!slots.main.length && items.length > 0) out.push('بدون بلوک اصلی');
  const over = SLOT_ORDER.filter((key) => slots[key].length > SLOT_CAPACITY[key]);
  if (over.length) out.push(`بیش از پیشنهاد در ${over.map((key) => SLOT_LABELS[key]).join(' و ')}`);
  return out;
}

function isChildPlanOf(age) {
  return Number.isInteger(age) && age <= CHILD_PLAN_MAX_AGE;
}

function childAgeOf() {
  const age = ageYearsOf(state.childBirthDate);
  if (Number.isInteger(age)) return age;
  return gradeAgeOf(state.childGrade);
}

function childBandOf() {
  const age = childAgeOf();
  return Number.isInteger(age) && age <= 6 ? '4-6' : '7-12';
}

function stageListForAct(act) {
  if (!act || act.type !== 'pkg' || !state.catalog?.stages) return null;
  const band = childBandOf();
  const kinds = Array.isArray(act.kinds) ? act.kinds : [];
  const kind = kinds.find((k) => Array.isArray(state.catalog.stages?.[band]?.[k]) && state.catalog.stages[band][k].length);
  return kind ? state.catalog.stages[band][kind] : null;
}

function stageChipsOf(act, onChange) {
  const list = stageListForAct(act);
  if (!list) return null;
  const row = el('div', { class: 'gmk-sess__stages', role: 'group', 'aria-label': `انتخاب پله ${act.title}` });
  row.appendChild(el('button', {
    class: `gmk-sess__stage${act.stage_id ? '' : ' gmk-sess__stage--on'}`,
    type: 'button',
    'aria-pressed': act.stage_id ? 'false' : 'true',
    'aria-label': `پله خودکار از پیشرفت کودک برای ${act.title}`,
    onclick: () => {
      act.stage_id = null;
      onChange();
    }
  }, 'خودکار'));
  for (const st of list) {
    row.appendChild(el('button', {
      class: `gmk-sess__stage${act.stage_id === st.id ? ' gmk-sess__stage--on' : ''}`,
      type: 'button',
      'aria-pressed': act.stage_id === st.id ? 'true' : 'false',
      'aria-label': `پله ${fa(st.index)} — ${st.title_fa} برای ${act.title}`,
      onclick: () => {
        act.stage_id = st.id;
        onChange();
      }
    }, `پله ${fa(st.index)} · ${st.title_fa}`));
  }
  return row;
}

function slotMinutesOf(slotKey, age) {
  return isChildPlanOf(age) ? SLOT_MINUTES_CHILD[slotKey] : SLOT_RANGE[slotKey];
}

function pauseCountOf(slotKey, count, age) {
  return slotKey === 'main' && isChildPlanOf(age) ? Math.max(0, Math.min(count - 1, MAIN_PAUSE_MAX)) : 0;
}

function slotRowsOf(slotKey, items, age) {
  const rows = [];
  const pauses = pauseCountOf(slotKey, items.length, age);
  for (let i = 0; i < items.length; i += 1) {
    rows.push({ kind: 'act', act: items[i] });
    if (i < pauses) rows.push({ kind: 'pause' });
  }
  return rows;
}

function runPlanOf(items, age) {
  const seq = Array.isArray(items) ? items : [];
  let mainTotal = 0;
  for (const it of seq) {
    if (normalizeSlot(it?.slot) === 'main') mainTotal += 1;
  }
  const pauses = pauseCountOf('main', mainTotal, age);
  const plan = [];
  let mainSeen = 0;
  for (let i = 0; i < seq.length; i += 1) {
    plan.push({ kind: 'game', i });
    if (normalizeSlot(seq[i]?.slot) === 'main' && mainSeen < pauses) {
      plan.push({ kind: 'pause' });
      mainSeen += 1;
    }
  }
  return plan;
}

function pauseStepBeforeOf(plan, gameIndex) {
  for (let s = 0; s < plan.length; s += 1) {
    if (plan[s].kind === 'game' && plan[s].i === gameIndex) {
      return s > 0 && plan[s - 1].kind === 'pause' ? plan[s - 1] : null;
    }
  }
  return null;
}

function estimateMinutes(slots = state.slots, age = null) {
  const sum = (key) => (slots[key].length ? slotMinutesOf(key, age) : [0, 0]);
  const w = sum('warmup');
  const m = sum('main');
  const c = sum('closing');
  return [w[0] + m[0] + c[0], w[1] + m[1] + c[1]];
}

function estimateLabel(slots = state.slots, age = null) {
  const [min, max] = estimateMinutes(slots, age);
  if (min === max) return `${fa(min)} دقیقه`;
  return `حدود ${fa(min)} تا ${fa(max)} دقیقه`;
}

function sameOriginPathOf(rawUrl) {
  const origin = typeof location !== 'undefined' && location?.origin ? location.origin : '';
  if (origin) {
    try {
      const u = new URL(rawUrl, origin);
      return `${u.pathname}${u.search}`;
    } catch {
      return rawUrl;
    }
  }
  const m = /^[a-z][a-z0-9+.\-]*:[\/][\/][^/?#]*([^?#]*)/i.exec(rawUrl);
  return m ? (m[1] || '/') : rawUrl;
}

function frameSrcFor(seq, token, index, age = null) {
  const entry = Array.isArray(seq) ? seq[index] : null;
  let src = '';
  if (typeof entry === 'string' && entry) src = sameOriginPathOf(entry);
  else if (entry && typeof entry === 'object' && typeof entry.url === 'string' && entry.url) src = sameOriginPathOf(entry.url);
  else if (token) return `/m/${token}`;
  else return '';
  if (src.includes('/arcade/') && !src.includes('embed=')) src += `${src.includes('?') ? '&' : '?'}embed=1&theme=dark`;
  return childAgeUrlOf(src, age);
}

function activityMinutesOf(item) {
  if (!item || typeof item !== 'object' || normalizeType(item.type) !== 'arcade') return null;
  const ref = typeof item.ref === 'string' ? item.ref : '';
  const g = ARCADE_GAMES.find((x) => x && x.slug === ref);
  const raw = g && g.minutes ? g.minutes : ARCADE_FALLBACK[ref]?.minutes;
  const arr = Array.isArray(raw) ? raw : (raw && Number.isInteger(raw.min) && Number.isInteger(raw.max) ? [raw.min, raw.max] : null);
  if (!arr || arr.length !== 2 || !Number.isFinite(arr[0]) || !Number.isFinite(arr[1])) return null;
  return [arr[0], arr[1]];
}

function rangeLabel(range) {
  if (!range || range.length !== 2 || range[0] == null || range[1] == null) return 'بازه سنی ثبت نشده';
  return `سن ${fa(range[0])} تا ${fa(range[1])}`;
}

function minutesLabel(minutes) {
  if (!minutes || minutes.length !== 2 || minutes[0] == null) return null;
  return `حدود ${fa(minutes[0])} تا ${fa(minutes[1])} دقیقه`;
}

function ageYearsOf(birthDate) {
  if (!birthDate) return null;
  const s = enDigits(String(birthDate)).trim();
  const m = s.match(/(\d{3,4})[\/\-.](\d{1,2})[\/\-.](\d{1,2})/);
  if (!m) return null;
  let gy; let gm; let gd;
  const y1 = Number(m[1]);
  if (y1 >= 1200 && y1 <= 1500) {
    const g = toGregorian(y1, Number(m[2]), Number(m[3]));
    gy = g?.gy; gm = g?.gm; gd = g?.gd;
  } else if (y1 > 1700) {
    gy = y1;
    gm = Number(m[2]);
    gd = Number(m[3]);
  } else {
    return null;
  }
  if (!gy || !gm || !gd) return null;
  const t = tehranTodayYmd().split('-').map(Number);
  let years = t[0] - gy;
  if (t[1] < gm || (t[1] === gm && t[2] < gd)) years -= 1;
  return years >= 0 && years <= 120 ? years : null;
}

function bandOfAge(age) {
  if (!Number.isInteger(age)) return null;
  for (const band of AGE_BANDS) {
    if (band.id === 'all') continue;
    if (band.min != null && band.max != null && age >= band.min && age <= band.max) return band;
  }
  return null;
}

function bandCacheKeyOf(childId) {
  return `gmk_band_${childId}`;
}

function cachedBandOf(childId) {
  if (!childId) return null;
  let raw = null;
  try { raw = localStorage.getItem(bandCacheKeyOf(childId)); } catch { raw = null; }
  if (!raw) return null;
  return AGE_BANDS.find((b) => b.id === raw && b.id !== 'all') ?? null;
}

function rememberBandOf(childId, bandId) {
  if (!childId || !bandId) return;
  try { localStorage.setItem(bandCacheKeyOf(childId), bandId); } catch {}
}

function resolveSuggestBand() {
  if (state.suggestBand) return { band: state.suggestBand, source: 'picked' };
  const fromAge = bandOfAge(ageYearsOf(state.childBirthDate));
  if (fromAge) return { band: fromAge, source: 'age' };
  const fromCache = cachedBandOf(state.childId);
  if (fromCache) return { band: fromCache, source: 'cache' };
  return null;
}

function pkgKindsOf(pkg) {
  const missions = Array.isArray(pkg.body?.missions) ? pkg.body.missions : [];
  return [...new Set(missions.map((m) => String(m?.game ?? '')).filter(Boolean))];
}

function pkgRolesOf(pkg) {
  const roles = new Set();
  for (const k of pkgKindsOf(pkg)) for (const r of KIND_ROLES[k] ?? []) roles.add(r);
  const goals = Array.isArray(pkg.body?.goals) ? pkg.body.goals : [];
  for (const g of goals) for (const r of GOAL_ROLES[g] ?? []) roles.add(r);
  return roles.size ? [...roles] : ['main'];
}

function pkgTierOf(pkg) {
  for (const k of pkgKindsOf(pkg)) if (Number.isInteger(KIND_TIER[k])) return KIND_TIER[k];
  const goals = Array.isArray(pkg.body?.goals) ? pkg.body.goals : [];
  for (const g of goals) if (Number.isInteger(KIND_TIER[g])) return KIND_TIER[g];
  return null;
}

function pkgAgeOf(pkg, goals) {
  const age = pkg.body?.age;
  if (age?.min != null && age?.max != null) return [age.min, age.max];
  const goalIds = Array.isArray(pkg.body?.goals) ? pkg.body.goals : [];
  for (const gid of goalIds) {
    const g = goals.find((x) => x.id === gid);
    if (g?.age_min != null && g?.age_max != null) return [g.age_min, g.age_max];
  }
  return null;
}

function pkgDomainOf(pkg, goalNames) {
  const goalIds = Array.isArray(pkg.body?.goals) ? pkg.body.goals : [];
  for (const gid of goalIds) {
    const gid2 = rehacomGroupOfGoal(gid, goalNames?.[gid] ?? '');
    if (gid2) return REHACOM_GROUP_BY_ID[gid2] ?? REHACOM_GROUP_BY_ID.general;
  }
  return REHACOM_GROUP_BY_ID.general;
}

function activitiesOf(catalog) {
  const acts = [];
  for (const g of ARCADE_GAMES) {
    const fb = ARCADE_FALLBACK[g.slug] ?? { roles: ['main'], tier: null, ages: null, minutes: null };
    const agesArr = Array.isArray(g.ages) && g.ages.length === 2
      ? g.ages
      : (g.ages && typeof g.ages === 'object' && Number.isInteger(g.ages.min) && Number.isInteger(g.ages.max) ? [g.ages.min, g.ages.max] : fb.ages);
    const minsArr = Array.isArray(g.minutes) && g.minutes.length === 2
      ? g.minutes
      : (g.minutes && typeof g.minutes === 'object' && Number.isInteger(g.minutes.min) && Number.isInteger(g.minutes.max) ? [g.minutes.min, g.minutes.max] : fb.minutes);
    acts.push({
      type: 'arcade',
      ref: g.slug,
      title: g.titleFa,
      roles: Array.isArray(g.roles) && g.roles.length ? g.roles : fb.roles,
      tier: Number.isInteger(g.tier) ? g.tier : fb.tier,
      ages: agesArr,
      minutes: minsArr,
      domain: REHACOM_GROUP_BY_ID[g.group] ?? REHACOM_GROUP_BY_ID.general,
      status: g.retired ? 'retired' : 'published',
      kinds: []
    });
  }
  for (const p of latestPackageOf(catalog.pkgs)) {
    const missions = Array.isArray(p.body?.missions) ? p.body.missions : [];
    const soloMission = missions.length === 1 && typeof missions[0]?.id === 'string' && missions[0].id ? missions[0].id : null;
    acts.push({
      type: 'pkg',
      ref: p.id,
      mission_ref: soloMission,
      title: p.titleFa || p.id,
      roles: pkgRolesOf(p),
      tier: pkgTierOf(p),
      ages: pkgAgeOf(p, catalog.goals),
      minutes: null,
      domain: pkgDomainOf(p, catalog.goalNames),
      status: p.status,
      kinds: pkgKindsOf(p)
    });
  }
  return acts;
}

async function loadCatalog() {
  const [pkgsRes, goalsRes, stagesRes] = await Promise.all([
    api.get('/api/games/packages'),
    api.get('/api/games/goals').catch(() => null),
    api.get('/api/games/stages').catch(() => null)
  ]);
  const pkgs = pkgsRes.data ?? [];
  const goals = goalsRes?.data ?? [];
  return { pkgs, goals, goalNames: Object.fromEntries(goals.map((g) => [g.id, g.title_fa])), stages: stagesRes?.data ?? null };
}

function takeDraft() {
  let raw = null;
  try { raw = sessionStorage.getItem(DRAFT_KEY); } catch { raw = null; }
  if (!raw) return null;
  try { sessionStorage.removeItem(DRAFT_KEY); } catch {}
  let arr = null;
  try { arr = JSON.parse(raw); } catch { return null; }
  if (!Array.isArray(arr)) return null;
  return arr.filter((d) => d && typeof d.ref === 'string' && d.ref && normalizeSlot(d.slot) && normalizeType(d.type));
}

function prefillDraft(draft) {
  const acts = activitiesOf(state.catalog);
  let skipped = 0;
  for (const d of draft) {
    const slotKey = normalizeSlot(d.slot);
    const type = normalizeType(d.type);
    let act = acts.find((a) => a.type === type && a.ref === d.ref) ?? null;
    if (!act && d.type === 'kind') {
      act = acts.find((a) => a.type === 'pkg' && a.status === 'published' && Array.isArray(a.kinds) && a.kinds.includes(d.ref)) ?? null;
    }
    const duplicate = act ? allItems().some((it) => it.type === act.type && it.ref === act.ref && !it.stage_id && !d.stage_id) : false;
    if (!act || act.status !== 'published' || duplicate || allItems().length >= SESSION_MAX_ITEMS) {
      skipped += 1;
      continue;
    }
    const copy = { ...act };
    if (copy.type === 'pkg' && typeof d.stage_id === 'string' && /^s[1-6]$/.test(d.stage_id)) copy.stage_id = d.stage_id;
    state.slots[slotKey].push(copy);
  }
  if (skipped > 0) toast('چند فعالیت از پیشنهاد کاتالوگ پیدا نشد یا جای جلسه پر بود — بقیه چیده شد.', 'warning');
  else toast('اسلات‌های جلسه از کاتالوگ تمرین‌ها پیش‌پر شد.', 'info');
}

function syncHash(params = {}) {
  const q = new URLSearchParams({ session: '1' });
  for (const [k, v] of Object.entries(params)) {
    if (v === null || v === undefined || v === '') continue;
    q.set(k, String(v));
  }
  const next = `#/games?${q.toString()}`;
  try { history.replaceState(history.state, '', next); } catch {}
}

function hashState() {
  const raw = location.hash.split('?')[1] ?? '';
  const q = new URLSearchParams(raw);
  return {
    s: q.get('s') ?? '',
    sid: q.get('sid') ?? '',
    i: Number(q.get('i') ?? '0') || 0
  };
}

function persistLive() {
  const live = state.live;
  if (!live) return;
  try {
    sessionStorage.setItem(LIVE_KEY, JSON.stringify({
      session_id: live.session_id,
      token: live.token,
      seq: live.seq,
      items: live.items,
      index: live.index,
      ready: [...state.ready],
      childId: state.childId,
      childName: state.childName,
      childBirthDate: state.childBirthDate,
      childGrade: state.childGrade
    }));
  } catch {}
}

function restoreLive(sid) {
  if (state.live?.session_id === sid) return true;
  let raw = null;
  try { raw = sessionStorage.getItem(LIVE_KEY); } catch { raw = null; }
  if (!raw) return false;
  try {
    const saved = JSON.parse(raw);
    if (saved?.session_id !== sid) return false;
    state.live = {
      session_id: saved.session_id,
      token: saved.token,
      seq: Array.isArray(saved.seq) ? saved.seq : [],
      items: Array.isArray(saved.items) ? saved.items : [],
      index: Number(saved.index) || 0,
      childId: saved.childId ?? null,
      childName: saved.childName ?? ''
    };
    state.ready = new Set(Array.isArray(saved.ready) ? saved.ready : []);
    if (saved.childId) {
      state.childId = saved.childId;
      state.childName = saved.childName ?? '';
      state.childBirthDate = saved.childBirthDate ?? null;
      state.childGrade = saved.childGrade ?? null;
    }
    return true;
  } catch {
    return false;
  }
}

function clearRun() {
  if (runTeardown) {
    runTeardown();
    runTeardown = null;
  }
  if (typeof document !== 'undefined' && document.fullscreenElement) {
    document.exitFullscreen().catch(() => {});
  }
}

function resultStars(r) {
  const v = r?.stars ?? r?.result?.stars ?? r?.attempt?.stars;
  return typeof v === 'number' && v >= 0 && v <= 3 ? v : null;
}

function resultStage(r) {
  const v = r?.stage ?? r?.stage_reached ?? r?.result?.stage;
  return typeof v === 'number' ? v : null;
}

function resultPassed(r) {
  const v = r?.passed ?? r?.result?.passed;
  return typeof v === 'boolean' ? v : null;
}

function matchResult(item, index, results) {
  const byOrder = results.find((r) => Number(r?.order ?? r?.index ?? NaN) === index);
  if (byOrder) return byOrder;
  return results.find((r) => r?.ref === item.ref) ?? null;
}

function legacyArcadeTitleOf(ref) {
  return (typeof ref === 'string' && LEGACY_ARCADE_TITLES[ref]) || ref || '';
}

function arcadeMetricsOf(r) {
  const raw = r?.result?.metrics_json ?? r?.metrics_json ?? null;
  if (raw && typeof raw === 'object') return raw;
  if (typeof raw !== 'string' || raw === '') return null;
  try {
    const m = JSON.parse(raw);
    return m && typeof m === 'object' && !Array.isArray(m) ? m : null;
  } catch {
    return null;
  }
}

function arcadeResultLineOf(title, r) {
  const m = arcadeMetricsOf(r);
  const line = arcadeLineOf(r?.result?.end_state, m);
  if (line.kind === 'abandoned') return `${title} — ناتمام؛ در این جلسه فقط اجرا شد`;
  if (line.kind !== 'done') return null;
  const parts = [...line.parts];
  if (m && Number.isInteger(m.stars)) parts.push(`ستاره‌ها ${fa(m.stars)} از ۳`);
  if (!parts.length) return null;
  return `${title} — ${parts.join(' · ')}`;
}

function starsRow(stars) {
  const out = [];
  for (let i = 0; i < 3; i += 1) {
    out.push(i < stars
      ? el('span', { class: 'gmk-sess__sumstars' }, icon('star', 14))
      : el('span', { class: 'gmk-sess__sumstars gmk-sess__star--off' }, icon('star', 14)));
  }
  return out;
}

function renderStudents(container) {
  clearRun();
  syncHash({ s: 'students' });
  const hint = 'دو حرف از نام دانش‌آموز را بنویسید و از فهرست انتخاب کنید.';
  const search = el('input', {
    class: 'input',
    type: 'search',
    placeholder: 'نام دانش‌آموز یا کد ملی…',
    'aria-label': 'جست‌وجوی دانش‌آموز',
    autocomplete: 'off'
  });
  const list = el('div', { class: 'gmk-sess__students' });
  list.replaceChildren(el('p', { class: 'cell-sub', style: { margin: '0' } }, hint));

  let timer = null;
  let seq = 0;
  async function runSearch(q) {
    const ticket = seq + 1;
    seq = ticket;
    list.replaceChildren(skeletonState('rows', 3));
    let items = [];
    try {
      const res = await api.get(`/api/students?query=${encodeURIComponent(q)}&page=1&pageSize=8`);
      if (ticket !== seq) return;
      items = res.data?.items ?? res.data ?? [];
    } catch (err) {
      if (ticket !== seq) return;
      list.replaceChildren(errorState(err, () => runSearch(q)));
      return;
    }
    if (!items.length) {
      list.replaceChildren(emptyState({ iconName: 'search', title: 'دانش‌آموزی با این نام پیدا نشد' }));
      return;
    }
    list.replaceChildren(...items.map((s) => {
      const name = [s.firstName, s.lastName].filter(Boolean).join(' ') || '—';
      return el('button', {
        class: `gmk-sess__student${state.childId === s.id ? ' gmk-sess__student--on' : ''}`,
        type: 'button',
        onclick: () => pickStudent(s)
      },
      el('span', { class: 'gmk-sess__student__name' }, name),
      el('span', { class: 'btn btn--primary btn--sm', 'aria-hidden': 'true' }, 'انتخاب'));
    }));
  }
  search.addEventListener('input', () => {
    clearTimeout(timer);
    const q = search.value.trim();
    if (q.length < 2) {
      seq += 1;
      list.replaceChildren(el('p', { class: 'cell-sub', style: { margin: '0' } }, hint));
      return;
    }
    timer = setTimeout(() => runSearch(q), 300);
  });

  container.replaceChildren(el('div', { class: 'gmk-sess' },
    el('div', { class: 'gmk-sess__head' },
      el('span', { class: 'gmk-sess__crumb' }, icon('user', 15), 'جلسه درمانی — گام ۱ از ۲')),
    state.childId && !state.childName
      ? el('p', { class: 'gmk-sess__note' }, icon('alert', 14), 'نام این دانش‌آموز پیدا نشد — از فهرست انتخاب کنید.')
      : el('p', { class: 'gmk-sess__note' }, icon('info', 14), 'دانش‌آموز این جلسه را انتخاب کنید؛ سپس یک تا شش فعالیت در سه اسلات می‌چینید.'),
    el('div', { class: 'gmk-sess__searchrow' }, search),
    list
  ));
}

function pickStudent(s) {
  state.childId = s.id;
  state.childName = [s.firstName, s.lastName].filter(Boolean).join(' ') || '—';
  state.childBirthDate = s.birthDate ?? null;
  state.childGrade = s.grade ?? null;
  state.suggestBand = null;
  renderSlots(host);
}

function slotBlock(slotKey, onChange) {
  const items = state.slots[slotKey];
  const [rmin, rmax] = SLOT_RANGE[slotKey];
  const kids = [
    el('div', { class: 'gmk-sess__slothead' },
      el('b', {}, SLOT_LABELS[slotKey]),
      el('span', {}, `${fa(rmin)} تا ${fa(rmax)} دقیقه`))
  ];
  for (const row of slotRowsOf(slotKey, items, childAgeOf())) {
    if (row.kind === 'pause') {
      kids.push(el('div', { class: 'gmk-sess__pause' }, icon('pause', 14), PAUSE_TEXT));
      continue;
    }
    const act = row.act;
    const picked = el('div', { class: 'gmk-sess__picked' },
      el('b', {}, act.title),
      el('span', { class: 'badge badge--neutral' }, act.type === 'arcade' ? 'مستقل' : 'بسته'),
      act.stage_id ? el('span', { class: 'badge badge--accent' }, `پله ${fa(Number(act.stage_id.slice(1)))}`) : null,
      el('button', {
        class: 'gmk-sess__picked__rm',
        type: 'button',
        'aria-label': `حذف ${act.title} از ${SLOT_LABELS[slotKey]}`,
        onclick: () => {
          const idx = state.slots[slotKey].indexOf(act);
          if (idx >= 0) state.slots[slotKey].splice(idx, 1);
          onChange();
        }
      }, icon('x', 16)));
    const chips = stageChipsOf(act, onChange);
    kids.push(chips ? el('div', { class: 'gmk-sess__pickedwrap' }, picked, chips) : picked);
  }
  kids.push(el('button', {
    class: 'btn btn--soft gmk-sess__add',
    type: 'button',
    onclick: (e) => lockBtn(e.currentTarget, () => openAddModal(slotKey, onChange))
  }, icon('plus', 15), 'افزودن'));
  if (items.length > SLOT_CAPACITY[slotKey]) {
    kids.push(el('span', { class: 'gmk-sess__slotcap' }, 'بیش از پیشنهاد این اسلات — افزودن آزاد است.'));
  }
  return el('div', { class: `gmk-sess__slot ${SLOT_CLS[slotKey]}${items.length ? '' : ' gmk-sess__slot--empty'}` }, kids);
}

function renderSlots(container) {
  clearRun();
  syncHash({ s: 'slots' });
  if (!allItems().length) startAttempted = false;
  const slotsRow = el('div', { class: 'gmk-sess__slots' });
  const validateLine = el('p', { class: 'gmk-sess__validate' });
  const estEl = el('span', { class: 'gmk-sess__est' });
  const countEl = el('span', { class: 'badge badge--neutral' });
  const startBtn = el('button', {
    class: 'btn btn--primary gmk-sess__start',
    type: 'button',
    onclick: (e) => lockBtn(e.currentTarget, () => attemptStart(container))
  }, icon('zap', 16), 'شروع جلسه');

  const rebuild = () => {
    const v = validateSlots();
    const advisories = slotAdvisoriesOf();
    const n = allItems().length;
    if (v.ok) {
      validateLine.className = 'gmk-sess__validate gmk-sess__validate--ok';
      validateLine.replaceChildren(
        icon('check', 15),
        `صف معتبر است — ${fa(n)} فعالیت در نشست`,
        ...advisories.map((t) => el('span', { class: 'gmk-sess__advisory' }, icon('info', 12), t))
      );
    } else if (startAttempted) {
      validateLine.className = 'gmk-sess__validate';
      validateLine.replaceChildren(icon('alert', 15), v.msg);
    } else {
      validateLine.className = 'gmk-sess__validate gmk-sess__validate--hint';
      validateLine.replaceChildren(
        icon('info', 15),
        n === 0
          ? 'برای شروع، یک یا چند فعالیت به خط جلسه اضافه کنید — حتی یک گرم‌کننده تنها قابل ارسال است.'
          : v.msg
      );
    }
    estEl.textContent = estimateLabel(state.slots, childAgeOf());
    countEl.textContent = `${fa(n)} فعالیت`;
    mainlessEl.hidden = !advisories.includes('بدون بلوک اصلی');
    startBtn.disabled = !state.childId;
    slotsRow.replaceChildren(...SLOT_ORDER.map((key) => slotBlock(key, rebuild)));
  };
  repaintSlots = rebuild;

  const suggestRow = el('div', { class: 'gmk-sess__suggestrow' });
  suggestRowEl = suggestRow;
  paintSuggestRow();

  const mainlessEl = el('span', { class: 'badge badge--accent', hidden: true }, 'بدون بلوک اصلی');

  container.replaceChildren(el('div', { class: 'gmk-sess' },
    el('div', { class: 'gmk-sess__head' },
      el('span', { class: 'gmk-sess__crumb' }, icon('user', 15),
        `جلسه درمانی — گام ۲ از ۲ · دانش‌آموز: ${state.childName || '—'}`),
      el('button', {
        class: 'btn btn--ghost btn--sm',
        type: 'button',
        onclick: () => renderStudents(container)
      }, icon('refresh', 14), 'تغییر دانش‌آموز')),
    suggestRow,
    slotsRow,
    validateLine,
    el('div', { class: 'gmk-sess__footer' },
      el('b', {}, `دانش‌آموز: ${state.childName || '—'}`),
      mainlessEl,
      countEl,
      estEl,
      startBtn)
  ));
  rebuild();
}

function attemptStart(container) {
  const v = validateSlots();
  if (!v.ok) {
    startAttempted = true;
    if (typeof repaintSlots === 'function') repaintSlots();
    return;
  }
  startSession(container);
}

function openAddModal(slotKey, onChange) {
  const acts = activitiesOf(state.catalog);
  const takenKeys = new Set(
    allItems().filter((it) => it.type === 'arcade' || !it.stage_id).map((it) => `${it.type}:${it.ref}`)
  );
  let roleFilter = slotKey;
  const select = el('select', { class: 'select gmk-sess__pickfilter', 'aria-label': 'فیلتر نقش جلسه' },
    el('option', { value: slotKey }, `نقش: ${SLOT_LABELS[slotKey]}`),
    el('option', { value: 'all' }, 'همه نقش‌ها'));
  select.addEventListener('change', () => { roleFilter = select.value; paint(); });
  const list = el('div', { class: 'gmk-sess__picklist' });

  function paint() {
    const pool = acts
      .filter((a) => a.status === 'published' && (a.type === 'pkg' || !takenKeys.has(`${a.type}:${a.ref}`)))
      .filter((a) => roleFilter === 'all' || a.roles.includes(roleFilter))
      .sort((a, b) => {
        const ta = a.tier ?? 0;
        const tb = b.tier ?? 0;
        const ra = Math.min(...a.roles.map((r) => SLOT_RANK[r] ?? 9));
        const rb = Math.min(...b.roles.map((r) => SLOT_RANK[r] ?? 9));
        return ta - tb || ra - rb || (a.ref < b.ref ? -1 : a.ref > b.ref ? 1 : 0);
      });
    if (!pool.length) {
      list.replaceChildren(emptyState({
        iconName: 'search',
        title: 'فعالیت هم‌نقشی برای این اسلات نیست',
        hint: 'فیلتر را روی همه نقش‌ها بگذارید یا از کاتالوگ تمرین‌ها فعالیت تازه منتشر کنید.'
      }));
      return;
    }
    list.replaceChildren(...pool.map((a) => {
      const ageFact = unsuitableUnder8EntryOf(a.ref);
      const alreadyIn = allItems().some((it) => it.type === a.type && it.ref === a.ref);
      return el('div', { class: 'gmk-sess__pickrow' },
      el('b', {}, a.title),
      el('span', { class: `gmk-chip ${a.domain?.cls ?? ''}` },
        el('span', { class: 'gmk-chip__dot', 'aria-hidden': 'true' }), a.domain?.title ?? 'عمومی'),
      ageFact ? el('span', { class: 'gmk-fact gmk-fact--age8', title: ageFact.title }, ageFact.chip) : null,
      el('span', { class: 'gmk-fact' }, rangeLabel(a.ages)),
      a.minutes ? el('span', { class: 'gmk-fact' }, minutesLabel(a.minutes)) : null,
      a.type === 'pkg' && alreadyIn ? el('span', { class: 'gmk-fact' }, 'در جلسه — برش دوم با پله دیگر') : null,
      el('button', {
        class: 'btn btn--primary btn--sm',
        type: 'button',
        'aria-label': `افزودن ${a.title} به ${SLOT_LABELS[slotKey]}`,
        onclick: (e) => lockBtn(e.currentTarget, () => {
          if (allItems().length >= SESSION_MAX_ITEMS) {
            toast('سقف نشست شش فعالیت است.', 'warning');
            shell.close();
            return;
          }
          state.slots[slotKey].push({ ...a });
          if (a.type === 'arcade') takenKeys.add(`${a.type}:${a.ref}`);
          onChange();
          if (state.slots[slotKey].length >= SLOT_CAPACITY[slotKey]) {
            shell.close();
            return;
          }
          paint();
        })
      }, icon('plus', 14), 'افزودن'));
    }));
  }
  paint();
  const shell = openModal({ title: `افزودن به ${SLOT_LABELS[slotKey]}`, body: el('div', {}, select, list) });
}

function paintSuggestRow() {
  if (!suggestRowEl) return;
  const controls = el('div', { class: 'gmk-sess__bandrow' },
    el('button', {
      class: 'btn btn--soft gmk-sess__suggest',
      type: 'button',
      onclick: (e) => lockBtn(e.currentTarget, () => openSuggestFlow())
    }, icon('sparkles', 15), 'پیشنهاد خودکار'));
  const resolved = resolveSuggestBand();
  if (resolved) {
    controls.appendChild(el('button', {
      class: 'gmk-sess__bandchip',
      type: 'button',
      'aria-label': `باند سنی پیشنهاد: ${resolved.band.label} — برای تغییر لمس کنید`,
      onclick: (e) => lockBtn(e.currentTarget, () => openBandChooser())
    }, icon('user', 14), resolved.band.label));
  }
  const tmplRow = el('div', { class: 'gmk-sess__bandrow gmk-sess__tmplrow' });
  for (const t of SESSION_TEMPLATES) {
    tmplRow.appendChild(el('button', {
      class: 'gmk-sess__band',
      type: 'button',
      'aria-label': `قالب آماده ${t.title} — چیدن سه اسلات با همین قالب`,
      onclick: (e) => lockBtn(e.currentTarget, () => runTemplateFill(t))
    }, t.title));
  }
  const last = lastQueueOfChild(state.childId);
  if (last && last.length) {
    tmplRow.appendChild(el('button', {
      class: 'gmk-sess__band gmk-sess__tmplrow',
      type: 'button',
      'aria-label': `کپی جلسه قبل با ${fa(last.length)} فعالیت — ویرایش و سپس شروع`,
      onclick: (e) => lockBtn(e.currentTarget, () => runLastQueueFill(last))
    }, icon('copy', 14), `کپی جلسه قبل (${fa(last.length)})`));
  }
  suggestRowEl.replaceChildren(
    controls,
    tmplRow.childElementCount ? el('p', { class: 'gmk-sess__tmplcap' }, 'قالب آماده یا کپی جلسه قبل؛ پس از چیدن، دستی ویرایش کنید.') : null,
    tmplRow.childElementCount ? tmplRow : null
  );
}

function openBandChooser() {
  if (!suggestRowEl) return;
  const row = el('div', { class: 'gmk-sess__bandrow' });
  for (const band of AGE_BANDS) {
    if (band.id === 'all') continue;
    row.appendChild(el('button', {
      class: 'gmk-sess__band',
      type: 'button',
      onclick: (e) => lockBtn(e.currentTarget, () => {
        state.suggestBand = band;
        rememberBandOf(state.childId, band.id);
        paintSuggestRow();
        runSuggestWith(band);
      })
    }, band.label));
  }
  row.appendChild(el('button', {
    class: 'btn btn--ghost gmk-sess__band',
    type: 'button',
    onclick: () => paintSuggestRow()
  }, icon('x', 14), 'انصراف'));
  suggestRowEl.replaceChildren(
    el('p', { class: 'gmk-sess__bandcap' }, 'باند سنی کودک را انتخاب کنید تا سه اسلات بر پایه جدول توصیه جلسه پر شود.'),
    row
  );
}

function openSuggestFlow() {
  if (state.childId) {
    runEngineSuggest();
    return;
  }
  const resolved = resolveSuggestBand();
  if (!resolved) {
    openBandChooser();
    return;
  }
  runSuggestWith(resolved.band);
}

function runEngineSuggest() {
  const apply = () => {
    applyEngineSuggest().catch(() => {
      const resolved = resolveSuggestBand();
      if (resolved) {
        toast('موتور جلسه در دسترس نبود — پیشنهاد باندی به کار افتاد.', 'warning');
        applySuggest(resolved.band);
      } else {
        toast('موتور جلسه در دسترس نبود — باند سنی را انتخاب کنید.', 'warning');
        openBandChooser();
      }
    });
  };
  if (allItems().length > 0) {
    confirmModal({
      title: 'پیشنهاد خودکار جلسه',
      message: 'اسلات‌های فعلی با ترکیب موتور جلسه جایگزین می‌شود.',
      confirmLabel: 'ادامه'
    }).then((ok) => {
      if (ok) apply();
    });
    return;
  }
  apply();
}

async function applyEngineSuggest() {
  const last = lastQueueOfChild(state.childId);
  const res = await api.post(`/api/games/children/${state.childId}/session-engine`, {
    last_queue_refs: (last ?? []).map((it) => String(it.ref ?? '')).filter(Boolean).slice(0, 6)
  });
  const draft = res?.data;
  if (!draft || !Array.isArray(draft.items) || !draft.items.length) throw new Error('پیش‌نویس خالی بود');
  const acts = activitiesOf(state.catalog);
  const byKey = new Map(acts.map((a) => [`${a.type}:${a.ref}`, a]));
  for (const key of SLOT_ORDER) state.slots[key] = [];
  const reasons = [];
  const taken = new Set();
  for (const it of draft.items) {
    const act = it.type === 'kind'
      ? acts.find((a) => a.type === 'pkg' && a.status === 'published' && a.kinds.includes(it.ref) && !taken.has(a))
      : byKey.get(`arcade:${it.ref}`);
    if (!act) continue;
    taken.add(act);
    const copy = { ...act };
    if (it.type === 'kind' && typeof it.stage_id === 'string' && /^s[1-6]$/.test(it.stage_id)) copy.stage_id = it.stage_id;
    (state.slots[it.slot] ?? state.slots.main).push(copy);
    reasons.push({ slot: it.slot, title: act.title, reason: it.reason_fa, stage: copy.stage_id ?? null });
  }
  if (!allItems().length) throw new Error('هیچ فعالیتی از پیش‌نویس در کاتالوگ نشست');
  renderSlots(host);
  const cap = draft.fallback_used ? ' — حالت بی‌داده: دستور باندی' : '';
  toast(`موتور جلسه: ${fa(allItems().length)} فعالیت، حدود ${fa(draft.total_minutes)} دقیقه${cap}.`, 'success');
  openEngineReasons(reasons, draft);
}

function openEngineReasons(reasons, draft) {
  const rows = reasons.map((r) => el('div', { class: 'gmk-sess__reason-row' },
    el('div', { class: 'gmk-sess__reason-head' },
      el('span', { class: 'gmk-sess__reason-slot' }, SLOT_LABELS[r.slot] ?? r.slot),
      el('strong', {}, r.title),
      r.stage ? el('span', { class: 'badge badge--accent' }, `پله ${fa(Number(r.stage.slice(1)))}`) : null
    ),
    el('p', { class: 'gmk-sess__reason-text' }, r.reason)
  ));
  openModal({
    title: 'چرا این پیشنهاد؟',
    body: el('div', {},
      el('p', { class: 'gmk-sess__reason-cap' }, `ترکیب موتور جلسه (نسخه ${fa(draft.version)}) — تشخیص نهایی با درمانگر است.`),
      rows.length ? rows : el('p', { class: 'muted' }, 'دلیل ثبت نشد.')
    )
  });
}

function runSuggestWith(band) {
  if (allItems().length > 0) {
    confirmModal({
      title: 'پیشنهاد خودکار جلسه',
      message: 'اسلات‌های فعلی با پیشنهاد باند سنی انتخابی جایگزین می‌شود.',
      confirmLabel: 'ادامه'
    }).then((ok) => {
      if (ok) applySuggest(band);
    });
    return;
  }
  applySuggest(band);
}

function resolveSuggestRow(row, acts, taken) {
  if (row.type === 'arcade') {
    return acts.find((a) => a.type === 'arcade' && a.ref === row.ref && !taken.has(a)) ?? null;
  }
  return acts.find((a) => a.type === 'pkg' && a.status === 'published' && a.kinds.includes(row.ref) && !taken.has(a)) ?? null;
}

function suggestQueueFor(bandId, activities, childAge) {
  const rows = ageLayoutOf(pathwaySuggestOf(bandId), childLayoutAgeOf(childAge, bandId));
  const acts = Array.isArray(activities) ? activities : [];
  const taken = new Set();
  const queue = [];
  const missing = [];
  for (const key of SLOT_ORDER) {
    let placed = 0;
    for (const row of rows) {
      if (row.slot !== key || placed >= SLOT_CAPACITY[key]) continue;
      const act = resolveSuggestRow(row, acts, taken);
      if (!act) continue;
      queue.push({ slot: key, type: act.type, ref: act.ref, title: act.title });
      taken.add(act);
      placed += 1;
    }
    if (!placed) missing.push(SLOT_LABELS[key]);
  }
  return { queue, missing };
}

function applySuggest(band) {
  const acts = activitiesOf(state.catalog);
  const { queue, missing } = suggestQueueFor(band.id, acts, childAgeOf());
  for (const key of SLOT_ORDER) state.slots[key] = [];
  const byKey = new Map(acts.map((a) => [`${a.type}:${a.ref}`, a]));
  for (const it of queue) {
    const act = byKey.get(`${it.type}:${it.ref}`);
    if (act) state.slots[it.slot].push({ ...act });
  }
  if (missing.length) {
    toast(`برای ${missing.join(' و ')} توصیه‌ای در بانک نبود — دستی پر کنید.`, 'warning');
  } else {
    toast(`مسیر ${band.label} در اسلات‌ها چیده شد.`, 'success');
  }
  renderSlots(host);
}

function lastQueueKeyOf(childId) {
  return childId ? `${LAST_QUEUE_KEY_PREFIX}${childId}` : null;
}

function lastQueueOfChild(childId) {
  const key = lastQueueKeyOf(childId);
  if (!key) return null;
  let raw = null;
  try { raw = localStorage.getItem(key); } catch { raw = null; }
  if (!raw) return null;
  try {
    const arr = JSON.parse(raw);
    if (!Array.isArray(arr)) return null;
    return arr.filter((d) => d && typeof d.ref === 'string' && d.ref && normalizeSlot(d.slot) && normalizeType(d.type));
  } catch {
    return null;
  }
}

function rememberLastQueue(childId, items) {
  const key = lastQueueKeyOf(childId);
  if (!key || !Array.isArray(items) || !items.length) return;
  try { localStorage.setItem(key, JSON.stringify(items)); } catch {}
}

function fillSlotsFromQueue(items) {
  const acts = activitiesOf(state.catalog);
  let placed = 0;
  let skipped = 0;
  for (const key of SLOT_ORDER) state.slots[key] = [];
  for (const d of items) {
    if (placed >= SESSION_MAX_ITEMS) { skipped += 1; continue; }
    const slotKey = normalizeSlot(d.slot);
    const type = normalizeType(d.type);
    let act = acts.find((a) => a.type === type && a.ref === d.ref) ?? null;
    if (!act && d.type === 'kind') {
      act = acts.find((a) => a.type === 'pkg' && a.status === 'published' && Array.isArray(a.kinds) && a.kinds.includes(d.ref)) ?? null;
    }
    if (!act || act.status !== 'published') { skipped += 1; continue; }
    const copy = { ...act };
    if (copy.type === 'pkg' && typeof d.stage_id === 'string' && /^s[1-6]$/.test(d.stage_id)) copy.stage_id = d.stage_id;
    state.slots[slotKey].push(copy);
    placed += 1;
  }
  return { placed, skipped };
}

function runTemplateFill(t) {
  const items = SLOT_ORDER.flatMap((key) => t.slots[key].map((ref) => ({ ref, slot: key, type: 'arcade' })));
  const fill = () => {
    const { placed, skipped } = fillSlotsFromQueue(items);
    renderSlots(host);
    if (skipped > 0) toast(`قالب «${t.title}» با ${fa(placed)} فعالیت چیده شد — ${fa(skipped)} آیتم در بانک زنده نبود.`, 'warning');
    else toast(`قالب «${t.title}» با ${fa(placed)} فعالیت چیده شد — ویرایش دستی آزاد است.`, 'success');
  };
  if (allItems().length > 0) {
    confirmModal({
      title: `قالب آماده ${t.title}`,
      message: 'اسلات‌های فعلی با همین قالب جایگزین می‌شود.',
      confirmLabel: 'چیدن قالب'
    }).then((ok) => { if (ok) fill(); });
    return;
  }
  fill();
}

function runLastQueueFill(last) {
  const fill = () => {
    const { placed, skipped } = fillSlotsFromQueue(last);
    renderSlots(host);
    if (skipped > 0) toast(`جلسه قبل با ${fa(placed)} فعالیت کپی شد — ${fa(skipped)} آیتم در بانک زنده نبود.`, 'warning');
    else toast(`جلسه قبل با ${fa(placed)} فعالیت کپی شد — ویرایش و شروع.`, 'success');
  };
  if (allItems().length > 0) {
    confirmModal({
      title: 'کپی جلسه قبل',
      message: 'اسلات‌های فعلی با صف جلسه قبل همین دانش‌آموز جایگزین می‌شود.',
      confirmLabel: 'کپی کن'
    }).then((ok) => { if (ok) fill(); });
    return;
  }
  fill();
}

function clipboardCopy(text) {
  if (navigator.clipboard?.writeText) {
    return navigator.clipboard.writeText(text).then(() => true).catch(() => clipboardFallbackCopy(text));
  }
  return Promise.resolve(clipboardFallbackCopy(text));
}

function clipboardFallbackCopy(text) {
  try {
    const tmp = el('textarea', { style: { position: 'fixed', opacity: '0' } });
    tmp.value = text;
    document.body.appendChild(tmp);
    tmp.select();
    const ok = document.execCommand('copy');
    tmp.remove();
    return ok;
  } catch {
    return false;
  }
}

function b64urlUtf8(s) {
  const bytes = new TextEncoder().encode(String(s));
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, '-').replace(/[\/]/g, '_').replace(/=+$/, '');
}

function familyItemTitleOf(entry) {
  if (entry && typeof entry === 'object' && typeof entry.title === 'string' && entry.title) return entry.title;
  const ref = entry && typeof entry === 'object' && typeof entry.ref === 'string' ? entry.ref : '';
  return legacyArcadeTitleOf(ref) || ref;
}

function familySeqPayloadOf(live) {
  const age = childAgeOf();
  const items = (Array.isArray(live.seq) ? live.seq : []).map((entry) => ({
    n: familyItemTitleOf(entry),
    u: childAgeUrlOf(sameOriginPathOf(typeof entry === 'string' ? entry : String(entry?.url || '')), age)
  }));
  return JSON.stringify({ v: 1, items });
}

function familyShareUrlOf(live) {
  const origin = typeof location !== 'undefined' && location?.origin ? location.origin : '';
  return origin + '/fam-session/?seq=' + encodeURIComponent(b64urlUtf8(familySeqPayloadOf(live)));
}

function familyBotTextOf(live) {
  const lines = [
    'لینک جلسه برای خانواده',
    familyShareUrlOf(live),
    'بازی‌ها پشت‌سرهم اجرا می‌شوند؛ کافی است همین یک پیوند را باز کنید.'
  ];
  const expiresRaw = live.seq
    .map((entry) => (entry && typeof entry === 'object' ? entry.expires_at : null))
    .find((v) => typeof v === 'string' && v) ?? null;
  if (expiresRaw) lines.push(`لینک‌ها تا ${formatJalaliDateTime(expiresRaw)} اعتبار دارند — پس از انجام، نتیجه در پرونده ثبت می‌شود.`);
  return lines.join('\n');
}

function familyLinkRowOf(url) {
  const input = el('input', {
    class: 'input',
    dir: 'ltr',
    readonly: true,
    value: url,
    'aria-label': 'نشانی یکپارچه جلسه برای خانواده',
    onclick: (e) => e.target.select()
  });
  const copyBtn = el('button', {
    class: 'btn btn--soft',
    type: 'button',
    onclick: async () => {
      const ok = await clipboardCopy(url);
      toast(ok ? 'لینک جلسه کپی شد' : 'کپی نشد — نشانی را دستی انتخاب کنید', ok ? 'success' : 'error');
    }
  }, icon('copy', 14), 'کپی');
  return el('div', { class: 'gmk-sess__linkrow' }, input, copyBtn);
}

function openFamilyLinkModal(live) {
  if (!live || !Array.isArray(live.seq) || live.seq.length === 0) {
    toast('فعالیتی در جلسه نیست — اول یک فعالیت اضافه کنید تا لینک ساخته شود.', 'warning');
    return;
  }
  const botText = familyBotTextOf(live);
  const hasChild = Boolean(live.childId);
  const body = el('div', { class: 'gmk-sess__linkbody' },
    el('p', { class: 'gmk-sess__linkhint' },
      'یک پیوند واحد برای همه فعالیت‌ها — بازی‌ها به‌ترتیب پشت‌سرهم اجرا می‌شوند.'),
    familyLinkRowOf(familyShareUrlOf(live)),
    hasChild ? null : el('p', { class: 'gmk-sess__linknote' },
      'ارسال با بات پس از انتخاب دانش‌آموز جلسه فعال می‌شود.')
  );
  const actions = [
    (close) => el('button', {
      class: 'btn btn--primary',
      type: 'button',
      disabled: !hasChild,
      onclick: (e) => lockBtn(e.currentTarget, async () => {
        try {
          await api.post('/api/notifications/family-report', { student_id: live.childId, text: botText });
          toast('پیام جلسه برای خانواده ارسال شد', 'success');
          close();
        } catch (err) {
          toastError(err);
        }
      })
    }, icon('send', 15), 'ارسال به والد از طریق بات'),
    (close) => el('button', { class: 'btn btn--ghost', type: 'button', onclick: close }, 'بستن')
  ];
  openModal({ title: 'لینک جلسه برای خانواده', body, actions, wide: true });
}

function sessionFailTextOf(err) {
  return err && err.message ? 'نشست ساخته نشد — ' + err.message : 'نشست ساخته نشد';
}

function enterFullscreenOf(target) {
  try {
    const req = target?.requestFullscreen?.();
    if (req && typeof req.then === 'function') {
      req.then(() => {}).catch((err) => console.warn('ورود به تمام‌صفحه انجام نشد:', err));
    }
  } catch (err) {
    console.warn('ورود به تمام‌صفحه انجام نشد:', err);
  }
}

function exitFullscreenOf() {
  if (typeof document === 'undefined' || !document.fullscreenElement) return;
  document.exitFullscreen().catch((err) => console.warn('خروج از تمام‌صفحه انجام نشد:', err));
}

async function startSession(container) {
  const items = queueItemsOf();
  if (!state.childId) {
    toast('ابتدا دانش‌آموز جلسه را انتخاب کنید.', 'warning');
    return;
  }
  try { await container.requestFullscreen?.(); } catch (err) {
    console.warn('ورود به تمام‌صفحه انجام نشد:', err);
  }
  let res;
  try {
    res = await api.post('/api/games/session-links', {
      child_id: state.childId,
      items: items.map(({ ref, mission_ref, slot, order, stage_id }) => ({ ref, mission_ref, slot, order, stage_id }))
    });
  } catch (err) {
    toast(sessionFailTextOf(err), 'error');
    if (typeof document !== 'undefined' && document.fullscreenElement) {
      document.exitFullscreen().catch(() => {});
    }
    return;
  }
  const live = dataOf(res);
  if (!live?.session_id || !Array.isArray(live.seq) || live.seq.length === 0) {
    toast('نشست ساخته نشد — پاسخ سرور ناقص بود.', 'error');
    if (typeof document !== 'undefined' && document.fullscreenElement) {
      document.exitFullscreen().catch(() => {});
    }
    return;
  }
  rememberLastQueue(state.childId, items.map(({ ref, slot, order, type, stage_id }) => ({ ref, slot, order, type, stage_id })));
  state.live = {
    session_id: live.session_id,
    token: live.token,
    seq: live.seq,
    items,
    index: 0,
    childId: state.childId,
    childName: state.childName
  };
  state.ready = new Set();
  persistLive();
  renderRun(container, 0);
}

function runDotsOf(live, idx) {
  return el('div', { class: 'gmk-sess__dots', 'aria-hidden': 'true' },
    live.items.map((it, i) => el('span', {
      class: `gmk-sess__dot${i < idx ? ' gmk-sess__dot--done' : ''}${i === idx ? ' gmk-sess__dot--cur' : ''}`
    })));
}

function runRailButtonsOf(container, live, idx) {
  const nextBtn = el('button', {
    class: 'btn btn--primary gmk-sess__next',
    type: 'button',
    onclick: () => {
      if (idx + 1 >= live.items.length) return;
      renderRun(container, idx + 1);
    }
  }, 'بعدی');
  if (idx + 1 >= live.items.length) nextBtn.style.display = 'none';
  if (state.ready.has(idx)) nextBtn.classList.add('gmk-sess__next--ready');
  const familyBtn = el('button', {
    class: 'btn btn--ghost gmk-sess__family',
    type: 'button',
    'aria-label': 'لینک جلسه برای خانواده',
    onclick: () => openFamilyLinkModal(live)
  }, icon('send', 15), 'لینک خانواده');
  const fsBtn = el('button', {
    class: 'btn btn--ghost gmk-sess__fsexit',
    type: 'button',
    'aria-label': 'خروج از تمام‌صفحه',
    title: 'خروج از تمام‌صفحه — کلید ESC هم همین کار را می‌کند',
    onclick: () => exitFullscreenOf()
  }, icon('minimize', 15), 'خروج از تمام‌صفحه');
  fsBtn.hidden = typeof document === 'undefined' || !document.fullscreenElement;
  const endBtn = el('button', {
    class: 'btn btn--ghost gmk-sess__end',
    type: 'button',
    onclick: (e) => lockBtn(e.currentTarget, () => endSession(container))
  }, icon('x', 15), 'پایان جلسه');
  return { nextBtn, familyBtn, fsBtn, endBtn };
}

function attachFullscreenWatch(fsBtn) {
  const sync = () => { fsBtn.hidden = !(typeof document !== 'undefined' && document.fullscreenElement); };
  document.addEventListener('fullscreenchange', sync);
  return () => document.removeEventListener('fullscreenchange', sync);
}

function runCollapsePairOf(root) {
  const collapseBtn = el('button', {
    class: 'btn btn--ghost gmk-sess__collapse',
    type: 'button',
    'aria-label': 'جمع‌کردن نوار کنترل',
    onclick: () => root.classList.add('is-collapsed')
  }, icon('x', 15));
  const handleBtn = el('button', {
    class: 'gmk-sess__handle',
    type: 'button',
    'aria-label': 'کنترل جلسه',
    title: 'کنترل جلسه',
    onclick: () => root.classList.remove('is-collapsed')
  }, icon('grip', 22));
  return { collapseBtn, handleBtn };
}

function allowedOriginsOf(live, idx) {
  const allowed = new Set([location.origin]);
  const rawEntry = Array.isArray(live.seq) ? live.seq[idx] : null;
  const rawUrl = typeof rawEntry === 'string' ? rawEntry : (rawEntry && typeof rawEntry === 'object' ? rawEntry.url : null);
  if (typeof rawUrl === 'string' && /^[a-z][a-z0-9+.\-]*:/i.test(rawUrl)) {
    try { allowed.add(new URL(rawUrl).origin); } catch {}
  }
  return allowed;
}

function attachSeqMessages(container, live, idx, nextBtn) {
  const allowedOrigins = allowedOriginsOf(live, idx);
  const onMessage = (event) => {
    if (event.origin !== location.origin && !allowedOrigins.has(event.origin)) return;
    const data = event.data;
    if (!data || typeof data !== 'object') return;
    if (data.type === 'seq_done') {
      const doneIdx = Number.isInteger(data.index) ? data.index : idx;
      state.ready.add(doneIdx);
      persistLive();
      if (doneIdx === idx) nextBtn.classList.add('gmk-sess__next--ready');
    }
    if (data.type === 'seq_expired') {
      showExpired(container, live);
    }
  };
  window.addEventListener('message', onMessage);
  return () => window.removeEventListener('message', onMessage);
}

function attachExpiryWatch(container, live, idx) {
  const seqEntry = Array.isArray(live.seq) ? live.seq[idx] : null;
  const pollToken = seqEntry && typeof seqEntry === 'object' && typeof seqEntry.token === 'string' && seqEntry.token
    ? seqEntry.token
    : (typeof live.token === 'string' && live.token ? live.token : null);
  const poll = pollToken ? setInterval(async () => {
    try {
      const st = await api.get(`/api/m/${encodeURIComponent(pollToken)}/state`);
      const stState = st?.data?.state ?? st?.state;
      if (stState === 'expired' || stState === 'revoked') showExpired(container, live);
    } catch {}
  }, 60000) : null;
  return () => {
    if (poll) clearInterval(poll);
  };
}

function resetFrame(frame, src, onRearmed) {
  frame.setAttribute('src', 'about:blank');
  setTimeout(() => {
    frame.setAttribute('src', src);
    onRearmed();
  }, 50);
}

function frameErrorCardOf(src, onRetry) {
  const retryBtn = src && onRetry
    ? el('button', {
      class: 'btn btn--soft',
      type: 'button',
      onclick: (e) => lockBtn(e.currentTarget, onRetry)
    }, icon('refresh', 15), 'تلاش دوباره')
    : null;
  return el('div', { class: 'gmk-sess__frameerror' },
    el('b', {}, 'این فعالیت باز نشد؛ نگران نباشید — یک بار دیگر امتحان می‌کنیم.'),
    retryBtn);
}

function frameLoadWatchOf(stage, frame, src) {
  if (!src) {
    stage.appendChild(frameErrorCardOf(src, null));
    return () => {};
  }
  const hint = el('div', { class: 'gmk-sess__loadhint' }, 'در حال بارگذاری…');
  stage.appendChild(hint);
  let armed = true;
  let timer = null;
  const settle = () => {
    armed = false;
    if (timer) clearTimeout(timer);
    hint.style.display = 'none';
  };
  const showError = () => {
    if (!armed || !stage.isConnected) return;
    settle();
    if (!stage.querySelector('.gmk-sess__frameerror')) {
      stage.appendChild(frameErrorCardOf(src, () => {
        stage.querySelector('.gmk-sess__frameerror')?.remove();
        hint.style.display = '';
        resetFrame(frame, src, () => {
          armed = true;
          timer = setTimeout(showError, 8000);
        });
      }));
    }
  };
  const onLoaded = () => {
    if (!armed) return;
    settle();
  };
  frame.addEventListener('load', onLoaded);
  frame.addEventListener('error', showError);
  timer = setTimeout(showError, 8000);
  return () => {
    armed = false;
    if (timer) clearTimeout(timer);
    frame.removeEventListener('load', onLoaded);
    frame.removeEventListener('error', showError);
  };
}

function attachCapAdvance(container, live, idx, minutes) {
  if (!Number.isInteger(minutes) || minutes <= 0) return () => {};
  if (idx + 1 >= live.items.length) return () => {};
  const timer = setTimeout(() => {
    if (state.live !== live || live.index !== idx || !container.isConnected) return;
    renderRun(container, idx + 1);
  }, minutes * 60000);
  return () => clearTimeout(timer);
}

function renderGameStep(container, live, idx) {
  const total = live.items.length;
  const titleOf = (i) => live.items[i]?.title || live.items[i]?.ref || '';
  const src = frameSrcFor(live.seq, live.token, idx, childAgeOf());
  const frame = el('iframe', {
    class: 'gmk-sess__frame',
    src,
    title: `فعالیت ${fa(idx + 1)} از ${fa(total)}`,
    allow: 'fullscreen; autoplay'
  });
  const stage = el('div', { class: 'gmk-sess__stagewrap' }, frame);
  const { nextBtn, familyBtn, fsBtn, endBtn } = runRailButtonsOf(container, live, idx);
  const dots = runDotsOf(live, idx);
  const now = el('span', { class: 'gmk-sess__now' },
    `فعالیت ${fa(idx + 1)} از ${fa(total)} — ${titleOf(idx)}`);
  const root = el('div', { class: 'gmk-sess gmk-sess--fs is-collapsed' }, stage);
  const { collapseBtn, handleBtn } = runCollapsePairOf(root);
  const rail = el('div', { class: 'gmk-sess__rail' }, dots, now, nextBtn, familyBtn, fsBtn, endBtn, collapseBtn);
  root.appendChild(rail);
  root.appendChild(handleBtn);
  container.replaceChildren(root);
  const stopLoad = frameLoadWatchOf(stage, frame, src);
  const stopMessages = attachSeqMessages(container, live, idx, nextBtn);
  const stopExpiry = attachExpiryWatch(container, live, idx);
  const stopCap = attachCapAdvance(container, live, idx, capMinutesOf(childAgeOf(), activityMinutesOf(live.items[idx]), normalizeSlot(live.items[idx]?.slot)));
  const stopFs = attachFullscreenWatch(fsBtn);
  runTeardown = () => {
    stopLoad();
    stopMessages();
    stopExpiry();
    stopCap();
    stopFs();
  };
}

function renderPauseStep(container, live, idx) {
  const titleOf = (i) => live.items[i]?.title || live.items[i]?.ref || '';
  const card = el('div', { class: 'gmk-sess__pausecard' },
    el('b', {}, PAUSE_TEXT),
    el('p', {}, 'این مکث برای توضیح و آرام‌سازی کودک است — شمارشگری وجود ندارد.'),
    el('button', {
      class: 'btn btn--primary',
      type: 'button',
      onclick: (e) => lockBtn(e.currentTarget, () => renderRun(container, idx, { skipPause: true }))
    }, icon('play', 15), 'ادامه جلسه'));
  const now = el('span', { class: 'gmk-sess__now' }, `مکث آرام — سپس: ${titleOf(idx)}`);
  const root = el('div', { class: 'gmk-sess gmk-sess--fs is-collapsed' }, card);
  const { familyBtn, fsBtn, endBtn } = runRailButtonsOf(container, live, idx);
  const { collapseBtn, handleBtn } = runCollapsePairOf(root);
  const rail = el('div', { class: 'gmk-sess__rail' }, runDotsOf(live, idx), now, familyBtn, fsBtn, endBtn, collapseBtn);
  root.appendChild(rail);
  root.appendChild(handleBtn);
  container.replaceChildren(root);
  const stopFs = attachFullscreenWatch(fsBtn);
  const stopExpiry = attachExpiryWatch(container, live, idx);
  runTeardown = () => {
    stopFs();
    stopExpiry();
  };
}

function renderRun(container, index, opts = {}) {
  clearRun();
  const live = state.live;
  if (!live || !Array.isArray(live.items) || live.items.length === 0) {
    renderSlots(container);
    return;
  }
  const idx = Math.max(0, Math.min(index, live.items.length - 1));
  live.index = idx;
  persistLive();
  syncHash({ s: 'run', sid: live.session_id, i: idx });
  if (!opts.skipPause) {
    const pause = pauseStepBeforeOf(runPlanOf(live.items, childAgeOf()), idx);
    if (pause) {
      renderPauseStep(container, live, idx);
      return;
    }
  }
  renderGameStep(container, live, idx);
}

function showExpired(container, live) {
  clearRun();
  const rebuildBtn = el('button', {
    class: 'btn btn--primary',
    type: 'button',
    onclick: (e) => {
      enterFullscreenOf(e.currentTarget);
      lockBtn(e.currentTarget, async () => {
        let res;
      try {
        res = await api.post('/api/games/session-links', {
          child_id: live.childId ?? state.childId,
          items: live.items.map(({ ref, mission_ref, slot, order, stage_id }) => ({ ref, mission_ref, slot, order, stage_id }))
        });
      } catch (err) {
        toast(sessionFailTextOf(err), 'error');
        return;
      }
      const rebuilt = dataOf(res);
      if (!rebuilt?.session_id || !Array.isArray(rebuilt.seq) || rebuilt.seq.length === 0) {
        toast('نشست ساخته نشد — پاسخ سرور ناقص بود.', 'error');
        return;
      }
      state.live = {
        session_id: rebuilt.session_id,
        token: rebuilt.token,
        seq: rebuilt.seq,
        items: live.items,
        index: 0,
        childId: live.childId ?? state.childId,
        childName: live.childName ?? state.childName
      };
      state.ready = new Set();
      persistLive();
      renderRun(container, 0);
      });
    }
  }, icon('refresh', 15), 'ساخت نشست تازه با همین صف');
  const bar = el('div', { class: 'gmk-sess__expired' },
    el('b', {}, 'پیوند نشست منقضی شد'),
    el('span', {}),
    rebuildBtn);
  const root = el('div', { class: 'gmk-sess gmk-sess--fs' },
    el('iframe', {
      class: 'gmk-sess__frame',
      src: frameSrcFor(live.seq, live.token, live.index ?? 0, childAgeOf()),
      title: 'فعالیت جلسه',
      allow: 'fullscreen; autoplay'
    }),
    bar);
  container.replaceChildren(root);
}

async function endSession(container) {
  const live = state.live;
  const ok = await confirmModal({
    title: 'پایان جلسه',
    message: 'جلسه همین‌جا بسته می‌شود؛ فعالیت‌های نیمه‌کاره در خلاصه بی‌نتیجه می‌آیند.',
    confirmLabel: 'پایان جلسه',
    danger: true
  });
  if (!ok) return;
  clearRun();
  if (live?.session_id) {
    api.post(`/api/games/session-links/${encodeURIComponent(live.session_id)}/revoke`, {}).catch(() => {});
  }
  renderSummary(container, live?.session_id ?? null);
}

function summaryCardOf(it, i, results) {
  const r = matchResult(it, i, results);
  const stars = r ? resultStars(r) : null;
  const passed = r ? resultPassed(r) : null;
  const stage = r ? resultStage(r) : null;
  const title = it.title || legacyArcadeTitleOf(it.ref);
  const isArcade = it.type === 'arcade';
  const countable = !isArcade && typeof stars === 'number' ? stars : 0;
  const meta = [el('span', { class: 'badge badge--accent' }, isArcade ? 'فعالیت مستقل' : 'بسته ثبت‌شده')];
  if (isArcade) {
    meta.push(el('span', { class: 'cell-sub' }, arcadeResultLineOf(title, r) ?? 'بدون ثبت نتیجه — فقط اجرا'));
  } else if (typeof stars === 'number') {
    meta.push(el('span', { class: 'gmk-sess__sumstars' },
      ...starsRow(stars),
      el('span', {}, `${fa(stars)} ستاره از ۳`)));
    if (passed && typeof stage === 'number' && stage > 0) {
      meta.push(el('span', { class: 'badge badge--success' }, `گذر از مرحله ${fa(stage)}`));
    }
  } else {
    meta.push(el('span', {}, 'بدون ثبت نتیجه'));
  }
  const card = el('div', { class: `gmk-sess__sumcard${isArcade ? ' gmk-sess__sumcard--noreg' : ''}` },
    el('span', { class: 'gmk-sess__sumrank' }, fa(i + 1)),
    el('div', { class: 'gmk-sess__sumbody' },
      el('b', {}, title || '—'),
      el('div', { class: 'gmk-sess__summeta' }, meta)));
  return { card, countable };
}

async function renderSummary(container, sid, opts = {}) {
  clearRun();
  if (!sid) {
    renderSlots(container);
    return;
  }
  syncHash({ s: 'summary', sid });
  container.replaceChildren(skeletonState('cards', 3));
  const liveItems = state.live?.session_id === sid && Array.isArray(state.live.items) && state.live.items.length
    ? state.live.items
    : null;
  let results = [];
  try {
    const queueParam = liveItems
      ? `?queue=${encodeURIComponent(JSON.stringify(liveItems.map(({ ref, slot, order, type, stage_id }) => ({ ref, slot, order, type, stage_id }))))}`
      : '';
    const payload = await api.get(`/api/games/session-links/${encodeURIComponent(sid)}/results${queueParam}`);
    const body = payload && typeof payload === 'object' && !Array.isArray(payload) && payload.data !== undefined ? payload.data : payload;
    results = Array.isArray(body) ? body : (Array.isArray(body?.items) ? body.items : []);
  } catch (err) {
    container.replaceChildren(errorState(err, () => renderSummary(container, sid)));
    return;
  }
  if (!Array.isArray(results)) results = [];
  state.results = results;
  state.resultsSid = sid;

  const items = liveItems ?? results.map((r, i) => ({
    ref: r?.ref ?? r?.mission_ref ?? '',
    slot: '',
    order: Number(r?.order ?? r?.activity_index ?? i) || i,
    type: r?.type === 'arcade' || r?.no_record === true ? 'arcade' : 'pkg',
    title: r?.title ?? r?.ref ?? r?.mission_ref ?? ''
  }));

  let totalStars = 0;
  const cards = items.map((it, i) => {
    const { card, countable } = summaryCardOf(it, i, results);
    totalStars += countable;
    return card;
  });

  container.replaceChildren(el('div', { class: 'gmk-sess' },
    el('div', { class: 'gmk-sess__sumhead' },
      el('b', {}, 'خلاصه جلسه'),
      el('span', {}, `دانش‌آموز: ${state.childName || '—'}`),
      el('span', {}, `مجموع ستاره‌های این جلسه: ${fa(totalStars)}`)),
    el('div', { class: 'gmk-sess__summary' }, cards),
    el('div', { class: 'gmk-sess__summary__actions' },
      el('button', {
        class: 'btn btn--soft',
        type: 'button',
        onclick: (e) => lockBtn(e.currentTarget, () => {
          state.live = null;
          state.ready = new Set();
          state.results = null;
          state.resultsSid = null;
          try { sessionStorage.removeItem(LIVE_KEY); } catch {}
          for (const key of SLOT_ORDER) state.slots[key] = [];
          renderSlots(host);
        })
      }, icon('plus', 15), 'جلسه تازه برای همین دانش‌آموز'),
      el('button', {
        class: 'btn btn--ghost',
        type: 'button',
        onclick: () => { location.hash = '#/games'; }
      }, icon('gamepad', 15), 'بازگشت به کاتالوگ تمرین‌ها'))
  ));

  scheduleResultRetry(container, sid, results, Number(opts.attempt) || 0);
}

const RESULT_RETRY_DELAYS = [1500, 3000, 5000];

function scheduleResultRetry(container, sid, results, attempt) {
  const pendingBridge = attempt < RESULT_RETRY_DELAYS.length && results.some((r) => r?.no_record === true);
  if (!pendingBridge) return;
  setTimeout(() => {
    const stillSame = state.resultsSid === sid && (!state.live || state.live.session_id === sid);
    if (!stillSame || !container.isConnected) return;
    renderSummary(container, sid, { attempt: attempt + 1 });
  }, RESULT_RETRY_DELAYS[attempt]);
}

async function resolveChildName() {
  if (!state.childId || state.childName) return;
  try {
    const students = await fetchAllStudents();
    const found = students.find((s) => s.id === state.childId);
    if (found) {
      state.childName = [found.firstName, found.lastName].filter(Boolean).join(' ');
      state.childBirthDate = state.childBirthDate ?? found.birthDate ?? null;
      state.childGrade = state.childGrade ?? found.grade ?? null;
    }
  } catch {}
}

if (typeof document !== 'undefined' && typeof window !== 'undefined') {
  document.addEventListener('routechange', (e) => {
    const path = e?.detail?.path ?? '';
    if (!path.startsWith('games') && runTeardown) clearRun();
  });
}

export async function renderSessionMode(container, opts = {}) {
  ensureSessCss();
  host = container;
  const draft = takeDraft();
  if (opts && typeof opts.childId === 'string' && opts.childId && opts.childId !== state.childId) {
    state.childId = opts.childId;
    state.childName = '';
    state.childBirthDate = null;
    state.suggestBand = null;
  }
  const hs = hashState();
  if (!state.catalog) {
    container.replaceChildren(skeletonState('cards', 4));
    try {
      state.catalog = await loadCatalog();
    } catch (err) {
      container.replaceChildren(errorState(err, () => renderSessionMode(container, opts)));
      return;
    }
  }
  if (state.childId && !state.childName && hs.s !== 'run' && hs.s !== 'summary') {
    await resolveChildName();
  }
  let s = hs.s;
  if (draft && draft.length) {
    prefillDraft(draft);
    s = state.childId ? 'slots' : 'students';
  }
  if (s === 'run' && !restoreLive(hs.sid)) s = 'slots';
  if (s === 'summary' && !hs.sid) s = 'slots';
  if (!s) s = state.childId && state.childName ? 'slots' : 'students';
  if (s === 'run') {
    renderRun(container, Math.max(0, Math.min(hs.i, state.live.items.length - 1)));
    return;
  }
  if (s === 'summary') {
    await renderSummary(container, hs.sid);
    return;
  }
  if (s === 'slots') {
    renderSlots(container);
    return;
  }
  renderStudents(container);
}

export { validateSlots, slotAdvisoriesOf, estimateMinutes, estimateLabel, queueItemsOf, frameSrcFor, normalizeSlot, normalizeType, suggestQueueFor, arcadeResultLineOf, slotMinutesOf, slotRowsOf, PAUSE_TEXT };
export { SESSION_MAX_ITEMS, SLOT_CAPACITY, SESSION_TEMPLATES };
export { ageYearsOf, bandOfAge };
export { capMinutesOf, childAgeUrlOf, activityMinutesOf };
export { sameOriginPathOf };
export { runPlanOf };
