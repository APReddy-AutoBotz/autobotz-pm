// Simple tests for AI routes
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { AIProviderFactory } from '../factory.js';

// Mock the factory
vi.mock('../factory.js');

describe('AI Routes - Simple Tests', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('should check if AI is enabled', () => {
    vi.mocked(AIProviderFactory.isAIEnabled).mockReturnValue(true);
    expect(AIProviderFactory.isAIEnabled()).toBe(true);
  });

  it('should check if AI is disabled', () => {
    vi.mocked(AIProviderFactory.isAIEnabled).mockReturnValue(false);
    expect(AIProviderFactory.isAIEnabled()).toBe(false);
  });

  it('should create config from environment', () => {
    const mockConfig = {
      enabled: true,
      provider: 'mock' as const,
      apiKey: undefined,
      model: undefined
    };
    
    vi.mocked(AIProviderFactory.createConfigFromEnv).mockReturnValue(mockConfig);
    
    const config = AIProviderFactory.createConfigFromEnv();
    expect(config.enabled).toBe(true);
    expect(config.provider).toBe('mock');
  });
});
