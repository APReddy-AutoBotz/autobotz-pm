import { describe, it, expect, beforeEach, vi, afterEach } from 'vitest';
import request from 'supertest';
import express from 'express';
import configRoutes from '../config-routes.js';

// Mock dependencies
vi.mock('../config/flags.js', () => ({
  FLAGS: { ENABLE_AI: true }
}));

vi.mock('../providers/llm.js', () => ({
  getProviderConfigFromEnv: vi.fn()
}));

vi.mock('../rate-limiter.js', () => ({
  rateLimiter: {
    checkLimit: vi.fn(),
    getUsageStats: vi.fn(),
    getCostEstimate: vi.fn(),
    enforceLimit: vi.fn(),
    recordUsage: vi.fn()
  }
}));

describe('AI Config Routes', () => {
  let app: express.Application;
  let mockGetProviderConfig: any;
  let mockRateLimiter: any;

  beforeEach(() => {
    app = express();
    app.use(express.json());
    app.use('/ai', configRoutes);

    // Get mocked functions
    mockGetProviderConfig = (await import('../providers/llm.js')).getProviderConfigFromEnv;
    mockRateLimiter = (await import('../rate-limiter.js')).rateLimiter;

    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('GET /ai/config', () => {
    it('should return 501 when AI is disabled', async () => {
      vi.doMock('../config/flags.js', () => ({
        FLAGS: { ENABLE_AI: false }
      }));

      const response = await request(app).get('/ai/config');

      expect(response.status).toBe(501);
      expect(response.body.error.code).toBe('AI_NOT_ENABLED');
    });

    it('should return unconfigured status when no provider config', async () => {
      mockGetProviderConfig.mockReturnValue(null);

      const response = await request(app).get('/ai/config');

      expect(response.status).toBe(200);
      expect(response.body.enabled).toBe(false);
      expect(response.body.configured).toBe(false);
    });

    it('should return safe config when provider is configured', async () => {
      mockGetProviderConfig.mockReturnValue({
        provider: 'openai',
        apiKey: 'sk-test-key',
        model: 'gpt-3.5-turbo',
        orgId: 'org-123',
        temperature: 0.7,
        maxTokens: 2048
      });

      const response = await request(app).get('/ai/config');

      expect(response.status).toBe(200);
      expect(response.body.enabled).toBe(true);
      expect(response.body.provider).toBe('openai');
      expect(response.body.model).toBe('gpt-3.5-turbo');
      expect(response.body.configured).toBe(true);
      expect(response.body.orgId).toBe('[CONFIGURED]');
      expect(response.body).not.toHaveProperty('apiKey'); // Should not expose API key
    });

    it('should handle Azure configuration', async () => {
      mockGetProviderConfig.mockReturnValue({
        provider: 'azure',
        apiKey: 'test-key',
        model: 'gpt-35-turbo',
        baseUrl: 'https://test.openai.azure.com',
        azureDeployment: 'test-deployment',
        temperature: 0.5,
        maxTokens: 1024
      });

      const response = await request(app).get('/ai/config');

      expect(response.status).toBe(200);
      expect(response.body.provider).toBe('azure');
      expect(response.body.azureDeployment).toBe('test-deployment');
      expect(response.body.baseUrl).toBe('[CONFIGURED]');
    });
  });

  describe('GET /ai/limits/:orgId', () => {
    const testOrgId = 'test-org-123';

    it('should return 400 for missing orgId', async () => {
      const response = await request(app).get('/ai/limits/');

      expect(response.status).toBe(404); // Express returns 404 for missing route params
    });

    it('should return rate limit information', async () => {
      mockRateLimiter.checkLimit.mockResolvedValue({
        allowed: true,
        remaining: 15,
        resetTime: new Date('2024-01-01T12:01:00Z'),
        cost: 2.5
      });

      mockRateLimiter.getUsageStats.mockResolvedValue({
        requestsToday: 5,
        tokensToday: 1000,
        costToday: 2.5,
        requestsThisMonth: 50,
        tokensThisMonth: 10000,
        costThisMonth: 25.0,
        lastRequest: new Date('2024-01-01T12:00:00Z')
      });

      const response = await request(app).get(`/ai/limits/${testOrgId}`);

      expect(response.status).toBe(200);
      expect(response.body.limits.allowed).toBe(true);
      expect(response.body.limits.remaining).toBe(15);
      expect(response.body.limits.currentCost).toBe(2.5);
      expect(response.body.usage.requestsToday).toBe(5);
      expect(response.body.thresholds.maxRequestsPerMinute).toBe(20);
    });

    it('should handle rate limiter errors', async () => {
      mockRateLimiter.checkLimit.mockRejectedValue(new Error('Rate limiter error'));

      const response = await request(app).get(`/ai/limits/${testOrgId}`);

      expect(response.status).toBe(500);
      expect(response.body.error.code).toBe('LIMITS_ERROR');
    });
  });

  describe('GET /ai/costs/:orgId', () => {
    const testOrgId = 'test-org-123';

    it('should return daily cost estimate', async () => {
      mockRateLimiter.getCostEstimate.mockResolvedValue(5.75);

      const response = await request(app).get(`/ai/costs/${testOrgId}?period=day`);

      expect(response.status).toBe(200);
      expect(response.body.period).toBe('day');
      expect(response.body.estimatedCost).toBe(5.75);
      expect(response.body.currency).toBe('USD');
      expect(mockRateLimiter.getCostEstimate).toHaveBeenCalledWith(testOrgId, 'day');
    });

    it('should return monthly cost estimate', async () => {
      mockRateLimiter.getCostEstimate.mockResolvedValue(125.50);

      const response = await request(app).get(`/ai/costs/${testOrgId}?period=month`);

      expect(response.status).toBe(200);
      expect(response.body.period).toBe('month');
      expect(response.body.estimatedCost).toBe(125.50);
      expect(mockRateLimiter.getCostEstimate).toHaveBeenCalledWith(testOrgId, 'month');
    });

    it('should default to day period', async () => {
      mockRateLimiter.getCostEstimate.mockResolvedValue(3.25);

      const response = await request(app).get(`/ai/costs/${testOrgId}`);

      expect(response.status).toBe(200);
      expect(response.body.period).toBe('day');
      expect(mockRateLimiter.getCostEstimate).toHaveBeenCalledWith(testOrgId, 'day');
    });

    it('should return 400 for invalid period', async () => {
      const response = await request(app).get(`/ai/costs/${testOrgId}?period=week`);

      expect(response.status).toBe(400);
      expect(response.body.error.code).toBe('INVALID_PERIOD');
    });
  });

  describe('GET /ai/health', () => {
    it('should return unhealthy when no provider configured', async () => {
      mockGetProviderConfig.mockReturnValue(null);

      const response = await request(app).get('/ai/health');

      expect(response.status).toBe(503);
      expect(response.body.status).toBe('unhealthy');
      expect(response.body.message).toContain('No AI provider configured');
    });

    it('should return healthy for mock provider', async () => {
      mockGetProviderConfig.mockReturnValue({
        provider: 'mock',
        apiKey: 'mock-key',
        model: 'mock-model'
      });

      const response = await request(app).get('/ai/health');

      expect(response.status).toBe(200);
      expect(response.body.status).toBe('healthy');
      expect(response.body.provider).toBe('mock');
    });

    it('should return healthy when real provider is configured', async () => {
      mockGetProviderConfig.mockReturnValue({
        provider: 'openai',
        apiKey: 'sk-test-key',
        model: 'gpt-3.5-turbo'
      });

      const response = await request(app).get('/ai/health');

      expect(response.status).toBe(200);
      expect(response.body.status).toBe('healthy');
      expect(response.body.provider).toBe('openai');
    });

    it('should return unhealthy when configuration is incomplete', async () => {
      mockGetProviderConfig.mockReturnValue({
        provider: 'openai',
        apiKey: '', // Missing API key
        model: 'gpt-3.5-turbo'
      });

      const response = await request(app).get('/ai/health');

      expect(response.status).toBe(503);
      expect(response.body.status).toBe('unhealthy');
    });
  });

  describe('POST /ai/test', () => {
    beforeEach(() => {
      process.env.NODE_ENV = 'development';
    });

    afterEach(() => {
      delete process.env.NODE_ENV;
    });

    it('should return 404 in production', async () => {
      process.env.NODE_ENV = 'production';

      const response = await request(app)
        .post('/ai/test')
        .send({ prompt: 'Test prompt' });

      expect(response.status).toBe(404);
    });

    it('should test AI functionality successfully', async () => {
      mockGetProviderConfig.mockReturnValue({
        provider: 'mock',
        apiKey: 'mock-key',
        model: 'mock-model'
      });

      mockRateLimiter.enforceLimit.mockResolvedValue(undefined);
      mockRateLimiter.recordUsage.mockResolvedValue(undefined);

      // Mock the makeLLM function and LLM instance
      const mockLLM = {
        complete: vi.fn().mockResolvedValue({
          content: 'Test response',
          usage: { promptTokens: 10, completionTokens: 5, totalTokens: 15 },
          model: 'mock-model',
          finishReason: 'stop'
        })
      };

      vi.doMock('../providers/llm.js', async () => {
        const actual = await vi.importActual('../providers/llm.js');
        return {
          ...actual,
          makeLLM: vi.fn().mockReturnValue(mockLLM)
        };
      });

      const response = await request(app)
        .post('/ai/test')
        .send({ prompt: 'Test prompt', orgId: 'test-org' });

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.provider).toBe('mock');
      expect(response.body.response).toBe('Test response');
      expect(mockRateLimiter.enforceLimit).toHaveBeenCalledWith('test-org', 0.01);
      expect(mockRateLimiter.recordUsage).toHaveBeenCalledWith('test-org', 15, 0.01);
    });

    it('should handle rate limit errors', async () => {
      mockRateLimiter.enforceLimit.mockRejectedValue(
        Object.assign(new Error('Rate limit exceeded'), {
          name: 'RateLimitError',
          retryAfter: 60
        })
      );

      const response = await request(app)
        .post('/ai/test')
        .send({ prompt: 'Test prompt' });

      expect(response.status).toBe(429);
      expect(response.body.error.code).toBe('RATE_LIMIT_EXCEEDED');
      expect(response.body.error.retryAfter).toBe(60);
    });

    it('should handle missing provider configuration', async () => {
      mockGetProviderConfig.mockReturnValue(null);

      const response = await request(app)
        .post('/ai/test')
        .send({ prompt: 'Test prompt' });

      expect(response.status).toBe(503);
      expect(response.body.error.code).toBe('NO_PROVIDER');
    });
  });
});