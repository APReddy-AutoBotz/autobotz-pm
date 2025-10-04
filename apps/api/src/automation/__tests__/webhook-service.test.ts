import { describe, it, expect, beforeEach, vi, afterEach } from 'vitest';
import { WebhookService } from '../webhook-service.js';

// Mock dependencies
vi.mock('../../lib/logger.js');

// Mock fetch globally
global.fetch = vi.fn();

describe('WebhookService', () => {
  let webhookService: WebhookService;

  beforeEach(() => {
    webhookService = new WebhookService();
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  describe('sendWebhook', () => {
    it('should send webhook successfully', async () => {
      const mockResponse = {
        ok: true,
        status: 200,
        statusText: 'OK'
      };
      (global.fetch as any).mockResolvedValue(mockResponse);

      const payload = { event: 'test.event', data: { id: '123' } };
      const url = 'https://example.com/webhook';
      const secret = 'test-secret';

      await expect(webhookService.sendWebhook(url, payload, secret)).resolves.toBeUndefined();

      expect(global.fetch).toHaveBeenCalledWith(
        url,
        expect.objectContaining({
          method: 'POST',
          headers: expect.objectContaining({
            'Content-Type': 'application/json',
            'X-Webhook-Signature': expect.stringMatching(/^sha256=/),
            'X-Webhook-Timestamp': expect.any(String)
          }),
          body: expect.any(String)
        })
      );
    });

    it('should include idempotency key when provided', async () => {
      const mockResponse = {
        ok: true,
        status: 200,
        statusText: 'OK'
      };
      (global.fetch as any).mockResolvedValue(mockResponse);

      const payload = { event: 'test.event', data: { id: '123' } };
      const url = 'https://example.com/webhook';
      const secret = 'test-secret';
      const idempotencyKey = 'unique-key-123';

      await webhookService.sendWebhook(url, payload, secret, undefined, idempotencyKey);

      expect(global.fetch).toHaveBeenCalledWith(
        url,
        expect.objectContaining({
          headers: expect.objectContaining({
            'X-Idempotency-Key': idempotencyKey
          })
        })
      );
    });

    it('should retry on failure with exponential backoff', async () => {
      const mockFailResponse = {
        ok: false,
        status: 500,
        statusText: 'Internal Server Error'
      };
      const mockSuccessResponse = {
        ok: true,
        status: 200,
        statusText: 'OK'
      };

      (global.fetch as any)
        .mockResolvedValueOnce(mockFailResponse)
        .mockResolvedValueOnce(mockSuccessResponse);

      const payload = { event: 'test.event', data: { id: '123' } };
      const url = 'https://example.com/webhook';
      const secret = 'test-secret';
      const retryConfig = {
        maxRetries: 2,
        backoffMultiplier: 2,
        initialDelay: 100
      };

      await expect(webhookService.sendWebhook(url, payload, secret, retryConfig)).resolves.toBeUndefined();

      expect(global.fetch).toHaveBeenCalledTimes(2);
    });

    it('should fail after max retries exceeded', async () => {
      const mockFailResponse = {
        ok: false,
        status: 500,
        statusText: 'Internal Server Error'
      };

      (global.fetch as any).mockResolvedValue(mockFailResponse);

      const payload = { event: 'test.event', data: { id: '123' } };
      const url = 'https://example.com/webhook';
      const secret = 'test-secret';
      const retryConfig = {
        maxRetries: 2,
        backoffMultiplier: 2,
        initialDelay: 100
      };

      await expect(webhookService.sendWebhook(url, payload, secret, retryConfig))
        .rejects.toThrow('Webhook failed with status 500');

      expect(global.fetch).toHaveBeenCalledTimes(2);
    });

    it('should handle network errors', async () => {
      (global.fetch as any).mockRejectedValue(new Error('Network error'));

      const payload = { event: 'test.event', data: { id: '123' } };
      const url = 'https://example.com/webhook';
      const secret = 'test-secret';
      const retryConfig = {
        maxRetries: 1,
        backoffMultiplier: 2,
        initialDelay: 100
      };

      await expect(webhookService.sendWebhook(url, payload, secret, retryConfig))
        .rejects.toThrow('Network error');
    });
  });

  describe('generateSignature', () => {
    it('should generate consistent signatures', () => {
      const payload = { test: 'data' };
      const secret = 'test-secret';

      const signature1 = (webhookService as any).generateSignature(payload, secret);
      const signature2 = (webhookService as any).generateSignature(payload, secret);

      expect(signature1).toBe(signature2);
      expect(signature1).toMatch(/^sha256=[a-f0-9]{64}$/);
    });

    it('should generate different signatures for different payloads', () => {
      const payload1 = { test: 'data1' };
      const payload2 = { test: 'data2' };
      const secret = 'test-secret';

      const signature1 = (webhookService as any).generateSignature(payload1, secret);
      const signature2 = (webhookService as any).generateSignature(payload2, secret);

      expect(signature1).not.toBe(signature2);
    });

    it('should generate different signatures for different secrets', () => {
      const payload = { test: 'data' };
      const secret1 = 'secret1';
      const secret2 = 'secret2';

      const signature1 = (webhookService as any).generateSignature(payload, secret1);
      const signature2 = (webhookService as any).generateSignature(payload, secret2);

      expect(signature1).not.toBe(signature2);
    });
  });

  describe('verifySignature', () => {
    it('should verify valid signatures', () => {
      const payload = { test: 'data' };
      const secret = 'test-secret';
      const payloadString = JSON.stringify(payload);
      const signature = (webhookService as any).generateSignature(payload, secret);

      const isValid = webhookService.verifySignature(payloadString, signature, secret);
      expect(isValid).toBe(true);
    });

    it('should reject invalid signatures', () => {
      const payload = { test: 'data' };
      const secret = 'test-secret';
      const payloadString = JSON.stringify(payload);
      const invalidSignature = 'sha256=invalid';

      const isValid = webhookService.verifySignature(payloadString, invalidSignature, secret);
      expect(isValid).toBe(false);
    });

    it('should reject signatures with wrong secret', () => {
      const payload = { test: 'data' };
      const secret1 = 'secret1';
      const secret2 = 'secret2';
      const payloadString = JSON.stringify(payload);
      const signature = (webhookService as any).generateSignature(payload, secret1);

      const isValid = webhookService.verifySignature(payloadString, signature, secret2);
      expect(isValid).toBe(false);
    });
  });

  describe('handleIncomingWebhook', () => {
    it('should handle valid webhook successfully', async () => {
      const payload = { event: 'test.event', data: { id: '123' } };
      const secret = 'test-secret';
      const payloadString = JSON.stringify(payload);
      const signature = (webhookService as any).generateSignature(payload, secret);

      vi.spyOn(webhookService as any, 'isProcessed').mockResolvedValue(false);
      vi.spyOn(webhookService as any, 'processWebhookData').mockResolvedValue(undefined);
      vi.spyOn(webhookService as any, 'markAsProcessed').mockResolvedValue(undefined);

      const result = await webhookService.handleIncomingWebhook(
        payloadString,
        signature,
        secret,
        'idempotency-key'
      );

      expect(result.success).toBe(true);
      expect(result.message).toBe('Webhook processed successfully');
    });

    it('should reject webhook with invalid signature', async () => {
      const payload = { event: 'test.event', data: { id: '123' } };
      const secret = 'test-secret';
      const payloadString = JSON.stringify(payload);
      const invalidSignature = 'sha256=invalid';

      const result = await webhookService.handleIncomingWebhook(
        payloadString,
        invalidSignature,
        secret
      );

      expect(result.success).toBe(false);
      expect(result.message).toBe('Invalid signature');
    });

    it('should handle idempotent requests', async () => {
      const payload = { event: 'test.event', data: { id: '123' } };
      const secret = 'test-secret';
      const payloadString = JSON.stringify(payload);
      const signature = (webhookService as any).generateSignature(payload, secret);

      vi.spyOn(webhookService as any, 'isProcessed').mockResolvedValue(true);

      const result = await webhookService.handleIncomingWebhook(
        payloadString,
        signature,
        secret,
        'idempotency-key'
      );

      expect(result.success).toBe(true);
      expect(result.message).toBe('Already processed (idempotent)');
    });

    it('should handle processing errors', async () => {
      const payload = { event: 'test.event', data: { id: '123' } };
      const secret = 'test-secret';
      const payloadString = JSON.stringify(payload);
      const signature = (webhookService as any).generateSignature(payload, secret);

      vi.spyOn(webhookService as any, 'isProcessed').mockResolvedValue(false);
      vi.spyOn(webhookService as any, 'processWebhookData').mockRejectedValue(new Error('Processing failed'));

      const result = await webhookService.handleIncomingWebhook(
        payloadString,
        signature,
        secret
      );

      expect(result.success).toBe(false);
      expect(result.message).toBe('Processing failed');
    });
  });

  describe('validateWebhookUrl', () => {
    it('should validate HTTPS URLs', () => {
      const url = 'https://example.com/webhook';
      const isValid = webhookService.validateWebhookUrl(url);
      expect(isValid).toBe(true);
    });

    it('should reject HTTP URLs in production', () => {
      const originalEnv = process.env.NODE_ENV;
      process.env.NODE_ENV = 'production';

      const url = 'http://example.com/webhook';
      const isValid = webhookService.validateWebhookUrl(url);
      expect(isValid).toBe(false);

      process.env.NODE_ENV = originalEnv;
    });

    it('should allow HTTP URLs in development', () => {
      const originalEnv = process.env.NODE_ENV;
      process.env.NODE_ENV = 'development';

      const url = 'http://localhost:3000/webhook';
      const isValid = webhookService.validateWebhookUrl(url);
      expect(isValid).toBe(true);

      process.env.NODE_ENV = originalEnv;
    });

    it('should reject invalid URLs', () => {
      const url = 'not-a-url';
      const isValid = webhookService.validateWebhookUrl(url);
      expect(isValid).toBe(false);
    });
  });

  describe('testWebhook', () => {
    it('should test webhook successfully', async () => {
      const mockResponse = {
        ok: true,
        status: 200,
        statusText: 'OK'
      };
      (global.fetch as any).mockResolvedValue(mockResponse);

      const url = 'https://example.com/webhook';
      const secret = 'test-secret';

      const result = await webhookService.testWebhook(url, secret);

      expect(result.success).toBe(true);
      expect(result.message).toBe('Webhook test successful');
      expect(result.responseTime).toBeGreaterThan(0);
    });

    it('should handle webhook test failure', async () => {
      (global.fetch as any).mockRejectedValue(new Error('Connection failed'));

      const url = 'https://example.com/webhook';
      const secret = 'test-secret';

      const result = await webhookService.testWebhook(url, secret);

      expect(result.success).toBe(false);
      expect(result.message).toContain('Webhook test failed');
    });
  });
});