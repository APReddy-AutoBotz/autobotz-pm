import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { PrismaClient } from '@prisma/client';
import { WebhookEventEmitter } from '../event-emitter';

// Mock fetch
global.fetch = vi.fn();

describe('Webhook Integration', () => {
  let prisma: PrismaClient;
  let eventEmitter: WebhookEventEmitter;

  beforeEach(() => {
    prisma = new PrismaClient();
    eventEmitter = WebhookEventEmitter.getInstance(prisma);

    // Mock Prisma methods
    vi.spyOn(prisma.webhook, 'findMany').mockResolvedValue([]);
    vi.spyOn(prisma.integration, 'findMany').mockResolvedValue([]);
    vi.spyOn(prisma.webhookDelivery, 'create').mockResolvedValue({} as any);
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  describe('WebhookEventEmitter', () => {
    it('should be a singleton', () => {
      const instance1 = WebhookEventEmitter.getInstance(prisma);
      const instance2 = WebhookEventEmitter.getInstance(prisma);
      
      expect(instance1).toBe(instance2);
    });

    it('should emit document created event', async () => {
      const document = {
        id: 'doc1',
        title: 'Test Document',
        type: 'BRD',
        status: 'DRAFT',
        author: { id: 'user1', name: 'John Doe', email: 'john@example.com' }
      };

      const result = await eventEmitter.emitDocumentCreated(document, 'org1');

      expect(result.webhookDeliveries).toEqual([]);
      expect(result.integrationDeliveries).toEqual([]);
      expect(result.totalDeliveries).toBe(0);
    });

    it('should emit task created event', async () => {
      const task = {
        id: 'task1',
        title: 'Test Task',
        status: 'TODO',
        priority: 'MEDIUM',
        assignee: { id: 'user1', name: 'John Doe', email: 'john@example.com' }
      };

      const result = await eventEmitter.emitTaskCreated(task, 'org1');

      expect(result.webhookDeliveries).toEqual([]);
      expect(result.integrationDeliveries).toEqual([]);
      expect(result.totalDeliveries).toBe(0);
    });

    it('should emit project created event', async () => {
      const project = {
        id: 'project1',
        name: 'Test Project',
        description: 'A test project'
      };

      const result = await eventEmitter.emitProjectCreated(project, 'org1');

      expect(result.webhookDeliveries).toEqual([]);
      expect(result.integrationDeliveries).toEqual([]);
      expect(result.totalDeliveries).toBe(0);
    });

    it('should handle errors gracefully', async () => {
      vi.spyOn(prisma.webhook, 'findMany').mockRejectedValue(new Error('Database error'));

      const document = {
        id: 'doc1',
        title: 'Test Document',
        type: 'BRD',
        status: 'DRAFT',
        author: { id: 'user1', name: 'John Doe', email: 'john@example.com' }
      };

      const result = await eventEmitter.emitDocumentCreated(document, 'org1');

      expect(result.error).toBe('Database error');
      expect(result.totalDeliveries).toBe(0);
    });
  });

  describe('Event payload formatting', () => {
    it('should format document event payload correctly', async () => {
      const document = {
        id: 'doc1',
        title: 'Test Document',
        type: 'BRD',
        status: 'DRAFT',
        author: { id: 'user1', name: 'John Doe', email: 'john@example.com' }
      };

      await eventEmitter.emitDocumentCreated(document, 'org1');

      expect(prisma.webhook.findMany).toHaveBeenCalledWith({
        where: {
          orgId: 'org1',
          active: true,
          events: {
            has: 'document.created'
          }
        }
      });
    });

    it('should format task event payload correctly', async () => {
      const task = {
        id: 'task1',
        title: 'Test Task',
        status: 'COMPLETED',
        priority: 'HIGH',
        assignee: { id: 'user1', name: 'John Doe', email: 'john@example.com' }
      };

      await eventEmitter.emitTaskCompleted(task, 'org1');

      expect(prisma.webhook.findMany).toHaveBeenCalledWith({
        where: {
          orgId: 'org1',
          active: true,
          events: {
            has: 'task.completed'
          }
        }
      });
    });

    it('should format comment event payload correctly', async () => {
      const comment = {
        id: 'comment1',
        content: 'This is a test comment',
        author: { id: 'user1', name: 'John Doe', email: 'john@example.com' },
        task: { id: 'task1', title: 'Test Task' }
      };

      await eventEmitter.emitCommentCreated(comment, 'org1');

      expect(prisma.webhook.findMany).toHaveBeenCalledWith({
        where: {
          orgId: 'org1',
          active: true,
          events: {
            has: 'comment.created'
          }
        }
      });
    });
  });

  describe('Integration with webhooks and integrations', () => {
    beforeEach(() => {
      vi.mocked(fetch).mockResolvedValue({
        ok: true,
        status: 200,
        text: () => Promise.resolve('OK')
      } as Response);
    });

    it('should trigger both webhooks and integrations', async () => {
      const mockWebhook = {
        id: 'webhook1',
        url: 'https://example.com/webhook',
        events: ['document.created'],
        secret: 'test-secret',
        active: true,
        orgId: 'org1'
      };

      const mockIntegration = {
        id: 'integration1',
        type: 'slack',
        name: 'Slack Integration',
        config: {
          webhookUrl: 'https://hooks.slack.com/services/test',
          channel: '#general',
          username: 'AutoBotZ PM',
          iconEmoji: ':robot_face:'
        },
        events: ['document.created'],
        active: true,
        orgId: 'org1'
      };

      vi.spyOn(prisma.webhook, 'findMany').mockResolvedValue([mockWebhook]);
      vi.spyOn(prisma.integration, 'findMany').mockResolvedValue([mockIntegration]);

      const document = {
        id: 'doc1',
        title: 'Test Document',
        type: 'BRD',
        status: 'DRAFT',
        author: { id: 'user1', name: 'John Doe', email: 'john@example.com' }
      };

      const result = await eventEmitter.emitDocumentCreated(document, 'org1');

      expect(result.totalDeliveries).toBe(2);
      expect(fetch).toHaveBeenCalledTimes(2);
    });

    it('should handle mixed success and failure', async () => {
      const mockWebhook = {
        id: 'webhook1',
        url: 'https://example.com/webhook',
        events: ['document.created'],
        secret: 'test-secret',
        active: true,
        orgId: 'org1'
      };

      const mockIntegration = {
        id: 'integration1',
        type: 'slack',
        name: 'Slack Integration',
        config: {
          webhookUrl: 'https://hooks.slack.com/services/test',
          channel: '#general'
        },
        events: ['document.created'],
        active: true,
        orgId: 'org1'
      };

      vi.spyOn(prisma.webhook, 'findMany').mockResolvedValue([mockWebhook]);
      vi.spyOn(prisma.integration, 'findMany').mockResolvedValue([mockIntegration]);

      // Mock webhook success, integration failure
      vi.mocked(fetch)
        .mockResolvedValueOnce({
          ok: true,
          status: 200,
          text: () => Promise.resolve('OK')
        } as Response)
        .mockRejectedValueOnce(new Error('Network error'));

      const document = {
        id: 'doc1',
        title: 'Test Document',
        type: 'BRD',
        status: 'DRAFT',
        author: { id: 'user1', name: 'John Doe', email: 'john@example.com' }
      };

      const result = await eventEmitter.emitDocumentCreated(document, 'org1');

      expect(result.totalDeliveries).toBe(2);
      expect(result.webhookDeliveries[0].success).toBe(true);
      expect(result.integrationDeliveries[0].success).toBe(false);
    });
  });
});
