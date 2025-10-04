import { describe, it, expect, vi } from 'vitest';

describe('Minimal Test', () => {
  it('should work', () => {
    expect(1 + 1).toBe(2);
  });

  it('should import TaskService', async () => {
    try {
      const module = await import('../service');
      expect(module.TaskService).toBeDefined();
    } catch (error) {
      console.error('Import error:', error);
      throw error;
    }
  });
});
