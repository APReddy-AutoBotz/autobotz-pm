import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./setup-browser-tests.ts'],
    include: [
      'cross-browser-focus.test.ts',
      'browser-fixes-validation.test.ts'
    ]
  }
});