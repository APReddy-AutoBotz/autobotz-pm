import { describe, it, expect } from 'vitest';
import { TaskService } from '../service';

describe('Simple Task Service Test', () => {
  it('should create TaskService instance', () => {
    const taskService = new TaskService();
    expect(taskService).toBeDefined();
  });

  it('should have getTaskDocuments method', () => {
    const taskService = new TaskService();
    expect(typeof taskService.getTaskDocuments).toBe('function');
  });

  it('should have linkTaskToDocuments method', () => {
    const taskService = new TaskService();
    expect(typeof taskService.linkTaskToDocuments).toBe('function');
  });
});
