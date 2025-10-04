import { describe, it, expect } from 'vitest';

describe('Basic LLM Test', () => {
  it('should import LLM types', async () => {
    const { LLMProviderError } = await import('../providers/llm.js');
    expect(LLMProviderError).toBeDefined();
  });

  it('should import rate limiter', async () => {
    const { MemoryRateLimiter } = await import('../rate-limiter.js');
    expect(MemoryRateLimiter).toBeDefined();
  });

  it('should create mock provider', async () => {
    const { MockAIProvider } = await import('../providers/mock.js');
    
    const config = {
      provider: 'mock' as const,
      apiKey: 'mock-key',
      model: 'mock-model'
    };

    const provider = new MockAIProvider(config);
    expect(provider).toBeDefined();
  });
});