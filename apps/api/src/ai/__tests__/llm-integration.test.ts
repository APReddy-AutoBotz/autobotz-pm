import { describe, it, expect, beforeEach, vi } from 'vitest';

// Mock the flags module
vi.mock('../../config/flags.js', () => ({
  FLAGS: { ENABLE_AI: true }
}));

describe('LLM Integration', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    global.fetch = vi.fn();
  });

  describe('MockAIProvider', () => {
    it('should create and use mock provider', async () => {
      const { MockAIProvider } = await import('../providers/mock.js');
      
      const config = {
        provider: 'mock' as const,
        apiKey: 'mock-key',
        model: 'mock-gpt-3.5-turbo'
      };

      const provider = new MockAIProvider(config);
      expect(provider).toBeDefined();

      const result = await provider.complete('Test prompt');
      expect(result.content).toContain('mock');
      expect(result.model).toBe('mock-gpt-3.5-turbo');
      expect(result.usage.totalTokens).toBeGreaterThan(0);
    });

    it('should generate mock document', async () => {
      const { MockAIProvider } = await import('../providers/mock.js');
      
      const config = {
        provider: 'mock' as const,
        apiKey: 'mock-key',
        model: 'mock-model'
      };

      const provider = new MockAIProvider(config);
      const result = await provider.generateDocument('BRD', 'Test notes');

      expect(result.type).toBe('BRD');
      expect(result.title).toContain('Mock Business Requirements Document');
      expect(result.sections).toHaveLength(4);
      expect(result.extractedTasks).toHaveLength(2);
    });

    it('should generate mock flow', async () => {
      const { MockAIProvider } = await import('../providers/mock.js');
      
      const config = {
        provider: 'mock' as const,
        apiKey: 'mock-key',
        model: 'mock-model'
      };

      const provider = new MockAIProvider(config);
      const result = await provider.generateFlow('notes', 'Test input');

      expect(result.asIs.nodes).toHaveLength(6);
      expect(result.toBe.nodes).toHaveLength(5);
      expect(result.improvements).toHaveLength(3);
    });
  });

  describe('makeLLM factory', () => {
    it('should create mock provider', async () => {
      const { makeLLM, MockAIProvider } = await import('../providers/llm.js');
      
      const config = {
        provider: 'mock' as const,
        apiKey: 'mock-key',
        model: 'mock-model'
      };

      const provider = makeLLM(config);
      expect(provider).toBeInstanceOf(MockAIProvider);
    });

    it('should throw error for unsupported provider', async () => {
      const { makeLLM } = await import('../providers/llm.js');
      
      const config = {
        provider: 'unsupported' as any,
        apiKey: 'test-key',
        model: 'test-model'
      };

      expect(() => makeLLM(config)).toThrow('Unsupported LLM provider');
    });
  });

  describe('Rate Limiter', () => {
    it('should allow requests within limits', async () => {
      const { MemoryRateLimiter } = await import('../rate-limiter.js');
      
      const rateLimiter = new MemoryRateLimiter({
        maxRequestsPerMinute: 5,
        maxRequestsPerDay: 100,
        maxCostPerDay: 10
      });

      const result = await rateLimiter.checkLimit('test-org');
      
      expect(result.allowed).toBe(true);
      expect(result.remaining).toBe(5);
      expect(result.cost).toBe(0);
    });

    it('should record usage correctly', async () => {
      const { MemoryRateLimiter } = await import('../rate-limiter.js');
      
      const rateLimiter = new MemoryRateLimiter();
      
      await rateLimiter.recordUsage('test-org', 150, 0.5);
      const stats = await rateLimiter.getUsageStats('test-org');
      
      expect(stats.requestsToday).toBe(1);
      expect(stats.tokensToday).toBe(150);
      expect(stats.costToday).toBe(0.5);
    });
  });

  describe('Token Cost Calculator', () => {
    it('should calculate cost for GPT-3.5-turbo correctly', async () => {
      const { TokenCostCalculator } = await import('../rate-limiter.js');
      
      const cost = TokenCostCalculator.calculateCost('gpt-3.5-turbo', 1000, 500);
      
      // 1000 input tokens * $0.0015/1K + 500 output tokens * $0.002/1K
      const expected = (1000 / 1000) * 0.0015 + (500 / 1000) * 0.002;
      expect(cost).toBeCloseTo(expected, 6);
    });

    it('should estimate cost with 70/30 split', async () => {
      const { TokenCostCalculator } = await import('../rate-limiter.js');
      
      const cost = TokenCostCalculator.estimateCost('gpt-3.5-turbo', 1000);
      
      // 700 input tokens + 300 output tokens
      const expected = (700 / 1000) * 0.0015 + (300 / 1000) * 0.002;
      expect(cost).toBeCloseTo(expected, 6);
    });
  });
});