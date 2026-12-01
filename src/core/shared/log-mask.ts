const MASKED = ':masked';

const PAGE_TOKEN = /^(\/m\/)[^/?]+/;
const API_TOKEN = /^(\/api\/m\/)[^/?]+/;
const WEBHOOK_SECRET = /^(\/webhook\/bale\/)[^/?]+/;

export function maskSensitivePath(path: string): string {
  let out = String(path ?? '');
  out = out.replace(PAGE_TOKEN, `$1${MASKED}`);
  out = out.replace(API_TOKEN, `$1${MASKED}`);
  out = out.replace(WEBHOOK_SECRET, `$1${MASKED}`);
  return out;
}
