import { describe, it, expect, beforeEach, vi, afterEach } from 'vitest';
import { makeLLM } from '../providers/llm.js';
import { makeLLM } from '../providers/llm.js';
import { MockAIProvider } from '../providers/mock.js';
import { makeLLM } from '../providers/llm.js';
import { AzureOpenAIProvider } from '../providers/azure.js';
import { makeLLM } from '../providers/llm.js';
import { OpenAIProvider } from '../providers/openai.js';
import { makeLLM } from '../providers/llm.js';
import { MockAIProvider } from '../providers/mock.js';
import { MockAIProvider } from '../providers/mock.js';
import { MockAIProvider } from '../providers/mock.js';
import { MockAIProvider } from '../providers/mock.js';
import { MockAIProvider } from '../providers/mock.js';
import { MockAIProvider } from '../providers/mock.js';
import { MockAIProvider } from '../providers/mock.js';
import { AzureOpenAIProvider } from '../providers/azure.js';
import { AzureOpenAIProvider } from '../providers/azure.js';
import { AzureOpenAIProvider } from '../providers/azure.js';
import { AzureOpenAIProvider } from '../providers/azure.js';
import { AzureOpenAIProvider } from '../providers/azure.js';
import { OpenAIProvider } from '../providers/openai.js';
import { OpenAIProvider } from '../providers/openai.js';
import { LLMProviderError } from '../providers/llm.js';
import { OpenAIProvider } from '../providers/openai.js';
import { OpenAIProvider } from '../providers/openai.js';
import { OpenAIProvider } from '../providers/openai.js';

// Mock fetch globally
global.fetch = vi.fn();

describe('LLM Providers', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('OpenAIProvider', () => {
    const config = {
      provider: 'openai' as const,
      apiKey: 'test-api-key',
      model: 'gpt-3.5-turbo',
      orgId: 'test-org'
    };

    it('should create OpenAI provider with valid config', async () => {
      const { OpenAIProvider } = await import('../providers/openai.js');
      const provider = new OpenAIProvider(config);
      expect(provider).toBeInstanceOf(OpenAIProvider);
    });

    it('should throw error with missing API key', () => {
      expect(() => {
        new OpenAIProvider({ ...config, apiKey: '' });
      }).toThrow('API key is required');
    });

    it('should complete prompt successfully', async () => {
      const mockResponse = {
        ok: true,
        json: async () => ({
          choices: [{ message: { content: 'Test response' }, finish_reason: 'stop' }],
          usage: { prompt_tokens: 10, completion_tokens: 5, total_tokens: 15 },
          model: 'gpt-3.5-turbo'
        })
      };

      (global.fetch as any).mockResolvedValueOnce(mockResponse);

      const provider = new OpenAIProvider(config);
      const result = await provider.complete('Test prompt');

      expect(result.content).toBe('Test response');
      expect(result.usage.totalTokens).toBe(15);
      expect(result.model).toBe('gpt-3.5-turbo');
      expect(result.finishReason).toBe('stop');
    });

    it('should handle API errors properly', async () => {
      const mockResponse = {
        ok: false,
        status: 401,
        statusText: 'Unauthorized',
        json: async () => ({
          error: { message: 'Invalid API key' }
        })
      };

      (global.fetch as any).mockResolvedValueOnce(mockResponse);

      const provider = new OpenAIProvider(config);
      
      await expect(provider.complete('Test prompt')).rejects.toThrow(LLMProviderError);
    });

    it('should generate document with proper structure', async () => {
      const mockResponse = {
        ok: true,
        json: async () => ({
          choices: [{ 
            message: { 
              content: JSON.stringify({
                title: 'Test BRD',
                content: 'Test content',
                sections: [{ id: '1', title: 'Overview', body: 'Test overview' }],
                extractedTasks: [{ title: 'Test task', description: 'Test description', priority: 'high' }]
              })
            }, 
            finish_reason: 'stop' 
          }],
          usage: { prompt_tokens: 50, completion_tokens: 100, total_tokens: 150 },
          model: 'gpt-3.5-turbo'
        })
      };

      (global.fetch as any).mockResolvedValueOnce(mockResponse);

      const provider = new OpenAIProvider(config);
      const result = await provider.generateDocument('BRD', 'Test notes');

      expect(result.type).toBe('BRD');
      expect(result.title).toBe('Test BRD');
      expect(result.sections).toHaveLength(1);
      expect(result.extractedTasks).toHaveLength(1);
    });

    it('should handle malformed JSON in document generation', async () => {
      const mockResponse = {
        ok: true,
        json: async () => ({
          choices: [{ 
            message: { content: 'Invalid JSON response' }, 
            finish_reason: 'stop' 
          }],
          usage: { prompt_tokens: 50, completion_tokens: 100, total_tokens: 150 },
          model: 'gpt-3.5-turbo'
        })
      };

      (global.fetch as any).mockResolvedValueOnce(mockResponse);

      const provider = new OpenAIProvider(config);
      const result = await provider.generateDocument('BRD', 'Test notes');

      expect(result.type).toBe('BRD');
      expect(result.title).toBe('Generated BRD');
      expect(result.content).toBe('Invalid JSON response');
    });
  });

  describe('AzureOpenAIProvider', () => {
    const config = {
      provider: 'azure' as const,
      apiKey: 'test-api-key',
      model: 'gpt-35-turbo',
      baseUrl: 'https://test.openai.azure.com',
      azureDeployment: 'test-deployment'
    };

    it('should create Azure provider with valid config', () => {
      const provider = new AzureOpenAIProvider(config);
      expect(provider).toBeInstanceOf(AzureOpenAIProvider);
    });

    it('should throw error with missing baseUrl', () => {
      expect(() => {
        new AzureOpenAIProvider({ ...config, baseUrl: undefined });
      }).toThrow('Azure OpenAI endpoint (baseUrl) is required');
    });

    it('should throw error with missing deployment', () => {
      expect(() => {
        new AzureOpenAIProvider({ ...config, azureDeployment: undefined });
      }).toThrow('Azure OpenAI deployment name is required');
    });

    it('should complete prompt with correct Azure URL format', async () => {
      const mockResponse = {
        ok: true,
        json: async () => ({
          choices: [{ message: { content: 'Azure response' }, finish_reason: 'stop' }],
          usage: { prompt_tokens: 10, completion_tokens: 5, total_tokens: 15 },
          model: 'test-deployment'
        })
      };

      (global.fetch as any).mockResolvedValueOnce(mockResponse);

      const provider = new AzureOpenAIProvider(config);
      await provider.complete('Test prompt');

      expect(global.fetch).toHaveBeenCalledWith(
        expect.stringContaining('/openai/deployments/test-deployment/chat/completions'),
        expect.objectContaining({
          headers: expect.objectContaining({
            'api-key': 'test-api-key'
          })
        })
      );
    });
  });

  describe('MockAIProvider', () => {
    const config = {
      provider: 'mock' as const,
      apiKey: 'mock-key',
      model: 'mock-gpt-3.5-turbo'
    };

    it('should create mock provider', () => {
      const provider = new MockAIProvider(config);
      expect(provider).toBeInstanceOf(MockAIProvider);
    });

    it('should return mock response for completion', async () => {
      const provider = new MockAIProvider(config);
      const result = await provider.complete('Test prompt');

      expect(result.content).toContain('mock');
      expect(result.model).toBe('mock-gpt-3.5-turbo');
      expect(result.usage.totalTokens).toBeGreaterThan(0);
    });

    it('should generate mock document', async () => {
      const provider = new MockAIProvider(config);
      const result = await provider.generateDocument('PRD', 'Test notes');

      expect(result.type).toBe('PRD');
      expect(result.title).toContain('Mock Product Requirements Document');
      expect(result.sections).toHaveLength(4);
      expect(result.extractedTasks).toHaveLength(2);
    });

    it('should generate mock flow', async () => {
      const provider = new MockAIProvider(config);
      const result = await provider.generateFlow('notes', 'Test input');

      expect(result.asIs.nodes).toHaveLength(6);
      expect(result.toBe.nodes).toHaveLength(5);
      expect(result.improvements).toHaveLength(3);
    });

    it('should extract mock tasks', async () => {
      const provider = new MockAIProvider(config);
      const result = await provider.extractTasks('Test specification');

      expect(result).toHaveLength(5);
      expect(result[0]).toHaveProperty('title');
      expect(result[0]).toHaveProperty('description');
      expect(result[0]).toHaveProperty('priority');
      expect(result[0]).toHaveProperty('estimatedHours');
    });

    it('should respect delay configuration', async () => {
      process.env.MOCK_AI_DELAY = '100';
      
      const provider = new MockAIProvider(config);
      const start = Date.now();
      await provider.complete('Test prompt');
      const duration = Date.now() - start;

      expect(duration).toBeGreaterThanOrEqual(100);
      
      delete process.env.MOCK_AI_DELAY;
    });
  });

  describe('makeLLM factory', () => {
    beforeEach(() => {
      // Mock the FLAGS module
      vi.doMock('../config/flags.js', () => ({
        FLAGS: { ENABLE_AI: true }
      }));
    });

    it('should create OpenAI provider', () => {
      const config = {
        provider: 'openai' as const,
        apiKey: 'test-key',
        model: 'gpt-3.5-turbo'
      };

      const provider = makeLLM(config);
      expect(provider).toBeInstanceOf(OpenAIProvider);
    });

    it('should create Azure provider', () => {
      const config = {
        provider: 'azure' as const,
        apiKey: 'test-key',
        model: 'gpt-35-turbo',
        baseUrl: 'https://test.openai.azure.com',
        azureDeployment: 'test-deployment'
      };

      const provider = makeLLM(config);
      expect(provider).toBeInstanceOf(AzureOpenAIProvider);
    });

    it('should create mock provider', () => {
      const config = {
        provider: 'mock' as const,
        apiKey: 'mock-key',
        model: 'mock-model'
      };

      const provider = makeLLM(config);
      expect(provider).toBeInstanceOf(MockAIProvider);
    });

    it('should throw error for unsupported provider', () => {
      const config = {
        provider: 'unsupported' as any,
        apiKey: 'test-key',
        model: 'test-model'
      };

      expect(() => makeLLM(config)).toThrow('Unsupported LLM provider');
    });

    it('should throw error when AI is disabled', () => {
      vi.doMock('../config/flags.js', () => ({
        FLAGS: { ENABLE_AI: false }
      }));

      const config = {
        provider: 'openai' as const,
        apiKey: 'test-key',
        model: 'gpt-3.5-turbo'
      };

      expect(() => makeLLM(config)).toThrow('AI features are not enabled');
    });
  });
});