import { AppError } from '@core/errors';

export const CP_RESPONSE_BODY_MAX_BYTES = 2_000_000;
export const CP_FILE_MAX_BYTES = 41 * 1024 * 1024;

export class CpBodyTooLargeError extends Error {
  readonly limitBytes: number;
  readonly receivedBytes: number | null;

  constructor(limitBytes: number, receivedBytes: number | null) {
    super(`cp_body_too_large: limit=${limitBytes} received=${receivedBytes ?? 'unknown'}`);
    this.name = 'CpBodyTooLargeError';
    this.limitBytes = limitBytes;
    this.receivedBytes = receivedBytes;
  }
}

/**
 * گارد P2 (موج ۲): JSON.parse بدون try/catch روی بدنهٔ ناسازگار SyntaxError خام می‌سازد
 * که در مصرف‌کننده‌ها به ۵۰۰ یا کرش کار cron می‌رسد. خطا به AppError قراردادی API
 * (کد VALIDATION_ERROR، وضعیت ۴۰۰، پیام فارسی) نگاشت می‌شود تا هر error-handler موجود
 * آن را هم‌قرارداد با بقیهٔ API پاسخ دهد و مصرف‌کننده‌ها بتوانند با instanceof تفکیک کنند.
 */
export class CpJsonParseError extends AppError {
  constructor(message = 'بدنهٔ JSON معتبر نیست — تجزیهٔ پاسخ ناموفق بود') {
    super('VALIDATION_ERROR', 400, message);
    this.name = 'CpJsonParseError';
  }
}

async function readBodyCapped(res: Response, maxBytes: number): Promise<Uint8Array> {
  const declared = res.headers.get('content-length');
  if (declared) {
    const n = Number(declared);
    if (Number.isFinite(n) && n > maxBytes) {
      try { await res.body?.cancel(); } catch {}
      throw new CpBodyTooLargeError(maxBytes, null);
    }
  }

  const body = res.body;
  if (!body) return new Uint8Array(0);
  const reader = body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      if (value) {
        total += value.byteLength;
        if (total > maxBytes) {
          throw new CpBodyTooLargeError(maxBytes, total);
        }
        chunks.push(value);
      }
    }
  } finally {
    try { reader.releaseLock(); } catch {}
  }
  const out = new Uint8Array(total);
  let offset = 0;
  for (const c of chunks) {
    out.set(c, offset);
    offset += c.byteLength;
  }
  return out;
}

export async function readJsonCapped(
  res: Response,
  maxBytes: number = CP_RESPONSE_BODY_MAX_BYTES
): Promise<unknown> {
  const bytes = await readBodyCapped(res, maxBytes);
  const text = new TextDecoder('utf-8').decode(bytes);
  try {
    return JSON.parse(text) as unknown;
  } catch {
    throw new CpJsonParseError();
  }
}

export async function readTextCapped(
  res: Response,
  maxBytes: number = CP_RESPONSE_BODY_MAX_BYTES
): Promise<string> {
  const bytes = await readBodyCapped(res, maxBytes);
  return new TextDecoder('utf-8').decode(bytes);
}

export async function readBytesCapped(
  res: Response,
  maxBytes: number = CP_FILE_MAX_BYTES
): Promise<ArrayBuffer> {
  const bytes = await readBodyCapped(res, maxBytes);
  return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
}
