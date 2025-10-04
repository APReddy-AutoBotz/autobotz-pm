import { describe, it, expect } from 'vitest';

describe('Service Import Test', () => {
  it('should import TaskService', async () => {
    const { TaskService } = await import('../service');
    expect(TaskService).toBeDefined();
  });

  it('should create TaskService instance', async () => {
    const { TaskService } = await import('../service');
    const taskService = new TaskService();
    expect(taskService).toBeDefined();
  });
});
