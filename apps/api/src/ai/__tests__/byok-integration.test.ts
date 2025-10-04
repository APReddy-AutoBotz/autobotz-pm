import { describe, it, expect, beforeEach, vi } from 'vitest';

describe('BYOK LLM Integration', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    // Mock environment variables
    process.env.ENABLE_AI = '1';
    process.env.AI_PROVIDER = 'mock';
  });

  it('should create BYOK LLM provider through factory', async () => {
    const { makeLLM } = await import('../providers/llm.js');
    
    const config = {
      provider: 'mock' as const,
      apiKey: 'mock-key',
      model: 'mock-model'
    };

    const provider = makeLLM(config);
    expect(provider).toBeDefined();
    
    const result = await provider.complete('Test prompt');
    expect(result.content).toBeDefined();
    expect(result.usage.totalTokens).toBeGreaterThan(0);
  });

  it('should handle rate limiting', async () => {
    const { MemoryRateLimiter } = await import('../rate-limiter.js');
    
    const rateLimiter = new MemoryRateLimiter({
      maxRequestsPerMinute: 2,
      maxRequestsPerDay: 10,
      maxCostPerDay: 5
    });

    // First request should be allowed
    const result1 = await rateLimiter.checkLimit('test-org');
    expect(result1.allowed).toBe(true);
    expect(result1.remaining).toBe(2);

    // Record usage
    await rateLimiter.recordUsage('test-org', 100, 0.5);
    await rateLimiter.recordUsage('test-org', 100, 0.5);

    // Should still be allowed (2 requests)
    const result2 = await rateLimiter.checkLimit('test-org');
    expect(result2.allowed).toBe(true);
    expect(result2.remaining).toBe(0);

    // Third request should be denied
    await rateLimiter.recordUsage('test-org', 100, 0.5);
    const result3 = await rateLimiter.checkLimit('test-org');
    expect(result3.allowed).toBe(false);
  });

  it('should calculate token costs correctly', async () => {
    const { TokenCostCalculator } = await import('../rate-limiter.js');
    
    const cost = TokenCostCalculator.calculateCost('gpt-3.5-turbo', 1000, 500);
    expect(cost).toBeCloseTo(0.0025, 6); // 1000*0.0015/1000 + 500*0.002/1000
  });

  it('should generate documents with mock provider', async () => {
    const { MockAIProvider } = await import('../providers/mock.js');
    
    const config = {
      provider: 'mock' as const,
      apiKey: 'mock-key',
      model: 'mock-model'
    };

    const provider = new MockAIProvider(config);
    const doc = await provider.generateDocument('BRD', 'Test requirements');
    
    expect(doc.type).toBe('BRD');
    expect(doc.title).toContain('Mock Business Requirements Document');
    expect(doc.sections).toHaveLength(4);
    expect(doc.extractedTasks).toHaveLength(2);
  });

  it('should generate process flows', async () => {
    const { MockAIProvider } = await import('../providers/mock.js');
    
    const config = {
      provider: 'mock' as const,
      apiKey: 'mock-key',
      model: 'mock-model'
    };

    const provider = new MockAIProvider(config);
    const flow = await provider.generateFlow('notes', 'Test process notes');
    
    expect(flow.asIs.nodes).toHaveLength(6);
    expect(flow.toBe.nodes).toHaveLength(5);
    expect(flow.improvements).toHaveLength(3);
    expect(flow.improvements[0]).toContain('Automated validation');
  });

  it('should extract tasks from specifications', async () => {
    const { MockAIProvider } = await import('../providers/mock.js');
    
    const config = {
      provider: 'mock' as const,
      apiKey: 'mock-key',
      model: 'mock-model'
    };

    const provider = new MockAIProvider(config);
    const tasks = await provider.extractTasks('Build a user authentication system');
    
    expect(tasks).toHaveLength(5);
    expect(tasks[0]).toHaveProperty('title');
    expect(tasks[0]).toHaveProperty('description');
    expect(tasks[0]).toHaveProperty('priority');
    expect(tasks[0]).toHaveProperty('estimatedHours');
  });

  it('should handle provider configuration from environment', async () => {
    const { getProviderConfigFromEnv } = await import('../providers/llm.js');
    
    // Set up environment
    process.env.AI_PROVIDER = 'openai';
    process.env.OPENAI_API_KEY = 'sk-test-key';
    process.env.AI_MODEL = 'gpt-4';
    
    const config = getProviderConfigFromEnv();
    
    expect(config).toBeDefined();
    expect(config?.provider).toBe('openai');
    expect(config?.apiKey).toBe('sk-test-key');
    expect(config?.model).toBe('gpt-4');
  });

  it('should handle Azure configuration', async () => {
    const { getProviderConfigFromEnv } = await import('../providers/llm.js');
    
    // Set up Azure environment
    process.env.AI_PROVIDER = 'azure';
    process.env.AZURE_OPENAI_API_KEY = 'azure-key';
    process.env.AZURE_OPENAI_ENDPOINT = 'https://test.openai.azure.com';
    process.env.AZURE_OPENAI_DEPLOYMENT = 'test-deployment';
    
    const config = getProviderConfigFromEnv();
    
    expect(config).toBeDefined();
    expect(config?.provider).toBe('azure');
    expect(config?.apiKey).toBe('azure-key');
    expect(config?.baseUrl).toBe('https://test.openai.azure.com');
    expect(config?.azureDeployment).toBe('test-deployment');
  });

  it('should enforce rate limits with proper errors', async () => {
    const { MemoryRateLimiter, RateLimitError } = await import('../rate-limiter.js');
    const { RateLimitError: ImportedRateLimitError } = await import('../providers/llm.js');
    
    const rateLimiter = new MemoryRateLimiter({
      maxRequestsPerMinute: 1,
      maxRequestsPerDay: 10,
      maxCostPerDay: 5
    });

    // First request should pass
    await rateLimiter.enforceLimit('test-org', 0.1);
    
    // Record usage to hit limit
    await rateLimiter.recordUsage('test-org', 100, 0.1);
    
    // Second request should throw error
    await expect(rateLimiter.enforceLimit('test-org', 0.1))
      .rejects.toThrow(ImportedRateLimitError);
  });
});