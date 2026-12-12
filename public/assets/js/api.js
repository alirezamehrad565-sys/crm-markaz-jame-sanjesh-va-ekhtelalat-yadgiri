export const session = {
  user: null
};

const STAFF_ID_KEY = 'cs.staffId';
const TOKEN_KEY = 'cs.token';

export function getDevStaffId() {
  return localStorage.getItem(STAFF_ID_KEY) || '';
}

export function setDevStaffId(id) {
  if (id) localStorage.setItem(STAFF_ID_KEY, id);
  else localStorage.removeItem(STAFF_ID_KEY);
}

export function clearSession() {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(STAFF_ID_KEY);
  try {
    sessionStorage.removeItem('cs.lastBatchId');
    sessionStorage.removeItem('cs.lastBatchOwner');
  } catch {}
}

export const ERROR_TEXT = {
  VALIDATION_ERROR: 'ورودی نامعتبر است',
  AUTH_ERROR: 'احراز هویت ناموفق بود',
  FORBIDDEN: 'دسترسی مجاز نیست',
  NOT_FOUND: 'موردی پیدا نشد',
  CONFLICT: 'تعارض در وضعیت فعلی',
  INTERNAL_ERROR: 'خطای داخلی سرور',
  NETWORK: 'ارتباط با سرور برقرار نشد'
};

let viewSignal = null;
export function setViewSignal(signal) {
  viewSignal = signal ?? null;
}

const SWR_BASES = ['/api/schools', '/api/staff', '/api/exercises'];
const SWR_TTL_MS = 240000;
const swrCache = new Map();
const inflight = new Map();
const inflightMut = new Map();

function swrAllowed(path) {
  const p = path.split('?')[0];
  return SWR_BASES.some((b) => p === b || p.startsWith(`${b}/`));
}

/* سشن مرده (پس از استقرار تازه یا انقضا) → بازگشت یک‌باره به لاگین، نه طوفان ۴۰۱ روی صفحه شکسته */
let authLostGate = 0;
function authLostRedirect(path) {
  if (globalThis.__TAURI__) return;
  if (path.startsWith('/api/auth/') || path.startsWith('/public/')) return;
  if (location.hash.startsWith('#/login')) return;
  if (authLostGate) return;
  authLostGate = setTimeout(() => { authLostGate = 0; }, 2000);
  try { sessionStorage.removeItem('cs.loginOk'); } catch {}
  session.user = null; // کاربر حافظه باطل شود تا مسیر ثبت‌شده #/login فرم ورود واقعی را نشان دهد، نه پرش به داشبورد
  location.hash = '#/login';
}

function abortError() {
  const err = new Error('درخواست نما لغو شد');
  err.code = 'ABORTED';
  err.aborted = true;
  return err;
}

async function doRequest(method, path, body, signal) {
  const headers = { Accept: 'application/json' };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  const staffId = getDevStaffId();
  if (staffId) headers['X-Dev-Staff-Id'] = staffId;

  let res;
  try {
    res = await fetch(path, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal: signal ?? undefined
    });
  } catch (e) {
    if (e && e.name === 'AbortError') throw abortError();
    const err = new Error(ERROR_TEXT.NETWORK);
    err.code = 'NETWORK';
    throw err;
  }

  let payload = null;
  try {
    payload = await res.json();
  } catch {
  }

  if (!res.ok) {
    if (res.status === 401) authLostRedirect(path);
    const err = new Error(payload?.message || ERROR_TEXT[payload?.error] || `خطا (${res.status})`);
    err.status = res.status;
    err.code = payload?.error;
    err.details = payload?.details;
    err.currentVersion = payload?.current_version;
    throw err;
  }

  return payload ?? {};
}

async function request(method, path, body) {
  if (method !== 'GET') {
    const mkey = `M ${method} ${path} ${JSON.stringify(body ?? null)}`;
    if (inflightMut.has(mkey)) return inflightMut.get(mkey);
    const mp = doRequest(method, path, body, null)
      .finally(() => inflightMut.delete(mkey))
      .then((data) => {
        swrCache.clear();
        return data;
      });
    inflightMut.set(mkey, mp);
    return mp;
  }
  const key = `GET ${path}`;
  const flying = inflight.get(key);
  if (flying && flying.signal === viewSignal) return flying.promise;
  const cached = swrCache.get(key);
  if (cached && Date.now() - cached.at < SWR_TTL_MS) return cached.payload;
  const p = doRequest(method, path, body, viewSignal)
    .then((payload) => {
      if (swrAllowed(path)) swrCache.set(key, { at: Date.now(), payload });
      return payload;
    })
    .finally(() => inflight.delete(key));
  inflight.set(key, { promise: p, signal: viewSignal });
  return p;
}

function requestDetached(path) {
  return doRequest('GET', path, undefined, null);
}

export const api = {
  get: (path) => request('GET', path),
  getDetached: (path) => requestDetached(path),
  post: (path, body) => request('POST', path, body ?? {}),
  patch: (path, body) => request('PATCH', path, body ?? {}),
  put: (path, body) => request('PUT', path, body ?? {}),
  del: (path, body) => request('DELETE', path, body)
};

async function requestForm(method, path, formData) {
  const sig = [];
  for (const [k, v] of formData.entries()) {
    sig.push(v instanceof File ? `${k}:${v.name}:${v.size}:${v.lastModified}` : `${k}:${v}`);
  }
  const mkey = `F ${method} ${path} ${sig.join('|')}`;
  if (inflightMut.has(mkey)) return inflightMut.get(mkey);
  const p = (async () => {
  const headers = { Accept: 'application/json' };
  const staffId = getDevStaffId();
  if (staffId) headers['X-Dev-Staff-Id'] = staffId;

  let res;
  try {
    res = await fetch(path, { method, headers, body: formData });
  } catch {
    const err = new Error(ERROR_TEXT.NETWORK);
    err.code = 'NETWORK';
    throw err;
  }

  let payload = null;
  try {
    payload = await res.json();
  } catch {
  }
  if (!res.ok) {
    const err = new Error(payload?.message || ERROR_TEXT[payload?.error] || `خطا (${res.status})`);
    err.status = res.status;
    err.code = payload?.error;
    err.details = payload?.details;
    throw err;
  }
  return payload ?? {};
  })();
  inflightMut.set(mkey, p);
  try {
    return await p;
  } finally {
    inflightMut.delete(mkey);
  }
}

api.postForm = (path, formData) => requestForm('POST', path, formData);

api.downloadBlob = async (path) => {
  const headers = { Accept: '*/*' };
  const staffId = getDevStaffId();
  if (staffId) headers['X-Dev-Staff-Id'] = staffId;
  let res;
  try {
    res = await fetch(path, { headers });
  } catch {
    const err = new Error(ERROR_TEXT.NETWORK);
    err.code = 'NETWORK';
    throw err;
  }
  if (!res.ok) {
    let payload = null;
    try { payload = await res.json(); } catch {}
    const err = new Error(payload?.message || ERROR_TEXT[payload?.error] || `خطا (${res.status})`);
    err.status = res.status;
    err.code = payload?.error;
    throw err;
  }
  const disposition = res.headers.get('content-disposition') ?? '';
  const utf8Name = /filename\*=UTF-8''([^;]+)/.exec(disposition)?.[1];
  const asciiName = /filename="?([^";]+)"?/.exec(disposition)?.[1];
  let filename = asciiName ?? 'download';
  if (utf8Name) { try { filename = decodeURIComponent(utf8Name); } catch { filename = utf8Name; } }
  return { blob: await res.blob(), filename };
};

api.putRaw = (path, arrayBuffer) => requestRaw('PUT', path, arrayBuffer);

/* دریافت Blob از مسیر استاندارد api — همان 401-رفتار و الگوی پیام سایر هلپرها؛ هدر Accept قابل تعیین است */
api.fetchBlob = async (path, { accept = '*/*' } = {}) => {
  const headers = { Accept: accept };
  const staffId = getDevStaffId();
  if (staffId) headers['X-Dev-Staff-Id'] = staffId;
  let res;
  try {
    res = await fetch(path, { headers });
  } catch {
    const err = new Error(ERROR_TEXT.NETWORK);
    err.code = 'NETWORK';
    throw err;
  }
  if (!res.ok) {
    if (res.status === 401) authLostRedirect(path);
    let payload = null;
    try { payload = await res.json(); } catch {}
    const err = new Error(payload?.message || ERROR_TEXT[payload?.error] || `خطا (${res.status})`);
    err.status = res.status;
    err.code = payload?.error;
    throw err;
  }
  return res.blob();
};

async function requestRaw(method, path, arrayBuffer) {
  const headers = { Accept: 'application/json', 'Content-Type': 'application/octet-stream' };
  const staffId = getDevStaffId();
  if (staffId) headers['X-Dev-Staff-Id'] = staffId;

  let res;
  try {
    res = await fetch(path, { method, headers, body: arrayBuffer });
  } catch {
    const err = new Error(ERROR_TEXT.NETWORK);
    err.code = 'NETWORK';
    throw err;
  }

  let payload = null;
  try {
    payload = await res.json();
  } catch {
  }
  if (!res.ok) {
    const err = new Error(payload?.message || ERROR_TEXT[payload?.error] || `خطا (${res.status})`);
    err.status = res.status;
    err.code = payload?.error;
    err.details = payload?.details;
    throw err;
  }
  return payload ?? {};
}

export function qs(params) {
  const pairs = Object.entries(params ?? {})
    .filter(([, v]) => v !== undefined && v !== null && v !== '')
    .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`);
  return pairs.length > 0 ? `?${pairs.join('&')}` : '';
}
