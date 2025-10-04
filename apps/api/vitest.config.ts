import { defineConfig } from 'vitest/config';
import path from 'path';

export default defineConfig({
  test: {
    globals: true,
    environment: 'node',
    setupFiles: ['./src/test/setup.ts'],
  },
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
      '@autobotz-pm/types': path.resolve(__dirname, '../../packages/types/src'),
      '@autobotz-pm/db': path.resolve(__dirname, '../../packages/db/src'),
    },
  },
});