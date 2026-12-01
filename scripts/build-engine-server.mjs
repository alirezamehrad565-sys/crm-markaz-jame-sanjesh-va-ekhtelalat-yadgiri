#!/usr/bin/env node
import { build } from 'esbuild';
import { statSync } from 'node:fs';
import path from 'node:path';

const root = new URL('..', import.meta.url).pathname;
const out = path.join(root, 'scripts/engine/engine-server.js');

await build({
  entryPoints: [path.join(root, 'scripts/engine/engine-server-entry.mjs')],
  outfile: out,
  bundle: true,
  platform: 'node',
  format: 'esm',
  target: 'node22',
  charset: 'utf8',
  legalComments: 'none',
  logLevel: 'info',
  define: { IS_ENGINE_BUNDLE: 'true' },
});

const bytes = statSync(out).size;
console.log(`✓ engine-server.js بسته شد — ${bytes} bytes`);
