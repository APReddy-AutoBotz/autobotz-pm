import { PrismaClient } from '@prisma/client';
import type { WebhookEvent, WebhookSubscription, WebhookDelivery } from './validation';
import crypto from 'crypto';

export class WebhookService {
  constructor(private prisma: PrismaClient) {}

  /**
   * Create a webhook subscription
   */
  async createWebhook(
    data: {
      url: string;
      events: string[];
      secret?: string;
      active?: boolean;
    },
    orgId: string
  ) {
    const webhook = await this.prisma.webhook.create({
      data: {
        url: data.url,
        events: data.events,
        secret: data.secret || this.generateSecret(),
        active: data.active ?? true,
        orgId,
      }
    });

    return webhook;
  }

  /**
   * List webhooks for organization
   */
  async listWebhooks(orgId: string) {
    return await this.prisma.webhook.findMany({
      where: { orgId },
      orderBy: { createdAt: 'desc' }
    });
  }

  /**
   * Get webhook by ID
   */
  async getWebhook(id: string, orgId: string) {
    return await this.prisma.webhook.findFirst({
      where: { id, orgId }
    });
  }

  /**
   * Update webhook
   */
  async updateWebhook(
    id: string,
    data: {
      url?: string;
      events?: string[];
      secret?: string;
      active?: boolean;
    },
    orgId: string
  ) {
    return await this.prisma.webhook.updateMany({
      where: { id, orgId },
      data
    });
  }

  /**
   * Delete webhook
   */
  async deleteWebhook(id: string, orgId: string) {
    const result = await this.prisma.webhook.deleteMany({
      where: { id, orgId }
    });

    return { success: result.count > 0 };
  }

  /**
   * Trigger webhook event
   */
  async triggerEvent(
    eventType: string,
    payload: any,
    orgId: string,
    resourceId?: string
  ) {
    // Find active webhooks that subscribe to this event
    const webhooks = await this.prisma.webhook.findMany({
      where: {
        orgId,
        active: true,
        events: {
          has: eventType
        }
      }
    });

    const deliveries = [];

    for (const webhook of webhooks) {
      try {
        const delivery = await this.deliverWebhook(webhook, eventType, payload, resourceId);
        deliveries.push(delivery);
      } catch (error) {
        console.error(`Failed to deliver webhook ${webhook.id}:`, error);
        deliveries.push({
          webhookId: webhook.id,
          success: false,
          error: error instanceof Error ? error.message : 'Unknown error'
        });
      }
    }

    return deliveries;
  }

  /**
   * Deliver webhook to endpoint
   */
  private async deliverWebhook(
    webhook: any,
    eventType: string,
    payload: any,
    resourceId?: string
  ): Promise<WebhookDelivery> {
    const deliveryId = crypto.randomUUID();
    const timestamp = new Date().toISOString();

    const webhookPayload = {
      id: deliveryId,
      event: eventType,
      timestamp,
      data: payload,
      resource_id: resourceId
    };

    const signature = this.generateSignature(JSON.stringify(webhookPayload), webhook.secret);

    try {
      const response = await fetch(webhook.url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-AutoBotZ-Signature': signature,
          'X-AutoBotZ-Event': eventType,
          'X-AutoBotZ-Delivery': deliveryId,
          'User-Agent': 'AutoBotZ-Webhooks/1.0'
        },
        body: JSON.stringify(webhookPayload)
      });

      const delivery: WebhookDelivery = {
        id: deliveryId,
        webhookId: webhook.id,
        eventType,
        payload: webhookPayload,
        success: response.ok,
        statusCode: response.status,
        responseBody: await response.text(),
        deliveredAt: timestamp,
        duration: 0 // Would need to measure actual duration
      };

      // Log delivery attempt
      await this.logDelivery(delivery);

      return delivery;
    } catch (error) {
      const delivery: WebhookDelivery = {
        id: deliveryId,
        webhookId: webhook.id,
        eventType,
        payload: webhookPayload,
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error',
        deliveredAt: timestamp,
        duration: 0
      };

      await this.logDelivery(delivery);
      return delivery;
    }
  }

  /**
   * Generate webhook signature
   */
  private generateSignature(payload: string, secret: string): string {
    return crypto
      .createHmac('sha256', secret)
      .update(payload)
      .digest('hex');
  }

  /**
   * Verify webhook signature
   */
  verifySignature(payload: string, signature: string, secret: string): boolean {
    const expectedSignature = this.generateSignature(payload, secret);
    return crypto.timingSafeEqual(
      Buffer.from(signature),
      Buffer.from(expectedSignature)
    );
  }

  /**
   * Generate webhook secret
   */
  private generateSecret(): string {
    return crypto.randomBytes(32).toString('hex');
  }

  /**
   * Log webhook delivery
   */
  private async logDelivery(delivery: WebhookDelivery) {
    try {
      await this.prisma.webhookDelivery.create({
        data: {
          id: delivery.id,
          webhookId: delivery.webhookId,
          eventType: delivery.eventType,
          payload: JSON.stringify(delivery.payload),
          success: delivery.success,
          statusCode: delivery.statusCode,
          responseBody: delivery.responseBody,
          error: delivery.error,
          deliveredAt: new Date(delivery.deliveredAt),
          duration: delivery.duration
        }
      });
    } catch (error) {
      console.error('Failed to log webhook delivery:', error);
    }
  }

  /**
   * Get webhook deliveries
   */
  async getWebhookDeliveries(
    webhookId: string,
    orgId: string,
    options: {
      page?: number;
      limit?: number;
      eventType?: string;
      success?: boolean;
    } = {}
  ) {
    const { page = 1, limit = 20, eventType, success } = options;
    const skip = (page - 1) * limit;

    // Verify webhook belongs to organization
    const webhook = await this.getWebhook(webhookId, orgId);
    if (!webhook) {
      throw new Error('Webhook not found');
    }

    const where: any = { webhookId };
    if (eventType) where.eventType = eventType;
    if (success !== undefined) where.success = success;

    const [deliveries, total] = await Promise.all([
      this.prisma.webhookDelivery.findMany({
        where,
        skip,
        take: limit,
        orderBy: { deliveredAt: 'desc' }
      }),
      this.prisma.webhookDelivery.count({ where })
    ]);

    return {
      data: deliveries.map(delivery => ({
        ...delivery,
        payload: JSON.parse(delivery.payload)
      })),
      pagination: {
        page,
        limit,
        total,
        pages: Math.ceil(total / limit)
      }
    };
  }

  /**
   * Retry failed webhook delivery
   */
  async retryDelivery(deliveryId: string, orgId: string) {
    const delivery = await this.prisma.webhookDelivery.findFirst({
      where: { id: deliveryId },
      include: { webhook: true }
    });

    if (!delivery || delivery.webhook.orgId !== orgId) {
      throw new Error('Delivery not found');
    }

    if (delivery.success) {
      throw new Error('Cannot retry successful delivery');
    }

    const payload = JSON.parse(delivery.payload);
    return await this.deliverWebhook(
      delivery.webhook,
      delivery.eventType,
      payload.data,
      payload.resource_id
    );
  }

  /**
   * Test webhook endpoint
   */
  async testWebhook(webhookId: string, orgId: string) {
    const webhook = await this.getWebhook(webhookId, orgId);
    if (!webhook) {
      throw new Error('Webhook not found');
    }

    const testPayload = {
      test: true,
      message: 'This is a test webhook delivery from AutoBotZ PM',
      timestamp: new Date().toISOString()
    };

    return await this.deliverWebhook(webhook, 'webhook.test', testPayload);
  }
}
