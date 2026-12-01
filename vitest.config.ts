import { defineConfig } from 'vitest/config';
import path from 'node:path';

export default defineConfig({
  css: { postcss: { plugins: [] } },
  test: {
    globals: true,
    environment: 'node',
    include: ['src/**/__tests__/**/*.test.ts', 'server/**/__tests__/**/*.test.ts'],
    server: {
      deps: {
        external: [/^node:/]
      }
    }
  },
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
      '@core': path.resolve(__dirname, './src/core'),
      '@domain': path.resolve(__dirname, './src/domain'),
      '@app': path.resolve(__dirname, './src/application'),
      '@sync/internal-sync': path.resolve(__dirname, './src/internal-sync'),
      '@sync/node-sync': path.resolve(__dirname, './src/node-sync'),
      '@sync/node-sync-client': path.resolve(__dirname, './src/node-sync-client'),
      '@sync/node-sync-runner': path.resolve(__dirname, './src/node-sync-runner'),
      '@sync/cloud-setup': path.resolve(__dirname, './src/cloud-setup')
    }
  }
});
