// Test setup file for database tests
import { beforeAll, afterAll } from 'vitest';

beforeAll(async () => {
  // Global test setup
  process.env.DATABASE_URL = 'file::memory:?cache=shared';
});

afterAll(async () => {
  // Global test cleanup
});