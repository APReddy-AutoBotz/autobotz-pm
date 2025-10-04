import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import Redis from 'ioredis-mock';
import { RateLimiter, TokenUsageTracker } from '../middleware/rate-limiter';

describe('Rate Limiting Validation', () => {
  let redis: Redis;

  beforeEach(() => {
    redis = new Redis();
  });

  afterEach(async () => {
    await redis.flushall();
  });

  it('should create rate limiter with correct configuration', () => {
    const rateLimiter = new RateLimiter(redis, {
      windowMs: 60 * 1000,
      maxRequests: 20
    });

    expect(rateLimiter).toBeDefined();
    expect(rateLimiter.middleware).toBeDefined();
  });

  it('should track token usage correctly', async () => {
    const tracker = new TokenUsageTracker(redis);
    
    const usage = {
      orgId: 'test-org',
      tokens: 1000,
      cost: 0.02,
      model: 'gpt-4',
      operation: 'test',
      timestamp: new Date()
    };

    // Mock the database call
    const mockDb = {
      aiUsage: {
        create: vi.fn().mockResolvedValue(usage)
      }
    };

    // Mock the db import
    vi.doMock('../lib/db', () => ({ db: mockDb }));

    await tracker.recordUsage(usage);

    // Check Redis counters
    const today = new Date().toISOString().split('T')[0];
    const dailyTokens = await redis.hget(`usage:test-org:${today}`, 'tokens');
    const dailyCost = await redis.hget(`usage:test-org:${today}`, 'cost');
    
    expect(parseInt(dailyTokens!)).toBe(1000);
    expect(parseFloat(dailyCost!)).toBe(0.02);
  });

  it('should calculate cost thresholds correctly', async () => {
    const tracker = new TokenUsageTracker(redis);
    
    // Set up usage data
    const month = new Date().toISOString().substring(0, 7);
    await redis.hmset(`usage:test-org:${month}`, {
      tokens: '10000',
      cost: '150.00',
      requests: '100'
    });

    const result = await tracker.checkThreshold('test-org', 100);

    expect(result.exceeded).toBe(true);
    expect(result.currentCost).toBe(150);
    expect(result.threshold).toBe(100);
    expect(result.percentage).toBe(150);
  });

  it('should handle rate limiting correctly', async () => {
    const rateLimiter = new RateLimiter(redis, {
      windowMs: 60 * 1000,
      maxRequests: 3 // Low limit for testing
    });

    // Test multiple requests
    const result1 = await rateLimiter.checkLimit('test-key');
    expect(result1.allowed).toBe(true);
    expect(result1.remaining).toBe(2);

    const result2 = await rateLimiter.checkLimit('test-key');
    expect(result2.allowed).toBe(true);
    expect(result2.remaining).toBe(1);

    const result3 = await rateLimiter.checkLimit('test-key');
    expect(result3.allowed).toBe(true);
    expect(result3.remaining).toBe(0);

    // Fourth request should be denied
    const result4 = await rateLimiter.checkLimit('test-key');
    expect(result4.allowed).toBe(false);
    expect(result4.remaining).toBe(0);
  });

  it('should format retry time correctly', () => {
    const rateLimiter = new RateLimiter(redis, {
      windowMs: 60 * 1000,
      maxRequests: 5
    });

    // Access private method through any cast for testing
    const formatRetryTime = (rateLimiter as any).formatRetryTime;
    
    expect(formatRetryTime(30)).toBe('30 seconds');
    expect(formatRetryTime(90)).toBe('2 minutes');
    expect(formatRetryTime(120)).toBe('2 minutes');
  });
});