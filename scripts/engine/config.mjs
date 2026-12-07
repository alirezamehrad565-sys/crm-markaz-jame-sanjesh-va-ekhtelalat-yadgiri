import { createHash } from 'node:crypto';
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import mime from 'mime';

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const MINIFLARE_WORKERS = path.join(REPO_ROOT, 'node_modules/miniflare/dist/src/workers');

const DO_COMPAT_DATE = '2023-07-24';
const D1_OBJECT_CLASS = 'D1DatabaseObject';
const D1_UNIQUE_KEY = `miniflare-${D1_OBJECT_CLASS}`;

const HEADER_SIZE = 20;
const PATH_HASH_SIZE = 16;
const CONTENT_HASH_SIZE = 16;
const TAIL_SIZE = 8;
const CONTENT_HASH_OFFSET = PATH_HASH_SIZE;
const ENTRY_SIZE = PATH_HASH_SIZE + CONTENT_HASH_SIZE + TAIL_SIZE;
const IGNORED_ASSET_FILES = new Set(['.assetsignore', '_redirects', '_headers']);

function capnpText(value) {
  /* موج ۱.۲۷.۱۵۵ — گریز از موجی‌بیک: بایت‌گردیِ UTF-8 هر کاراکتر چندبایتی (تمام متن‌های
     فارسی و کلاس‌های regex نرمال‌سازی) را به کاراکتر Latin-1 دوباره-کدگذاری می‌کرد و در
     موتور محلی regexهای /[أإآ]/ و /[۰-۹]/ و رشته‌های خام فارسیِ باندل می‌شکستند
     (جست‌وجوی «آرمین» صفر می‌داد). حالا روی نقطه‌های کد می‌گردیم؛ نقطه‌های ≥۰x۸۰ عیناً
     می‌مانند و fs هنگام نوشتن capnp آن‌ها را UTF-8 درست می‌نویسد — کاراکتر همان کاراکتر.
     گریزهای کنترلی فقط برای بایت‌های ASCII معنا دارند و همان‌جا باقی‌اند. */
  let out = '"';
  for (const ch of String(value ?? '')) {
    const cp = ch.codePointAt(0);
    if (cp === 0x22) out += '\\"';
    else if (cp === 0x5c) out += '\\\\';
    else if (cp === 0x0a) out += '\\n';
    else if (cp === 0x0d) out += '\\r';
    else if (cp === 0x09) out += '\\t';
    else if (cp < 0x20 || cp === 0x7f) out += `\\x${cp.toString(16).padStart(2, '0')}`;
    else out += ch;
  }
  return `${out}"`;
}

function capnpData(bytes) {
  let out = '"';
  for (const byte of bytes) out += `\\x${byte.toString(16).padStart(2, '0')}`;
  return `${out}"`;
}

function jsonBinding(name, value) {
  return `(name = ${capnpText(name)}, json = ${capnpText(JSON.stringify(value))})`;
}

function textBinding(name, value) {
  return `(name = ${capnpText(name)}, text = ${capnpText(value)})`;
}

function serviceBinding(name, serviceName) {
  return `(name = ${capnpText(name)}, service = (name = ${capnpText(serviceName)}))`;
}

async function readWorkerFile(relativePath) {
  return fs.readFile(path.join(MINIFLARE_WORKERS, relativePath), 'utf8');
}

async function buildAssetManifest(directory) {
  const files = [];
  async function walk(dir) {
    for (const entry of await fs.readdir(dir, { withFileTypes: true })) {
      if (entry.isDirectory()) {
        await walk(path.join(dir, entry.name));
      } else if (entry.isFile()) {
        files.push(path.relative(directory, path.join(dir, entry.name)));
      }
    }
  }
  await walk(directory);
  const manifest = [];
  const assetsReverseMap = {};
  for (const relativeFile of files) {
    const normalized = `/${relativeFile.split(path.sep).join('/')}`;
    if (IGNORED_ASSET_FILES.has(path.basename(normalized))) continue;
    const absPath = path.join(directory, relativeFile);
    const stat = await fs.stat(absPath);
    if (stat.isSymbolicLink() || stat.isDirectory()) continue;
    const pathHash = createHash('sha256').update(normalized).digest().subarray(0, PATH_HASH_SIZE);
    const contentHash = createHash('sha256').update(`${absPath}${stat.mtimeMs}`).digest().subarray(0, PATH_HASH_SIZE);
    manifest.push({ pathHash, contentHash });
    let contentType = mime.getType(absPath);
    if (contentType && contentType.startsWith('text/') && !contentType.includes('charset')) {
      contentType = `${contentType}; charset=utf-8`;
    }
    assetsReverseMap[contentHash.toString('hex')] = { filePath: relativeFile, contentType };
  }
  manifest.sort((a, b) => Buffer.compare(a.pathHash, b.pathHash));
  const encoded = Buffer.alloc(HEADER_SIZE + manifest.length * ENTRY_SIZE);
  manifest.forEach((entry, i) => {
    const offset = HEADER_SIZE + i * ENTRY_SIZE;
    entry.pathHash.copy(encoded, offset);
    entry.contentHash.copy(encoded, offset + CONTENT_HASH_OFFSET);
  });
  return { encodedAssetManifest: encoded, assetsReverseMap };
}

function d1Binding(bindingName, dbServiceName) {
  return `(name = ${capnpText(bindingName)}, wrapped = (moduleName = "cloudflare-internal:d1-api", innerBindings = [${serviceBinding('fetcher', dbServiceName)}]))`;
}

async function moduleEntry(name, contents) {
  return `(name = ${capnpText(name)}, esModule = ${capnpText(contents)})`;
}

export async function buildEngineConfig(opts) {
  const { port, gamesPort = 8788, dataDir, authSecret } = opts;
  const bind = opts.bind ?? '127.0.0.1';
  const publicBase = opts.publicBase ?? `http://127.0.0.1:${port}`;
  return buildCapnpConfig({
    port,
    gamesPort,
    dataDir,
    publicDir: path.join(REPO_ROOT, 'public'),
    authSecret,
    env: 'development',
    bind,
    publicBase,
  });
}

export const DATA_DIR_TOKEN = '__CENTER_DATA_DIR__';
export const PUBLIC_DIR_TOKEN = '__CENTER_PUBLIC_DIR__';
export const AUTH_SECRET_TOKEN = '__CENTER_AUTH_SECRET__';
export const INSTALLER_MAIN_PORT = 8787;
export const INSTALLER_GAMES_PORT = 8788;

export async function buildInstallerCapnpTemplate({ publicDir }) {
  return buildCapnpConfig({
    port: INSTALLER_MAIN_PORT,
    gamesPort: INSTALLER_GAMES_PORT,
    dataDir: DATA_DIR_TOKEN,
    publicDir: PUBLIC_DIR_TOKEN,
    manifestPublicDir: publicDir,
    authSecret: AUTH_SECRET_TOKEN,
    env: 'production',
  });
}

async function buildCapnpConfig(opts) {
  const { port, gamesPort = 8788, dataDir, publicDir, manifestPublicDir = publicDir, authSecret, env, bind = '127.0.0.1' } = opts;
  const publicBase = opts.publicBase ?? `http://127.0.0.1:${port}`;
  const d1DiskPath = path.join(dataDir, 'd1');
  const { encodedAssetManifest, assetsReverseMap } = await buildAssetManifest(manifestPublicDir);

  const [databaseWorker, objectEntryWorker, assetsKvWorker, assetWorker, routerWorker, sharedModule, zodModule] = await Promise.all([
    readWorkerFile('d1/database.worker.js'),
    readWorkerFile('shared/object-entry.worker.js'),
    readWorkerFile('assets/assets-kv.worker.js'),
    readWorkerFile('assets/assets.worker.js'),
    readWorkerFile('assets/router.worker.js'),
    readWorkerFile('shared/index.worker.js'),
    readWorkerFile('shared/zod.worker.js'),
  ]);
  const [mainBundle, gamesBundle] = await Promise.all([
    fs.readFile(path.join(REPO_ROOT, 'worker/bundle.js'), 'utf8'),
    fs.readFile(path.join(REPO_ROOT, 'worker/games-bundle.js'), 'utf8'),
  ]);

  const assetConfig = {
    account_id: 'local',
    script_id: 'main',
    html_handling: 'auto-trailing-slash',
    not_found_handling: 'none',
  };
  const routerConfig = { account_id: 'local', script_id: 'main', has_user_worker: true, invoke_user_worker_ahead_of_assets: false };

  const d1Service = 'd1:db:main';
  const mainVars = [
    textBinding('ENV', env),
    textBinding('CF_ACCESS_TEAM_DOMAIN', ''),
    textBinding('CLINIC_NAME', 'مرکز جامع'),
    textBinding('PUBLIC_BASE_URL', publicBase),
    textBinding('AUTH_SECRET', authSecret),
    textBinding('CENTER_DESKTOP_ENGINE', '1'),
    textBinding('GAMES_HEALTH_URL', `http://127.0.0.1:${gamesPort}/health`),
  ];
  const gamesVars = [
    textBinding('ENV', env),
    textBinding('CF_ACCESS_TEAM_DOMAIN', ''),
    textBinding('PUBLIC_BASE_URL', publicBase),
    textBinding('AUTH_SECRET', authSecret),
  ];

  const services = [
    `(name = "main", worker = (compatibilityDate = "2025-01-01", compatibilityFlags = ["nodejs_compat"], bindings = [${d1Binding('DB', d1Service)}, ${serviceBinding('ASSETS', 'assets:main')}, ${mainVars.join(', ')}], modules = [${await moduleEntry('bundle.js', mainBundle)}]))`,
    `(name = "games", worker = (compatibilityDate = "2025-01-01", compatibilityFlags = ["nodejs_compat"], bindings = [${d1Binding('DB', d1Service)}, ${gamesVars.join(', ')}], modules = [${await moduleEntry('games-bundle.js', gamesBundle)}]))`,
    `(name = "d1:storage", disk = (path = ${capnpText(d1DiskPath)}, writable = true))`,
    `(name = "d1:db", worker = (compatibilityDate = ${capnpText(DO_COMPAT_DATE)}, compatibilityFlags = ["nodejs_compat", "experimental"], modules = [${await moduleEntry('database.worker.js', databaseWorker)}], durableObjectNamespaces = [(className = ${capnpText(D1_OBJECT_CLASS)}, uniqueKey = ${capnpText(D1_UNIQUE_KEY)})], durableObjectStorage = (localDisk = "d1:storage"), bindings = [${serviceBinding('MINIFLARE_BLOBS', 'd1:storage')}]))`,
    `(name = ${capnpText(d1Service)}, worker = (compatibilityDate = ${capnpText(DO_COMPAT_DATE)}, bindings = [(name = "MINIFLARE_NAMESPACE", text = "main"), (name = "MINIFLARE_OBJECT", durableObjectNamespace = (className = ${capnpText(D1_OBJECT_CLASS)}, serviceName = "d1:db"))], modules = [${await moduleEntry('object-entry.worker.js', objectEntryWorker)}]))`,
    `(name = "assets:storage", disk = (path = ${capnpText(publicDir)}, writable = true))`,
    `(name = "assets-kv:main", worker = (compatibilityDate = ${capnpText(DO_COMPAT_DATE)}, compatibilityFlags = ["nodejs_compat"], bindings = [${serviceBinding('MINIFLARE_BLOBS', 'assets:storage')}, ${jsonBinding('ASSETS_REVERSE_MAP', assetsReverseMap)}], modules = [${await moduleEntry('assets-kv-worker.mjs', assetsKvWorker)}]))`,
    `(name = "assets:main", worker = (compatibilityDate = "2024-07-31", compatibilityFlags = ["nodejs_compat"], bindings = [(name = "ASSETS_KV_NAMESPACE", kvNamespace = "assets-kv:main"), (name = "ASSETS_MANIFEST", data = ${capnpData(encodedAssetManifest)}), ${jsonBinding('CONFIG', assetConfig)}], modules = [${await moduleEntry('asset-worker.mjs', assetWorker)}]))`,
    `(name = "assets:router:main", worker = (compatibilityDate = "2024-07-31", compatibilityFlags = ["nodejs_compat", "no_nodejs_compat_v2"], bindings = [${serviceBinding('ASSET_WORKER', 'assets:main')}, ${serviceBinding('USER_WORKER', 'main')}, ${jsonBinding('CONFIG', routerConfig)}], modules = [${await moduleEntry('router-worker.mjs', routerWorker)}]))`,
  ];

  const extensions = `(modules = [${await moduleEntry('miniflare:shared', sharedModule)}, ${await moduleEntry('miniflare:zod', zodModule)}])`;

  const sockets = [
    `(name = "main", address = "${bind}:${port}", http = (), service = (name = "assets:router:main"))`,
    `(name = "games", address = "${bind}:${gamesPort}", http = (), service = (name = "games"))`,
  ];

  return `using W = import "/workerd/workerd.capnp";\nconst config :W.Config = (\n  services = [\n    ${services.join(',\n    ')}\n  ],\n  sockets = [\n    ${sockets.join(',\n    ')}\n  ],\n  extensions = [${extensions}]\n);\n`;
}

export { REPO_ROOT };
