import { describe, it, expect } from 'vitest';

describe('Import Test', () => {
  it('should import validation schemas', async () => {
    const { TaskFilterSchema } = await import('../validation.js');
    expect(TaskFilterSchema).toBeDefined();
  });
});
