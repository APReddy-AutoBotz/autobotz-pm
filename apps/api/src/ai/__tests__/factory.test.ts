// Tests for AI provider factory
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { AIProviderFactory } from '../factory.js';
import { MockAIProvider } from '../providers/mock.js';
import { OpenAIProvider } from '../providers/openai.js';

describe('AIProviderFactory', () => {
  const originalEnv = process.env;

  beforeEach(() => {
    // Reset environment variables
    process.env = { ...originalEnv };
  });

  afterEach(() => {
    process.env = originalEnv;
  });

  describe('createProvider', () => {
    it('should create MockAIProvider when AI is disabled', () => {
      const config = { enabled: false, provider: 'mock' as const };
      const provider = AIProviderFactory.createProvider(config);
      expect(provider).toBeInstanceOf(MockAIProvider);
    });

    it('should create MockAIProvider when provider is mock', () => {
      const config = { enabled: true, provider: 'mock' as const };
      const provider = AIProviderFactory.createProvider(config);
      expect(provider).toBeInstanceOf(MockAIProvider);
    });

    it('should create OpenAIProvider when provider is openai and API key is provided', () => {
      const config = { 
        enabled: true, 
        provider: 'openai' as const, 
        apiKey: 'test-key',
        model: 'gpt-3.5-turbo'
      };
      const provider = AIProviderFactory.createProvider(config);
      expect(provider).toBeInstanceOf(OpenAIProvider);
    });

    it('should fallback to MockAIProvider when OpenAI API key is missing', () => {
      const config = { enabled: true, provider: 'openai' as const };
      const provider = AIProviderFactory.createProvider(config);
      expect(provider).toBeInstanceOf(MockAIProvider);
    });

    it('should default to MockAIProvider for unknown provider', () => {
      const config = { enabled: true, provider: 'unknown' as any };
      const provider = AIProviderFactory.createProvider(config);
      expect(provider).toBeInstanceOf(MockAIProvider);
    });
  });

  describe('createConfigFromEnv', () => {
    it('should create config with AI disabled by default', () => {
      delete process.env.ENABLE_AI;
      const config = AIProviderFactory.createConfigFromEnv();
      
      expect(config.enabled).toBe(false);
      expect(config.provider).toBe('mock');
    });

    it('should create config with AI enabled when ENABLE_AI=1', () => {
      process.env.ENABLE_AI = '1';
      const config = AIProviderFactory.createConfigFromEnv();
      
      expect(config.enabled).toBe(true);
    });

    it('should not enable AI when ENABLE_AI is not "1"', () => {
      process.env.ENABLE_AI = 'true';
      const config = AIProviderFactory.createConfigFromEnv();
      
      expect(config.enabled).toBe(false);
    });

    it('should use OpenAI provider when specified', () => {
      process.env.ENABLE_AI = '1';
      process.env.AI_PROVIDER = 'openai';
      process.env.OPENAI_API_KEY = 'test-key';
      process.env.OPENAI_MODEL = 'gpt-4';
      
      const config = AIProviderFactory.createConfigFromEnv();
      
      expect(config.enabled).toBe(true);
      expect(config.provider).toBe('openai');
      expect(config.apiKey).toBe('test-key');
      expect(config.model).toBe('gpt-4');
    });

    it('should default to gpt-3.5-turbo model', () => {
      process.env.ENABLE_AI = '1';
      process.env.AI_PROVIDER = 'openai';
      delete process.env.OPENAI_MODEL;
      
      const config = AIProviderFactory.createConfigFromEnv();
      
      expect(config.model).toBe('gpt-3.5-turbo');
    });
  });

  describe('isAIEnabled', () => {
    it('should return true when ENABLE_AI=1', () => {
      process.env.ENABLE_AI = '1';
      expect(AIProviderFactory.isAIEnabled()).toBe(true);
    });

    it('should return false when ENABLE_AI is not set', () => {
      delete process.env.ENABLE_AI;
      expect(AIProviderFactory.isAIEnabled()).toBe(false);
    });

    it('should return false when ENABLE_AI is not "1"', () => {
      process.env.ENABLE_AI = 'true';
      expect(AIProviderFactory.isAIEnabled()).toBe(false);
    });
  });
});
