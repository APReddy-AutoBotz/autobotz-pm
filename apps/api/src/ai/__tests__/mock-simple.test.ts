// Simple tests for MockAIProvider
import { describe, it, expect } from 'vitest';
import { MockAIProvider } from '../providers/mock.js';

describe('MockAIProvider - Simple Tests', () => {
  const provider = new MockAIProvider();

  it('should create a provider instance', () => {
    expect(provider).toBeDefined();
  });

  it('should convert specification to tasks', async () => {
    const specification = 'Implement user authentication';
    const tasks = await provider.specToTasks(specification);

    expect(tasks).toHaveLength(1);
    expect(tasks[0].title).toContain('Implement user authentication');
    expect(tasks[0].status).toBe('TODO');
    expect(tasks[0].priority).toBe('MEDIUM');
  });

  it('should convert email to task', async () => {
    const emailContent = 'Subject: Fix bug\nThis is urgent priority';
    const task = await provider.emailToTask(emailContent);

    expect(task.title).toBe('Fix bug');
    expect(task.status).toBe('TODO');
    expect(task.priority).toBe('URGENT');
  });

  it('should generate standup synthesis', async () => {
    const activities = [
      {
        id: '1',
        action: 'CREATE',
        entityType: 'Task',
        entityId: 'task1',
        changes: null,
        userId: 'user1',
        orgId: 'org1',
        createdAt: new Date()
      }
    ];

    const synthesis = await provider.standupSynthesis(activities);

    expect(synthesis).toContain('Daily Standup Summary');
    expect(synthesis).toContain('1 actions');
  });
});
