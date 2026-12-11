import { MAX_EXERCISE_FILE_BYTES } from '@core/shared';

export interface FetchedMedia {
  bytes: Uint8Array;
  mime: string | null;
}

export interface MediaFetcher {
  readonly available: boolean;
  fetch(fileId: string): Promise<FetchedMedia>;
}

export class FetchMediaError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'FetchMediaError';
  }
}

interface GetFileResponse {
  ok?: boolean;
  result?: { file_path?: string };
  description?: string;
}

async function readBodyCapped(res: Response, maxBytes: number): Promise<Uint8Array> {
  const contentLength = Number(res.headers.get('content-length'));
  if (Number.isFinite(contentLength) && contentLength > maxBytes) {
    throw new FetchMediaError('حجم فایل دریافتی از بله بیش از سقف مجاز است');
  }
  const body = res.body;
  if (!body) return new Uint8Array(await res.arrayBuffer());

  const reader = body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > maxBytes) {
      await reader.cancel();
      throw new FetchMediaError('حجم فایل دریافتی از بله بیش از سقف مجاز است');
    }
    chunks.push(value);
  }
  const bytes = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return bytes;
}

export interface BaleMediaFetcherOptions {
  token: string;
  apiBase?: string;
  fetchImpl?: typeof fetch;
}

export function createBaleMediaFetcher(options: BaleMediaFetcherOptions): MediaFetcher {
  const base = (options.apiBase ?? 'https://tapi.bale.ai').replace(/\/+$/, '');
  const doFetch = options.fetchImpl ?? fetch;

  return {
    available: true,

    async fetch(fileId: string): Promise<FetchedMedia> {
      let path: string;
      try {
        const metaRes = await doFetch(`${base}/bot${options.token}/getFile?file_id=${encodeURIComponent(fileId)}`);
        const meta = (await metaRes.json().catch(() => ({}))) as GetFileResponse;
        if (!metaRes.ok || meta.ok === false || !meta.result?.file_path) {
          throw new FetchMediaError('دریافت شناسه فایل از بله ناموفق بود');
        }
        path = meta.result.file_path;
      } catch (err) {
        if (err instanceof FetchMediaError) throw err;
        throw new FetchMediaError('ارتباط با بله برای دریافت فایل ناموفق بود');
      }

      try {
        const fileRes = await doFetch(`${base}/file/bot${options.token}/${path.replace(/^\/+/, '')}`);
        if (!fileRes.ok) throw new FetchMediaError('دانلود فایل از بله ناموفق بود');
        const bytes = await readBodyCapped(fileRes, MAX_EXERCISE_FILE_BYTES);
        if (bytes.byteLength === 0) throw new FetchMediaError('فایل دریافتی از بله خالی است');
        return {
          bytes,
          mime: fileRes.headers.get('content-type')
        };
      } catch (err) {
        if (err instanceof FetchMediaError) throw err;
        throw new FetchMediaError('دانلود فایل از بله ناموفق بود');
      }
    }
  };
}
