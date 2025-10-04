import { describe, it, expect, beforeEach, vi, afterEach } from 'vitest';
import { MemoryRateLimiter, TokenCostCalculator } from '../rate-limiter.js';
import { RateLimitError } from '../providers/llm.js';

describe('MemoryRateLimiter', () => {
  let rateLimiter: MemoryRateLimiter;
  const testOrgId = 'test-org-123';

  beforeEach(() => {
    rateLimiter = new MemoryRateLimiter({
      maxRequestsPerMinute: 5,
      maxRequestsPerDay: 100,
      maxCostPerDay: 10
    });
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  describe('checkLimit', () => {
    it('should allow requests within limits', async () => {
      const result = await rateLimiter.checkLimit(testOrgId);
      
      expect(result.allowed).toBe(true);
      expect(result.remaining).toBe(5);
      expect(result.cost).toBe(0);
    });

    it('should deny requests when minute limit exceeded', async () => {
      // Make 5 requests to hit the limit
      for (let i = 0; i < 5; i++) {
        await rateLimiter.recordUsage(testOrgId, 100, 0.1);
      }

      const result = await rateLimiter.checkLimit(testOrgId);
      
      expect(result.allowed).toBe(false);
      expect(result.remaining).toBe(0);
    });

    it('should reset minute limit after time passes', async () => {
      // Hit the minute limit
      for (let i = 0; i < 5; i++) {
        await rateLimiter.recordUsage(testOrgId, 100, 0.1);
      }

      // Should be denied
      let result = await rateLimiter.checkLimit(testOrgId);
      expect(result.allowed).toBe(false);

      // Advance time by 61 seconds
      vi.advanceTimersByTime(61 * 1000);

      // Should be allowed again
      result = await rateLimiter.checkLimit(testOrgId);
      expect(result.allowed).toBe(true);
    });

    it('should deny requests when daily cost limit exceeded', async () => {
      // Record usage that exceeds daily cost limit
      await rateLimiter.recordUsage(testOrgId, 1000, 15); // $15 > $10 limit

      const result = await rateLimiter.checkLimit(testOrgId);
      
      expect(result.allowed).toBe(false);
      expect(result.cost).toBe(15);
    });

    it('should clean up old records', async () => {
      // Record usage
      await rateLimiter.recordUsage(testOrgId, 100, 1);

      // Advance time by 25 hours
      vi.advanceTimersByTime(25 * 60 * 60 * 1000);

      // Check limit should clean up old records
      const result = await rateLimiter.checkLimit(testOrgId);
      
      expect(result.cost).toBe(0); // Old records should be cleaned up
    });
  });

  describe('recordUsage', () => {
    it('should record usage correctly', async () => {
      await rateLimiter.recordUsage(testOrgId, 150, 0.5);

      const stats = await rateLimiter.getUsageStats(testOrgId);
      
      expect(stats.requestsToday).toBe(1);
      expect(stats.tokensToday).toBe(150);
      expect(stats.costToday).toBe(0.5);
    });

    it('should accumulate multiple usage records', async () => {
      await rateLimiter.recordUsage(testOrgId, 100, 0.3);
      await rateLimiter.recordUsage(testOrgId, 200, 0.7);

      const stats = await rateLimiter.getUsageStats(testOrgId);
      
      expect(stats.requestsToday).toBe(2);
      expect(stats.tokensToday).toBe(300);
      expect(stats.costToday).toBe(1.0);
    });
  });

  describe('getCostEstimate', () => {
    it('should calculate daily cost estimate', async () => {
      await rateLimiter.recordUsage(testOrgId, 100, 0.5);
      await rateLimiter.recordUsage(testOrgId, 200, 1.0);

      const cost = await rateLimiter.getCostEstimate(testOrgId, 'day');
      
      expect(cost).toBe(1.5);
    });

    it('should calculate monthly cost estimate', async () => {
      await rateLimiter.recordUsage(testOrgId, 100, 0.5);
      
      // Advance time by 15 days
      vi.advanceTimersByTime(15 * 24 * 60 * 60 * 1000);
      
      await rateLimiter.recordUsage(testOrgId, 200, 1.0);

      const cost = await rateLimiter.getCostEstimate(testOrgId, 'month');
      
      expect(cost).toBe(1.5); // Both records within 30 days
    });

    it('should exclude old records from monthly estimate', async () => {
      await rateLimiter.recordUsage(testOrgId, 100, 0.5);
      
      // Advance time by 31 days
      vi.advanceTimersByTime(31 * 24 * 60 * 60 * 1000);
      
      await rateLimiter.recordUsage(testOrgId, 200, 1.0);

      const cost = await rateLimiter.getCostEstimate(testOrgId, 'month');
      
      expect(cost).toBe(1.0); // Only recent record
    });
  });

  describe('getUsageStats', () => {
    it('should return correct usage statistics', async () => {
      const now = new Date();
      vi.setSystemTime(now);

      await rateLimiter.recordUsage(testOrgId, 100, 0.5);
      await rateLimiter.recordUsage(testOrgId, 200, 1.0);

      const stats = await rateLimiter.getUsageStats(testOrgId);
      
      expect(stats.requestsToday).toBe(2);
      expect(stats.tokensToday).toBe(300);
      expect(stats.costToday).toBe(1.5);
      expect(stats.requestsThisMonth).toBe(2);
      expect(stats.tokensThisMonth).toBe(300);
      expect(stats.costThisMonth).toBe(1.5);
      expect(stats.lastRequest.getTime()).toBeCloseTo(now.getTime(), -2);
    });

    it('should handle empty usage history', async () => {
      const stats = await rateLimiter.getUsageStats(testOrgId);
      
      expect(stats.requestsToday).toBe(0);
      expect(stats.tokensToday).toBe(0);
      expect(stats.costToday).toBe(0);
      expect(stats.requestsThisMonth).toBe(0);
      expect(stats.tokensThisMonth).toBe(0);
      expect(stats.costThisMonth).toBe(0);
      expect(stats.lastRequest.getTime()).toBe(0);
    });
  });

  describe('enforceLimit', () => {
    it('should not throw when within limits', async () => {
      await expect(rateLimiter.enforceLimit(testOrgId, 1.0)).resolves.not.toThrow();
    });

    it('should throw RateLimitError when minute limit exceeded', async () => {
      // Hit the minute limit
      for (let i = 0; i < 5; i++) {
        await rateLimiter.recordUsage(testOrgId, 100, 0.1);
      }

      await expect(rateLimiter.enforceLimit(testOrgId, 0.1))
        .rejects.toThrow(RateLimitError);
    });

    it('should throw RateLimitError when cost limit would be exceeded', async () => {
      // Record some usage
      await rateLimiter.recordUsage(testOrgId, 100, 8.0);

      // Try to add more that would exceed limit
      await expect(rateLimiter.enforceLimit(testOrgId, 3.0))
        .rejects.toThrow(RateLimitError);
    });

    it('should include retry information in error', async () => {
      // Hit the minute limit
      for (let i = 0; i < 5; i++) {
        await rateLimiter.recordUsage(testOrgId, 100, 0.1);
      }

      try {
        await rateLimiter.enforceLimit(testOrgId, 0.1);
        expect.fail('Should have thrown RateLimitError');
      } catch (error) {
        expect(error).toBeInstanceOf(RateLimitError);
        expect(error.retryAfter).toBeGreaterThan(0);
        expect(error.orgId).toBe(testOrgId);
      }
    });
  });

  describe('wouldExceedLimit', () => {
    it('should return false when within limits', async () => {
      const result = await rateLimiter.wouldExceedLimit(testOrgId, 1.0);
      expect(result).toBe(false);
    });

    it('should return true when would exceed cost limit', async () => {
      await rateLimiter.recordUsage(testOrgId, 100, 8.0);
      
      const result = await rateLimiter.wouldExceedLimit(testOrgId, 3.0);
      expect(result).toBe(true);
    });

    it('should return true when already at limit', async () => {
      // Hit the minute limit
      for (let i = 0; i < 5; i++) {
        await rateLimiter.recordUsage(testOrgId, 100, 0.1);
      }

      const result = await rateLimiter.wouldExceedLimit(testOrgId, 0.1);
      expect(result).toBe(true);
    });
  });
});

describe('TokenCostCalculator', () => {
  describe('calculateCost', () => {
    it('should calculate cost for GPT-3.5-turbo correctly', () => {
      const cost = TokenCostCalculator.calculateCost('gpt-3.5-turbo', 1000, 500);
      
      // 1000 input tokens * $0.0015/1K + 500 output tokens * $0.002/1K
      const expected = (1000 / 1000) * 0.0015 + (500 / 1000) * 0.002;
      expect(cost).toBeCloseTo(expected, 6);
    });

    it('should calculate cost for GPT-4 correctly', () => {
      const cost = TokenCostCalculator.calculateCost('gpt-4', 1000, 500);
      
      // 1000 input tokens * $0.03/1K + 500 output tokens * $0.06/1K
      const expected = (1000 / 1000) * 0.03 + (500 / 1000) * 0.06;
      expect(cost).toBeCloseTo(expected, 6);
    });

    it('should use default pricing for unknown models', () => {
      const cost = TokenCostCalculator.calculateCost('unknown-model', 1000, 500);
      
      // Should use GPT-3.5-turbo pricing as default
      const expected = (1000 / 1000) * 0.0015 + (500 / 1000) * 0.002;
      expect(cost).toBeCloseTo(expected, 6);
    });
  });

  describe('estimateCost', () => {
    it('should estimate cost with 70/30 split', () => {
      const cost = TokenCostCalculator.estimateCost('gpt-3.5-turbo', 1000);
      
      // 700 input tokens + 300 output tokens
      const expected = (700 / 1000) * 0.0015 + (300 / 1000) * 0.002;
      expect(cost).toBeCloseTo(expected, 6);
    });

    it('should handle small token counts', () => {
      const cost = TokenCostCalculator.estimateCost('gpt-3.5-turbo', 10);
      
      // 7 input tokens + 3 output tokens
      const expected = (7 / 1000) * 0.0015 + (3 / 1000) * 0.002;
      expect(cost).toBeCloseTo(expected, 6);
    });
  });
});