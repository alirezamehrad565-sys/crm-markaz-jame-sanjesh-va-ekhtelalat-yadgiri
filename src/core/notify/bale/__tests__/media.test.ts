import { describe, expect, it } from 'vitest';
import { createBaleMediaFetcher, FetchMediaError } from '../media';

function metaFetch(): typeof fetch {
  return (async () => new Response(JSON.stringify({ ok: true, result: { file_path: 'docs/a.jpg' } }), { status: 200 })) as typeof fetch;
}

function chainFetch(handlers: Array<(url: string) => Response>): { impl: typeof fetch; urls: string[] } {
  const urls: string[] = [];
  let call = 0;
  const impl = (async (input: string | URL | Request) => {
    const url = String(input);
    urls.push(url);
    const handler = handlers[call];
    call += 1;
    return handler(url);
  }) as typeof fetch;
  return { impl, urls };
}

function streamResponse(chunks: Uint8Array[], headers?: Record<string, string>): Response {
  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      for (const c of chunks) controller.enqueue(c);
      controller.close();
    }
  });
  return new Response(stream, { headers });
}

function bytesOf(len: number, fill = 65): Uint8Array {
  return new Uint8Array(len).fill(fill);
}

describe('createBaleMediaFetcher (pure با fetch تزریقی)', () => {
  it('M1: دانلود موفق — bytes و mime برگردانده می‌شود', async () => {
    const { impl } = chainFetch([
      () => new Response(JSON.stringify({ ok: true, result: { file_path: 'docs/a.jpg' } }), { status: 200 }),
      () => new Response(bytesOf(10), { status: 200, headers: { 'content-type': 'image/jpeg' } })
    ]);
    const fetcher = createBaleMediaFetcher({ token: 'TOK', fetchImpl: impl });

    const media = await fetcher.fetch('file-1');

    expect(media.bytes.byteLength).toBe(10);
    expect(media.mime).toBe('image/jpeg');
  });

  it('M2: content-length بزرگ‌تر از سقف ۵۱۲KB → FetchMediaError حجم، بدون دانلود کامل', async () => {
    const { impl } = chainFetch([
      () => new Response(JSON.stringify({ ok: true, result: { file_path: 'docs/a.jpg' } }), { status: 200 }),
      () => new Response(bytesOf(600 * 1024), { status: 200, headers: { 'content-length': String(600 * 1024) } })
    ]);
    const fetcher = createBaleMediaFetcher({ token: 'TOK', fetchImpl: impl });

    const err = await fetcher.fetch('file-1').catch((e) => e);
    expect(err).toBeInstanceOf(FetchMediaError);
    expect(err.message).toMatch(/سقف مجاز/);
  });

  it('M3: بدنه استریمی بزرگ‌تر از سقف (بدون content-length) → FetchMediaError حجم', async () => {
    const { impl } = chainFetch([
      () => new Response(JSON.stringify({ ok: true, result: { file_path: 'docs/a.jpg' } }), { status: 200 }),
      () => streamResponse([bytesOf(400 * 1024), bytesOf(200 * 1024)])
    ]);
    const fetcher = createBaleMediaFetcher({ token: 'TOK', fetchImpl: impl });

    await expect(fetcher.fetch('file-1')).rejects.toThrow(/سقف مجاز/);
  });

  it('M4: فایل دقیقاً روی سقف ۵۱۲KB → موفق (مرز پذیرش)', async () => {
    const { impl } = chainFetch([
      () => new Response(JSON.stringify({ ok: true, result: { file_path: 'docs/a.jpg' } }), { status: 200 }),
      () => streamResponse([bytesOf(256 * 1024), bytesOf(256 * 1024)])
    ]);
    const fetcher = createBaleMediaFetcher({ token: 'TOK', fetchImpl: impl });

    const media = await fetcher.fetch('file-1');
    expect(media.bytes.byteLength).toBe(512 * 1024);
  });

  it('M5: getFile ناموفق → همان خطای شناسه فایل', async () => {
    const { impl } = chainFetch([
      () => new Response(JSON.stringify({ ok: false, description: 'bad file_id' }), { status: 400 })
    ]);
    const fetcher = createBaleMediaFetcher({ token: 'TOK', fetchImpl: impl });

    await expect(fetcher.fetch('file-1')).rejects.toThrow('دریافت شناسه فایل از بله ناموفق بود');
  });

  it('M6: بدنه خالی → خطای فایل خالی می‌ماند', async () => {
    const { impl } = chainFetch([
      () => new Response(JSON.stringify({ ok: true, result: { file_path: 'docs/a.jpg' } }), { status: 200 }),
      () => new Response(new Uint8Array(0), { status: 200 })
    ]);
    const fetcher = createBaleMediaFetcher({ token: 'TOK', fetchImpl: impl });

    await expect(fetcher.fetch('file-1')).rejects.toThrow('فایل دریافتی از بله خالی است');
  });
});
