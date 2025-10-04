import { defineConfig } from 'vitest/config'
import path from 'path'

export default defineConfig({
  test: {
    globals: true,
    environment: 'node',
    setupFiles: ['./setup.ts'],
    testTimeout: 30000,
    hookTimeout: 10000,
    teardownTimeout: 10000,
    isolate: false,
    pool: 'forks',
    poolOptions: {
      forks: {
        singleFork: true
      }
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
})