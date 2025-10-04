import { describe, it, expect } from 'vitest';

describe('Task 2 Completion - BYOK LLM Integration', () => {
  it('should have created LLM provider interface and factory', async () => {
    const { makeLLM, LLM } = await import('../providers/llm.js');
    expect(makeLLM).toBeDefined();
    expect(LLM).toBeDefined();
  });

  it('should have OpenAI provider implementation', async () => {
    const { OpenAIProvider } = await import('../providers/openai.js');
    expect(OpenAIProvider).toBeDefined();
  });

  it('should have Azure OpenAI provider implementation', async () => {
    const { AzureOpenAIProvider } = await import('../providers/azure.js');
    expect(AzureOpenAIProvider).toBeDefined();
  });

  it('should have Mock AI provider for testing', async () => {
    const { MockAIProvider } = await import('../providers/mock.js');
    expect(MockAIProvider).toBeDefined();
  });

  it('should have rate limiting service', async () => {
    const { MemoryRateLimiter, TokenCostCalculator } = await import('../rate-limiter.js');
    expect(MemoryRateLimiter).toBeDefined();
    expect(TokenCostCalculator).toBeDefined();
  });

  it('should have AI configuration endpoints', async () => {
    const configRoutes = await import('../config-routes.js');
    expect(configRoutes.default).toBeDefined();
  });

  it('should return 501 when AI is disabled', async () => {
    // Mock FLAGS to disable AI
    const originalEnableAI = process.env.ENABLE_AI;
    process.env.ENABLE_AI = '0';
    
    try {
      const { makeLLM } = await import('../providers/llm.js');
      
      const config = {
        provider: 'openai' as const,
        apiKey: 'test-key',
        model: 'gpt-3.5-turbo'
      };

      expect(() => makeLLM(config)).toThrow('AI features are not enabled');
    } finally {
      process.env.ENABLE_AI = originalEnableAI;
    }
  });

  it('should create mock provider successfully', async () => {
    process.env.ENABLE_AI = '1';
    
    const { MockAIProvider } = await import('../providers/mock.js');
    
    const config = {
      provider: 'mock' as const,
      apiKey: 'mock-key',
      model: 'mock-model'
    };

    const provider = new MockAIProvider(config);
    expect(provider).toBeDefined();
    
    // Test basic completion
    const result = await provider.complete('Test prompt');
    expect(result.content).toBeDefined();
    expect(result.usage.totalTokens).toBeGreaterThan(0);
    expect(result.model).toBe('mock-gpt-3.5-turbo');
  });

  it('should handle rate limiting correctly', async () => {
    const { MemoryRateLimiter } = await import('../rate-limiter.js');
    
    const rateLimiter = new MemoryRateLimiter({
      maxRequestsPerMinute: 20,
      maxRequestsPerDay: 1000,
      maxCostPerDay: 100
    });

    const result = await rateLimiter.checkLimit('test-org');
    expect(result.allowed).toBe(true);
    expect(result.remaining).toBe(20);
    expect(result.cost).toBe(0);
  });

  it('should calculate token costs accurately', async () => {
    const { TokenCostCalculator } = await import('../rate-limiter.js');
    
    // Test GPT-3.5-turbo pricing
    const cost = TokenCostCalculator.calculateCost('gpt-3.5-turbo', 1000, 500);
    const expectedCost = (1000 / 1000) * 0.0015 + (500 / 1000) * 0.002;
    expect(cost).toBeCloseTo(expectedCost, 6);
  });
});