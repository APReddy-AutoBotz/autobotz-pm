import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { PrismaClient } from '@prisma/client';
import { WebhookService } from '../webhook-service';

// Mock fetch
global.fetch = vi.fn();

describe('WebhookService', () => {
  let prisma: PrismaClient;
  let webhookService: WebhookService;
  let mockWebhook: any;

  beforeEach(() => {
    prisma = new PrismaClient();
    webhookService = new WebhookService(prisma);

    mockWebhook = {
      id: 'webhook1',
      url: 'https://example.com/webhook',
      events: ['document.created', 'task.updated'],
      secret: 'test-secret',
      active: true,
      orgId: 'org1',
      createdAt: new Date(),
      updatedAt: new Date()
    };

    // Mock Prisma methods
    vi.spyOn(prisma.webhook, 'create').mockResolvedValue(mockWebhook);
    vi.spyOn(prisma.webhook, 'findMany').mockResolvedValue([mockWebhook]);
    vi.spyOn(prisma.webhook, 'findFirst').mockResolvedValue(mockWebhook);
    vi.spyOn(prisma.webhook, 'updateMany').mockResolvedValue({ count: 1 });
    vi.spyOn(prisma.webhook, 'deleteMany').mockResolvedValue({ count: 1 });
    vi.spyOn(prisma.webhookDelivery, 'create').mockResolvedValue({} as any);
    vi.spyOn(prisma.webhookDelivery, 'findMany').mockResolvedValue([]);
    vi.spyOn(prisma.webhookDelivery, 'count').mockResolvedValue(0);
    vi.spyOn(prisma.webhookDelivery, 'findFirst').mockResolvedValue(null);
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  describe('createWebhook', () => {
    it('should create a webhook successfully', async () => {
      const webhookData = {
        url: 'https://example.com/webhook',
        events: ['document.created', 'task.updated'],
        active: true
      };

      const result = await webhookService.createWebhook(webhookData, 'org1');

      expect(result).toEqual(mockWebhook);
      expect(prisma.webhook.create).toHaveBeenCalledWith({
        data: {
          url: webhookData.url,
          events: webhookData.events,
          secret: expect.any(String),
          active: webhookData.active,
          orgId: 'org1'
        }
      });
    });

    it('should generate secret if not provided', async () => {
      const webhookData = {
        url: 'https://example.com/webhook',
        events: ['document.created']
      };

      await webhookService.createWebhook(webhookData, 'org1');

      expect(prisma.webhook.create).toHaveBeenCalledWith({
        data: {
          url: webhookData.url,
          events: webhookData.events,
          secret: expect.any(String),
          active: true,
          orgId: 'org1'
        }
      });
    });
  });

  describe('listWebhooks', () => {
    it('should list webhooks for organization', async () => {
      const result = await webhookService.listWebhooks('org1');

      expect(result).toEqual([mockWebhook]);
      expect(prisma.webhook.findMany).toHaveBeenCalledWith({
        where: { orgId: 'org1' },
        orderBy: { createdAt: 'desc' }
      });
    });
  });

  describe('getWebhook', () => {
    it('should get webhook by ID', async () => {
      const result = await webhookService.getWebhook('webhook1', 'org1');

      expect(result).toEqual(mockWebhook);
      expect(prisma.webhook.findFirst).toHaveBeenCalledWith({
        where: { id: 'webhook1', orgId: 'org1' }
      });
    });
  });

  describe('updateWebhook', () => {
    it('should update webhook successfully', async () => {
      const updateData = {
        url: 'https://new-url.com/webhook',
        active: false
      };

      const result = await webhookService.updateWebhook('webhook1', updateData, 'org1');

      expect(result).toEqual({ count: 1 });
      expect(prisma.webhook.updateMany).toHaveBeenCalledWith({
        where: { id: 'webhook1', orgId: 'org1' },
        data: updateData
      });
    });
  });

  describe('deleteWebhook', () => {
    it('should delete webhook successfully', async () => {
      const result = await webhookService.deleteWebhook('webhook1', 'org1');

      expect(result).toEqual({ success: true });
      expect(prisma.webhook.deleteMany).toHaveBeenCalledWith({
        where: { id: 'webhook1', orgId: 'org1' }
      });
    });

    it('should return false if webhook not found', async () => {
      vi.spyOn(prisma.webhook, 'deleteMany').mockResolvedValue({ count: 0 });

      const result = await webhookService.deleteWebhook('nonexistent', 'org1');

      expect(result).toEqual({ success: false });
    });
  });

  describe('triggerEvent', () => {
    beforeEach(() => {
      vi.mocked(fetch).mockResolvedValue({
        ok: true,
        status: 200,
        text: () => Promise.resolve('OK')
      } as Response);
    });

    it('should trigger webhook for matching event', async () => {
      const payload = { id: 'doc1', title: 'Test Document' };

      const result = await webhookService.triggerEvent(
        'document.created',
        payload,
        'org1',
        'doc1'
      );

      expect(result).toHaveLength(1);
      expect(result[0].success).toBe(true);
      expect(fetch).toHaveBeenCalledWith(
        mockWebhook.url,
        expect.objectContaining({
          method: 'POST',
          headers: expect.objectContaining({
            'Content-Type': 'application/json',
            'X-AutoBotZ-Signature': expect.any(String),
            'X-AutoBotZ-Event': 'document.created'
          }),
          body: expect.any(String)
        })
      );
    });

    it('should not trigger webhook for non-matching event', async () => {
      const payload = { id: 'doc1', title: 'Test Document' };

      const result = await webhookService.triggerEvent(
        'project.created',
        payload,
        'org1',
        'project1'
      );

      expect(result).toHaveLength(0);
      expect(fetch).not.toHaveBeenCalled();
    });

    it('should handle webhook delivery failure', async () => {
      vi.mocked(fetch).mockRejectedValue(new Error('Network error'));

      const payload = { id: 'doc1', title: 'Test Document' };

      const result = await webhookService.triggerEvent(
        'document.created',
        payload,
        'org1',
        'doc1'
      );

      expect(result).toHaveLength(1);
      expect(result[0].success).toBe(false);
    });

    it('should skip inactive webhooks', async () => {
      const inactiveWebhook = { ...mockWebhook, active: false };
      vi.spyOn(prisma.webhook, 'findMany').mockResolvedValue([inactiveWebhook]);

      const payload = { id: 'doc1', title: 'Test Document' };

      const result = await webhookService.triggerEvent(
        'document.created',
        payload,
        'org1',
        'doc1'
      );

      expect(result).toHaveLength(0);
      expect(fetch).not.toHaveBeenCalled();
    });
  });

  describe('verifySignature', () => {
    it('should verify valid signature', () => {
      const payload = '{"test": "data"}';
      const secret = 'test-secret';
      const signature = webhookService['generateSignature'](payload, secret);

      const isValid = webhookService.verifySignature(payload, signature, secret);

      expect(isValid).toBe(true);
    });

    it('should reject invalid signature', () => {
      const payload = '{"test": "data"}';
      const secret = 'test-secret';
      const invalidSignature = 'invalid-signature';

      const isValid = webhookService.verifySignature(payload, invalidSignature, secret);

      expect(isValid).toBe(false);
    });
  });

  describe('testWebhook', () => {
    beforeEach(() => {
      vi.mocked(fetch).mockResolvedValue({
        ok: true,
        status: 200,
        text: () => Promise.resolve('OK')
      } as Response);
    });

    it('should send test webhook', async () => {
      const result = await webhookService.testWebhook('webhook1', 'org1');

      expect(result.success).toBe(true);
      expect(fetch).toHaveBeenCalledWith(
        mockWebhook.url,
        expect.objectContaining({
          method: 'POST',
          headers: expect.objectContaining({
            'X-AutoBotZ-Event': 'webhook.test'
          })
        })
      );
    });

    it('should throw error if webhook not found', async () => {
      vi.spyOn(prisma.webhook, 'findFirst').mockResolvedValue(null);

      await expect(
        webhookService.testWebhook('nonexistent', 'org1')
      ).rejects.toThrow('Webhook not found');
    });
  });

  describe('getWebhookDeliveries', () => {
    it('should get webhook deliveries with pagination', async () => {
      const mockDeliveries = [
        {
          id: 'delivery1',
          webhookId: 'webhook1',
          eventType: 'document.created',
          payload: '{"test": "data"}',
          success: true,
          statusCode: 200,
          deliveredAt: new Date()
        }
      ];

      vi.spyOn(prisma.webhookDelivery, 'findMany').mockResolvedValue(mockDeliveries as any);
      vi.spyOn(prisma.webhookDelivery, 'count').mockResolvedValue(1);

      const result = await webhookService.getWebhookDeliveries('webhook1', 'org1');

      expect(result.data).toHaveLength(1);
      expect(result.pagination.total).toBe(1);
      expect(prisma.webhookDelivery.findMany).toHaveBeenCalledWith({
        where: { webhookId: 'webhook1' },
        skip: 0,
        take: 20,
        orderBy: { deliveredAt: 'desc' }
      });
    });

    it('should throw error if webhook not found', async () => {
      vi.spyOn(prisma.webhook, 'findFirst').mockResolvedValue(null);

      await expect(
        webhookService.getWebhookDeliveries('nonexistent', 'org1')
      ).rejects.toThrow('Webhook not found');
    });
  });

  describe('retryDelivery', () => {
    beforeEach(() => {
      vi.mocked(fetch).mockResolvedValue({
        ok: true,
        status: 200,
        text: () => Promise.resolve('OK')
      } as Response);
    });

    it('should retry failed delivery', async () => {
      const mockDelivery = {
        id: 'delivery1',
        webhookId: 'webhook1',
        eventType: 'document.created',
        payload: '{"event": "document.created", "data": {"id": "doc1"}, "resource_id": "doc1"}',
        success: false,
        webhook: mockWebhook
      };

      vi.spyOn(prisma.webhookDelivery, 'findFirst').mockResolvedValue(mockDelivery as any);

      const result = await webhookService.retryDelivery('delivery1', 'org1');

      expect(result.success).toBe(true);
      expect(fetch).toHaveBeenCalled();
    });

    it('should throw error if delivery not found', async () => {
      vi.spyOn(prisma.webhookDelivery, 'findFirst').mockResolvedValue(null);

      await expect(
        webhookService.retryDelivery('nonexistent', 'org1')
      ).rejects.toThrow('Delivery not found');
    });

    it('should throw error if trying to retry successful delivery', async () => {
      const mockDelivery = {
        id: 'delivery1',
        success: true,
        webhook: { orgId: 'org1' }
      };

      vi.spyOn(prisma.webhookDelivery, 'findFirst').mockResolvedValue(mockDelivery as any);

      await expect(
        webhookService.retryDelivery('delivery1', 'org1')
      ).rejects.toThrow('Cannot retry successful delivery');
    });
  });
});
