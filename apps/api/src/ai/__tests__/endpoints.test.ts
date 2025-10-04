// Simple endpoint tests for AI functionality
import { describe, it, expect, vi } from 'vitest';
import { AIProviderFactory } from '../factory.js';
import { AIService } from '../service.js';

describe('AI Endpoints Functionality', () => {
  it('should create AI service when enabled', () => {
    vi.spyOn(AIProviderFactory, 'createConfigFromEnv').mockReturnValue({
      enabled: true,
      provider: 'mock',
      apiKey: undefined,
      model: undefined
    });

    const service = new AIService();
    expect(service.isEnabled()).toBe(true);
  });

  it('should handle disabled AI service', () => {
    vi.spyOn(AIProviderFactory, 'createConfigFromEnv').mockReturnValue({
      enabled: false,
      provider: 'mock',
      apiKey: undefined,
      model: undefined
    });

    const service = new AIService();
    expect(service.isEnabled()).toBe(false);
  });

  it('should check environment variable correctly', () => {
    const originalEnv = process.env.ENABLE_AI;
    
    process.env.ENABLE_AI = '1';
    expect(AIProviderFactory.isAIEnabled()).toBe(true);
    
    process.env.ENABLE_AI = '0';
    expect(AIProviderFactory.isAIEnabled()).toBe(false);
    
    delete process.env.ENABLE_AI;
    expect(AIProviderFactory.isAIEnabled()).toBe(false);
    
    // Restore
    if (originalEnv !== undefined) {
      process.env.ENABLE_AI = originalEnv;
    }
  });
});
