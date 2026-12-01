import { api } from '../api.js';
import {
  el,
  icon,
  toast,
  toastError,
  confirmModal,
  openModal,
  emptyState,
  skeletonState,
  errorState,
  collapseRemove,
  flashNode,
  lockBtn
} from '../ui.js';
import { illoExercises } from '../illustrations.js';
import { fa, faNormalize, formatJalaliNumeric, safeExternalHref, sizeLabelEn } from '../format.js';
import { session } from '../api.js';
import { hueClass, hueDot } from '../staff-hue.js';
import { buildTaxonomyPicker } from '../taxonomy.js';

export const LIMITS = {
  maxFileBytes: 50 * 1024 * 1024,
  maxFilesPerUpload: 10
};
export const EXT_MIME_FALLBACK = {
  mp4: 'video/mp4', m4v: 'video/x-m4v', webm: 'video/webm', mov: 'video/quicktime',
  avi: 'video/x-msvideo', mkv: 'video/x-matroska', '3gp': 'video/3gpp', wmv: 'video/x-ms-wmv',
  mpeg: 'video/mpeg', mpg: 'video/mpeg',
  pdf: 'application/pdf', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp',
  gif: 'image/gif', txt: 'text/plain', csv: 'text/csv', html: 'text/html',
  doc: 'application/msword', docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  xls: 'application/vnd.ms-excel', xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
};
const FORMAT_LABELS = { worksheet: 'تمرین', homework: 'تکلیف', game: 'بازی', instruction: 'دستورالعمل', family: 'آموزش خانواده' };
const FORMAT_ICONS = { worksheet: 'file', homework: 'checklist', game: 'gamepad', instruction: 'board', family: 'heart' };
const PAGE_SIZE = 18;
export const AUDIENCE_LABELS = { child: 'کودک', therapist: 'درمانگر', family: 'خانواده', teacher: 'معلم' };
export const SORT_LABELS = { newest: 'تازه‌ترین', updated: 'آخرین به‌روزرسانی', alpha: 'الفبایی' };

const GOAL_CHIPS = [
  { key: 'reading', fa: 'خواندن', icon: 'book', keys: ['lang_phonology', 'lang_comprehension', 'lang_ran', 'fluency_auto'] },
  { key: 'writing', fa: 'نوشتن', icon: 'edit', keys: ['perception_visomotor', 'spatial_relations', 'lang_expression', 'ef_org_thoughts'] },
  { key: 'math', fa: 'ریاضی', icon: 'calculator', keys: ['proc_successive', 'proc_simultaneous', 'reason_problem', 'memory_sequence'] },
  { key: 'wm_attention', fa: 'حافظهٔ کاری و توجه', icon: 'brain', keys: ['memory_working', 'attention_sustained', 'attention_selective', 'attention_divided'] }
];
const GRADE_CHIP_DEFS = [
  { key: 'g1', fa: 'اول', re: /اول/ },
  { key: 'g2', fa: 'دوم', re: /دوم/ },
  { key: 'g3', fa: 'سوم', re: /سوم/ },
  { key: 'g4', fa: 'چهارم به بالا', re: /چهارم|پنجم|ششم/ }
];

let TAX_TREE = [];
const TAX_LABELS = new Map();
const TAX_ICONS = new Map();
const TAX_KEY_PILLAR = new Map();

function setTaxonomyTree(tree) {
  TAX_TREE = Array.isArray(tree) ? tree : [];
  TAX_LABELS.clear();
  TAX_ICONS.clear();
  TAX_KEY_PILLAR.clear();
  for (const px of TAX_TREE) {
    TAX_LABELS.set(px.key, px.fa);
    TAX_ICONS.set(px.key, px.icon ?? 'target');
    for (const d of px.domains ?? []) {
      TAX_LABELS.set(d.key, d.fa);
      TAX_ICONS.set(d.key, d.icon ?? 'target');
      if (px.source === 'tag') TAX_KEY_PILLAR.set(d.key, px.key);
      for (const lf of d.leaves ?? []) {
        TAX_LABELS.set(lf.key, lf.fa);
        TAX_ICONS.set(lf.key, d.icon ?? 'target');
        if (px.source === 'tag') TAX_KEY_PILLAR.set(lf.key, px.key);
      }
    }
  }
}

const DEFAULT_EXERCISE_TAGS = [
  { id: 'aaaaaaaa-0000-4000-8000-000000000301', name: 'فارسی' },
  { id: 'aaaaaaaa-0000-4000-8000-000000000302', name: 'ریاضی' },
  { id: 'aaaaaaaa-0000-4000-8000-000000000303', name: 'دیکته' },
  { id: 'aaaaaaaa-0000-4000-8000-000000000304', name: 'روخوانی' },
  { id: 'aaaaaaaa-0000-4000-8000-000000000305', name: 'درک مطلب' },
  { id: 'aaaaaaaa-0000-4000-8000-000000000306', name: 'نوشتن' },
  { id: 'aaaaaaaa-0000-4000-8000-000000000307', name: 'دقت و تمرکز' },
  { id: 'aaaaaaaa-0000-4000-8000-000000000308', name: 'حافظهٔ فعال' },
  { id: 'aaaaaaaa-0000-4000-8000-000000000309', name: 'هماهنگی حرکتی' },
  { id: 'aaaaaaaa-0000-4000-8000-000000000310', name: 'تنظیم رفتار' }
];

const MAX_CARD_FILES = 3;

function isStaff() {
  return Boolean(session.user && ['manager', 'therapist', 'secretary'].includes(session.user.role));
}

let staffList = [];
const staffNames = new Map();

async function loadStaff() {
  try {
    const res = await api.get('/api/staff');
    staffList = Array.isArray(res.data) ? res.data : res.data?.items ?? [];
    staffNames.clear();
    for (const s of staffList) staffNames.set(s.id, s.fullName);
  } catch {
  }
}

function ownerChip(createdBy) {
  const name = createdBy ? staffNames.get(createdBy) : null;
  if (!name) return null;
  return el(
    'span',
    { class: `staff-chip exb-owner ${hueClass(createdBy)}`, title: `سازندهٔ کارت: ${name}` },
    hueDot(createdBy, 9),
    `سازنده: ${name}`
  );
}

function privateBadge() {
  return el('span', { class: 'badge badge--warning' }, 'خصوصی');
}

function coCreatorChip(coId) {
  const name = coId ? staffNames.get(coId) : null;
  if (!name) return null;
  return el(
    'span',
    { class: `staff-chip exb-owner ${hueClass(coId)}`, title: 'هم‌ساز تمرین — امتیاز تولید محتوا نصف می‌شود' },
    hueDot(coId, 9),
    `هم‌ساز: ${name}`
  );
}

const thumbUrlCache = new Map();

async function exerciseThumbUrl(exId, file) {
  const key = `${exId}/${file.id ?? ''}`;
  if (thumbUrlCache.has(key)) return thumbUrlCache.get(key);
  const url = file.id ? `/api/exercises/${exId}/files/${file.id}` : `/api/exercises/${exId}/file`;
  const res = await fetch(url);
  if (!res.ok) throw new Error('بارگذاری پیش‌نمایش ناموفق بود');
  const objUrl = URL.createObjectURL(await res.blob());
  thumbUrlCache.set(key, objUrl);
  return objUrl;
}

export const PREVIEW_EXTS = ['png', 'jpg', 'jpeg', 'webp', 'gif', 'pdf'];

export function matchesFilterCore(ex, format, published, q) {
  if (format && ex.format !== format) return false;
  if (published !== 'all' && Boolean(ex.published) !== (published === 'true')) return false;
  if (q) {
    const hay = faNormalize(`${ex.title ?? ''} ${ex.description ?? ''}`);
    if (!hay.includes(faNormalize(q))) return false;
  }
  return true;
}

export function previewable(file) {
  const mime = String(file?.mime ?? '').toLowerCase();
  if (mime.startsWith('image/') || mime === 'application/pdf') return true;
  if (!mime || mime === 'application/octet-stream') {
    const ext = String(file?.filename ?? '').split('.').pop()?.toLowerCase() ?? '';
    return PREVIEW_EXTS.includes(ext);
  }
  return false;
}

export function shortDescOf(desc, max = 120) {
  const s = String(desc ?? '').replace(/\s+/g, ' ').trim();
  if (s.length <= max) return s;
  const cut = s.slice(0, max);
  const stop = Math.max(cut.lastIndexOf('.'), cut.lastIndexOf('۔'), cut.lastIndexOf('؟'), cut.lastIndexOf('!'), cut.lastIndexOf(' '));
  return `${(stop > 20 ? cut.slice(0, stop) : cut).trim()}…`;
}

export function identitySectionsOf(rec) {
  const sections = [];
  const push = (key, title, body) => {
    const v = String(body ?? '').trim();
    if (v) sections.push({ key, title, body: v });
  };
  push('about', 'درباره تمرین', rec?.description);
  push('method', 'روش اجرا', rec?.method);
  push('materials', 'وسایل مورد نیاز', rec?.materials);
  push('easier', 'ساده‌تر کردن تمرین', rec?.easier);
  push('harder', 'دشوارتر کردن تمرین', rec?.harder);
  push('note', 'نکته اجرایی', rec?.executionNote);
  return sections;
}

function formatBadge(format) {
  return el('span', { class: 'badge badge--neutral exb-format' }, icon(FORMAT_ICONS[format] ?? 'file', 13), FORMAT_LABELS[format] ?? format);
}

function publishedBadge(published) {
  return el('span', { class: `badge ${published ? 'badge--success' : 'badge--warning'}` }, published ? 'منتشرشده' : 'پیش‌نویس');
}

function gradeTagsOf(ex) {
  return (Array.isArray(ex.tags) ? ex.tags : []).filter((t) => (TAX_KEY_PILLAR.get(t.id) ?? t.category) === 'grade');
}

function whyLabelsOf(ex) {
  const focusItems = (Array.isArray(ex.focus) ? ex.focus : [])
    .filter((k) => TAX_LABELS.has(k))
    .map((k) => ({ key: k, fa: TAX_LABELS.get(k) }));
  if (focusItems.length > 0) return focusItems.slice(0, 3);
  const disorderItems = (Array.isArray(ex.tags) ? ex.tags : [])
    .filter((t) => (TAX_KEY_PILLAR.get(t.id) ?? t.category) === 'disorder')
    .map((t) => ({ key: null, fa: t.name }));
  if (disorderItems.length > 0) return disorderItems.slice(0, 3);
  return null;
}


export function localMime(file) {
  const t = (file.type || '').toLowerCase();
  if (t && t !== 'application/octet-stream') return t;
  const ext = (file.name || '').split('.').pop()?.toLowerCase() ?? '';
  return EXT_MIME_FALLBACK[ext] ?? t ?? 'application/octet-stream';
}

export function validateLocalFile(file) {
  const mime = localMime(file);
  const ext = (file.name || '').split('.').pop()?.toLowerCase() ?? '';
  if (!EXT_MIME_FALLBACK[ext] && !(mime && mime !== 'application/octet-stream')) {
    throw new Error(`نوع فایل «${file.name}» شناخته نشد`);
  }
  if (file.size > LIMITS.maxFileBytes) {
    throw new Error(`حجم «${file.name}» بیش از ${sizeLabelEn(LIMITS.maxFileBytes)} است`);
  }
  if (file.size === 0) {
    throw new Error(`فایل «${file.name}» خالی است`);
  }
  return mime;
}

function buildPickedChips(files, onChange) {
  const wrap = el('div', { class: 'exb-picked' });
  function draw() {
    wrap.replaceChildren(
      ...files.map((f, i) =>
        el(
          'span',
          { class: 'exb-picked__chip' },
          icon('file', 13),
          el('span', { class: 'exb-picked__name' }, f.name),
          el('span', { class: 'exb-picked__size' }, sizeLabelEn(f.size)),
          el('button', {
            type: 'button',
            class: 'exb-picked__x',
            title: 'حذف از انتخاب',
            'aria-label': 'حذف از انتخاب',
            onclick: () => { files.splice(i, 1); draw(); onChange?.(); }
          }, icon('x', 11))
        )
      )
    );
  }
  draw();
  wrap.refresh = draw;
  return wrap;
}

function buildDropzone(onFiles) {
  const input = el('input', { type: 'file', multiple: true, 'aria-label': 'انتخاب فایل‌های تمرین', style: { display: 'none' } });
  const hint = LIMITS.maxFileBytes >= 1024 * 1024
    ? `${fa(Math.round(LIMITS.maxFileBytes / (1024 * 1024)))} مگابایت`
    : `${fa(Math.round(LIMITS.maxFileBytes / 1024))} کیلوبایت`;
  const openPicker = () => input.click();
  const zone = el(
    'button',
    { class: 'exb-drop', type: 'button', 'aria-label': `افزودن فایل تمرین — یا رهاکردن فایل — تا ${hint}` }
  );
  zone.append(
    el('span', {}, icon('upload', 22)),
    el('b', {}, 'فایل‌های تمرین را اینجا رها کنید'),
    el('span', { class: 'exb-drop__hint' }, `یا کلیک کنید — PDF، تصویر، ویدیو، Word، Excel، HTML — هر فایل تا ${hint} — چند فایل همزمان`)
  );
  zone.addEventListener('click', openPicker);
  zone.addEventListener('dragover', (e) => {
    e.preventDefault();
    zone.classList.add('is-over');
  });
  zone.addEventListener('dragleave', () => zone.classList.remove('is-over'));
  zone.addEventListener('drop', (e) => {
    e.preventDefault();
    zone.classList.remove('is-over');
    const list = Array.from(e.dataTransfer?.files ?? []);
    if (list.length > 0) onFiles(list);
  });
  input.addEventListener('change', () => {
    const list = Array.from(input.files ?? []);
    if (list.length > 0) onFiles(list);
    input.value = '';
  });
  return el('div', {}, input, zone);
}

function buildFreeTagPicker(tags, selected) {
  const wrap = el('div', { class: 'exb-tags' });
  const allCustom = [...(tags.other ?? [])];
  const defaults = DEFAULT_EXERCISE_TAGS
    .map((d) => allCustom.find((t) => t.id === d.id || t.name === d.name))
    .filter(Boolean);
  const defaultIds = new Set(defaults.map((t) => t.id));
  const treeTagIds = new Set([...(tags.disorder ?? []), ...(tags.grade ?? [])].map((t) => t.id));
  const byId = new Map(
    [...(tags.disorder ?? []), ...(tags.grade ?? []), ...(tags.other ?? [])].map((t) => [t.id, t])
  );
  const strayTags = () =>
    [...selected]
      .map((id) => byId.get(id))
      .filter((t) => t && !defaultIds.has(t.id) && !treeTagIds.has(t.id) && !allCustom.some((c) => c.id === t.id));

  function chipOf(t) {
    const chip = el('button', { type: 'button', class: 'exb-chip', dataset: { tagId: t.id } }, t.name);
    if (selected.has(t.id)) chip.classList.add('is-on');
    chip.addEventListener('click', () => {
      if (selected.has(t.id)) {
        selected.delete(t.id);
        chip.classList.remove('is-on');
      } else {
        selected.add(t.id);
        chip.classList.add('is-on');
      }
    });
    return chip;
  }

  function draw() {
    wrap.replaceChildren();
    const groups = [
      { label: 'پیش‌فرض', list: defaults },
      { label: 'سفارشی', list: allCustom.filter((t) => !defaultIds.has(t.id)) },
      { label: 'سایر — از قبل روی این کارت', list: strayTags() }
    ];
    for (const g of groups) {
      if (g.list.length === 0) continue;
      wrap.append(el('div', { class: 'exb-tags__label' }, g.label));
      const row = el('div', { class: 'exb-tags__row' });
      for (const t of g.list) row.append(chipOf(t));
      wrap.append(row);
    }
    if (isStaff()) {
      const nameInput = el('input', { class: 'input', placeholder: 'نام برچسب دلخواه…', maxlength: '60' });
      const addBtn = el('button', { type: 'button', class: 'btn btn--soft btn--sm' }, icon('plus', 14), 'افزودن');
      addBtn.addEventListener('click', async () => {
        const name = nameInput.value.replace(/\s+/g, ' ').trim();
        if (name.length < 2) {
          toast('نام برچسب حداقل ۲ نویسه است', 'warning');
          nameInput.focus();
          return;
        }
        addBtn.disabled = true;
        try {
          const res = await api.post('/api/tags', { name, category: 'custom' });
          const tag = res.data;
          if (tag && !allCustom.some((t) => t.id === tag.id)) allCustom.push(tag);
          if (tag) selected.add(tag.id);
          nameInput.value = '';
          draw();
          toast('برچسب ساخته شد و انتخاب شد', 'success');
        } catch (err) {
          toastError(err);
        } finally {
          addBtn.disabled = false;
        }
      });
      wrap.append(el('div', { class: 'exb-tags__label' }, 'برچسب دلخواه (برای شما و هم‌ساز)'));
      wrap.append(el('div', { class: 'exb-tags__row' }, nameInput, addBtn));
    }
  }
  draw();
  return wrap;
}


function formSection(num, title, sub, fields) {
  return el(
    'div',
    { class: 'exb-formsec' },
    el(
      'div',
      { class: 'exb-formsec__head' },
      el('span', { class: 'exb-formsec__num' }, fa(num)),
      el(
        'div',
        { class: 'exb-formsec__titles' },
        el('b', { class: 'exb-formsec__title' }, title),
        el('div', { class: 'cell-sub' }, sub)
      )
    ),
    el('div', { class: 'form-grid' }, ...fields)
  );
}


export function renderExercises(container) {
  const toolbar = el('div', { class: 'page-head' });
  const nav = el('div', { class: 'exb-nav' });
  const body = el('div', { class: 'exb-body' });
  container.replaceChildren(toolbar, nav, body);

  let tags = { disorder: [], grade: [], other: [] };
  let storage = 'd1';
  let facets = { counts: {}, total: 0 };
  let focusFacets = {};
  let disFacets = {};
  let gradeFacets = {};
  let audienceFacets = {};
  const isAdmin = session.user?.role === 'manager';
  const state = { format: '', q: '', published: isAdmin ? 'all' : 'true', page: 1, focus: [], disorders: [], grades: [], audiences: [], sort: 'newest' };
  const menuFocusSel = new Set();
  const menuTagSel = new Set();
  let taxPicker = null;
  let items = [];
  let total = 0;
  let hasMore = false;

  async function loadMeta() {
    try {
      const res = await api.get('/api/exercises/meta');
      tags = res.data?.categories ?? tags;
      storage = res.data?.storage ?? 'd1';
      if (res.data?.facets) facets = res.data.facets;
      if (res.data?.focusFacets) focusFacets = res.data.focusFacets;
      if (res.data?.disorderFacets) disFacets = res.data.disorderFacets;
      if (res.data?.gradeFacets) gradeFacets = res.data.gradeFacets;
      if (res.data?.audienceFacets) audienceFacets = res.data.audienceFacets;
      if (res.data?.taxonomyTree) setTaxonomyTree(res.data.taxonomyTree);
      if (res.data?.limits) {
        if (Number.isFinite(res.data.limits.maxFileBytes)) LIMITS.maxFileBytes = res.data.limits.maxFileBytes;
        if (Number.isFinite(res.data.limits.maxFilesPerUpload)) LIMITS.maxFilesPerUpload = res.data.limits.maxFilesPerUpload;
      }
    } catch {
    }
  }

  const CHUNK_UPLOAD_BYTES = 1024 * 1024;
  const MULTIPART_MAX_BYTES = 3 * 1024 * 1024;

  async function uploadFiles(exerciseId, files, onProgress) {
    let updated = null;
    for (let i = 0; i < files.length; i += 1) {
      const f = files[i];
      onProgress?.(i + 1, files.length, f.name, 0);
      if (f.size <= MULTIPART_MAX_BYTES) {
        const form = new FormData();
        form.append('files', f, f.name);
        const res = await api.postForm(`/api/exercises/${exerciseId}/files`, form);
        updated = res?.data ?? updated;
        onProgress?.(i + 1, files.length, f.name, 100);
      } else {
        const rec = await uploadChunked(exerciseId, f, (pct) => onProgress?.(i + 1, files.length, f.name, pct));
        updated = rec ?? updated;
      }
    }
    return updated;
  }

  async function uploadChunked(exerciseId, file, onPct) {
    const mime = localMime(file);
    const begin = await api.post(`/api/exercises/${exerciseId}/files/begin`, {
      filename: file.name,
      mime,
      size: file.size
    });
    const fileId = begin?.data?.fileId;
    const chunks = Math.ceil(file.size / CHUNK_UPLOAD_BYTES);
    for (let seq = 0; seq < chunks; seq += 1) {
      const start = seq * CHUNK_UPLOAD_BYTES;
      const piece = file.slice(start, Math.min(start + CHUNK_UPLOAD_BYTES, file.size));
      const buf = await piece.arrayBuffer();
      await api.putRaw(`/api/exercises/${exerciseId}/files/${fileId}/chunks/${seq}`, buf);
      onPct?.(Math.round(((seq + 1) / chunks) * 100));
    }
    const done = await api.post(`/api/exercises/${exerciseId}/files/${fileId}/complete`, {});
    return done?.data ?? null;
  }

  let gen = 0;

  async function fetchPage() {
    const qs = new URLSearchParams({ page: String(state.page), page_size: String(PAGE_SIZE) });
    if (state.format) qs.set('format', state.format);
    if (state.focus.length > 0) qs.set('focus', state.focus.join(','));
    if (state.disorders.length > 0) qs.set('disorder', state.disorders.join(','));
    if (state.grades.length > 0) qs.set('grade', state.grades.join(','));
    if (state.audiences.length > 0) qs.set('audience', state.audiences.join(','));
    if (state.sort && state.sort !== 'newest') qs.set('sort', state.sort);
    if (state.q) qs.set('q', state.q);
    if (state.published !== 'all') qs.set('published', state.published);
    return api.get(`/api/exercises?${qs.toString()}`);
  }

  async function initialLoad() {
    body.replaceChildren(skeletonState('cards', 4));
    await refreshZone();
  }

  async function refreshZone() {
    const myGen = ++gen;
    try {
      const res = await fetchPage();
      if (myGen !== gen || !body.isConnected) return;
      items = res.data?.items ?? [];
      total = res.data?.total ?? 0;
      state.page = res.data?.page ?? state.page;
      hasMore = res.data?.hasMore ?? false;
      drawList();
    } catch (err) {
      if (myGen !== gen || !body.isConnected) return;
      body.replaceChildren(errorState(err, refreshZone));
    }
  }

  async function syncCounts() {
    await loadMeta();
    computeCounts();
    taxPicker?.refresh();
  }


  const NODE_COUNTS = new Map();
  function computeCounts() {
    NODE_COUNTS.clear();
    for (const px of TAX_TREE) {
      let pillarN = 0;
      for (const d of px.domains ?? []) {
        let dn = 0;
        if (px.source === 'focus') dn = focusFacets[d.key] ?? 0;
        else if (px.key === 'disorder') dn = disFacets[d.key] ?? 0;
        else dn = gradeFacets[d.key] ?? 0;
        for (const lf of d.leaves ?? []) {
          const ln = px.source === 'focus' ? (focusFacets[lf.key] ?? 0) : (facets.counts?.[lf.key] ?? 0);
          NODE_COUNTS.set(lf.key, ln);
          dn += ln;
        }
        NODE_COUNTS.set(d.key, dn);
        pillarN += dn;
      }
      NODE_COUNTS.set(px.key, pillarN);
    }
  }
  const countOf = (key) => (NODE_COUNTS.has(key) ? NODE_COUNTS.get(key) : null);

  const PILLAR_HINTS = {
    info: 'کارت‌ها بر دیدگاه پردازش اطلاعات دسته‌بندی شده‌اند — حوزه را باز کنید و مهارت هدف را برگزینید',
    exec: 'کارت‌های پیوسته به کارکردهای اجرایی — سازماندهی، برنامه‌ریزی، مهار و پایش',
    disorder: 'کارت‌ها بر پایهٔ اختلالِ هدف برچسب خورده‌اند — خانواده را باز کنید و اختلال موردنظر را برگزینید',
    grade: 'کارت‌ها بر پایهٔ تحصیلی برچسب خورده‌اند — دوره را باز کنید و پایهٔ موردنظر را برگزینید'
  };

  function buildNav() {
    taxPicker = buildTaxonomyPicker({
      tree: TAX_TREE,
      focusSel: menuFocusSel,
      tagSel: menuTagSel,
      maxFocus: Infinity,
      countOf,
      summaryHint: 'فیلتر بانک تمرین‌ها با درخت واحد — ستون را باز کنید و هدف/اختلال/پایه را برگزینید',
      hintOf: (pk) => PILLAR_HINTS[pk] ?? null,
      onChange: () => {
        state.focus = [...menuFocusSel];
        state.disorders = [...menuTagSel].filter((k) => TAX_KEY_PILLAR.get(k) === 'disorder');
        state.grades = [...menuTagSel].filter((k) => TAX_KEY_PILLAR.get(k) === 'grade');
        syncGoalChips();
        syncGradeChips();
        state.page = 1;
        refreshZone();
      }
    });

    // متن‌های مرجع سند §۱ — عنوان جست‌وجو، placeholder و راهنمای کوتاه
    const search = el('input', {
      class: 'input exb-search',
      type: 'search',
      placeholder: 'عنوان تمرین، هدف یا بخشی از توضیحات را بنویس...',
      'aria-label': 'جست‌وجو در تمرین‌ها',
      value: state.q
    });
    const searchWrap = el(
      'div',
      { style: { display: 'flex', flexDirection: 'column', gap: 'var(--sp-1)', flex: '1', minWidth: '220px' } },
      search,
      el('span', { class: 'cell-sub' }, 'می‌توانی نام تمرین یا بخشی از روش اجرا را جست‌وجو کنی.')
    );
    let debounce = null;
    search.addEventListener('input', () => {
      clearTimeout(debounce);
      debounce = setTimeout(() => {
        state.q = search.value.trim();
        state.page = 1;
        refreshZone();
      }, 350);
    });

    const pubSel = el(
      'select',
      { class: 'select', 'aria-label': 'وضعیت انتشار' },
      el('option', { value: 'all', selected: state.published === 'all' }, 'همه'),
      el('option', { value: 'true', selected: state.published === 'true' }, 'منتشرشده'),
      el('option', { value: 'false', selected: state.published === 'false' }, 'پیش‌نویس')
    );
    pubSel.addEventListener('change', () => {
      state.published = pubSel.value;
      state.page = 1;
      refreshZone();
    });

    const sortSel = el(
      'select',
      { class: 'select', 'aria-label': 'مرتب‌سازی' },
      ...Object.entries(SORT_LABELS).map(([value, label]) =>
        el('option', { value, selected: state.sort === value }, label)
      )
    );
    sortSel.addEventListener('change', () => {
      state.sort = sortSel.value;
      state.page = 1;
      refreshZone();
    });
    const sortWrap = el(
      'label',
      { class: 'exb-sort', style: { display: 'flex', alignItems: 'center', gap: 'var(--sp-1)' } },
      el('span', { class: 'cell-sub' }, 'مرتب‌سازی'),
      sortSel
    );

    const sameSet = (list, keys) => list.length === keys.length && keys.every((k) => list.includes(k));
    const goalChips = el(
      'div',
      { class: 'exb-grades', role: 'group', 'aria-label': 'فیلتر هدف' },
      el('span', { class: 'cell-sub' }, 'هدف:'),
      ...GOAL_CHIPS.map((g) =>
        el('button', {
          class: `chip${sameSet(state.focus, g.keys) ? ' is-active' : ''}`,
          type: 'button',
          'aria-pressed': String(sameSet(state.focus, g.keys)),
          style: { cursor: 'pointer' },
          dataset: { goalKey: g.key },
          title: `${g.fa} — کلیدهای هدف: ${g.keys.map((k) => TAX_LABELS.get(k) ?? k).join('، ')}`,
          onclick: () => {
            const wasOn = sameSet(state.focus, g.keys);
            state.focus = wasOn ? [] : [...g.keys];
            menuFocusSel.clear();
            if (!wasOn) for (const k of g.keys) menuFocusSel.add(k);
            taxPicker?.refresh();
            syncGoalChips();
            state.page = 1;
            refreshZone();
          }
        }, icon(g.icon, 14), g.fa)
      )
    );
    function syncGoalChips() {
      for (const b of goalChips.querySelectorAll('button.chip')) {
        const g = GOAL_CHIPS.find((x) => x.key === b.dataset.goalKey);
        const on = g ? sameSet(state.focus, g.keys) : false;
        b.classList.toggle('is-active', on);
        b.setAttribute('aria-pressed', String(on));
      }
    }

    const gradeTags = [];
    for (const px of TAX_TREE) {
      if (px.key !== 'grade') continue;
      for (const d of px.domains ?? []) for (const lf of d.leaves ?? []) gradeTags.push({ id: lf.key, fa: lf.fa });
    }
    const gradeChipDefs = GRADE_CHIP_DEFS
      .map((g) => ({ ...g, ids: gradeTags.filter((t) => g.re.test(t.fa)).map((t) => t.id) }))
      .filter((g) => g.ids.length > 0);
    const gradeChips = gradeTags.length === 0 ? null : el(
      'div',
      { class: 'exb-grades', role: 'group', 'aria-label': 'فیلتر پایه تحصیلی' },
      el('span', { class: 'cell-sub' }, 'پایه تحصیلی:'),
      ...gradeChipDefs.map((g) =>
        el('button', {
          class: `chip${sameSet(state.grades, g.ids) ? ' is-active' : ''}`,
          type: 'button',
          'aria-pressed': String(sameSet(state.grades, g.ids)),
          style: { cursor: 'pointer' },
          dataset: { gradeKey: g.key },
          title: `برچسب‌های پایه: ${g.ids.map((id) => TAX_LABELS.get(id) ?? id).join('، ')}`,
          onclick: () => {
            const wasOn = sameSet(state.grades, g.ids);
            state.grades = wasOn ? [] : [...g.ids];
            for (const k of [...menuTagSel]) if (TAX_KEY_PILLAR.get(k) === 'grade') menuTagSel.delete(k);
            if (!wasOn) for (const id of g.ids) menuTagSel.add(id);
            taxPicker?.refresh();
            syncGradeChips();
            state.page = 1;
            refreshZone();
          }
        }, g.fa)
      )
    );
    function syncGradeChips() {
      for (const b of gradeChips?.querySelectorAll('button.chip') ?? []) {
        const g = gradeChipDefs.find((x) => x.key === b.dataset.gradeKey);
        const on = g ? sameSet(state.grades, g.ids) : false;
        b.classList.toggle('is-active', on);
        b.setAttribute('aria-pressed', String(on));
      }
    }

    const audienceOptions = Object.entries(AUDIENCE_LABELS)
      .map(([key, label]) => ({ key, label, n: audienceFacets[key] ?? 0 }))
      .filter((o) => o.n > 0);
    const audienceChips = audienceOptions.length === 0 ? null : el(
      'div',
      { class: 'exb-grades', role: 'group', 'aria-label': 'فیلتر مخاطب' },
      el('span', { class: 'cell-sub' }, 'مخاطب:'),
      ...audienceOptions.map((o) =>
        el('button', {
          class: `chip${state.audiences.includes(o.key) ? ' is-active' : ''}`,
          type: 'button',
          'aria-pressed': String(state.audiences.includes(o.key)),
          style: { cursor: 'pointer' },
          title: `${o.label} — ${fa(o.n)} تمرین`,
          onclick: () => {
            const on = state.audiences.includes(o.key);
            state.audiences = on ? state.audiences.filter((k) => k !== o.key) : [...state.audiences, o.key];
            syncAudienceChips();
            state.page = 1;
            refreshZone();
          }
        }, o.label)
      )
    );
    function syncAudienceChips() {
      for (const b of audienceChips?.querySelectorAll('button.chip') ?? []) {
        const key = b.textContent?.trim();
        b.classList.toggle('is-active', state.audiences.includes(key));
        b.setAttribute('aria-pressed', String(state.audiences.includes(key)));
      }
    }

    const typeChips = el('div', { class: 'exb-grades', role: 'group', 'aria-label': 'فیلتر نوع تمرین' },
      el('span', { class: 'cell-sub' }, 'نوع تمرین:'),
      el('button', {
        class: `chip${state.format === '' ? ' is-active' : ''}`,
        type: 'button',
        'aria-pressed': String(state.format === ''),
        style: { cursor: 'pointer' },
        dataset: { formatKey: '' },
        onclick: () => pickFormat('')
      }, 'همه'),
      ...Object.entries(FORMAT_LABELS).map(([k, label]) =>
        el('button', {
          class: `chip${state.format === k ? ' is-active' : ''}`,
          type: 'button',
          'aria-pressed': String(state.format === k),
          style: { cursor: 'pointer' },
          title: 'در طرح درمان به کارتِ «' + label + '» تبدیل می‌شود',
          dataset: { formatKey: k },
          onclick: () => pickFormat(k)
        }, label)
      )
    );
    const syncTypeChips = () => {
      for (const chip of typeChips.querySelectorAll('button.chip')) {
        const on = (chip.dataset.formatKey ?? '') === state.format;
        chip.classList.toggle('is-active', on);
        chip.setAttribute('aria-pressed', String(on));
      }
    };
    const pickFormat = (k) => { state.format = k; syncTypeChips(); refreshZone(); };

    const advPanel = el('div', { id: 'exb-adv-panel', hidden: true });
    advPanel.append(taxPicker.el);
    const advBtn = el(
      'button',
      {
        class: 'btn btn--soft btn--sm',
        type: 'button',
        'aria-expanded': 'false',
        'aria-controls': 'exb-adv-panel',
        title: 'درخت کامل طبقه‌بندی: پردازش اطلاعات، کارکردهای اجرایی، اختلال‌ها و پایه تحصیلی',
        onclick: () => {
          const willOpen = advPanel.hidden;
          advPanel.hidden = !willOpen;
          advBtn.setAttribute('aria-expanded', String(willOpen));
        }
      },
      icon('filter', 14),
      'فیلتر پیشرفته — درخت هدف، اختلال و پایه',
      icon('chevD', 13)
    );

    let clearFiltersFn = null;
    function clearFilters() {
      state.q = '';
      state.format = '';
      state.focus = [];
      state.disorders = [];
      state.grades = [];
      state.audiences = [];
      state.page = 1;
      search.value = '';
      menuFocusSel.clear();
      menuTagSel.clear();
      taxPicker?.refresh();
      syncGoalChips();
      syncGradeChips();
      syncAudienceChips();
      syncTypeChips();
      refreshZone();
    }
    clearFiltersFn = clearFilters;
    const clearBtn = el('button', { class: 'btn btn--ghost btn--sm', type: 'button', onclick: clearFilters }, icon('refresh', 14), 'پاک کردن فیلترها');

    nav.replaceChildren(
      goalChips,
      gradeChips,
      audienceChips,
      el('div', { class: 'exb-filters' }, searchWrap, pubSel, sortWrap, clearBtn),
      typeChips,
      advBtn,
      advPanel
    );
  }

  function buildThumb(ex, files) {
    const IMG_EXTS = ['png', 'jpg', 'jpeg', 'webp', 'gif'];
    const mimeOf = (f) => String(f?.mime ?? '').toLowerCase();
    const extOf = (f) => String(f?.filename ?? '').split('.').pop()?.toLowerCase() ?? '';
    const isImg = (f) => {
      const m = mimeOf(f);
      if (m.startsWith('image/')) return true;
      if (!m || m === 'application/octet-stream') return IMG_EXTS.includes(extOf(f));
      return false;
    };
    const isPdf = (f) => {
      const m = mimeOf(f);
      if (m === 'application/pdf') return true;
      if (!m || m === 'application/octet-stream') return extOf(f) === 'pdf';
      return false;
    };
    const img = files.find(isImg);
    const pdf = files.find(isPdf);
    const previewFiles = files.filter(previewable);
    const tile = (ic, label) => el('span', { class: 'exb-thumb__tile' }, icon(ic, 22), el('b', {}, label));
    const clickable = Boolean(img || pdf);
    const startIdxOf = (f) => Math.max(0, previewFiles.indexOf(f));
    const openPreview = () => openPreviewModal(ex, previewFiles, startIdxOf(img ?? pdf));
    const stage = el('div', {
      class: `exb-thumb${clickable ? ' exb-thumb--click' : ''}`,
      role: clickable ? 'button' : undefined,
      'aria-label': clickable ? `پیش‌نمایش ${ex.title}` : undefined,
      title: clickable ? 'پیش‌نمایش' : undefined,
      tabindex: clickable ? '0' : undefined,
      onclick: clickable ? openPreview : undefined,
      onkeydown: clickable ? (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openPreview(); } } : undefined
    });
    if (img) {
      stage.append(tile('eye', 'پیش‌نمایش…'));
      let started = false;
      const io = new IntersectionObserver((entries, obs) => {
        if (!entries.some((en) => en.isIntersecting)) return;
        obs.disconnect();
        if (started) return;
        started = true;
        (async () => {
          try {
            const objUrl = await exerciseThumbUrl(ex.id, img);
            stage.replaceChildren(el('img', { src: objUrl, alt: ex.title }));
          } catch {
            stage.replaceChildren(tile('file', 'پیش‌نمایش در دسترس نیست'));
          }
        })();
      }, { rootMargin: '240px' });
      io.observe(stage);
    } else if (pdf) {
      stage.append(tile('file', 'PDF — پیش‌نمایش'));
    } else {
      stage.append(tile(FORMAT_ICONS[ex.format] ?? 'file', FORMAT_LABELS[ex.format] ?? 'کارت'));
    }
    return stage;
  }

  function buildCardFiles(ex, files) {
    const chipOf = (f) =>
      el(
        'span',
        { class: 'exb-file-chip' },
        icon('file', 13),
        el('span', { class: 'exb-file-chip__name', title: f.filename }, f.filename),
        el('span', { class: 'exb-file-chip__size' }, sizeLabelEn(f.size)),
        previewable(f)
          ? el('button', { class: 'exb-file-chip__btn', type: 'button', title: 'پیش‌نمایش', 'aria-label': `پیش‌نمایش ${f.name ?? 'فایل'}`, onclick: () => openPreviewModal(ex, [f]) }, icon('eye', 12))
          : null,
        el('button', { class: 'exb-file-chip__btn', type: 'button', title: 'دانلود', 'aria-label': `دانلود ${f.name ?? 'فایل'}`, onclick: () => downloadFile(ex, f) }, icon('download', 12)),
        isStaff() && f.id
          ? el('button', { class: 'exb-file-chip__btn exb-file-chip__btn--danger', type: 'button', title: 'حذف فایل', 'aria-label': `حذف ${f.name ?? 'فایل'}`, onclick: (e) => lockBtn(e.currentTarget, () => removeAttachment(ex, f)) }, icon('trash', 12))
          : null
      );
    const wrap = el('div', { class: 'exb-files' });
    let expanded = false;
    function draw() {
      const shown = expanded ? files : files.slice(0, MAX_CARD_FILES);
      const parts = shown.map(chipOf);
      if (files.length > MAX_CARD_FILES) {
        parts.push(el('button', {
          class: 'chip',
          type: 'button',
          style: { cursor: 'pointer' },
          'aria-expanded': expanded ? 'true' : 'false',
          onclick: () => { expanded = !expanded; draw(); }
        }, expanded ? 'نمایش کمتر' : `نمایش همه (${fa(files.length)})`));
      }
      wrap.replaceChildren(...parts);
    }
    draw();
    return wrap;
  }

  function cardEl(ex) {
    const files = Array.isArray(ex.files) && ex.files.length > 0
      ? ex.files
      : ex.file
        ? [{ id: '', filename: ex.file.filename, mime: ex.file.mime, size: ex.file.size }]
        : [];
    const previewFiles = files.filter(previewable);
    const actions = el(
      'div',
      { class: 'exb-card__actions' },
      el('a', { class: 'btn btn--primary btn--sm', href: `#/exercises/${ex.id}` }, icon('eye', 14), 'مشاهده تمرین'),
      previewFiles.length > 0
        ? el(
            'button',
            {
              class: 'btn btn--ghost btn--sm',
              type: 'button',
              title: 'پیش‌نمایش',
              'aria-label': `پیش‌نمایش «${ex.title ?? 'کارت'}»`,
              onclick: () => openPreviewModal(ex, previewFiles)
            },
            icon('eye', 15)
          )
        : null,
      files.length > 0
        ? el(
            'button',
            {
              class: 'btn btn--ghost btn--sm',
              type: 'button',
              title: 'دانلود فایل اصلی',
              'aria-label': `دانلود فایل اصلی «${ex.title ?? 'کارت'}»`,
              onclick: () => downloadFile(ex, files[0])
            },
            icon('download', 15)
          )
        : null,
      isStaff()
        ? el('button', { class: 'btn btn--ghost btn--sm', type: 'button', title: 'ویرایش', 'aria-label': `ویرایش «${ex.title ?? 'کارت'}»`, onclick: () => openEditModal(ex) }, icon('edit', 15))
        : null,
      isStaff()
        ? el('button', { class: 'btn btn--ghost btn--sm', type: 'button', title: 'فایل‌ها', 'aria-label': `فایل‌های «${ex.title ?? 'کارت'}»`, onclick: () => openFilesModal(ex) }, icon('file', 15))
        : null,
      isStaff()
        ? el('button', { class: 'btn btn--ghost btn--sm', type: 'button', title: 'حذف', 'aria-label': `حذف «${ex.title ?? 'کارت'}»`, onclick: (e) => lockBtn(e.currentTarget, () => removeExercise(ex)) }, icon('trash', 15))
        : null
    );
    const fileChips = files.length === 0
      ? el('span', { class: 'exb-file' }, 'بدون فایل')
      : buildCardFiles(ex, files);
    const thumb = files.length > 0 ? buildThumb(ex, files) : null;
    const gradeTags = gradeTagsOf(ex);
    const whyLabels = whyLabelsOf(ex);
    const audienceLabels = (Array.isArray(ex.audience) ? ex.audience : []).map((k) => AUDIENCE_LABELS[k]).filter(Boolean);
    const whyRow = el(
      'div',
      { class: 'exb-card__focus' },
      el('span', { class: 'cell-sub' }, 'هدف:'),
      (whyLabels ?? [{ key: null, fa: `${FORMAT_LABELS[ex.format] ?? 'کارت'} برای جلسهٔ طرح درمان` }]).map((it) =>
        el('span', { class: 'badge badge--info exb-focus', title: it.fa }, icon(TAX_ICONS.get(it.key) ?? 'target', 12), it.fa)
      ),
      ...gradeTags.slice(0, 2).map((t) =>
        el('span', { class: 'badge badge--neutral exb-focus', title: `پایه تحصیلی: ${t.name}` }, icon('school', 12), /پایه/.test(t.name) ? t.name : `پایهٔ ${t.name}`)
      ),
      gradeTags.length > 2 ? el('span', { class: 'badge badge--neutral' }, `+${fa(gradeTags.length - 2)}`) : null,
      ...audienceLabels.map((label) => el('span', { class: 'badge badge--neutral exb-focus', title: `مخاطب: ${label}` }, label))
    );
    return el(
      'div',
      { class: 'card exb-card', dataset: { id: String(ex.id) } },
      thumb,
      el(
        'div',
        { class: 'exb-card__head' },
        el('b', { class: 'exb-card__title' }, ex.title),
        el('div', { class: 'exb-card__badges' },
          ownerChip(ex.createdBy),
          coCreatorChip(ex.coCreatedBy),
          formatBadge(ex.format),
          publishedBadge(ex.published),
          ex.visibility === 'private' ? privateBadge() : null)
      ),
      whyRow,
      ex.description ? el('p', { class: 'exb-card__desc', title: ex.description }, shortDescOf(ex.description)) : null,
      safeExternalHref(ex.externalUrl)
        ? el('div', { style: { marginBottom: 'var(--sp-2)' } },
            el('a', { class: 'exb-file-chip exb-link-chip', href: safeExternalHref(ex.externalUrl), target: '_blank', rel: 'noopener', title: safeExternalHref(ex.externalUrl) },
              icon('gamepad', 13),
              el('span', { class: 'exb-file-chip__name' }, 'باز کردن بازی/تمرین آنلاین')))
        : null,
      el(
        'div',
        { class: 'exb-card__tags' },
        (Array.isArray(ex.tags) ? ex.tags : []).filter((t) => !gradeTags.some((g) => g.id === t.id)).map((t) => el('span', { class: 'badge badge--neutral' }, t.name))
      ),
      el(
        'div',
        { class: 'exb-card__meta' },
        fileChips,
        el('span', { class: 'exb-date' }, formatJalaliNumeric((ex.createdAt || '').slice(0, 10))),
        actions
      )
    );
  }

  function buildPager(totalPages) {
    const pager = el('div', { class: 'exb-pager' });
    if (state.page > 1) {
      pager.append(el('button', {
        class: 'btn btn--ghost btn--sm',
        onclick: () => { state.page -= 1; refreshZone(); }
      }, icon('chevR', 14), 'صفحهٔ قبل'));
    }
    pager.append(el('span', { class: 'exb-pager__label' }, `صفحهٔ ${fa(state.page)} از ${fa(totalPages)} — مجموع ${fa(total)} کارت`));
    if (hasMore) {
      pager.append(el('button', {
        class: 'btn btn--ghost btn--sm',
        onclick: () => { state.page += 1; refreshZone(); }
      }, 'صفحهٔ بعد', icon('chevL', 14)));
    }
    return pager;
  }

  function matchesFilter(ex) {
    return matchesFilterCore(ex, state.format, state.published, state.q);
  }

  function ensureNonEmptyPaint() {
    setTimeout(() => {
      if (body.isConnected && !body.querySelector('.exb-card[data-id]')) refreshZone();
    }, 320);
  }

  const ctl = {
    patch(entry) {
      if (!entry?.id || !body.isConnected) { ctl.quietSync(); return; }
      items = items.map((r) => (r.id === entry.id ? entry : r));
      if (state.focus.length > 0 || state.disorders.length > 0 || state.grades.length > 0) { ctl.quietSync(); return; }
      const old = body.querySelector(`.exb-card[data-id="${CSS.escape(String(entry.id))}"]`);
      if (!old) { ctl.quietSync(); return; }
      if (!matchesFilter(entry)) { collapseRemove(old); ensureNonEmptyPaint(); return; }
      const fresh = cardEl(entry);
      old.replaceWith(fresh);
      flashNode(fresh);
    },
    remove(id) {
      const hadMore = hasMore;
      items = items.filter((r) => r.id !== id);
      total = Math.max(0, total - 1);
      hasMore = state.page * PAGE_SIZE < total;
      const old = body.querySelector(`.exb-card[data-id="${CSS.escape(String(id))}"]`);
      if (old) collapseRemove(old);
      const pager = body.querySelector('.exb-pager');
      if (pager) pager.replaceWith(buildPager(Math.max(1, Math.ceil(total / PAGE_SIZE))));
      setTimeout(() => {
        if (body.isConnected && hadMore && items.length > 0 && items.length < PAGE_SIZE) ctl.quietSync();
      }, 320);
      ensureNonEmptyPaint();
    },
    quietSync: refreshZone
  };

  function drawList() {
    const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
    const resultsHead = el(
      'div',
      { class: 'exb-results-head' },
      el('b', {}, 'همه تمرین‌ها'),
      el('span', { class: 'cell-sub' }, `${fa(total)} تمرین`)
    );

    if (items.length === 0) {
      const hasGoal = state.focus.length > 0;
      const hasFilter = state.format || state.q || hasGoal || state.disorders.length || state.grades.length || state.audiences.length;
      if (hasFilter) {
        const goalOnly = hasGoal && !state.q && !state.format && !state.disorders.length && !state.grades.length && !state.audiences.length;
        body.replaceChildren(
          emptyState({
            iconName: 'search',
            title: goalOnly ? 'هنوز تمرینی برای این هدف ثبت نشده است.' : 'تمرینی با این فیلترها پیدا نشد.',
            hint: goalOnly ? 'می‌توانی هدف دیگری را انتخاب کنی یا فهرست همه تمرین‌ها را ببینی.' : 'یکی از فیلترها را بردار یا هدف دیگری را انتخاب کن.',
            actionLabel: 'پاک کردن فیلترها',
            onAction: () => clearFiltersFn?.()
          })
        );
        return;
      }
      body.replaceChildren(
        emptyState({
          illo: illoExercises,
          iconName: 'grid',
          title: 'تمرین موردنظرت را پیدا کن.',
          hint: isStaff()
            ? 'عنوان تمرین، هدف یا بخشی از روش اجرا را جست‌وجو کن — یا با «تمرین جدید» اولین تمرین را ثبت کن.'
            : 'عنوان تمرین، هدف یا بخشی از روش اجرا را جست‌وجو کن.'
        })
      );
      return;
    }

    body.replaceChildren(
      resultsHead,
      el('div', { class: 'exb-list' }, items.map((ex) => cardEl(ex))),
      buildPager(totalPages)
    );
  }

  async function downloadFile(ex, file) {
    try {
      const url = file?.id
        ? `/api/exercises/${ex.id}/files/${file.id}`
        : `/api/exercises/${ex.id}/file`;
      const res = await fetch(url);
      if (!res.ok) throw new Error('دریافت فایل ناموفق بود — دوباره تلاش کنید');
      const blob = await res.blob();
      const objUrl = URL.createObjectURL(blob);
      const a = el('a', { href: objUrl, download: file?.filename ?? ex.file?.filename ?? 'exercise' });
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(objUrl), 2000);
    } catch (err) {
      toastError(err);
    }
  }

  async function removeAttachment(ex, file) {
    if (!file.id) {
      toast('بارگذاری این فایل کامل نشده است — پس از اتمام بارگذاری کارت، فایل قابل حذف است', 'warning');
      return;
    }
    const ok = await confirmModal({
      title: 'حذف فایل',
      message: `فایل «${file.filename}» از کارت «${ex.title}» حذف شود؟`,
      confirmLabel: 'حذف فایل',
      danger: true
    });
    if (!ok) return;
    try {
      const res = await api.del(`/api/exercises/${ex.id}/files/${file.id}`);
      toast('فایل حذف شد', 'success');
      ctl.patch(res.data);
    } catch (err) {
      toastError(err);
    }
  }

  function openPreviewModal(ex, files, startIdx = 0) {
    let idx = Math.min(Math.max(startIdx, 0), files.length - 1);
    let currentUrl = null;
    let seq = 0;

    const status = el('div', { class: 'exb-preview__status' });
    const pdfBar = el('div', { class: 'exb-preview__pdfbar' });
    const stage = el('div', { class: 'exb-preview__stage' });

    function dropCurrent() {
      if (currentUrl) {
        URL.revokeObjectURL(currentUrl);
        currentUrl = null;
      }
    }

    function resolvedMime(f, blob) {
      const declared = String(f.mime ?? '').toLowerCase();
      const actual = String(blob.type ?? '').toLowerCase();
      let mime = declared && declared !== 'application/octet-stream' ? declared : actual;
      if (!mime || mime === 'application/octet-stream') {
        const ext = String(f.filename ?? '').split('.').pop()?.toLowerCase() ?? '';
        const guessed = EXT_MIME_FALLBACK[ext] ?? '';
        if (guessed) mime = guessed;
      }
      return mime;
    }

    async function show() {
      const my = ++seq;
      dropCurrent();
      const f = files[idx];
      stage.replaceChildren(el('span', { class: 'exb-preview__status' }, 'در حال دریافت پیش‌نمایش…'));
      pdfBar.replaceChildren();
      status.textContent = `${f.filename} — ${fa(idx + 1)} از ${fa(files.length)}`;
      try {
        const url = f.id
          ? `/api/exercises/${ex.id}/files/${f.id}`
          : `/api/exercises/${ex.id}/file`;
        const res = await fetch(url);
        if (!res.ok) throw new Error(`دریافت فایل ناموفق بود (کد ${fa(res.status)})`);
        const blob = await res.blob();
        if (my !== seq) return;
        const objUrl = URL.createObjectURL(blob);
        const mime = resolvedMime(f, blob);
        if (mime === 'application/pdf') {
          currentUrl = objUrl;
          stage.replaceChildren(el('iframe', { class: 'exb-preview__frame', src: objUrl, title: f.filename }));
          pdfBar.replaceChildren(
            el('span', { class: 'cell-sub' }, 'PDF نمایش داده نمی‌شود؟'),
            el('button', {
              class: 'btn btn--ghost btn--sm',
              onclick: () => window.open(objUrl, '_blank', 'noopener')
            }, icon('download', 14), 'باز کردن در تب جدید')
          );
        } else if (mime.startsWith('image/')) {
          currentUrl = objUrl;
          stage.replaceChildren(el('img', { class: 'exb-preview__img', src: objUrl, alt: f.filename }));
        } else {
          URL.revokeObjectURL(objUrl);
          stage.replaceChildren(el('span', { class: 'exb-preview__status' }, 'پیش‌نمایش این نوع فایل ممکن نیست — از دکمهٔ دانلود استفاده کنید'));
        }
      } catch (err) {
        if (my !== seq) return;
        stage.replaceChildren(el('span', { class: 'exb-preview__status' }, 'دریافت پیش‌نمایش ناموفق بود — اتصال را بررسی و دوباره تلاش کنید'));
        status.textContent = '';
        toastError(err);
      }
    }

    const prevBtn = files.length > 1
      ? el('button', { class: 'btn btn--ghost btn--sm', onclick: () => { idx = (idx - 1 + files.length) % files.length; show(); } }, icon('chevR', 14), 'قبلی')
      : null;
    const nextBtn = files.length > 1
      ? el('button', { class: 'btn btn--ghost btn--sm', onclick: () => { idx = (idx + 1) % files.length; show(); } }, 'بعدی', icon('chevL', 14))
      : null;

    const onKeyNav = (e) => {
      if (!files.length || files.length < 2) return;
      if (e.key === 'ArrowLeft') { idx = (idx + 1) % files.length; show(); }
      else if (e.key === 'ArrowRight') { idx = (idx - 1 + files.length) % files.length; show(); }
    };
    if (files.length > 1) document.addEventListener('keydown', onKeyNav);

    openModal({
      title: `پیش‌نمایش «${ex.title}»`,
      wide: true,
      body: el(
        'div',
        { class: 'exb-preview' },
        status,
        pdfBar,
        stage,
        files.length > 1 ? el('div', { class: 'exb-preview__nav' }, prevBtn, nextBtn) : null
      ),
      actions: [
        () => el('button', { class: 'btn btn--ghost', onclick: () => downloadFile(ex, files[idx]) }, icon('download', 15), 'دانلود'),
        () => el('button', {
          class: 'btn btn--ghost',
          title: 'باز کردن فایل فعلی در تب جدید',
          onclick: () => { if (currentUrl) window.open(currentUrl, '_blank', 'noopener'); else toast('فایل هنوز دریافت نشده — چند لحظه بعد دوباره «تب جدید» را بزنید', 'warning'); }
        }, icon('link', 15), 'تب جدید'),
        (close) => el('button', { class: 'btn btn--primary', onclick: close }, 'بستن')
      ],
      onClose: () => {
        seq += 1;
        document.removeEventListener('keydown', onKeyNav);
        dropCurrent();
      }
    });
    show();
  }

  async function openCreateModal() {
    if (!TAX_TREE.length) await loadMeta();
    const picked = [];
    const tagSel = new Set();
    const focusSel = new Set();

    const title = el('input', { class: 'input', maxlength: 150, placeholder: 'مثلاً: تمرین حروف نقطه‌دار — پایهٔ دوم', 'aria-label': 'عنوان تمرین' });
    const desc = el('textarea', { class: 'textarea', rows: 3, maxlength: 2000, placeholder: 'راهنمای اجرا برای خانواده (اختیاری — در پیام بات هم می‌آید)', 'aria-label': 'توضیح برای خانواده' });
    const audienceSel = new Set();
    const duration = el('input', { class: 'input', type: 'number', min: '1', max: '600', placeholder: 'مثلاً ۱۵ — اختیاری', 'aria-label': 'مدت تقریبی اجرا (دقیقه)' });
    const method = el('textarea', { class: 'textarea', rows: 5, maxlength: 4000, placeholder: 'مراحل اجرا را به ترتیب و با جمله‌های عملی بنویس.', 'aria-label': 'روش اجرا' });
    const materials = el('input', { class: 'input', maxlength: 500, placeholder: 'مثلاً: کارت واژه، دفتر، مداد رنگی — اختیاری', 'aria-label': 'وسایل مورد نیاز' });
    const easier = el('textarea', { class: 'textarea', rows: 2, maxlength: 1000, placeholder: 'فقط تغییرات قابل اجرای واقعی را ثبت کن.', 'aria-label': 'ساده‌تر کردن تمرین' });
    const harder = el('textarea', { class: 'textarea', rows: 2, maxlength: 1000, placeholder: 'فقط تغییرات قابل اجرای واقعی را ثبت کن.', 'aria-label': 'دشوارتر کردن تمرین' });
    const execNote = el('textarea', { class: 'textarea', rows: 2, maxlength: 1000, placeholder: 'اختیاری', 'aria-label': 'نکتهٔ اجرایی' });
    const audienceChips = el('div', { class: 'exb-fmtchips', role: 'group', 'aria-label': 'مخاطب تمرین' },
      ...Object.entries(AUDIENCE_LABELS).map(([k, label]) =>
        el('button', {
          type: 'button',
          class: 'exb-fmtchip',
          'aria-pressed': 'false',
          onclick: (e) => {
            const btn = e.currentTarget;
            const on = audienceSel.has(k);
            if (on) audienceSel.delete(k); else audienceSel.add(k);
            btn.classList.toggle('is-active', !on);
            btn.setAttribute('aria-pressed', String(!on));
          }
        }, label)
      )
    );
    const link = el('input', { class: 'input', dir: 'ltr', maxlength: 500, placeholder: 'https://example.com/game — لینک بازی/تمرین آنلاین (اختیاری)', 'aria-label': 'لینک بازی یا تمرین آنلاین' });
    let fmtValue = 'worksheet';
    const fmtChips = el(
      'div',
      { class: 'exb-fmtchips', role: 'radiogroup', 'aria-label': 'نوع کارت' },
      ...Object.entries(FORMAT_LABELS).map(([k, label]) =>
        el(
          'button',
          {
            type: 'button',
            class: `exb-fmtchip${k === fmtValue ? ' is-active' : ''}`,
            role: 'radio',
            'aria-checked': String(k === fmtValue),
            title: 'در طرح درمان به کارتِ «' + label + '» تبدیل می‌شود',
            onclick: (e) => {
              fmtValue = k;
              e.currentTarget.parentElement.querySelectorAll('.exb-fmtchip').forEach((c) => {
                c.classList.remove('is-active');
                c.setAttribute('aria-checked', 'false');
              });
              e.currentTarget.classList.add('is-active');
              e.currentTarget.setAttribute('aria-checked', 'true');
            }
          },
          icon(FORMAT_ICONS[k] ?? 'file', 15),
          label
        )
      )
    );
    const visSel = el(
      'select',
      { class: 'select', 'aria-label': 'دید کارت' },
      el('option', { value: 'public', selected: 'selected' }, 'عمومی — همهٔ همکاران'),
      el('option', { value: 'private' }, 'خصوصی — فقط من و مدیر')
    );
    const myStaffId = session.user?.staffId ?? '';
    const activeStaff = staffList.filter((s) => s.active === undefined || s.active === 1 || s.active === true);
    const ownerSel = activeStaff.length > 0
      ? el(
          'select',
          { class: 'select' },
          ...activeStaff.map((s) => el('option', { value: s.id, selected: s.id === myStaffId ? 'selected' : undefined }, s.fullName))
        )
      : el('select', { class: 'select' }, el('option', { value: myStaffId, selected: 'selected' }, session.user?.displayName ?? '—'));
    const coSel = el(
      'select',
      { class: 'select' },
      el('option', { value: '' }, '— بدون هم‌ساز (امتیاز کامل)'),
      ...activeStaff
        .filter((s) => s.id && s.id !== myStaffId)
        .map((s) => el('option', { value: s.id }, s.fullName))
    );
    const freeTagPicker = buildFreeTagPicker(tags, tagSel);
    const taxonomyPicker = buildTaxonomyPicker({ tree: TAX_TREE, focusSel, tagSel });

    let chips = null;
    const dropzoneWrap = buildDropzone((list) => {
      for (const file of list) {
        try {
          validateLocalFile(file);
        } catch (err) {
          toastError(err);
          continue;
        }
        if (picked.length >= LIMITS.maxFilesPerUpload) {
          toast(`حداکثر ${fa(LIMITS.maxFilesPerUpload)} فایل در هر بار بارگذاری`, 'warning');
          break;
        }
        picked.push(file);
      }
      if (picked.length > 0 && !title.value.trim()) {
        title.value = (picked[0].name || '').replace(/\.[^.]+$/, '');
      }
      chips.refresh();
    });
    chips = buildPickedChips(picked);
    dropzoneWrap.append(chips);
    const progressLine = el('div', { class: 'exb-progress', style: { display: 'none' } });
    dropzoneWrap.append(progressLine);

    const bodyEl = el(
      'div',
      { class: 'exb-form' },
      formSection(1, 'هویت کارت', 'عنوان و نوع کارت — هر کارت در طرح درمان به یک کارت جلسه تبدیل می‌شود', [
        el('div', { class: 'field span-2' }, el('label', { class: 'field__label' }, 'عنوان کارت', el('span', { class: 'req' }, ' *')), title,
          el('div', { class: 'cell-sub', style: { marginTop: 'var(--sp-1)' } }, 'عنوان تمرین را کوتاه و مشخص بنویس — اگر خالی بماند، از نام اولین فایل پر می‌شود')),
        el('div', { class: 'field span-2' }, el('label', { class: 'field__label' }, 'نوع کارت (در طرح درمان)'), fmtChips),
        el('div', { class: 'field' }, el('label', { class: 'field__label' }, 'سازندهٔ کارت — امتیاز به نام او'), ownerSel,
          el('div', { class: 'cell-sub', style: { marginTop: 'var(--sp-1)' } }, 'روی دستگاه مشترک، نام واقعی سازنده را انتخاب کنید')),
        el('div', { class: 'field' }, el('label', { class: 'field__label' }, 'هم‌ساز کارت (سازندهٔ دوم)'), coSel,
          el('div', { class: 'cell-sub', style: { marginTop: 'var(--sp-1)' } }, 'اختیاری — با انتخاب همکار، امتیاز تولید محتوا بین دو نفر نصف می‌شود')),
        el('div', { class: 'field' }, el('label', { class: 'field__label' }, 'دید'), visSel,
          el('div', { class: 'cell-sub', style: { marginTop: 'var(--sp-1)' } }, 'خصوصی: در بانک تمرین‌ها و انتخابگر فقط شما و مدیر می‌بینید؛ بات/خانواده هرگز'))
      ]),
      formSection(2, 'طبقه‌بندی کارت — درخت واحد', 'هم‌زمان در چهار ستون: پردازش اطلاعات، کارکردهای اجرایی، اختلال‌ها و پایه تحصیلی — انتخاب خانواده یعنی همهٔ برچسب‌های عضو؛ کارتِ طبقه‌بندی‌شده در طرح درمان و پیکر هدفمند پیدا می‌شود', [
        el('div', { class: 'field span-2' }, taxonomyPicker.el),
        el('div', { class: 'field span-2 exb-taxfree' }, el('div', { class: 'field__label' }, 'برچسب دلخواه — جستجوی سریع (عضو درخت نیست)'), freeTagPicker)
      ]),
      formSection(3, 'محتوای تمرین', 'فایل، لینک آنلاین، مخاطب و شناسنامهٔ اجرا — بخش‌های اختیاری در شناسنامه فقط اگر محتوا داشته باشند نمایش داده می‌شوند', [
        el('div', { class: 'field span-2' }, el('label', { class: 'field__label' }, 'فایل‌های تمرین (اختیاری — تصویر/PDF/سند، حداکثر ۱۰ فایل)'), dropzoneWrap),
        el('div', { class: 'field span-2' }, el('label', { class: 'field__label' }, 'لینک بازی/تمرین آنلاین (اختیاری)'), link,
          el('div', { class: 'cell-sub', style: { marginTop: 'var(--sp-1)' } }, 'روی کارت‌های بازی — در پیام بلهٔ خانواده و پروفایل با دکمهٔ بازی باز می‌شود')),
        el('div', { class: 'field' }, el('label', { class: 'field__label' }, 'توضیح برای خانواده (اختیاری)'), desc),
        el('div', { class: 'field span-2' }, el('label', { class: 'field__label' }, 'مخاطب تمرین (اختیاری)'), audienceChips,
          el('div', { class: 'cell-sub', style: { marginTop: 'var(--sp-1)' } }, 'مخاطب را فقط در صورت تناسب واقعی انتخاب کن — بدون مقدار، فیلتر مخاطب نمایش داده نمی‌شود')),
        el('div', { class: 'field' }, el('label', { class: 'field__label' }, 'مدت تقریبی اجرا (دقیقه — اختیاری)'), duration),
        el('div', { class: 'field' }, el('label', { class: 'field__label' }, 'وسایل مورد نیاز (اختیاری)'), materials),
        el('div', { class: 'field span-2' }, el('label', { class: 'field__label' }, 'روش اجرا (اختیاری)'), method),
        el('div', { class: 'field' }, el('label', { class: 'field__label' }, 'ساده‌تر کردن تمرین (اختیاری)'), easier),
        el('div', { class: 'field' }, el('label', { class: 'field__label' }, 'دشوارتر کردن تمرین (اختیاری)'), harder),
        el('div', { class: 'field span-2' }, el('label', { class: 'field__label' }, 'نکتهٔ اجرایی (اختیاری)'), execNote)
      ])
    );

    const saveBtn = el('button', { class: 'btn btn--primary', type: 'button', onclick: onSave }, 'افزودن کارت');
    async function onSave() {
      if (saveBtn.disabled) return;
      if (title.value.trim().length < 2) {
        toast('عنوان کارت حداقل ۲ نویسه است', 'warning');
        title.focus();
        return;
      }
      saveBtn.disabled = true;
      try {
        const created = await api.post('/api/exercises', {
          title: title.value.trim(),
          description: desc.value.trim() || null,
          format: fmtValue,
          external_url: link.value.trim() || null,
          tag_ids: [...tagSel],
          focus: [...focusSel],
          audience: [...audienceSel],
          duration_minutes: duration.value ? Number(duration.value) : null,
          method: method.value.trim() || null,
          materials: materials.value.trim() || null,
          easier: easier.value.trim() || null,
          harder: harder.value.trim() || null,
          execution_note: execNote.value.trim() || null,
          co_created_by: coSel.value || null,
          published: true,
          visibility: visSel.value,
          owner_staff_id: ownerSel.value || null
        });
        const newId = created?.data?.id;
        let uploadFailed = false;
        if (picked.length > 0 && newId) {
          try {
            progressLine.style.display = '';
            await uploadFiles(newId, picked, (i, tot, name, pct) => {
              progressLine.textContent = `در حال بارگذاری ${fa(i)} از ${fa(tot)} — ${name} (${fa(pct)}٪)`;
            });
          } catch (err) {
            uploadFailed = true;
            toastError(new Error(`کارت ثبت شد اما بارگذاری فایل‌ها ناموفق بود — از دکمهٔ «فایل‌ها» دوباره تلاش کنید (${err.message})`));
          }
        }
        if (!uploadFailed) toast('کارت آماده ساخته شد', 'success');
        close();
        state.page = 1;
        syncCounts();
        ctl.quietSync();
      } catch (err) {
        toastError(err);
      } finally {
        saveBtn.disabled = false;
      }
    }

    openModal({
      title: 'کارت آمادهٔ جدید',
      body: bodyEl,
      wide: true,
      actions: [
        (close) => el('button', { class: 'btn btn--ghost', onclick: close }, 'انصراف'),
        () => saveBtn
      ]
    });
  }

  async function openEditModal(ex) {
    if (!TAX_TREE.length) await loadMeta();
    const tagSel = new Set(ex.tags.map((t) => t.id));
    const title = el('input', { class: 'input', maxlength: 150, value: ex.title });
    const desc = el('textarea', { class: 'textarea', rows: 3, maxlength: 2000 }, ex.description ?? '');
    const link = el('input', { class: 'input', dir: 'ltr', maxlength: 500, placeholder: 'https://example.com/game — اختیاری', value: ex.externalUrl ?? '' });
    const audienceSel = new Set(Array.isArray(ex.audience) ? ex.audience : []);
    const duration = el('input', { class: 'input', type: 'number', min: '1', max: '600', placeholder: 'مثلاً ۱۵ — اختیاری', value: ex.durationMinutes ?? '' });
    const method = el('textarea', { class: 'textarea', rows: 5, maxlength: 4000, placeholder: 'مراحل اجرا را به ترتیب و با جمله‌های عملی بنویس.' }, ex.method ?? '');
    const materials = el('input', { class: 'input', maxlength: 500, placeholder: 'مثلاً: کارت واژه، دفتر، مداد رنگی — اختیاری', value: ex.materials ?? '' });
    const easier = el('textarea', { class: 'textarea', rows: 2, maxlength: 1000, placeholder: 'فقط تغییرات قابل اجرای واقعی را ثبت کن.' }, ex.easier ?? '');
    const harder = el('textarea', { class: 'textarea', rows: 2, maxlength: 1000, placeholder: 'فقط تغییرات قابل اجرای واقعی را ثبت کن.' }, ex.harder ?? '');
    const execNote = el('textarea', { class: 'textarea', rows: 2, maxlength: 1000, placeholder: 'اختیاری' }, ex.executionNote ?? '');
    const audienceChips = el('div', { class: 'exb-fmtchips', role: 'group', 'aria-label': 'مخاطب تمرین' },
      ...Object.entries(AUDIENCE_LABELS).map(([k, label]) =>
        el('button', {
          type: 'button',
          class: `exb-fmtchip${audienceSel.has(k) ? ' is-active' : ''}`,
          'aria-pressed': String(audienceSel.has(k)),
          onclick: (e) => {
            const btn = e.currentTarget;
            const on = audienceSel.has(k);
            if (on) audienceSel.delete(k); else audienceSel.add(k);
            btn.classList.toggle('is-active', !on);
            btn.setAttribute('aria-pressed', String(!on));
          }
        }, label)
      )
    );
    const fmt = el(
      'select',
      { class: 'select' },
      ...Object.entries(FORMAT_LABELS).map(([value, label]) =>
        el('option', { value, selected: ex.format === value }, label)
      )
    );
    const pub = el(
      'select',
      { class: 'select' },
      el('option', { value: '1', selected: ex.published ? 'selected' : undefined }, 'منتشرشده — در بات دیده می‌شود'),
      el('option', { value: '0', selected: !ex.published ? 'selected' : undefined }, 'پیش‌نویس — فقط پنل')
    );
    const canOwn = ex.createdBy === session.user?.staffId || session.user?.role === 'manager';
    const visSel = el(
      'select',
      { class: 'select', 'aria-label': 'دید کارت' },
      el('option', { value: 'public', selected: ex.visibility !== 'private' ? 'selected' : undefined }, 'عمومی — همهٔ همکاران'),
      el('option', { value: 'private', selected: ex.visibility === 'private' ? 'selected' : undefined }, 'خصوصی — فقط من و مدیر')
    );
    const activeStaff = staffList.filter(
      (s) => s.active === undefined || s.active === 1 || s.active === true
    );
    const coOptions = activeStaff.filter((s) => s.id && s.id !== ex.createdBy);
    if (ex.coCreatedBy && !coOptions.some((s) => s.id === ex.coCreatedBy)) {
      const known = staffList.find((s) => s.id === ex.coCreatedBy);
      coOptions.unshift({ id: ex.coCreatedBy, fullName: known?.fullName ?? ex.coCreatedBy });
    }
    const coSel = el(
      'select',
      { class: 'select' },
      el('option', { value: '', selected: !ex.coCreatedBy }, '— بدون هم‌ساز (امتیاز کامل)'),
      ...coOptions.map((s) => el('option', { value: s.id, selected: s.id === ex.coCreatedBy }, s.fullName))
    );
    const isManager = session.user?.role === 'manager';
    const currentOwnerName = staffList.find((s) => s.id === ex.createdBy)?.fullName ?? 'نامشخص';
    const creatorChip = el(
      'span',
      { class: `staff-chip exb-owner ${hueClass(ex.createdBy)}`, title: `سازندهٔ فعلی: ${currentOwnerName}` },
      hueDot(ex.createdBy, 9),
      `سازندهٔ فعلی: ${currentOwnerName}`
    );
    let closeEdit = null;
    let reassignToggle = null;
    let reassignPanel = null;
    if (isManager) {
      const targets = staffList.filter(
        (s) => s.id !== ex.createdBy && (s.active === undefined || s.active === 1 || s.active === true)
      );
      const reSel = el(
        'select',
        { class: 'select' },
        ...targets.map((s) => el('option', { value: s.id }, s.fullName))
      );
      const reReason = el('input', {
        class: 'input',
        maxlength: 200,
        placeholder: 'دلیل انتقال (اختیاری — در تاریخ حسابرسی ثبت می‌شود)'
      });
      const reConfirm = el('button', { class: 'btn btn--primary btn--sm', type: 'button' }, 'ثبت انتقال مالکیت');
      reConfirm.addEventListener('click', async () => {
        if (!reSel.value) {
          toast('اول همکار مقصد را انتخاب کنید', 'warning');
          reSel.focus();
          return;
        }
        reConfirm.disabled = true;
        try {
          const res = await api.post(`/api/exercises/${ex.id}/reassign`, {
            staffId: reSel.value,
            reason: reReason.value.trim() || undefined
          });
          if (res?.unchanged === true) {
            toast('سازندهٔ تمرین از قبل همین شخص است', 'info');
            reassignPanel.hidden = true;
            return;
          }
          toast(`مالکیت کارت به ${staffNames.get(reSel.value) ?? reSel.value} منتقل شد`, 'success');
          closeEdit?.();
          ctl.patch(res.data);
        } catch (err) {
          toastError(err);
        } finally {
          reConfirm.disabled = false;
        }
      });
      reassignToggle = el(
        'button',
        {
          class: 'btn btn--ghost btn--sm',
          type: 'button',
          'aria-expanded': 'false',
          onclick: () => {
            const willOpen = reassignPanel.hidden;
            reassignPanel.hidden = !willOpen;
            reassignToggle.setAttribute('aria-expanded', String(willOpen));
            if (willOpen && reSel.value === '') reSel.focus();
          }
        },
        icon('users', 14),
        'انتقال مالکیت به همکار…'
      );
      reassignPanel = el(
        'div',
        { class: 'exb-reassign', hidden: true },
        targets.length > 0
          ? [
              el(
                'div',
                { class: 'exb-reassign__row' },
                el('div', { class: 'field' }, el('label', { class: 'field__label' }, 'همکار مقصد'), reSel),
                el('div', { class: 'field' }, el('label', { class: 'field__label' }, 'دلیل (اختیاری)'), reReason)
              ),
              el(
                'div',
                { class: 'exb-reassign__act' },
                reConfirm,
                el('span', { class: 'cell-sub' }, 'امتیاز تولید محتوا از این پس به نام همکار مقصد ثبت می‌شود')
              )
            ]
          : [el('span', { class: 'cell-sub' }, 'همکار فعالی برای انتقال مالکیت وجود ندارد')]
      );
    }
    const freeTagPicker = buildFreeTagPicker(tags, tagSel);
    const focusSel = new Set(Array.isArray(ex.focus) ? ex.focus : []);
    const taxonomyPicker = buildTaxonomyPicker({ tree: TAX_TREE, focusSel, tagSel });

    const bodyEl = el(
      'div',
      { class: 'exb-form' },
      formSection(1, 'هویت کارت', 'عنوان، نوع کارت و وضعیت انتشار', [
        el('div', { class: 'field' }, el('label', { class: 'field__label' }, 'عنوان کارت', el('span', { class: 'req' }, ' *')), title),
        el('div', { class: 'field' }, el('label', { class: 'field__label' }, 'نوع کارت (در طرح درمان)'), fmt),
        el('div', { class: 'field' }, el('label', { class: 'field__label' }, 'انتشار'), pub),
        canOwn ? el('div', { class: 'field' }, el('label', { class: 'field__label' }, 'دید'), visSel) : null,
        el('div', { class: 'field' }, el('label', { class: 'field__label' }, 'هم‌ساز کارت (سازندهٔ دوم)'), coSel,
          el('div', { class: 'cell-sub', style: { marginTop: 'var(--sp-1)' } },
            'اختیاری — با انتخاب همکار، امتیاز تولید محتوا بین سازندهٔ اصلی و او نصف می‌شود')),
        el('div', { class: 'field span-2' },
          el('label', { class: 'field__label' }, 'سازندهٔ کارت'),
          el('div', { class: 'exb-ownerfield__row' }, creatorChip, reassignToggle),
          reassignPanel,
          el('div', { class: 'cell-sub', style: { marginTop: 'var(--sp-1)' } },
            `امتیاز تولید محتوا به نام ${currentOwnerName} ثبت می‌شود — ویرایش عادی مالکیت را تغییر نمی‌دهد`))
      ]),
      formSection(2, 'طبقه‌بندی کارت — درخت واحد', 'هم‌زمان در چهار ستون: پردازش اطلاعات، کارکردهای اجرایی، اختلال‌ها و پایه تحصیلی — انتخاب خانواده یعنی همهٔ برچسب‌های عضو', [
        el('div', { class: 'field span-2' }, taxonomyPicker.el),
        el('div', { class: 'field span-2 exb-taxfree' }, el('div', { class: 'field__label' }, 'برچسب دلخواه — جستجوی سریع (عضو درخت نیست)'), freeTagPicker)
      ]),
      formSection(3, 'محتوای تمرین', 'لینک آنلاین، مخاطب و شناسنامهٔ اجرا — بخش‌های اختیاری در شناسنامه فقط اگر محتوا داشته باشند نمایش داده می‌شوند', [
        el('div', { class: 'field span-2' }, el('label', { class: 'field__label' }, 'لینک بازی/تمرین آنلاین (اختیاری)'), link,
          el('div', { class: 'cell-sub', style: { marginTop: 'var(--sp-1)' } }, 'لینک بازی روی سرویس بیرونی — در پیام بلهٔ خانواده و پروفایل با دکمهٔ بازی باز می‌شود — برای خالی‌کردن، خالی بگذارید')),
        el('div', { class: 'field' }, el('label', { class: 'field__label' }, 'توضیح برای خانواده'), desc),
        el('div', { class: 'field span-2' }, el('label', { class: 'field__label' }, 'مخاطب تمرین (اختیاری)'), audienceChips),
        el('div', { class: 'field' }, el('label', { class: 'field__label' }, 'مدت تقریبی اجرا (دقیقه — اختیاری)'), duration),
        el('div', { class: 'field' }, el('label', { class: 'field__label' }, 'وسایل مورد نیاز (اختیاری)'), materials),
        el('div', { class: 'field span-2' }, el('label', { class: 'field__label' }, 'روش اجرا (اختیاری)'), method),
        el('div', { class: 'field' }, el('label', { class: 'field__label' }, 'ساده‌تر کردن تمرین (اختیاری)'), easier),
        el('div', { class: 'field' }, el('label', { class: 'field__label' }, 'دشوارتر کردن تمرین (اختیاری)'), harder),
        el('div', { class: 'field span-2' }, el('label', { class: 'field__label' }, 'نکتهٔ اجرایی (اختیاری)'), execNote)
      ])
    );

    openModal({
      title: 'ویرایش کارت آماده',
      body: (close) => { closeEdit = close; return bodyEl; },
      wide: true,
      actions: [
        (close) => el('button', { class: 'btn btn--ghost', onclick: close }, 'انصراف'),
        (close) =>
          el(
            'button',
            {
              class: 'btn btn--primary',
              onclick: async (e) => {
                const saveBtn = e.currentTarget;
                if (title.value.trim().length < 2) {
                  toast('عنوان کارت حداقل ۲ نویسه است', 'warning');
                  title.focus();
                  return;
                }
                if (saveBtn.disabled) return;
                saveBtn.disabled = true;
                try {
                  const patch = {
                    title: title.value.trim(),
                    description: desc.value.trim() || null,
                    format: fmt.value,
                    external_url: link.value.trim() || null,
                    published: pub.value === '1',
                    tag_ids: [...tagSel],
                    focus: [...focusSel],
                    audience: [...audienceSel],
                    duration_minutes: duration.value ? Number(duration.value) : null,
                    method: method.value.trim() || null,
                    materials: materials.value.trim() || null,
                    easier: easier.value.trim() || null,
                    harder: harder.value.trim() || null,
                    execution_note: execNote.value.trim() || null,
                    co_created_by: coSel.value || null
                  };
                  if (canOwn) {
                    patch.visibility = visSel.value;
                  }
                  const res = await api.patch(`/api/exercises/${ex.id}`, patch);
                  toast('کارت به‌روزرسانی شد', 'success');
                  close();
                  ctl.patch(res.data);
                  syncCounts();
                } catch (err) {
                  toastError(err);
                } finally {
                  saveBtn.disabled = false;
                }
              }
            },
            'ذخیره'
          )
      ]
    });
  }

  function openFilesModal(ex) {
    const picked = [];
    const currentFiles = Array.isArray(ex.files) && ex.files.length > 0
      ? [...ex.files]
      : ex.file
        ? [{ id: '', filename: ex.file.filename, mime: ex.file.mime, size: ex.file.size }]
        : [];
    let chips = null;
    let listWrap = null;

    function drawList() {
      listWrap.replaceChildren(
        currentFiles.length === 0
          ? el('span', { class: 'exb-file' }, 'هنوز فایلی ندارد')
          : el(
              'div',
              { class: 'exb-files' },
              currentFiles.map((f) =>
                el(
                  'span',
                  { class: 'exb-file-chip' },
                  icon('file', 13),
                  el('span', { class: 'exb-file-chip__name', title: f.filename }, f.filename),
                  el('span', { class: 'exb-file-chip__size' }, sizeLabelEn(f.size)),
                  previewable(f)
                    ? el('button', { class: 'exb-file-chip__btn', type: 'button', title: 'پیش‌نمایش', 'aria-label': `پیش‌نمایش ${f.name ?? 'فایل'}`, onclick: () => openPreviewModal(ex, [f]) }, icon('eye', 12))
                    : null,
                  el('button', { class: 'exb-file-chip__btn', type: 'button', title: 'دانلود', 'aria-label': `دانلود ${f.name ?? 'فایل'}`, onclick: () => downloadFile(ex, f) }, icon('download', 12)),
                  f.id
                    ? el('button', {
                        class: 'exb-file-chip__btn exb-file-chip__btn--danger',
                        title: 'حذف فایل',
                        onclick: (e) => lockBtn(e.currentTarget, async () => {
                          const ok = await confirmModal({
                            title: 'حذف فایل',
                            message: `فایل «${f.filename}» حذف شود؟`,
                            confirmLabel: 'حذف فایل',
                            danger: true
                          });
                          if (!ok) return;
                          try {
                            const res = await api.del(`/api/exercises/${ex.id}/files/${f.id}`);
                            currentFiles.splice(currentFiles.indexOf(f), 1);
                            drawList();
                            toast('فایل حذف شد', 'success');
                            ctl.patch(res.data);
                          } catch (err) {
                            toastError(err);
                          }
                        })
                      }, icon('trash', 12))
                    : null
                )
              )
            )
      );
    }

    const dropzoneWrap = buildDropzone((list) => {
      for (const file of list) {
        try {
          validateLocalFile(file);
        } catch (err) {
          toastError(err);
          continue;
        }
        if (picked.length >= LIMITS.maxFilesPerUpload) {
          toast(`حداکثر ${fa(LIMITS.maxFilesPerUpload)} فایل در هر بار بارگذاری`, 'warning');
          break;
        }
        picked.push(file);
      }
      chips.refresh();
    });
    chips = buildPickedChips(picked);
    dropzoneWrap.append(chips);
    const progressLine = el('div', { class: 'exb-progress', style: { display: 'none' } });
    dropzoneWrap.append(progressLine);
    listWrap = el('div', {});
    drawList();

    openModal({
      title: `فایل‌های «${ex.title}»`,
      body: el(
        'div',
        { class: 'form-grid' },
        el('div', { class: 'field span-2' }, el('label', { class: 'field__label' }, 'فایل‌های فعلی'), listWrap),
        el('div', { class: 'field span-2' }, el('label', { class: 'field__label' }, 'افزودن فایل (چند فایل همزمان)'), dropzoneWrap)
      ),
      actions: [
        (close) => el('button', { class: 'btn btn--ghost', onclick: close }, 'بستن'),
        (close) =>
          el(
            'button',
            {
              class: 'btn btn--primary',
              onclick: (e) => lockBtn(e.currentTarget, async () => {
                if (picked.length === 0) {
                  toast('اول فایل انتخاب کنید', 'warning');
                  return;
                }
                try {
                  progressLine.style.display = '';
                  const rec = await uploadFiles(ex.id, picked, (i, tot, name, pct) => {
                    progressLine.textContent = `در حال بارگذاری ${fa(i)} از ${fa(tot)} — ${name} (${fa(pct)}٪)`;
                  });
                  toast('فایل‌ها اضافه شد', 'success');
                  close();
                  if (rec) ctl.patch(rec);
                  else ctl.quietSync();
                } catch (err) {
                  toastError(err);
                }
              })
            },
            'بارگذاری فایل‌ها'
          )
      ]
    });
  }

  async function removeExercise(ex) {
    const ok = await confirmModal({
      title: 'حذف کارت آماده',
      message: `«${ex.title}» از بانک تمرین‌ها حذف شود؟ حذف نرم است — کارت‌های درج‌شده در طرح‌ها و تکلیف‌های ارسال‌شده سر جایشان می‌مانند.`,
      confirmLabel: 'حذف',
      danger: true
    });
    if (!ok) return;
    try {
      await api.del(`/api/exercises/${ex.id}`);
      toast('کارت حذف شد', 'success');
      ctl.remove(ex.id);
      syncCounts();
    } catch (err) {
      toastError(err);
    }
  }

  function drawToolbar() {
    const newBtn = isStaff()
      ? el('button', { class: 'btn btn--primary', onclick: openCreateModal }, icon('plus', 18), 'تمرین جدید')
      : null;
    toolbar.replaceChildren(
      el(
        'div',
        {},
        el('div', { class: 'page-head__title' }, 'بانک تمرین‌ها'),
        el(
          'div',
          { class: 'page-head__desc' },
          'تمرین موردنظرت را بر اساس هدف، پایه، مخاطب و نوع اجرا پیدا کن.'
        )
      ),
      newBtn ?? null
    );
  }

  loadMeta().then(async () => {
    if (!TAX_TREE.length) await loadMeta();
    await loadStaff();
    drawToolbar();
    computeCounts();
    buildNav();
    initialLoad();
  });
}

export async function renderExerciseSheet(container, ctx = null) {
  const id = String(ctx?.params?.id ?? '').trim();
  container.replaceChildren(skeletonState('cards', 2));
  let rec = null;
  let loadErr = null;
  try {
    if (!id) throw new Error('شناسهٔ تمرین در نشانی نیست');
    const [recRes] = await Promise.all([
      api.get(`/api/exercises/${encodeURIComponent(id)}`),
      api.get('/api/exercises/meta')
        .then((m) => { if (m.data?.taxonomyTree) setTaxonomyTree(m.data.taxonomyTree); })
        .catch(() => {})
    ]);
    rec = recRes?.data ?? null;
  } catch (err) {
    loadErr = err;
  }
  if (!rec) {
    container.replaceChildren(
      el(
        'div',
        { class: 'state-block', style: { padding: 'var(--sp-6) var(--sp-4)' } },
        icon('alert', 30),
        el('p', { style: { margin: '10px 0' } }, 'این تمرین در دسترس نیست.'),
        loadErr && loadErr.message ? el('p', { class: 'cell-sub' }, loadErr.message) : null,
        el('a', { class: 'btn btn--ghost btn--sm', href: '#/exercises' }, icon('chevR', 14), 'بازگشت به بانک تمرین‌ها')
      )
    );
    return;
  }

  const gradeTags = gradeTagsOf(rec);
  const audienceLabels = (Array.isArray(rec.audience) ? rec.audience : []).map((k) => AUDIENCE_LABELS[k]).filter(Boolean);
  const whyLabels = whyLabelsOf(rec);
  const files = Array.isArray(rec.files) && rec.files.length > 0
    ? rec.files
    : rec.file
      ? [{ id: '', filename: rec.file.filename, mime: rec.file.mime, size: rec.file.size }]
      : [];
  const back = el('a', { class: 'btn btn--ghost btn--sm', href: '#/exercises' }, icon('chevR', 14), 'بازگشت به بانک تمرین‌ها');
  const head = el(
    'div',
    { class: 'page-head' },
    el(
      'div',
      {},
      back,
      el('div', { class: 'page-head__title', style: { marginTop: 'var(--sp-2)' } }, rec.title),
      el(
        'div',
        { class: 'exb-card__badges', style: { marginTop: 'var(--sp-2)' } },
        formatBadge(rec.format),
        ...gradeTags.map((t) => el('span', { class: 'badge badge--neutral' }, /پایه/.test(t.name) ? t.name : `پایهٔ ${t.name}`)),
        ...audienceLabels.map((label) => el('span', { class: 'badge badge--neutral' }, label)),
        rec.durationMinutes ? el('span', { class: 'badge badge--neutral' }, `مدت تقریبی: ${fa(rec.durationMinutes)} دقیقه`) : null,
        publishedBadge(rec.published)
      )
    )
  );
  const goalRow = whyLabels && whyLabels.length > 0
    ? el(
        'section',
        { class: 'card exb-sheet__section' },
        el('h2', { class: 'exb-sheet__title' }, 'هدف تمرین'),
        el('div', { class: 'exb-card__focus' },
          ...whyLabels.map((it) => el('span', { class: 'badge badge--info exb-focus', title: it.fa }, icon(TAX_ICONS.get(it.key) ?? 'target', 12), it.fa)))
      )
    : null;
  const fitRow = gradeTags.length > 0 || audienceLabels.length > 0
    ? el(
        'section',
        { class: 'card exb-sheet__section' },
        el('h2', { class: 'exb-sheet__title' }, 'مناسب برای'),
        el('p', { class: 'exb-sheet__body' },
          [
            gradeTags.length > 0 ? `پایه‌های ${gradeTags.map((t) => (/پایه/.test(t.name) ? t.name : `پایهٔ ${t.name}`)).join('، ')}` : null,
            audienceLabels.length > 0 ? `مخاطبان: ${audienceLabels.join('، ')}` : null
          ].filter(Boolean).join(' — '))
      )
    : null;
  const bodySections = identitySectionsOf(rec).map((s) =>
    el(
      'section',
      { class: 'card exb-sheet__section' },
      el('h2', { class: 'exb-sheet__title' }, s.title),
      ...(s.key === 'method'
        ? String(s.body).split('\n').map((line) => line.trim()).filter(Boolean).map((line) => el('p', { class: 'exb-sheet__body' }, line))
        : [el('p', { class: 'exb-sheet__body' }, s.body)])
    )
  );
  const filesRow = files.length > 0
    ? el(
        'section',
        { class: 'card exb-sheet__section' },
        el('h2', { class: 'exb-sheet__title' }, 'فایل‌های تمرین'),
        el(
          'div',
          { class: 'exb-card__tags' },
          ...files.map((f) => {
            const url = f.id ? `/api/exercises/${rec.id}/files/${f.id}` : `/api/exercises/${rec.id}/file`;
            return el('a', { class: 'exb-file-chip', href: url, download: f.filename ?? 'exercise' }, icon('download', 13),
              el('span', { class: 'exb-file-chip__name' }, f.filename ?? 'فایل'));
          })
        )
      )
    : null;
  container.replaceChildren(
    el('div', { class: 'exb-sheet' }, head, goalRow, fitRow, ...bodySections, filesRow)
  );
}
