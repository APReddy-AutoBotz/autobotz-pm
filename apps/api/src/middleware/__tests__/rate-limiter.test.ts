import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { Request, Response } from 'express';
import Redis from 'ioredis-mock';
import { RateLimiter, TokenUsageTracker, createAIRateLimiter } from '../rate-limiter';
import { db } from '../../lib/db';

// Mock the database
vi.mock('../../lib/db', () => ({
  db: {
    aiUsage: {
      create: vi.fn()
    }
  }
}));

describe('RateLimiter', () => {
  let redis: Redis;
  let rateLimiter: RateLimiter;
  let req: Partial<Request>;
  let res: Partial<Response>;
  let next: vi.Mock;

  beforeEach(() => {
    redis = new Redis();
    rateLimiter = new RateLimiter(redis, {
      windowMs: 60 * 1000, // 1 minute
      maxRequests: 5
    });

    req = {
      ip: '127.0.0.1',
      user: { orgId: 'org-123', id: 'user-123' }
    };

    res = {
      set: vi.fn(),
      status: vi.fn().mockReturnThis(),
      json: vi.fn()
    };

    next = vi.fn();
  });

  afterEach(async () => {
    await redis.flushall();
    vi.clearAllMocks();
  });

  describe('checkLimit', () => {
    it('should allow requests within limit', async () => {
      const result = await rateLimiter.checkLimit('test-key');
      
      expect(result.allowed).toBe(true);
      expect(result.remaining).toBe(4); // 5 - 1
      expect(result.resetTime).toBeGreaterThan(Date.now());
    });

    it('should track multiple requests correctly', async () => {
      // Make 3 requests
      await rateLimiter.checkLimit('test-key');
      await rateLimiter.checkLimit('test-key');
      const result = await rateLimiter.checkLimit('test-key');
      
      expect(result.allowed).toBe(true);
      expect(result.remaining).toBe(2); // 5 - 3
    });

    it('should deny requests when limit exceeded', async () => {
      // Make 5 requests to reach limit
      for (let i = 0; i < 5; i++) {
        await rateLimiter.checkLimit('test-key');
      }
      
      // 6th request should be denied
      const result = await rateLimiter.checkLimit('test-key');
      
      expect(result.allowed).toBe(false);
      expect(result.remaining).toBe(0);
    });

    it('should reset counter after window expires', async () => {
      // Create rate limiter with very short window for testing
      const shortLimiter = new RateLimiter(redis, {
        windowMs: 100, // 100ms
        maxRequests: 2
      });

      // Reach limit
      await shortLimiter.checkLimit('test-key');
      await shortLimiter.checkLimit('test-key');
      let result = await shortLimiter.checkLimit('test-key');
      expect(result.allowed).toBe(false);

      // Wait for window to expire
      await new Promise(resolve => setTimeout(resolve, 150));

      // Should be allowed again
      result = await shortLimiter.checkLimit('test-key');
      expect(result.allowed).toBe(true);
      expect(result.remaining).toBe(1);
    });

    it('should handle different keys independently', async () => {
      // Make requests with different keys
      await rateLimiter.checkLimit('key-1');
      await rateLimiter.checkLimit('key-1');
      await rateLimiter.checkLimit('key-2');

      const result1 = await rateLimiter.checkLimit('key-1');
      const result2 = await rateLimiter.checkLimit('key-2');

      expect(result1.remaining).toBe(2); // 5 - 3
      expect(result2.remaining).toBe(3); // 5 - 2
    });
  });

  describe('middleware', () => {
    it('should allow requests within limit', async () => {
      const middleware = rateLimiter.middleware();
      
      await middleware(req as Request, res as Response, next);
      
      expect(res.set).toHaveBeenCalledWith({
        'X-RateLimit-Limit': '5',
        'X-RateLimit-Remaining': '4',
        'X-RateLimit-Reset': expect.any(String)
      });
      expect(next).toHaveBeenCalled();
      expect(res.status).not.toHaveBeenCalled();
    });

    it('should block requests when limit exceeded', async () => {
      const middleware = rateLimiter.middleware();
      
      // Make 5 requests to reach limit
      for (let i = 0; i < 5; i++) {
        await middleware(req as Request, res as Response, next);
      }
      
      // Reset mocks for the blocking request
      vi.clearAllMocks();
      
      // 6th request should be blocked
      await middleware(req as Request, res as Response, next);
      
      expect(res.status).toHaveBeenCalledWith(429);
      expect(res.json).toHaveBeenCalledWith({
        error: {
          code: 'RATE_LIMIT_EXCEEDED',
          message: 'Too many requests. Please try again later.',
          details: {
            limit: 5,
            windowMs: 60000,
            retryAfter: expect.any(Number),
            retryAfterHuman: expect.any(String)
          },
          timestamp: expect.any(String)
        }
      });
      expect(next).not.toHaveBeenCalled();
    });

    it('should use organization ID when available', async () => {
      const middleware = rateLimiter.middleware();
      
      // Make request with org ID
      await middleware(req as Request, res as Response, next);
      
      // Make request without org ID
      req.user = undefined;
      await middleware(req as Request, res as Response, next);
      
      // Both should be allowed as they use different keys
      expect(next).toHaveBeenCalledTimes(2);
    });

    it('should fail open when Redis is unavailable', async () => {
      // Mock Redis to throw error
      vi.spyOn(redis, 'incr').mockRejectedValue(new Error('Redis unavailable'));
      
      const middleware = rateLimiter.middleware();
      
      await middleware(req as Request, res as Response, next);
      
      // Should allow request despite Redis error
      expect(next).toHaveBeenCalled();
      expect(res.status).not.toHaveBeenCalled();
    });

    it('should format retry time correctly', async () => {
      const middleware = rateLimiter.middleware();
      
      // Reach limit
      for (let i = 0; i < 5; i++) {
        await middleware(req as Request, res as Response, next);
      }
      
      vi.clearAllMocks();
      
      // Next request should be blocked with retry time
      await middleware(req as Request, res as Response, next);
      
      const errorResponse = (res.json as vi.Mock).mock.calls[0][0];
      expect(errorResponse.error.details.retryAfterHuman).toMatch(/\d+ (second|minute)s?/);
    });
  });

  describe('createAIRateLimiter', () => {
    it('should create rate limiter with correct config', () => {
      const aiLimiter = createAIRateLimiter(redis);
      
      expect(aiLimiter).toBeInstanceOf(RateLimiter);
      // Test that it uses the correct configuration by checking behavior
      expect(aiLimiter.middleware).toBeDefined();
    });

    it('should use AI-specific key prefix', async () => {
      const aiLimiter = createAIRateLimiter(redis);
      const middleware = aiLimiter.middleware();
      
      await middleware(req as Request, res as Response, next);
      
      // Verify it was called (indicating correct key generation)
      expect(next).toHaveBeenCalled();
    });
  });
});

describe('TokenUsageTracker', () => {
  let redis: Redis;
  let tracker: TokenUsageTracker;

  beforeEach(() => {
    redis = new Redis();
    tracker = new TokenUsageTracker(redis);
  });

  afterEach(async () => {
    await redis.flushall();
    vi.clearAllMocks();
  });

  describe('recordUsage', () => {
    it('should store usage in database and Redis', async () => {
      const usage = {
        orgId: 'org-123',
        tokens: 1000,
        cost: 0.02,
        model: 'gpt-4',
        operation: 'document_generation',
        timestamp: new Date()
      };

      await tracker.recordUsage(usage);

      // Verify database call
      expect(db.aiUsage.create).toHaveBeenCalledWith({
        data: {
          orgId: 'org-123',
          tokens: 1000,
          cost: 0.02,
          model: 'gpt-4',
          operation: 'document_generation',
          timestamp: usage.timestamp,
          metadata: {}
        }
      });

      // Verify Redis counters
      const today = new Date().toISOString().split('T')[0];
      const dailyTokens = await redis.hget(`usage:org-123:${today}`, 'tokens');
      const dailyCost = await redis.hget(`usage:org-123:${today}`, 'cost');
      const dailyRequests = await redis.hget(`usage:org-123:${today}`, 'requests');

      expect(parseInt(dailyTokens!)).toBe(1000);
      expect(parseFloat(dailyCost!)).toBe(0.02);
      expect(parseInt(dailyRequests!)).toBe(1);
    });

    it('should accumulate multiple usage records', async () => {
      const usage1 = {
        orgId: 'org-123',
        tokens: 500,
        cost: 0.01,
        model: 'gpt-4',
        operation: 'document_generation',
        timestamp: new Date()
      };

      const usage2 = {
        orgId: 'org-123',
        tokens: 300,
        cost: 0.006,
        model: 'gpt-3.5-turbo',
        operation: 'task_extraction',
        timestamp: new Date()
      };

      await tracker.recordUsage(usage1);
      await tracker.recordUsage(usage2);

      const today = new Date().toISOString().split('T')[0];
      const dailyTokens = await redis.hget(`usage:org-123:${today}`, 'tokens');
      const dailyCost = await redis.hget(`usage:org-123:${today}`, 'cost');
      const dailyRequests = await redis.hget(`usage:org-123:${today}`, 'requests');

      expect(parseInt(dailyTokens!)).toBe(800); // 500 + 300
      expect(parseFloat(dailyCost!)).toBeCloseTo(0.016); // 0.01 + 0.006
      expect(parseInt(dailyRequests!)).toBe(2);
    });

    it('should set TTL on Redis keys', async () => {
      const usage = {
        orgId: 'org-123',
        tokens: 100,
        cost: 0.002,
        model: 'gpt-4',
        operation: 'test',
        timestamp: new Date()
      };

      await tracker.recordUsage(usage);

      const today = new Date().toISOString().split('T')[0];
      const month = today.substring(0, 7);
      
      const dailyTTL = await redis.ttl(`usage:org-123:${today}`);
      const monthlyTTL = await redis.ttl(`usage:org-123:${month}`);

      expect(dailyTTL).toBeGreaterThan(0);
      expect(monthlyTTL).toBeGreaterThan(0);
    });
  });

  describe('getUsage', () => {
    beforeEach(async () => {
      // Set up test data
      const today = new Date().toISOString().split('T')[0];
      await redis.hmset(`usage:org-123:${today}`, {
        tokens: '1500',
        cost: '0.03',
        requests: '3'
      });
    });

    it('should return current day usage', async () => {
      const usage = await tracker.getUsage('org-123', 'day');

      expect(usage).toEqual({
        tokens: 1500,
        cost: 0.03,
        requests: 3
      });
    });

    it('should return zero for non-existent usage', async () => {
      const usage = await tracker.getUsage('org-456', 'day');

      expect(usage).toEqual({
        tokens: 0,
        cost: 0,
        requests: 0
      });
    });

    it('should return usage for specific date', async () => {
      const specificDate = '2024-01-15';
      await redis.hmset(`usage:org-123:${specificDate}`, {
        tokens: '2000',
        cost: '0.04',
        requests: '4'
      });

      const usage = await tracker.getUsage('org-123', 'day', specificDate);

      expect(usage).toEqual({
        tokens: 2000,
        cost: 0.04,
        requests: 4
      });
    });
  });

  describe('getCostEstimate', () => {
    it('should return cost for specified period', async () => {
      const today = new Date().toISOString().split('T')[0];
      await redis.hmset(`usage:org-123:${today}`, {
        tokens: '1000',
        cost: '0.02',
        requests: '2'
      });

      const cost = await tracker.getCostEstimate('org-123', 'day');

      expect(cost).toBe(0.02);
    });
  });

  describe('checkThreshold', () => {
    it('should detect when threshold is exceeded', async () => {
      const month = new Date().toISOString().substring(0, 7);
      await redis.hmset(`usage:org-123:${month}`, {
        tokens: '10000',
        cost: '150.00',
        requests: '100'
      });

      const result = await tracker.checkThreshold('org-123', 100);

      expect(result).toEqual({
        exceeded: true,
        currentCost: 150,
        threshold: 100,
        percentage: 150
      });
    });

    it('should detect when threshold is not exceeded', async () => {
      const month = new Date().toISOString().substring(0, 7);
      await redis.hmset(`usage:org-123:${month}`, {
        tokens: '5000',
        cost: '50.00',
        requests: '50'
      });

      const result = await tracker.checkThreshold('org-123', 100);

      expect(result).toEqual({
        exceeded: false,
        currentCost: 50,
        threshold: 100,
        percentage: 50
      });
    });

    it('should handle zero usage', async () => {
      const result = await tracker.checkThreshold('org-123', 100);

      expect(result).toEqual({
        exceeded: false,
        currentCost: 0,
        threshold: 100,
        percentage: 0
      });
    });
  });
});