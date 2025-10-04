import { FLAGS } from '../../config/flags.js';
import { DemoAIProvider } from '../demo-provider.js';

export type LLMProvider = 'openai' | 'azure' | 'mock';

export interface LLMConfig {
  provider: LLMProvider;
  apiKey: string;
  baseUrl?: string;
  model: string;
  orgId?: string;
  azureDeployment?: string;
  maxTokens?: number;
  temperature?: number;
}

export interface LLMResponse {
  content: string;
  usage: {
    promptTokens: number;
    completionTokens: number;
    totalTokens: number;
  };
  model: string;
  finishReason: 'stop' | 'length' | 'content_filter' | 'function_call';
}

export interface LLMCompletionOptions {
  temperature?: number;
  maxTokens?: number;
  systemPrompt?: string;
  stream?: boolean;
}

export interface GeneratedDoc {
  type: 'BRD' | 'PDD' | 'PRD';
  title: string;
  content: string;
  sections: Array<{
    id: string;
    title: string;
    body: string;
  }>;
  extractedTasks?: Array<{
    title: string;
    description: string;
    priority: 'low' | 'medium' | 'high';
  }>;
}

export interface FlowPair {
  asIs: {
    nodes: Array<{ id: string; label: string; type: string; position: { x: number; y: number } }>;
    edges: Array<{ id: string; from: string; to: string; label?: string }>;
  };
  toBe: {
    nodes: Array<{ id: string; label: string; type: string; position: { x: number; y: number } }>;
    edges: Array<{ id: string; from: string; to: string; label?: string }>;
  };
  improvements: string[];
}

export interface TaskSuggestion {
  title: string;
  description: string;
  priority: 'low' | 'medium' | 'high';
  estimatedHours?: number;
}

export abstract class LLM {
  protected config: LLMConfig;

  constructor(config: LLMConfig) {
    this.config = config;
  }

  abstract complete(prompt: string, opts?: LLMCompletionOptions): Promise<LLMResponse>;
  
  abstract generateDocument(type: 'BRD' | 'PDD' | 'PRD', notes: string, hints?: string[]): Promise<GeneratedDoc>;
  
  abstract generateFlow(source: 'notes' | 'project', input: string): Promise<FlowPair>;
  
  abstract extractTasks(specification: string): Promise<TaskSuggestion[]>;

  protected validateConfig(): void {
    if (!this.config.apiKey && this.config.provider !== 'mock') {
      throw new Error(`API key is required for ${this.config.provider} provider`);
    }
    if (!this.config.model) {
      throw new Error('Model is required');
    }
  }
}

export interface RateLimitInfo {
  allowed: boolean;
  remaining: number;
  resetTime: Date;
  cost: number;
}

export interface RateLimiter {
  checkLimit(orgId: string): Promise<RateLimitInfo>;
  recordUsage(orgId: string, tokens: number, cost: number): Promise<void>;
  getCostEstimate(orgId: string, period: 'day' | 'month'): Promise<number>;
  getUsageStats(orgId: string): Promise<{
    requestsToday: number;
    tokensToday: number;
    costToday: number;
    requestsThisMonth: number;
    tokensThisMonth: number;
    costThisMonth: number;
  }>;
}

export class LLMProviderError extends Error {
  constructor(
    message: string,
    public provider: LLMProvider,
    public statusCode?: number,
    public originalError?: Error
  ) {
    super(message);
    this.name = 'LLMProviderError';
  }
}

export class RateLimitError extends Error {
  constructor(
    message: string,
    public retryAfter: number,
    public orgId: string
  ) {
    super(message);
    this.name = 'RateLimitError';
  }
}

// Factory function for creating LLM providers
export function makeLLM(config: LLMConfig): LLM {
  // Demo mode - use demo AI provider
  if (FLAGS.DEMO_MODE) {
    return new DemoAIProvider(config);
  }

  // Return 501 if AI is not enabled
  if (!FLAGS.ENABLE_AI) {
    throw new Error('AI features are not enabled. Set ENABLE_AI=1 to enable.');
  }

  switch (config.provider) {
    case 'openai':
      const { OpenAIProvider } = require('./openai.js');
      return new OpenAIProvider(config);
    case 'azure':
      const { AzureOpenAIProvider } = require('./azure.js');
      return new AzureOpenAIProvider(config);
    case 'mock':
      const { MockAIProvider } = require('./mock.js');
      return new MockAIProvider(config);
    default:
      throw new Error(`Unsupported LLM provider: ${config.provider}`);
  }
}

// Helper function to get provider config from environment
export function getProviderConfigFromEnv(): LLMConfig | null {
  const provider = process.env.AI_PROVIDER as LLMProvider;
  
  if (!provider) {
    return null;
  }

  const baseConfig = {
    provider,
    model: process.env.AI_MODEL || 'gpt-3.5-turbo',
    temperature: parseFloat(process.env.AI_TEMPERATURE || '0.7'),
    maxTokens: parseInt(process.env.AI_MAX_TOKENS || '2048'),
  };

  switch (provider) {
    case 'openai':
      return {
        ...baseConfig,
        apiKey: process.env.OPENAI_API_KEY || '',
        orgId: process.env.OPENAI_ORG_ID,
      };
    case 'azure':
      return {
        ...baseConfig,
        apiKey: process.env.AZURE_OPENAI_API_KEY || '',
        baseUrl: process.env.AZURE_OPENAI_ENDPOINT,
        azureDeployment: process.env.AZURE_OPENAI_DEPLOYMENT,
      };
    case 'mock':
      return {
        ...baseConfig,
        apiKey: 'mock-key',
      };
    default:
      return null;
  }
}