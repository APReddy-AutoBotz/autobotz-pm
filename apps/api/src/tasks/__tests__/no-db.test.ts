import { describe, it, expect } from 'vitest';

describe('No Database Test', () => {
  it('should work without database', () => {
    expect(true).toBe(true);
  });

  it('should be able to import db', async () => {
    const { db } = await import('@autobotz-pm/db');
    expect(db).toBeDefined();
  });
});
