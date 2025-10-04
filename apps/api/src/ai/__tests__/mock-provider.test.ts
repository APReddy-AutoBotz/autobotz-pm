// Tests for MockAIProvider
import { describe, it, expect } from 'vitest';
import { MockAIProvider } from '../providers/mock.js';

describe('MockAIProvider', () => {
  const provider = new MockAIProvider();

  describe('specToTasks', () => {
    it('should convert specification to task suggestions', async () => {
      const specification = `
        Feature: User Authentication
        - Implement login functionality
        - Add password reset
        - Create user registration
      `;

      const tasks = await provider.specToTasks(specification);

      expect(tasks).toHaveLength(3);
      expect(tasks[0]).toMatchObject({
        title: expect.stringContaining('Feature: User Authentication'),
        description: expect.stringContaining('Generated from specification'),
        status: 'TODO',
        priority: 'MEDIUM',
        position: 0
      });
    });

    it('should return at least one task for empty specification', async () => {
      const tasks = await provider.specToTasks('');

      expect(tasks).toHaveLength(1);
      expect(tasks[0]).toMatchObject({
        title: 'Implement specification requirements',
        description: 'Review and implement the provided specification',
        status: 'TODO',
        priority: 'MEDIUM'
      });
    });

    it('should limit tasks to maximum of 5', async () => {
      const specification = Array(10).fill('Task requirement line').join('\n');
      const tasks = await provider.specToTasks(specification);

      expect(tasks.length).toBeLessThanOrEqual(5);
    });

    it('should handle long lines by truncating titles', async () => {
      const longLine = 'A'.repeat(100);
      const tasks = await provider.specToTasks(longLine);

      expect(tasks[0].title).toHaveLength(57); // 'Task: ' + 50 chars + '...'
      expect(tasks[0].title).toContain('...');
    });
  });

  describe('emailToTask', () => {
    it('should extract task from email content', async () => {
      const emailContent = `
        Subject: Fix critical bug in payment system
        
        We need to address the payment processing issue urgently.
        This is blocking customer transactions.
        
        Due by 2024-12-31
        High priority
      `;

      const task = await provider.emailToTask(emailContent);

      expect(task).toMatchObject({
        title: 'Fix critical bug in payment system',
        description: expect.stringContaining('payment processing issue'),
        status: 'TODO',
        priority: 'HIGH',
        dueDate: new Date('2024-12-31')
      });
    });

    it('should handle email without subject', async () => {
      const emailContent = 'Please review the documentation and provide feedback.';
      const task = await provider.emailToTask(emailContent);

      expect(task.title).toBe('Please review the documentation and provide feedback.');
      expect(task.priority).toBe(Priority.MEDIUM);
    });

    it('should parse different priority levels', async () => {
      const urgentEmail = 'This is urgent priority task';
      const lowEmail = 'This is low priority task';
      const mediumEmail = 'This is medium priority task';

      const urgentTask = await provider.emailToTask(urgentEmail);
      const lowTask = await provider.emailToTask(lowEmail);
      const mediumTask = await provider.emailToTask(mediumEmail);

      expect(urgentTask.priority).toBe('URGENT');
      expect(lowTask.priority).toBe('LOW');
      expect(mediumTask.priority).toBe('MEDIUM');
    });

    it('should truncate long email content', async () => {
      const longContent = 'A'.repeat(1000);
      const task = await provider.emailToTask(longContent);

      expect(task.description).toHaveLength(503); // 500 chars + '...'
      expect(task.description).toContain('...');
    });

    it('should parse different date formats', async () => {
      const email1 = 'Due by 12/31/2024';
      const email2 = 'Due by 2024-12-31';

      const task1 = await provider.emailToTask(email1);
      const task2 = await provider.emailToTask(email2);

      expect(task1.dueDate).toEqual(new Date('12/31/2024'));
      expect(task2.dueDate).toEqual(new Date('2024-12-31'));
    });
  });

  describe('standupSynthesis', () => {
    it('should return message for empty activities', async () => {
      const synthesis = await provider.standupSynthesis([]);
      expect(synthesis).toBe('No recent activity to summarize.');
    });

    it('should generate synthesis from activities', async () => {
      const activities = [
        {
          id: '1',
          action: 'CREATE',
          entityType: 'Task',
          entityId: 'task1',
          changes: null,
          userId: 'user1',
          orgId: 'org1',
          createdAt: new Date('2024-01-01T10:00:00Z')
        },
        {
          id: '2',
          action: 'UPDATE',
          entityType: 'Task',
          entityId: 'task2',
          changes: null,
          userId: 'user1',
          orgId: 'org1',
          createdAt: new Date('2024-01-01T11:00:00Z')
        },
        {
          id: '3',
          action: 'CREATE',
          entityType: 'Project',
          entityId: 'project1',
          changes: null,
          userId: 'user2',
          orgId: 'org1',
          createdAt: new Date('2024-01-01T12:00:00Z')
        }
      ];

      const synthesis = await provider.standupSynthesis(activities);

      expect(synthesis).toContain('Daily Standup Summary');
      expect(synthesis).toContain('3 actions across 2 entity types');
      expect(synthesis).toContain('CREATE: 2 times');
      expect(synthesis).toContain('UPDATE: 1 times');
      expect(synthesis).toContain('Task');
      expect(synthesis).toContain('Project');
    });

    it('should limit key activities to top 5', async () => {
      const activities = Array(10).fill(null).map((_, i) => ({
        id: `${i}`,
        action: `ACTION_${i}`,
        entityType: 'Task',
        entityId: `task${i}`,
        changes: null,
        userId: 'user1',
        orgId: 'org1',
        createdAt: new Date()
      }));

      const synthesis = await provider.standupSynthesis(activities);
      const actionLines = synthesis.split('\n').filter(line => line.includes('times'));
      
      expect(actionLines.length).toBeLessThanOrEqual(5);
    });

    it('should show recent activities', async () => {
      const activities = [
        {
          id: '1',
          action: 'CREATE',
          entityType: 'Task',
          entityId: 'task1',
          changes: null,
          userId: 'user1',
          orgId: 'org1',
          createdAt: new Date('2024-01-01T10:00:00Z')
        }
      ];

      const synthesis = await provider.standupSynthesis(activities);
      
      expect(synthesis).toContain('Recent Activity');
      expect(synthesis).toContain('CREATE on Task');
    });
  });
});
