import { defineConfig } from 'vitest/config';
import path from 'path';

export default defineConfig({
  test: {
    name: 'e2e',
    root: '.',
    testTimeout: 60000,
    hookTimeout: 30000,
    setupFiles: ['./setup.ts'],
    globalSetup: './global-setup.ts',
    environment: 'node',
    pool: 'forks',
    poolOptions: {
      forks: {
        singleFork: true
      }
    },
    coverage: {
      provider: 'v8',
      reporter: ['text', 'json', 'html'],
      exclude: [
        'node_modules/**',
        'dist/**',
        '**/*.test.ts',
        '**/*.spec.ts',
        'tests/**'
      ]
    },
    reporters: ['verbose', 'json'],
    outputFile: {
      json: './test-results/e2e-results.json'
    }
  },
  resolve: {
    alias: {
      '@': path.resolve(__dirname, '../../'),
      '@autobotz-pm/db': path.resolve(__dirname, '../../packages/db/src'),
      '@autobotz-pm/types': path.resolve(__dirname, '../../packages/types/src'),
      '@autobotz-pm/ui': path.resolve(__dirname, '../../packages/ui/src')
    }
  }
});