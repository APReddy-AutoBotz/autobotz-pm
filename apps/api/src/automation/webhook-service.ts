import crypto from 'crypto';
import { WebhookTrigger, WebhookPayload, AutomationExecution } from './types.js';
import { logger } from '../lib/logger.js';

export class WebhookService {
  private readonly maxRetries = 5;
  private readonly baseDelay = 1000; // 1 second

  /**
   * Send webhook with retry logic and signed secrets
   */
  async sendWebhook(
    url: string, 
    payload: any, 
    secret: string,
    retryConfig?: WebhookTrigger['retryConfig'],
    idempotencyKey?: string
  ): Promise<void> {
    const webhookPayload: WebhookPayload = {
      event: payload.event || 'automation.triggered',
      data: payload,
      timestamp: new Date().toISOString(),
      signature: this.generateSignature(payload, secret),
      idempotencyKey
    };

    const config = retryConfig || {
      maxRetries: this.maxRetries,
      backoffMultiplier: 2,
      initialDelay: this.baseDelay
    };

    await this.sendWithRetry(url, webhookPayload, config);
  }

  /**
   * Send webhook with exponential backoff retry
   */
  private async sendWithRetry(
    url: string, 
    payload: WebhookPayload, 
    config: WebhookTrigger['retryConfig'],
    attempt: number = 1
  ): Promise<void> {
    try {
      const response = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Webhook-Signature': payload.signature,
          'X-Webhook-Timestamp': payload.timestamp,
          ...(payload.idempotencyKey && { 'X-Idempotency-Key': payload.idempotencyKey })
        },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(30000) // 30 second timeout
      });

      if (!response.ok) {
        throw new Error(`Webhook failed with status ${response.status}: ${response.statusText}`);
      }

      logger.info('Webhook sent successfully', {
        url,
        attempt,
        status: response.status
      });

    } catch (error) {
      logger.warn('Webhook attempt failed', {
        url,
        attempt,
        error: error.message,
        maxRetries: config.maxRetries
      });

      if (attempt < config.maxRetries) {
        const delay = config.initialDelay * Math.pow(config.backoffMultiplier, attempt - 1);
        
        logger.info('Retrying webhook', {
          url,
          attempt: attempt + 1,
          delayMs: delay
        });

        await this.sleep(delay);
        return this.sendWithRetry(url, payload, config, attempt + 1);
      } else {
        logger.error('Webhook failed after all retries', {
          url,
          attempts: attempt,
          error: error.message
        });
        throw error;
      }
    }
  }

  /**
   * Generate HMAC signature for webhook payload
   */
  private generateSignature(payload: any, secret: string): string {
    const payloadString = JSON.stringify(payload);
    const hmac = crypto.createHmac('sha256', secret);
    hmac.update(payloadString);
    return `sha256=${hmac.digest('hex')}`;
  }

  /**
   * Verify webhook signature
   */
  verifySignature(payload: string, signature: string, secret: string): boolean {
    try {
      const expectedSignature = this.generateSignature(JSON.parse(payload), secret);
      
      // Ensure both buffers have the same length for timingSafeEqual
      const sigBuffer = Buffer.from(signature);
      const expectedBuffer = Buffer.from(expectedSignature);
      
      if (sigBuffer.length !== expectedBuffer.length) {
        return false;
      }
      
      return crypto.timingSafeEqual(sigBuffer, expectedBuffer);
    } catch (error) {
      logger.error('Signature verification failed', { error: error.message });
      return false;
    }
  }

  /**
   * Handle incoming webhook
   */
  async handleIncomingWebhook(
    payload: string,
    signature: string,
    secret: string,
    idempotencyKey?: string
  ): Promise<{ success: boolean; message: string }> {
    try {
      // Verify signature
      if (!this.verifySignature(payload, signature, secret)) {
        return {
          success: false,
          message: 'Invalid signature'
        };
      }

      // Check idempotency
      if (idempotencyKey && await this.isProcessed(idempotencyKey)) {
        return {
          success: true,
          message: 'Already processed (idempotent)'
        };
      }

      const webhookData = JSON.parse(payload);
      
      // Process webhook
      await this.processWebhookData(webhookData);

      // Mark as processed
      if (idempotencyKey) {
        await this.markAsProcessed(idempotencyKey);
      }

      return {
        success: true,
        message: 'Webhook processed successfully'
      };

    } catch (error) {
      logger.error('Webhook processing failed', {
        error: error.message,
        payload: payload.substring(0, 200) // Log first 200 chars for debugging
      });

      return {
        success: false,
        message: 'Processing failed'
      };
    }
  }

  /**
   * Process webhook data and trigger automation rules
   */
  private async processWebhookData(data: any): Promise<void> {
    // This would integrate with the automation engine
    // to trigger rules based on webhook data
    logger.info('Processing webhook data', {
      event: data.event,
      timestamp: data.timestamp
    });
  }

  /**
   * Check if webhook was already processed (idempotency)
   */
  private async isProcessed(idempotencyKey: string): Promise<boolean> {
    // Implementation would check database/cache
    // For now, return false
    return false;
  }

  /**
   * Mark webhook as processed
   */
  private async markAsProcessed(idempotencyKey: string): Promise<void> {
    // Implementation would store in database/cache
    logger.info('Webhook marked as processed', { idempotencyKey });
  }

  /**
   * Sleep utility for retry delays
   */
  private sleep(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  /**
   * Validate webhook URL
   */
  validateWebhookUrl(url: string): boolean {
    try {
      const parsedUrl = new URL(url);
      return parsedUrl.protocol === 'https:' || 
             (process.env.NODE_ENV === 'development' && parsedUrl.protocol === 'http:');
    } catch {
      return false;
    }
  }

  /**
   * Test webhook endpoint
   */
  async testWebhook(url: string, secret: string): Promise<{ success: boolean; message: string; responseTime?: number }> {
    const startTime = Date.now();
    
    try {
      const testPayload = {
        event: 'webhook.test',
        data: { test: true },
        timestamp: new Date().toISOString()
      };

      await this.sendWebhook(url, testPayload, secret);
      
      const responseTime = Date.now() - startTime;
      
      return {
        success: true,
        message: 'Webhook test successful',
        responseTime
      };

    } catch (error) {
      return {
        success: false,
        message: `Webhook test failed: ${error.message}`
      };
    }
  }
}