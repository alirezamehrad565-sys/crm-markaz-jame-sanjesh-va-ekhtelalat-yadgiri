const CF_API_BASE = 'https://api.cloudflare.com/client/v4';
export const WEB_ASSETS_MAX_TOTAL_BYTES = 20 * 1024 * 1024;
export const WEB_ASSETS_MAX_FILE_BYTES = 8 * 1024 * 1024;


export interface WebAssetFile {
  path: string;
  bytes: Uint8Array;
}

export interface AssetManifestEntry {
  hash: string;
  size: number;
}

export type AssetManifest = Record<string, AssetManifestEntry>;

export interface WebAssetsCfError {
  code?: number;
  message?: string;
}

export type UploadWebAssetsStep = 'assets-size' | 'assets-session' | 'assets-upload';

export type UploadWebAssetsResult =
  | { ok: true; jwt: string; manifest: AssetManifest; fileCount: number; uploadedCount: number }
  | {
      ok: false;
      step: UploadWebAssetsStep;
      kind: 'network' | 'cf_api' | 'assets_error';
      message: string;
      errors?: WebAssetsCfError[];
    };

export interface UploadWebAssetsDeps {
  fetchImpl?: (input: string, init?: RequestInit) => Promise<Response>;
  token: string;
  accountId: string;
  scriptName: string;
  files: WebAssetFile[] | null | undefined;
  log?: (message: string) => void;
  now?: () => number;
}


function normalizeAssetPath(raw: string): string {
  const p = String(raw).replace(/\\/g, '/');
  return p.startsWith('/') ? p : `/${p}`;
}

function base64Of(bytes: Uint8Array): string {
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) {
    bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  }
  return btoa(bin);
}

async function sha256Prefix32(bytes: Uint8Array): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  let hex = '';
  for (const b of new Uint8Array(digest)) hex += b.toString(16).padStart(2, '0');
  return hex.slice(0, 32);
}

function mbOf(bytes: number): string {
  return (bytes / (1024 * 1024)).toFixed(1);
}

interface CfResponseBody {
  success?: boolean;
  errors?: WebAssetsCfError[];
  result?: unknown;
}

async function readJsonBody(res: Response): Promise<CfResponseBody> {
  try {
    return (await res.json()) as CfResponseBody;
  } catch {
    return {};
  }
}

function cfFailMessage(prefix: string, status: number, errors?: WebAssetsCfError[]): string {
  const detail = (Array.isArray(errors) ? errors : [])
    .map((e) => (e && typeof e.message === 'string' && e.message ? e.message : e && e.code !== undefined ? `کد ${e.code}` : ''))
    .filter(Boolean)
    .slice(0, 5)
    .join('؛ ');
  return detail ? `${prefix} (HTTP ${status}) — ${detail}` : `${prefix} (HTTP ${status})`;
}


export async function buildAssetManifest(files: WebAssetFile[]): Promise<AssetManifest> {
  const manifest: AssetManifest = {};
  for (const f of files) {
    if (!f || typeof f.path !== 'string' || !(f.bytes instanceof Uint8Array)) continue;
    manifest[normalizeAssetPath(f.path)] = { hash: await sha256Prefix32(f.bytes), size: f.bytes.length };
  }
  return manifest;
}


export async function uploadWebAssets(deps: UploadWebAssetsDeps): Promise<UploadWebAssetsResult> {
  const started = deps.now ?? Date.now;
  const doFetch: (input: string, init?: RequestInit) => Promise<Response> = deps.fetchImpl ?? ((input, i) => fetch(input, i));
  const files = Array.isArray(deps.files) ? deps.files : [];
  if (files.length === 0) {
    return { ok: true, jwt: '', manifest: {}, fileCount: 0, uploadedCount: 0 };
  }

  let totalBytes = 0;
  for (const f of files) {
    const size = f?.bytes?.length ?? 0;
    if (size > WEB_ASSETS_MAX_FILE_BYTES) {
      return {
        ok: false,
        step: 'assets-size',
        kind: 'assets_error',
        message: `فایل دارایی «${f && typeof f.path === 'string' ? normalizeAssetPath(f.path) : '?'}» ${mbOf(size)} مگابایت است — سقف هر فایل 8 مگابایت است؛ فایل بزرگ را از public حذف کنید`
      };
    }
    totalBytes += size;
  }
  if (totalBytes > WEB_ASSETS_MAX_TOTAL_BYTES) {
    return {
      ok: false,
      step: 'assets-size',
      kind: 'assets_error',
      message: `مجموع دارایی‌های وب ${mbOf(totalBytes)} مگابایت است — سقف کل 20 مگابایت است؛ پوشهٔ public را سبک‌تر کنید`
    };
  }

  const manifest = await buildAssetManifest(files);
  const bytesByHash = new Map<string, Uint8Array>();
  for (const f of files) {
    const entry = manifest[normalizeAssetPath(f.path)];
    if (entry) bytesByHash.set(entry.hash, f.bytes);
  }
  let sessionRes: Response;
  try {
    sessionRes = await doFetch(
      `${CF_API_BASE}/accounts/${deps.accountId}/workers/scripts/${deps.scriptName}/assets-upload-session`,
      {
        method: 'POST',
        headers: { authorization: `Bearer ${deps.token}`, 'content-type': 'application/json' },
        body: JSON.stringify({ manifest })
      }
    );
  } catch {
    return {
      ok: false,
      step: 'assets-session',
      kind: 'network',
      message: 'اتصال به api.cloudflare.com برای سشن آپلود دارایی‌ها برقرار نشد — اینترنت را بررسی کنید'
    };
  }
  const sessionBody = await readJsonBody(sessionRes);
  if (!sessionRes.ok || sessionBody.success === false) {
    return {
      ok: false,
      step: 'assets-session',
      kind: 'cf_api',
      message: cfFailMessage('سشن آپلود دارایی‌های وب ساخته نشد', sessionRes.status, sessionBody.errors),
      ...(sessionBody.errors && sessionBody.errors.length > 0 ? { errors: sessionBody.errors.slice(0, 5) } : {})
    };
  }
  const sessionResult = (sessionBody.result ?? {}) as { jwt?: unknown; buckets?: unknown };
  const sessionJwt = typeof sessionResult.jwt === 'string' && sessionResult.jwt ? sessionResult.jwt : '';
  const buckets = Array.isArray(sessionResult.buckets)
    ? (sessionResult.buckets as unknown[]).filter((b): b is string[] => Array.isArray(b) && b.every((h) => typeof h === 'string' && h.length > 0))
    : null;
  if (!sessionJwt || !buckets || buckets.length !== (sessionResult.buckets as unknown[]).length) {
    return {
      ok: false,
      step: 'assets-session',
      kind: 'cf_api',
      message: 'پاسخ سشن آپلود دارایی‌های وب معتبر نبود — jwt یا buckets غایب است'
    };
  }
  const unknownHash = buckets.flat().filter((h) => !bytesByHash.has(h));
  if (unknownHash.length > 0) {
    return {
      ok: false,
      step: 'assets-session',
      kind: 'cf_api',
      message: 'buckets سشن hash ناشناخته دارد — manifest با buckets کلادفلر هم‌خوان نیست'
    };
  }
  deps.log?.(`سشن آپلود دارایی‌های وب ساخته شد — ${files.length} فایل در manifest، ${buckets.length} bucket`);

  let finalJwt = sessionJwt;
  let uploadedCount = 0;
  for (let i = 0; i < buckets.length; i += 1) {
    const form = new FormData();
    for (const hash of buckets[i]) {
      form.append(hash, base64Of(bytesByHash.get(hash) as Uint8Array));
    }
    let uploadRes: Response;
    try {
      uploadRes = await doFetch(`${CF_API_BASE}/accounts/${deps.accountId}/workers/assets/upload?base64=true`, {
        method: 'POST',
        headers: { authorization: `Bearer ${sessionJwt}` },
        body: form
      });
    } catch {
      return {
        ok: false,
        step: 'assets-upload',
        kind: 'network',
        message: `اتصال برای آپلود bucket ${i + 1} از ${buckets.length} برقرار نشد — اینترنت را بررسی کنید`
      };
    }
    const uploadBody = await readJsonBody(uploadRes);
    if (!uploadRes.ok || uploadBody.success === false) {
      return {
        ok: false,
        step: 'assets-upload',
        kind: 'cf_api',
        message: cfFailMessage(
          `آپلود دارایی‌های وب در bucket ${i + 1} از ${buckets.length} ناموفق بود`,
          uploadRes.status,
          uploadBody.errors
        ),
        ...(uploadBody.errors && uploadBody.errors.length > 0 ? { errors: uploadBody.errors.slice(0, 5) } : {})
      };
    }
    const uploadJwt = (uploadBody.result as { jwt?: unknown } | undefined)?.jwt;
    if (typeof uploadJwt === 'string' && uploadJwt) finalJwt = uploadJwt;
    uploadedCount += buckets[i].length;
  }
  const ms = Math.max(0, started());
  deps.log?.(`دارایی‌های وب آپلود شد — ${uploadedCount} از ${files.length} فایل در ${buckets.length} bucket (${ms}ms)`);
  return { ok: true, jwt: finalJwt, manifest, fileCount: files.length, uploadedCount };
}
