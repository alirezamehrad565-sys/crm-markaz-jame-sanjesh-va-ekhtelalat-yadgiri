import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

export const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
export const D1_OBJECT_CLASS = 'D1DatabaseObject';
export const D1_UNIQUE_KEY = `miniflare-${D1_OBJECT_CLASS}`;

export function d1DiskPath(dataDir) {
  return path.join(dataDir, 'd1');
}

export function d1SqlitePath(dataDir) {
  const dir = path.join(d1DiskPath(dataDir), D1_UNIQUE_KEY);
  const legacy = path.join(dir, '1ef2f391686e9f4a0ebc89b6b39d804aa83ca44ebdd90d82e5b605c183c4fa6c.sqlite');
  if (fs.existsSync(legacy)) return legacy;
  try {
    const real = fs.readdirSync(dir).filter((f) => f.endsWith('.sqlite') && !f.endsWith('-shm') && !f.endsWith('-wal'));
    if (real.length === 1) return path.join(dir, real[0]);
  } catch {}
  return legacy;
}
