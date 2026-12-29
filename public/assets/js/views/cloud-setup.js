import { api } from '../api.js';
import { el, icon, confirmModal, formModal, toast, lockBtn, card, skeletonState } from '../ui.js';
import { fa, formatJalaliDateTime } from '../format.js';


export const CLOUD_SETUP_STEPS = ['choice', 'existing', 'create', 'done'];

export const CLOUD_SETUP_HEADINGS = {
  choice: 'پیکربندی اولیه اتصال ابری',
  existing: 'اتصال به مرکز ابری موجود',
  create: 'ساخت مرکز ابری با کلید کلادفلر',
  done: 'اتصال ابری ثبت شد'
};

export const CLOUD_SETUP_CHOICES = [
  { key: 'existing', icon: 'link', title: 'اتصال به مرکز ابری موجود', desc: 'مرکز ابری که قبلاً ساخته شده؛ آدرس و رمز اتصال آن را وارد می‌کنید.', button: 'اتصال به مرکز موجود…' },
  { key: 'create', icon: 'upload', title: 'ساخت مرکز ابری با کلید کلادفلر', desc: 'نام دلخواه (فقط انگلیسی) و کلید کلادفلر؛ مرکز ابری و پایگاه‌داده ابری روی حساب خودتان ساخته می‌شود.', button: 'ساخت مرکز ابری تازه…' },
  { key: 'local', icon: 'save', title: 'فقط محلی', desc: 'بدون ابر؛ هر زمان از پنل سلامت می‌توانید اتصال بسازید.', button: 'فقط محلی می‌مانم' }
];

export const CLOUD_SETUP_SKIP_MESSAGE = 'فقط محلی — هر زمان از پنل سلامت می‌توانید اتصال بسازید.';

export const CLOUD_SETUP_SKIP_KEY = 'cs.cloudSetupSkipped';

const SECRET_MASK = '●●●●●●●●';

const WORKER_NAME_RE = /^[a-z][a-z0-9-]{1,61}$/;


export function cloudWorkerNameView(raw) {
  const name = typeof raw === 'string' ? raw.trim() : '';
  if (!name) return { ok: false, code: 'empty', message: 'نام مرکز ابری خالی است — یک نام انگلیسی کوتاه بدهید (مثال: shoba).', preview: null };
  if (name.length < 2) return { ok: false, code: 'short', message: 'نام مرکز ابری کوتاه است — حداقل ۲ نویسه.', preview: null };
  if (name.length > 62) return { ok: false, code: 'long', message: 'نام مرکز ابری بلند است — حداکثر ۶۲ نویسه.', preview: null };
  if (!WORKER_NAME_RE.test(name)) {
    return { ok: false, code: 'invalid', message: 'فقط حروف انگلیسی کوچک، رقم و خط تیره — نام فارسی یا حروف بزرگ پذیرفته نمی‌شود.', preview: null };
  }
  return { ok: true, code: 'ok', message: null, preview: `markaz-${name}` };
}

export function cloudSecretDisplayView(secret, revealed) {
  if (revealed !== true) return SECRET_MASK;
  return typeof secret === 'string' && secret ? secret : SECRET_MASK;
}

function cloudSetupAtView(at) {
  if (typeof at === 'string') {
    const ms = Date.parse(at);
    if (Number.isFinite(ms)) {
      try { return formatJalaliDateTime(at); } catch { return null; }
    }
    return null;
  }
  const n = Number(at);
  if (Number.isFinite(n) && n > 0) {
    try { return formatJalaliDateTime(new Date(n * 1000).toISOString()); } catch { return null; }
  }
  return null;
}

function cloudSetupCountsDetail(ls) {
  const num = (v) => { const n = Number(v); return Number.isFinite(n) && n > 0 ? Math.round(n) : 0; };
  const sum = (m) => (m && typeof m === 'object' ? Object.values(m).reduce((a, b) => a + num(b), 0) : 0);
  const push = sum(ls.pushed);
  const pull = sum(ls.pulled);
  return push > 0 || pull > 0 ? `↑${fa(push)} ↓${fa(pull)}` : null;
}

export function cloudSetupStatusView(status) {
  if (!status || typeof status !== 'object') return { badge: 'badge--neutral', dot: 'dot--neutral', label: 'وضعیت نامشخص', detail: null };
  if (status.configured !== true) return { badge: 'badge--neutral', dot: 'dot--neutral', label: 'اتصال ابری تنظیم نشده', detail: null };
  if (status.schema_match === false) return { badge: 'badge--error', dot: 'dot--error', label: 'نسخه ساختار اطلاعات متفاوت است — به‌روزرسانی لازم است', detail: null };
  if (status.running === true) return { badge: 'badge--warning', dot: 'dot--warning', label: 'هم‌گامی در جریان…', detail: null };
  const ls = status.last_sync && typeof status.last_sync === 'object' ? status.last_sync : null;
  if (!ls) return { badge: 'badge--neutral', dot: 'dot--neutral', label: 'در انتظار اولین هم‌گامی', detail: null };
  if (ls.result === 'synced') {
    const at = cloudSetupAtView(ls.at);
    const counts = cloudSetupCountsDetail(ls);
    const parts = [at ? `آخرین هم‌گامی: ${at}` : null, counts].filter(Boolean);
    return { badge: 'badge--success', dot: 'dot--success', label: 'هم‌گام شد', detail: parts.length > 0 ? parts.join('؛ ') : null };
  }
  if (ls.result === 'error') {
    const err = typeof ls.error === 'string' && ls.error.trim() ? ls.error.trim() : null;
    return { badge: 'badge--error', dot: 'dot--error', label: 'خطای هم‌گامی', detail: err && err.length > 120 ? `${err.slice(0, 120)}…` : err };
  }
  if (ls.result === 'offline') return { badge: 'badge--warning', dot: 'dot--warning', label: 'خارج از خط — تلاش دوباره خودکار', detail: null };
  return { badge: 'badge--neutral', dot: 'dot--neutral', label: 'وضعیت نامشخص', detail: null };
}

export function cloudSetupErrorView(err) {
  const status = Number(err?.status);
  if (Number.isFinite(status) && status > 0) {
    if (status === 501) return 'این کار فقط در نسخه دسکتاپ فعال است — نسخه وب امکان ساخت مرکز ابری ندارد.';
    if (status === 401 || status === 403) return 'دسترسی مجاز نیست — پیکربندی اتصال ابری فقط برای مدیر مرکز فعال است.';
    return typeof err?.message === 'string' && err.message ? err.message : 'خطای نامشخص — دوباره تلاش کنید.';
  }
  const msg = typeof err?.message === 'string' && err.message.trim() ? err.message.trim() : null;
  return msg ?? 'اتصال به موتور محلی برقرار نشد — روشن‌بودن موتور و اینترنت را بررسی و دوباره تلاش کنید.';
}

export function cloudSetupView(state) {
  const s = state && typeof state === 'object' ? state : {};
  const step = CLOUD_SETUP_STEPS.includes(s.step) ? s.step : 'choice';
  const out = {
    step,
    heading: CLOUD_SETUP_HEADINGS[step] ?? 'پیکربندی اتصال ابری',
    choices: CLOUD_SETUP_CHOICES,
    skipHint: CLOUD_SETUP_SKIP_MESSAGE,
    result: s.result && typeof s.result === 'object' && typeof s.result.text === 'string'
      ? { tone: ['ok', 'warn', 'error', 'info'].includes(s.result.tone) ? s.result.tone : 'info', text: s.result.text }
      : null,
    status: null,
    existing: null,
    create: null
  };
  if (step === 'existing') {
    out.existing = {
      urlPlaceholder: 'https://markaz-….workers.dev',
      defaultMinutes: 10,
      minMinutes: 1,
      desktopSecret: s.desktopSecret === true,
      secretHint: s.desktopSecret === true
        ? 'رمز اتصال — یک‌بار در حافظه امن ویندوز ذخیره می‌شود'
        : 'تنظیم رمز اتصال فقط در نسخه دسکتاپ فعال است'
    };
    out.status = cloudSetupStatusView(s.status);
  } else if (step === 'create') {
    const phase = ['form', 'accounts', 'secret'].includes(s.createPhase) ? s.createPhase : 'form';
    const p = s.provisioned && typeof s.provisioned === 'object' ? s.provisioned : null;
    const revealed = phase === 'secret' && s.secretRevealed === true && s.secretMasked !== true;
    out.create = {
      phase,
      webNote: 'مرکز ابری ساخته می‌شود و وب آن هم فعال است — همان نرم‌افزار، در مرورگر، با همین آدرس.',
      accounts: Array.isArray(s.accounts)
        ? s.accounts.filter((a) => a && typeof a === 'object' && a.id != null && typeof a.name === 'string' && a.name)
        : [],
      selectedAccountId: s.selectedAccountId ?? null,
      name: cloudWorkerNameView(s.workerName),
      tokenHint: 'مجوزهای کلید کلادفلر: Workers Scripts:Edit + D1:Edit + Account Settings:Read — کلید فقط برای ساخت به api.cloudflare.com می‌رود و هرگز لاگ نمی‌شود.',
      provisioned: p
        ? {
            workerUrl: typeof p.workerUrl === 'string' ? p.workerUrl : null,
            workerName: typeof p.workerName === 'string' ? p.workerName : null,
            d1Name: typeof p.d1Name === 'string' ? p.d1Name : null,
            steps: Array.isArray(p.steps) ? p.steps.filter((x) => typeof x === 'string' && x) : []
          }
        : null,
      authSecretText: cloudSecretDisplayView(p?.authSecret, revealed),
      nodeSetupTokenText: cloudSecretDisplayView(p?.nodeSetupToken, revealed),
      secretWarning: 'این رمز اتصال دوباره نمایش داده نمی‌شود — همین حالا جایی امن نگه دارید.'
    };
  } else if (step === 'done') {
    out.status = cloudSetupStatusView(s.status);
    const url = typeof s.status?.url === 'string' ? s.status.url : null;
    out.web = {
      enabled: s.status?.configured === true && url !== null && url.startsWith('https://'),
      url
    };
  }
  return out;
}


export function markCloudSetupSkipped() {
  try { globalThis.sessionStorage?.setItem?.(CLOUD_SETUP_SKIP_KEY, '1'); } catch {}
  return CLOUD_SETUP_SKIP_MESSAGE;
}

export function cloudSetupSkippedInSession() {
  try { return globalThis.sessionStorage?.getItem?.(CLOUD_SETUP_SKIP_KEY) === '1'; } catch { return false; }
}


export function cloudSecretChannelAvailable() {
  const tauri = globalThis.__TAURI__;
  return Boolean(tauri && typeof tauri.invoke === 'function');
}

export async function defaultCloudSecretInvoke(command, args) {
  try {
    const tauri = globalThis.__TAURI__;
    const invoke = tauri && typeof tauri.invoke === 'function' ? tauri.invoke : null;
    if (!invoke) return { ok: false, reason: 'no-tauri-channel' };
    return { ok: true, value: await invoke(command, args ?? {}) };
  } catch (err) {
    return { ok: false, reason: err?.message != null ? String(err.message) : String(err ?? 'خطای نامشخص') };
  }
}


function unwrapPacket(res) {
  return res?.data && typeof res.data === 'object' ? res.data : res;
}

export async function saveExistingConnection(deps, input) {
  const body = { url: input.url };
  const minutes = Number(input.minutes);
  if (Number.isFinite(minutes) && minutes >= 1) body.interval_ms = Math.round(minutes * 60_000);
  await deps.api.post('/api/instance-sync/config', body);
  if (input.secretChannel !== false && input.secret) {
    const out = await deps.invoke('cloud_secret_set', { secret: input.secret });
    if (!out || out.ok !== true) {
      throw new Error('پیکربندی اتصال ذخیره شد ولی ذخیره رمز در پوسته میز ناموفق بود — از پنل سلامت «پیکربندی اتصال» را دوباره بگیرید.');
    }
  }
  await deps.api.post('/api/instance-sync/run-now');
  return input.secretChannel === false
    ? 'اتصال ابری ذخیره شد — تنظیم رمز فقط در نسخه دسکتاپ فعال است؛ تا رمز ثبت نشود هم‌گامی برقرار نمی‌شود.'
    : 'اتصال ابری ذخیره شد — اولین هم‌گامی فرمان گرفت.';
}

export async function discoverCloudCandidates(deps, token) {
  const res = await deps.api.post('/api/instance-sync/provision/discover', { token });
  const data = unwrapPacket(res);
  const workers = Array.isArray(data?.workers)
    ? data.workers
        .filter((w) => w && typeof w === 'object' && typeof w.name === 'string' && Array.isArray(w.urls))
        .flatMap((w) => w.urls
          .filter((u) => typeof u === 'string' && u.startsWith('https://'))
          .map((u) => ({ name: w.name, url: u })))
    : [];
  return { ok: data?.ok === true, workers, databases: Array.isArray(data?.databases) ? data.databases : [] };
}

export async function verifyProvisionToken(deps, token) {
  const res = await deps.api.post('/api/instance-sync/provision/verify', { token });
  const data = unwrapPacket(res);
  const accounts = Array.isArray(data?.accounts)
    ? data.accounts.filter((a) => a && typeof a === 'object' && a.id != null && typeof a.name === 'string' && a.name)
    : [];
  return { ok: data?.ok === true, accounts };
}

export async function provisionNewWorker(deps, input) {
  const body = { token: input.token, name: input.name };
  if (input.accountId) body.accountId = input.accountId;
  const res = await deps.api.post('/api/instance-sync/provision', body);
  const data = unwrapPacket(res);
  return {
    ok: data?.ok === true,
    workerUrl: typeof data?.workerUrl === 'string' ? data.workerUrl : null,
    authSecret: typeof data?.authSecret === 'string' ? data.authSecret : null,
    nodeSetupToken: typeof data?.nodeSetupToken === 'string' ? data.nodeSetupToken : null,
    workerName: typeof data?.workerName === 'string' ? data.workerName : null,
    d1Name: typeof data?.d1Name === 'string' ? data.d1Name : null,
    steps: Array.isArray(data?.steps) ? data.steps.filter((x) => typeof x === 'string' && x) : []
  };
}

export async function connectProvisionedWorker(deps, input) {
  const out = await deps.invoke('cloud_secret_set', { secret: input.authSecret });
  if (!out || out.ok !== true) {
    throw new Error('ذخیره رمز در پوسته میز ناموفق بود — رمز را جایی امن نگه دارید و بعد از رفع مشکل از پنل سلامت «پیکربندی اتصال» را ادامه دهید.');
  }
  await deps.api.post('/api/instance-sync/config', { url: input.workerUrl });
  await deps.api.post('/api/instance-sync/run-now');
  return 'مرکز ابری ساخته شد و اتصال ثبت شد — اولین هم‌گامی فرمان گرفت.';
}

export function mountCloudSetup(root, deps = {}, opts = {}) {
  const d = {
    api: deps.api && typeof deps.api === 'object' ? deps.api : api,
    invoke: typeof deps.invoke === 'function' ? deps.invoke : defaultCloudSecretInvoke,
    toast: typeof deps.toast === 'function' ? deps.toast : toast,
    confirmModal: typeof deps.confirmModal === 'function' ? deps.confirmModal : confirmModal,
    formModal: typeof deps.formModal === 'function' ? deps.formModal : formModal,
    navigate: typeof deps.navigate === 'function' ? deps.navigate : (hash) => { location.hash = hash; }
  };
  const compact = opts.compact === true;
  const onDone = typeof opts.onDone === 'function' ? opts.onDone : null;
  const desktopSecret = cloudSecretChannelAvailable();

  let disposed = false;

  const state = {
    step: 'choice',
    createPhase: 'form',
    token: '',
    workerName: '',
    accounts: [],
    selectedAccountId: null,
    provisioned: null,
    secretRevealed: false,
    secretMasked: false,
    status: null,
    statusLoading: false,
    result: null
  };

  const pageHead = compact ? null : el('div', { class: 'page-head' },
    el('h2', { class: 'page-head__title' }, 'پیکربندی اتصال ابری'),
    el('p', { class: 'page-head__desc' }, 'ویزارد پیکربندی اولیه — اتصال این دستگاه به مرکز ابری، ساخت مرکز ابری تازه روی حساب کلادفلر خودتان، یا ادامه فقط-محلی. هر زمان از پنل سلامت هم می‌توانید اتصال را بسازید یا عوض کنید.')
  );

  function notifyDone() {
    if (!onDone) return;
    try { onDone(); } catch {}
  }

  const resultLine = el('div', { style: { marginBottom: 'var(--sp-4)' }, hidden: true, role: 'status', 'aria-live': 'polite' });

  function setResult(tone, text) {
    state.result = { tone, text };
    resultLine.className = tone === 'error' ? 'alert alert--error' : tone === 'warn' ? 'alert alert--warning' : 'alert alert--info';
    resultLine.replaceChildren(text);
    resultLine.hidden = false;
  }
  function clearResult() {
    state.result = null;
    resultLine.hidden = true;
  }

  async function refreshStatus() {
    /* موج ممیزی UI — اسکلت حین واکشی اولیه وضعیت فاز؛ paint() پس از پاسخ با محتوای واقعی جایگزین می‌کند */
    state.statusLoading = true;
    try {
      const res = await d.api.get('/api/instance-sync/status');
      const data = unwrapPacket(res);
      state.status = data && typeof data === 'object' ? data : null;
    } catch { state.status = null; }
    finally { state.statusLoading = false; }
  }

  function statusRows(status) {
    /* اسکلت درحین واکشی وضعیت فاز — جای نگه‌دارندهٔ گمراه‌کنندهٔ «وضعیت نامشخص» */
    if (state.statusLoading && status == null) return skeletonState('list', 2);
    const view = cloudSetupStatusView(status);
    const sub = [];
    if (typeof status?.url === 'string' && status.url) sub.push(status.url);
    if (view.detail) sub.push(view.detail);
    return el('div', { class: 'ob-row' },
      el('div', { class: 'ob-row__main' },
        el('div', { class: 'cell-main' },
          el('span', { class: `dot ${view.dot}`, style: { marginInlineEnd: 'var(--sp-2)' } }),
          view.label),
        el('div', { class: 'cell-sub' }, sub.length > 0 ? sub.join('؛ ') : '—')
      )
    );
  }

  function choiceAction(key) {
    clearResult();
    if (key === 'local') {
      const msg = markCloudSetupSkipped();
      setResult('info', msg);
      d.toast(msg, 'info');
      return;
    }
    if (key === 'existing') {
      state.step = 'existing';
      state.statusLoading = true; /* اسکلت از اولین paint تا پایان واکشی وضعیت فاز */
      paint();
      void refreshStatus().then(paint);
      return;
    }
    state.step = 'create';
    state.createPhase = 'form';
    paint();
  }

  function choiceSection() {
    return el('div', {},
      el('p', { class: 'hint-text', style: { marginTop: '0' } }, 'یک گزینه را انتخاب کنید — بعداً هم می‌توانید از پنل سلامت تغییرش دهید:'),
      ...CLOUD_SETUP_CHOICES.map((c) => el('div', { class: 'card', style: { marginBottom: 'var(--sp-4)' } },
        el('div', { class: 'card__body' },
          el('div', { style: { display: 'flex', alignItems: 'center', gap: 'var(--sp-2)' } },
            icon(c.icon, 18),
            el('h3', { style: { margin: 0 } }, c.title)),
          el('p', { class: 'hint-text', style: { margin: 'var(--sp-2) 0 var(--sp-3)' } }, c.desc),
          el('button', {
            class: c.key === 'local' ? 'btn btn--ghost' : 'btn btn--primary',
            type: 'button',
            onclick: () => choiceAction(c.key)
          }, c.button)
        )
      ))
    );
  }

  async function cloneFromCloudAction() {
    const okFirst = await d.confirmModal({
      title: 'کلون از ابر',
      message: 'اطلاعات محلی با اطلاعات ابر جایگزین می‌شود؛ پیش از آن یک پشتیبان خودکار گرفته می‌شود. ادامه می‌دهید؟',
      confirmLabel: 'ادامه',
      danger: true
    });
    if (!okFirst) return;
    const okFinal = await d.confirmModal({
      title: 'تأیید نهایی کلون',
      message: 'کلون برگشت‌پذیر نیست؛ کارهایی که هنوز به ابر نرسیده‌اند از بین می‌روند (پشتیبان خودکار نگه داشته می‌شود). مطمئن هستید؟',
      confirmLabel: 'کلون می‌کنم',
      danger: true
    });
    if (!okFinal) return;
    try {
      const res = await d.api.post('/api/instance-sync/clone', { confirm: true });
      const data = unwrapPacket(res);
      const backup = typeof data?.backup_path === 'string' && data.backup_path ? data.backup_path : null;
      const tables = Array.isArray(data?.tables) ? data.tables.length : null;
      const text = `کلون از ابر کامل شد — ${tables != null ? `${fa(tables)} جدول؛ ` : ''}پشتیبان: ${backup ?? '—'}`;
      d.toast(text, 'success');
      setResult('ok', text);
      state.step = 'done';
      await refreshStatus();
      paint();
      notifyDone();
    } catch (err) {
      const msg = cloudSetupErrorView(err);
      d.toast(msg, 'error');
      setResult('error', `کلون از ابر ناموفق بود: ${msg}`);
    }
  }

  function openExistingForm() {
    const { form } = d.formModal({
      title: 'اتصال به مرکز ابری موجود',
      fields: [
        { name: 'url', label: 'آدرس مرکز ابری', type: 'text', required: false, ltr: true, placeholder: 'https://markaz-….workers.dev', hint: 'آدرس مرکز ابری — یا خالی بگذارید تا با کلید کلادفلر خودکار یافته شود' },
        { name: 'interval_minutes', label: 'همگام‌سازی خودکار (دقیقه)', type: 'number', min: 1, value: '10', hint: 'پیش‌فرض ۱۰ دقیقه — یعنی هر ۱۰ دقیقه یک‌بار؛ کف ۱ دقیقه' },
        { name: 'secret', label: 'رمز اتصال', type: 'password', ltr: true, hint: desktopSecret ? 'رمز اتصال — یک‌بار در حافظه امن ویندوز ذخیره می‌شود' : 'تنظیم رمز اتصال فقط در نسخه دسکتاپ فعال است' },
        { name: 'cf_token', label: 'کلید کلادفلر (اختیاری)', type: 'password', ltr: true, hint: 'اگر آدرس را نمی‌دانید فقط کلید را بدهید — مرکزهای ابریِ موجود با مجوز Workers و D1 خودکار یافته می‌شوند؛ کلید ذخیره نمی‌شود' }
      ],
      submitLabel: 'ذخیره و اتصال',
      secondary: { label: 'کلون از ابر…', onClick: () => cloneFromCloudAction() },
      onSubmit: async (values) => {
        let url = String(values.url ?? '').trim();
        const cfToken = String(values.cf_token ?? '').trim();
        if (!url && cfToken) {
          const disc = await discoverCloudCandidates(d, cfToken);
          const pick = disc.workers.find((w) => /markaz-/.test(w.url)) ?? disc.workers[0];
          if (!pick) throw new Error('مرکز ابری با این کلید پیدا نشد — کلید باید مجوز Workers و D1 داشته باشد، یا آدرس را دستی وارد کنید');
          url = pick.url;
          d.toast(`آدرس از کلادفلر یافت شد: ${pick.url} (${pick.name})`, 'success');
        }
        const { normalizeWorkerUrl } = await import('../../../../src/cloud-setup/verify.ts');
        const nm = normalizeWorkerUrl(url);
        if (!nm.ok) throw new Error(nm.message);
        let msg;
        try {
          msg = await saveExistingConnection(d, {
            url: nm.url,
            secret: values.secret ?? '',
            minutes: Number(values.interval_minutes),
            secretChannel: desktopSecret
          });
        } catch (err) {
          throw new Error(cloudSetupErrorView(err));
        }
        d.toast(msg, 'success');
        setResult('ok', msg);
        state.step = 'done';
        await refreshStatus();
        paint();
        await refreshStatus();
        paint();
        notifyDone();
      }
    });
    if (!desktopSecret) {
      const secretInput = form.querySelector('input[name="secret"]');
      if (secretInput) { secretInput.disabled = true; secretInput.placeholder = '—'; }
    }
  }

  function existingSection() {
    return el('div', {},
      el('div', { class: 'card card__body--flush', style: { marginBottom: 'var(--sp-4)' } },
        el('div', { class: 'ob-section__head' },
          el('div', { style: { display: 'flex', alignItems: 'center', gap: 'var(--sp-2)', flexWrap: 'wrap' } },
            el('h3', { style: { margin: 0 } }, 'اتصال به مرکز ابری موجود'),
            el('p', { class: 'hint-text', style: { margin: 'var(--sp-1) 0 0' } }, 'مرکز ابری که قبلاً ساخته شده؛ آدرس و رمز اتصال را ثبت می‌کنید و اولین هم‌گامی فرمان می‌گیرد. برای جایگزینی اطلاعات محلی با ابر، «کلون از ابر» را بگیرید (تأیید دوبله + پشتیبان خودکار).')
          )
        ),
        el('div', { class: 'card__body--flush' },
          statusRows(state.status),
          el('div', { class: 'ob-row' },
            el('div', { class: 'ob-row__side' },
              el('button', { class: 'btn btn--primary', type: 'button', onclick: () => openExistingForm() }, 'پیکربندی اتصال…'),
              el('button', { class: 'btn btn--ghost', type: 'button', onclick: () => void cloneFromCloudAction() }, 'کلون از ابر…'),
              el('button', { class: 'btn btn--ghost', type: 'button', onclick: () => void (async () => { await refreshStatus(); paint(); })() }, 'تازه‌سازی وضعیت'),
              el('button', { class: 'btn btn--ghost', type: 'button', onclick: () => { state.step = 'choice'; paint(); } }, 'بازگشت')
            )
          )
        )
      )
    );
  }

  async function verifyTokenAction(btn) {
    await lockBtn(btn, async () => {
      try {
        const out = await verifyProvisionToken(d, state.token.trim());
        if (!out.ok) throw new Error('کلید تأیید نشد — مقدار کلید را از داشبورد کلادفلر دوباره بررسی کنید.');
        if (out.accounts.length === 0) throw new Error('روی این کلید حسابی یافت نشد — مجوز Account Settings:Read را بررسی کنید.');
        state.accounts = out.accounts;
        state.selectedAccountId = out.accounts[0].id;
        state.createPhase = 'accounts';
        setResult('info', out.accounts.length > 1
          ? `${fa(out.accounts.length)} حساب روی این کلید پیدا شد — حساب مقصد را انتخاب کنید.`
          : `حساب «${out.accounts[0].name}» تأیید شد — ادامه ساخت مرکز ابری.`);
        paint();
      } catch (err) {
        const msg = cloudSetupErrorView(err);
        d.toast(msg, 'error');
        setResult('error', msg);
      }
    });
  }

  async function provisionAction(btn) {
    await lockBtn(btn, async () => {
      try {
        const packet = await provisionNewWorker(d, { token: state.token.trim(), accountId: state.selectedAccountId, name: state.workerName.trim() });
        if (!packet.ok || !packet.workerUrl || !packet.authSecret) {
          throw new Error('ساخت مرکز ابری پاسخ کامل نداد — پیش از تلاش دوباره، وضعیت حساب کلادفلر (مرکزهای ابری و پایگاه‌های داده با پیشوند markaz-) را بررسی کنید.');
        }
        state.provisioned = packet;
        state.createPhase = 'secret';
        state.secretRevealed = true;
        state.secretMasked = false;
        d.toast(`مرکز ابری «${packet.workerName ?? 'نام نامشخص'}» ساخته شد`, 'success');
        setResult('ok', `مرکز ابری «${packet.workerName ?? 'نام نامشخص'}» ساخته شد — پایگاه‌داده ابری ${packet.d1Name ?? '—'}؛ رمز اتصال را همین حالا جایی امن نگه دارید.`);
        paint();
      } catch (err) {
        const msg = cloudSetupErrorView(err);
        d.toast(msg, 'error');
        setResult('error', msg);
      }
    });
  }

  async function connectProvisionedAction(btn) {
    await lockBtn(btn, async () => {
      try {
        const msg = await connectProvisionedWorker(d, { workerUrl: state.provisioned?.workerUrl ?? '', authSecret: state.provisioned?.authSecret ?? '' });
        d.toast(msg, 'success');
        setResult('ok', msg);
        state.step = 'done';
        await refreshStatus();
        paint();
        notifyDone();
      } catch (err) {
        const msg = cloudSetupErrorView(err);
        d.toast(msg, 'error');
        setResult('error', msg);
      }
    });
  }

  function copySecretAction(text, okMsg) {
    return async () => {
      try {
        await navigator.clipboard.writeText(text ?? '');
        d.toast(okMsg, 'success');
      } catch {
        d.toast('کپی ناموفق بود — مقدار را دستی انتخاب و کپی کنید', 'warning');
      }
    };
  }

  function secretRow(label, valueText, copyValue) {
    const input = el('input', { class: 'input', type: 'text', readonly: true, value: valueText, style: { direction: 'ltr', unicodeBidi: 'plaintext', fontFamily: 'monospace' } });
    return el('div', { class: 'ob-row' },
      el('div', { class: 'ob-row__main' },
        el('div', { class: 'cell-main' }, label),
        input
      ),
      el('div', { class: 'ob-row__side' },
        el('button', { class: 'btn btn--ghost btn--sm', type: 'button', onclick: copySecretAction(copyValue, 'کپی شد') }, 'کپی')
      )
    );
  }

  function createSection() {
    if (state.createPhase === 'secret') {
      const v = cloudSetupView(state);
      const p = v.create.provisioned ?? {};
      return card({
        title: el('h3', { style: { margin: 0 } }, 'رمز اتصال — فقط همین یک‌بار'),
        badge: el('span', { class: 'badge badge--warning' }, 'یک‌بارمصرف'),
        style: { marginBottom: 'var(--sp-4)' },
        body: [
          el('div', { class: 'alert alert--warning', style: { marginBottom: 'var(--sp-3)' } },
            icon('alert', 18),
            el('span', {}, v.create.secretWarning)),
          el('p', { class: 'hint-text', style: { marginTop: '0' } },
            `مرکز ابری «${p.workerName ?? '—'}» روی حساب شما ساخته شد — ${p.workerUrl ? `آدرس: ${p.workerUrl}` : 'آدرس غایب است'}؛ پایگاه‌داده ابری: ${p.d1Name ?? '—'}`),
          Array.isArray(p.steps) && p.steps.length > 0
            ? el('div', { class: 'hint-text' }, ...p.steps.map((sLine) => el('div', {}, `✓ ${sLine}`)))
            : null,
          secretRow('رمز اتصال مرکز ابری (authSecret)', v.create.authSecretText, state.provisioned?.authSecret),
          secretRow('کلید راه‌اندازی نود (nodeSetupToken)', v.create.nodeSetupTokenText, state.provisioned?.nodeSetupToken),
          el('div', { class: 'ob-row' },
            el('div', { class: 'ob-row__side' },
              el('button', { class: 'btn btn--primary', type: 'button', onclick: (e) => void connectProvisionedAction(e.currentTarget) }, 'ذخیره و اتصال'),
              el('button', { class: 'btn btn--ghost', type: 'button', onclick: () => { state.secretMasked = true; paint(); } }, 'پنهان کردن رمز')
            )
          )
        ]
      });
    }
    if (state.createPhase === 'accounts') {
      const v = cloudSetupView(state);
      return card({
        title: el('h3', { style: { margin: 0 } }, 'حساب مقصد'),
        badge: el('span', { class: 'badge badge--neutral' }, `${fa(v.create.accounts.length)} حساب`),
        style: { marginBottom: 'var(--sp-4)' },
        body: [
          el('p', { class: 'hint-text', style: { marginTop: '0' } }, 'مرکز ابری و پایگاه‌داده ابری روی همین حساب کلادفلر ساخته می‌شود — حساب مقصد را انتخاب کنید:'),
          el('div', { style: { display: 'flex', flexWrap: 'wrap', gap: 'var(--sp-2)', marginBottom: 'var(--sp-3)' } },
            ...v.create.accounts.map((a) => el('button', {
              class: a.id === v.create.selectedAccountId ? 'btn btn--primary' : 'btn btn--ghost',
              type: 'button',
              onclick: () => { state.selectedAccountId = a.id; paint(); }
            }, a.name))),
          el('p', { class: 'hint-text' }, `نام نهایی مرکز ابری: ${v.create.name.preview ?? '—'}`),
          el('div', { class: 'ob-row' },
            el('div', { class: 'ob-row__side' },
              el('button', {
                class: 'btn btn--primary', type: 'button',
                disabled: v.create.selectedAccountId == null,
                onclick: (e) => void provisionAction(e.currentTarget)
              }, 'ساخت مرکز ابری'),
              el('button', { class: 'btn btn--ghost', type: 'button', onclick: () => { state.createPhase = 'form'; paint(); } }, 'بازگشت')
            )
          )
        ]
      });
    }
    const tokenInput = el('input', { class: 'input', type: 'password', name: 'cf_token', autocomplete: 'off', style: { direction: 'ltr', unicodeBidi: 'plaintext' } });
    const tokenHint = el('div', { class: 'field__hint' }, cloudSetupView(state).create.tokenHint);
    const nameInput = el('input', { class: 'input', type: 'text', name: 'worker_name', placeholder: 'مثال: shoba', autocomplete: 'off' });
    const nameError = el('div', { class: 'field__error', style: { display: 'none' } });
    const namePreview = el('div', { class: 'field__hint', style: { direction: 'ltr', unicodeBidi: 'plaintext' } }, '—');
    const verifyBtn = el('button', { class: 'btn btn--primary', type: 'button', disabled: true, onclick: (e) => void verifyTokenAction(e.currentTarget) }, 'بررسی کلید و ادامه');

    function syncNameView() {
      const v = cloudWorkerNameView(nameInput.value);
      const touched = nameInput.value.trim() !== '';
      nameInput.classList.toggle('is-invalid', touched && !v.ok);
      if (touched && !v.ok) {
        nameError.textContent = v.message;
        nameError.style.display = 'block';
      } else {
        nameError.style.display = 'none';
      }
      namePreview.textContent = v.ok ? v.preview : '—';
      verifyBtn.disabled = !v.ok || tokenInput.value.trim() === '';
    }
    tokenInput.addEventListener('input', () => { state.token = tokenInput.value; syncNameView(); });
    nameInput.addEventListener('input', () => { state.workerName = nameInput.value; syncNameView(); });
    syncNameView();

    return card({
      title: el('h3', { style: { margin: 0 } }, 'ساخت مرکز ابری با کلید کلادفلر'),
      badge: el('span', { class: 'badge badge--neutral' }, 'A1'),
      style: { marginBottom: 'var(--sp-4)' },
      body: [
        el('p', { class: 'hint-text', style: { margin: '0 0 var(--sp-3)' } }, cloudSetupView(state).create.webNote),
        el('form', { class: 'form-grid', novalidate: true, onsubmit: (e) => { e.preventDefault(); if (!verifyBtn.disabled) verifyBtn.click(); } },
          el('div', { class: 'field span-2' },
            el('label', { class: 'field__label', for: 'cloud-setup-token' }, 'کلید کلادفلر', el('span', { class: 'req' }, ' *')),
            tokenInput,
            tokenHint
          ),
          el('div', { class: 'field span-2' },
            el('label', { class: 'field__label', for: 'cloud-setup-name' }, 'نام دلخواه مرکز ابری (فقط انگلیسی)', el('span', { class: 'req' }, ' *')),
            nameInput,
            nameError,
            namePreview
          )
        ),
        el('div', { class: 'ob-row' },
          el('div', { class: 'ob-row__side' },
            verifyBtn,
            el('button', { class: 'btn btn--ghost', type: 'button', onclick: () => { state.step = 'choice'; paint(); } }, 'بازگشت')
          )
        )
      ]
    });
  }

  function doneSection() {
    const v = cloudSetupView(state);
    return el('div', { class: 'card card__body--flush', style: { marginBottom: 'var(--sp-4)' } },
      el('div', { class: 'ob-section__head' },
        el('div', { style: { display: 'flex', alignItems: 'center', gap: 'var(--sp-2)', flexWrap: 'wrap' } },
          el('h3', { style: { margin: 0 } }, 'اتصال ابری ثبت شد'),
          el('p', { class: 'hint-text', style: { margin: 'var(--sp-1) 0 0' } }, 'وضعیت زنده اتصال و هم‌گامی دوسویه — جزئیات کامل و کنش‌ها (دریافت و ارسال اطلاعات، حذف اتصال، کلون از ابر) در پنل سلامت است.')
        )
      ),
      el('div', { class: 'card__body--flush' },
        statusRows(state.status),
        v.web.enabled && v.web.url
          ? el('div', { class: 'ob-row' },
              el('div', { class: 'ob-row__main' },
                el('div', { class: 'cell-main' },
                  'وب مرکز ابری: ',
                  el('a', { href: v.web.url, target: '_blank', rel: 'noopener', style: { direction: 'ltr', unicodeBidi: 'plaintext' } }, v.web.url)
                )
              ),
              el('div', { class: 'ob-row__side' },
                el('a', { class: 'btn btn--ghost btn--sm', href: v.web.url, target: '_blank', rel: 'noopener' }, 'بازکردن در مرورگر')
              )
            )
          : null,
        el('div', { class: 'ob-row' },
          el('div', { class: 'ob-row__side' },
            el('button', { class: 'btn btn--primary', type: 'button', onclick: () => d.navigate('#/health-panel') }, 'رفتن به پنل سلامت'),
            el('button', { class: 'btn btn--ghost', type: 'button', onclick: () => void (async () => { await refreshStatus(); paint(); })() }, 'تازه‌سازی وضعیت'),
            el('button', { class: 'btn btn--ghost', type: 'button', onclick: () => { state.step = 'choice'; paint(); } }, 'بازگشت به ابتدای ویزارد')
          )
        )
      )
    );
  }

  function paint() {
    if (disposed) return;
    const v = cloudSetupView(state);
    const parts = [];
    if (v.step === 'choice') parts.push(choiceSection());
    else if (v.step === 'existing') parts.push(existingSection());
    else if (v.step === 'create') parts.push(createSection());
    else parts.push(doneSection());
    if (!compact && pageHead) {
      root.replaceChildren(el('div', { style: { maxWidth: '720px', marginInline: 'auto' } }, pageHead, resultLine, ...parts));
    } else {
      root.replaceChildren(resultLine, ...parts);
    }
  }

  paint();

  return function unmountCloudSetup() {
    disposed = true;
    root.replaceChildren();
  };
}

export function renderCloudSetup(root, _ctx, deps = {}) {
  return mountCloudSetup(root, deps, {});
}
