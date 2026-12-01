import { createServer } from 'node:http';
import { existsSync, readdirSync, readFileSync, renameSync, statSync, unlinkSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { makeD1 } from './d1.mjs';
import { bootUrlsOf, defaultPublicBaseOf, lanIPv4sOf } from './lan.mjs';

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript',
  '.mjs': 'application/javascript',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
  '.webmanifest': 'application/manifest+json',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.ttf': 'font/ttf',
  '.txt': 'text/plain; charset=utf-8',
  '.map': 'application/json',
  '.csv': 'text/csv; charset=utf-8',
  '.zip': 'application/zip',
};

function serveStatic(publicDir, pathname, method) {
  let p = pathname;
  try { p = decodeURIComponent(p); } catch { return null; }
  if (p === '/' || p === '') p = '/index.html';
  const base = path.normalize(publicDir + path.sep);
  const abs = path.normalize(path.join(publicDir, p));
  if (abs !== path.normalize(publicDir) && !abs.startsWith(base)) return null;
  let file = abs;
  try {
    if (statSync(file).isDirectory()) {
      const idx = path.join(file, 'index.html');
      if (!existsSync(idx)) return null;
      file = idx;
    }
  } catch {
    return null;
  }
  if (!existsSync(file)) return null;
  const ext = path.extname(file).toLowerCase();
  const headers = {
    'content-type': MIME[ext] ?? 'application/octet-stream',
    'cache-control': p.startsWith('/assets/') ? 'public, max-age=31536000, immutable' : 'no-cache',
  };
  const body = method === 'HEAD' ? undefined : readFileSync(file);
  return new Response(body, { status: 200, headers });
}

async function toWebRequest(req, url) {
  const headers = new Headers();
  for (const [k, v] of Object.entries(req.headers)) {
    if (k === 'set-cookie') continue;
    headers.set(k, Array.isArray(v) ? v.join(', ') : String(v));
  }
  const method = req.method.toUpperCase();
  let body;
  if (method !== 'GET' && method !== 'HEAD') {
    const chunks = [];
    for await (const c of req) chunks.push(c);
    const buf = Buffer.concat(chunks);
    if (buf.length > 0) body = buf;
  }
  return new Request(url, { method, headers, body });
}

async function writeWebResponse(res, response) {
  const headers = { ...Object.fromEntries(response.headers) };
  const setCookies = typeof response.headers.getSetCookie === 'function' ? response.headers.getSetCookie() : [];
  if (setCookies.length > 0) delete headers['set-cookie'];
  for (const c of setCookies) res.appendHeader('set-cookie', c);
  res.writeHead(response.status, response.statusText || undefined, headers);
  if (reqHead(res.req?.method)) {
    res.end();
    return;
  }
  if (response.body) {
    try {
      for await (const chunk of response.body) res.write(chunk);
    } catch (e) {
      if (!res.writableEnded) try { res.end(); } catch {}
      throw e;
    }
  }
  res.end();
}
const reqHead = (m) => String(m ?? '').toUpperCase() === 'HEAD';

const CLOUD_FILE_RE = /^(cloud-config\.json|sync-state\.json|cloud-sync-(pre|clone)-[A-Za-z0-9._-]+\.json)$/;
function makeCloudFsIO(dataDir) {
  if (!dataDir) return null;
  const safeName = (name) => typeof name === 'string' && CLOUD_FILE_RE.test(name);
  return {
    readText: async (name) => {
      if (!safeName(name)) throw new Error(`نام فایل ابری مجاز نیست: ${String(name).slice(0, 64)}`);
      try { return readFileSync(path.join(dataDir, name), 'utf8'); } catch { return null; }
    },
    writeText: async (name, text) => {
      if (!safeName(name)) throw new Error(`نام فایل ابری مجاز نیست: ${String(name).slice(0, 64)}`);
      const target = path.join(dataDir, name);
      const tmp = `${target}.tmp`;
      writeFileSync(tmp, String(text), 'utf8');
      try {
        renameSync(tmp, target);
      } catch (err) {
        try { unlinkSync(tmp); } catch {}
        throw err;
      }
    },
    remove: async (name) => {
      if (!safeName(name)) throw new Error(`نام فایل ابری مجاز نیست: ${String(name).slice(0, 64)}`);
      try { unlinkSync(path.join(dataDir, name)); } catch {}
    },
    list: async (prefix) => {
      try {
        return readdirSync(dataDir)
          .filter((n) => typeof n === 'string' && n.startsWith(prefix) && CLOUD_FILE_RE.test(n))
          .sort()
          .reverse();
      } catch {
        return [];
      }
    },
    dir: () => dataDir,
  };
}

function makeCloudProvision(centralWorkerPath, schemaSqlPath, webAssetsReader) {
  if (!centralWorkerPath || !schemaSqlPath) return null;
  const fileOk = (p) => {
    try { return statSync(p).isFile(); } catch { return false; }
  };
  if (!fileOk(centralWorkerPath) || !fileOk(schemaSqlPath)) return null;
  return {
    readCentralWorker: async () => {
      try { return readFileSync(centralWorkerPath, 'utf8'); } catch { return null; }
    },
    readSchemaSql: async () => {
      try { return readFileSync(schemaSqlPath, 'utf8'); } catch { return null; }
    },
    ...(typeof webAssetsReader === 'function' ? { readWebAssets: webAssetsReader } : {}),
  };
}

const WEB_ASSETS_MAX_FILES = 250;
const WEB_ASSETS_MAX_FILE_BYTES = 8 * 1024 * 1024;
const WEB_ASSETS_MAX_TOTAL_BYTES = 20 * 1024 * 1024;

export function makeWebAssetsReader(publicDir) {
  if (!publicDir) return null;
  const base = path.resolve(publicDir);
  return async function readWebAssets() {
    const files = [];
    let totalBytes = 0;
    let refused = '';
    const underBase = (abs) => abs === base || abs.startsWith(base + path.sep);
    const relOf = (abs) => path.relative(base, abs).split(path.sep).join('/');
    const visit = (dir) => {
      if (refused) return;
      if (files.length >= WEB_ASSETS_MAX_FILES) {
        refused = 'شمار فایل‌های public از ۲۵۰ گذشت';
        return;
      }
      let entries;
      try {
        entries = readdirSync(dir, { withFileTypes: true });
      } catch {
        return;
      }
      for (const e of entries) {
        if (refused) return;
        if (e.name.startsWith('.')) continue;
        const abs = path.resolve(dir, e.name);
        if (!underBase(abs)) {
          refused = 'مسیری بیرون از پوشهٔ public دیده شد';
          return;
        }
        if (e.isDirectory()) {
          visit(abs);
          continue;
        }
        if (!e.isFile()) continue;
        let size = 0;
        try { size = statSync(abs).size; } catch { continue; }
        if (size > WEB_ASSETS_MAX_FILE_BYTES) {
          refused = `فایل «${relOf(abs)}» از سقف ۸ مگابایت بزرگ‌تر است`;
          return;
        }
        if (totalBytes + size > WEB_ASSETS_MAX_TOTAL_BYTES) {
          refused = 'مجموع دارایی‌های public از سقف ۲۰ مگابایت گذشت';
          return;
        }
        let buf;
        try { buf = readFileSync(abs); } catch { continue; }
        totalBytes += size;
        files.push({ path: relOf(abs), bytes: new Uint8Array(buf.buffer, buf.byteOffset, buf.byteLength) });
      }
    };
    visit(base);
    if (refused) {
      console.warn(`[engine] دارایی‌های وب بارگذاری نشد — ${refused} (provision بدون وب ادامه می‌یابد)`);
      return null;
    }
    return files;
  };
}

export async function startAdapterEngine(opts) {
  const { port, gamesPort, dbPath, mainBundle, gamesBundle, publicDir, log, bind } = opts;
  const host = bind ?? '127.0.0.1';
  const bindings = opts.bindings ?? {};
  const mainMod = await import(pathToFileURL(mainBundle).href);
  const gamesMod = await import(pathToFileURL(gamesBundle).href);
  if (typeof mainMod.default?.fetch !== 'function' || typeof gamesMod.default?.fetch !== 'function') {
    throw new Error('باندل ورکر شکل موردانتظار ({ fetch }) ندارد — بازسازی باندل‌ها لازم است');
  }

  const DB = makeD1(dbPath, { log });
  const cloudFs = makeCloudFsIO(bindings.dataDir);
  const lanIps = lanIPv4sOf();
  const lanInfo = {
    host,
    port,
    games_port: gamesPort,
    lan_ips: lanIps,
    main_urls: lanIps.map((ip) => `http://${ip}:${port}`),
    local_url: `http://127.0.0.1:${port}`,
    games_urls: lanIps.map((ip) => `http://${ip}:${gamesPort}`),
    games_local_url: `http://127.0.0.1:${gamesPort}`,
    boot_at: new Date().toISOString(),
  };
  const mainEnv = {
    DB,
    ENV: 'production',
    CF_ACCESS_TEAM_DOMAIN: bindings.cfAccessTeamDomain ?? '',
    CLINIC_NAME: bindings.clinicName ?? 'مرکز جامع',
    PUBLIC_BASE_URL: bindings.publicBaseUrl ?? defaultPublicBaseOf(host, port),
    AUTH_SECRET: bindings.authSecret,
    CENTER_DESKTOP_ENGINE: '1',
    GAMES_HEALTH_URL: bindings.gamesHealthUrl ?? `http://127.0.0.1:${gamesPort}/health`,
    CLOUD_FS: cloudFs,
    CLOUD_PROVISION: makeCloudProvision(bindings.centralWorkerPath, bindings.centralSchemaPath, bindings.webAssetsReader),
    ENGINE_CLOUD_SECRET: typeof bindings.engineCloudSecret === 'string' ? bindings.engineCloudSecret : '',
    LAN_INFO: JSON.stringify(lanInfo),
  };
  const gamesEnv = {
    DB,
    ENV: 'production',
    CF_ACCESS_TEAM_DOMAIN: bindings.cfAccessTeamDomain ?? '',
    PUBLIC_BASE_URL: bindings.publicBaseUrl ?? defaultPublicBaseOf(host, port),
    AUTH_SECRET: bindings.authSecret,
  };

  const makeCtx = () => {
    const pending = [];
    return {
      waitUntil: (p) => pending.push(Promise.resolve(p).catch(() => {})),
      passThroughOnException: () => {},
      abort: () => {},
      done: () => Promise.allSettled(pending),
    };
  };

  const mainServer = createServer(async (req, res) => {
    const url = new URL(req.url ?? '/', `http://127.0.0.1:${port}`);
    try {
      let response = null;
      if (req.method === 'GET' || req.method === 'HEAD') {
        response = serveStatic(publicDir, url.pathname, req.method);
      }
      if (!response) {
        const request = await toWebRequest(req, url);
        const ctx = makeCtx();
        response = await mainMod.default.fetch(request, mainEnv, ctx);
        await ctx.done();
      }
      if (!response) response = new Response(JSON.stringify({ ok: false, error: 'no response from worker' }), { status: 500, headers: { 'content-type': 'application/json; charset=utf-8' } });
      await writeWebResponse(res, response);
    } catch (err) {
      log?.(`خطای پردازش درخواست ${req.method} ${url.pathname}: ${err?.stack ?? err}`);
      if (!res.headersSent) {
        res.writeHead(500, { 'content-type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ ok: false, error: 'internal engine error' }));
      } else {
        try { res.end(); } catch {}
      }
    }
  });

  const gamesServer = createServer(async (req, res) => {
    const url = new URL(req.url ?? '/', `http://127.0.0.1:${gamesPort}`);
    try {
      const request = await toWebRequest(req, url);
      const ctx = makeCtx();
      const response = await gamesMod.default.fetch(request, gamesEnv, ctx);
      await ctx.done();
      await writeWebResponse(res, response ?? new Response('no response from games worker', { status: 500 }));
    } catch (err) {
      log?.(`خطای پردازش بازی‌ها ${req.method} ${url.pathname}: ${err?.stack ?? err}`);
      if (!res.headersSent) {
        res.writeHead(500, { 'content-type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ ok: false, error: 'internal games engine error' }));
      } else {
        try { res.end(); } catch {}
      }
    }
  });

  const listen = (srv, p, name) => new Promise((resolve, reject) => {
    srv.once('error', reject);
    srv.listen(p, host, () => {
      log?.(`سرویس ${name} روی پورت ${p} راه افتاد`);
      resolve();
    });
  });

  await listen(mainServer, port, 'اصلی');
  try {
    await listen(gamesServer, gamesPort, 'بازی‌ها');
  } catch (err) {
    try { mainServer.close(); mainServer.closeAllConnections(); } catch {}
    throw err;
  }

  for (const url of bootUrlsOf(host, port)) log?.(`نشانی سرویس اصلی: ${url}`);
  if (host === '0.0.0.0' || host === '::') {
    log?.('اگر از موبایل/دستگاه دیگر باز نشد: در فایروال ویندوز برای Node (یا پورت 8787) اجازهٔ ورودی بدهید');
  }

  return {
    close: async () => {
      await Promise.allSettled([
        new Promise((r) => { try { mainServer.closeAllConnections(); mainServer.close(() => r()); } catch { r(); } }),
        new Promise((r) => { try { gamesServer.closeAllConnections(); gamesServer.close(() => r()); } catch { r(); } }),
      ]);
      DB.close();
    },
  };
}
