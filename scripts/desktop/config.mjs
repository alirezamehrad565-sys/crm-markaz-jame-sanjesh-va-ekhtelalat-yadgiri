import path from 'node:path';

export const PINNED_WORKERD_VERSION = '1.20250718.0';

export const TARGET_NPM_PACKAGE = {
  'x86_64-pc-windows-msvc': '@cloudflare/workerd-windows-64',
  'x86_64-unknown-linux-gnu': '@cloudflare/workerd-linux-64',
  'aarch64-apple-darwin': '@cloudflare/workerd-darwin-arm64',
  'x86_64-apple-darwin': '@cloudflare/workerd-darwin-64',
};

export function sidecarFileName(target) {
  const ext = target.includes('windows') ? '.exe' : '';
  return `workerd-${target}${ext}`;
}

export const TAURI_DIR = 'desktop/src-tauri';
export const SIDECAR_DIR = 'binaries';
export const RESOURCES_ENGINE_DIR = 'resources/engine';
export const CAPNP_TEMPLATE_NAME = 'workerd.capnp.template';
export const D1_SEED_DIR = 'd1-seed';
export const PUBLIC_DIR_NAME = 'public';
export const MANIFEST_NAME = 'engine-runtime-manifest.json';

export function installerPaths(repoRoot) {
  const tauri = path.join(repoRoot, TAURI_DIR);
  return {
    tauriDir: tauri,
    sidecarDir: path.join(tauri, SIDECAR_DIR),
    resourcesEngineDir: path.join(tauri, RESOURCES_ENGINE_DIR),
    capnpTemplate: path.join(tauri, RESOURCES_ENGINE_DIR, CAPNP_TEMPLATE_NAME),
    d1SeedDir: path.join(tauri, RESOURCES_ENGINE_DIR, D1_SEED_DIR),
    publicDir: path.join(tauri, RESOURCES_ENGINE_DIR, PUBLIC_DIR_NAME),
    manifest: path.join(tauri, RESOURCES_ENGINE_DIR, MANIFEST_NAME),
  };
}
