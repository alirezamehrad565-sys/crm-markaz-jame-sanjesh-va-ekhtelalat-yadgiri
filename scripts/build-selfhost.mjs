import { build } from 'esbuild';

const common = {
  bundle: true,
  platform: 'node',
  format: 'esm',
  target: 'node22',
  tsconfig: 'tsconfig.json',
  sourcemap: false,
  logLevel: 'info',
  packages: undefined,
  external: ['@cloudflare/workers-types']
};

await Promise.all([
  build({
    ...common,
    entryPoints: ['server/node-main.ts'],
    outfile: 'dist/server.js'
  }),
  build({
    ...common,
    entryPoints: ['server/cli.ts'],
    outfile: 'dist/cli.js'
  })
]);

console.log('✓ dist/server.js + dist/cli.js ساخته شد');
