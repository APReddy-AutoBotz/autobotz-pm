// AI Provider Factory for Meeting Document Generator
// Creates and manages different AI provider instances with fallback mechanisms

import type { 
  MeetingDocumentAIProvider, 
  AIProviderConfig, 
  AIProviderType,
  ProviderFallback,
  UsageMetrics,
  RateLimitConfig
} from './types.js';
import { UnifiedLLMProvider } from './providers/unified-llm-provider.js';
import { MockProvider } from './providers/mock-provider.js';
import { RateLimiter } from './rate-limiter.js';
import { CostTracker } from './cost-tracker.js';
import { logger } from '../../lib/logger.js';

export class AIProviderFactory {
  private static providers = new Map<string, MeetingDocumentAIProvider>();
  private static rateLimiters = new Map<string, RateLimiter>();
  private static costTrackers = new Map<string, CostTracker>();
  private static fallbackConfigs = new Map<string, ProviderFallback>();

  /**
   * Create or get cached AI provider instance
   */
  static async createProvider(
    config: AIProviderConfig,
    organizationId: string
  ): Promise<MeetingDocumentAIProvider> {
    const cacheKey = `${organizationId}-${config.provider}-${config.model}`;
    
    // Return cached provider if exists
    if (this.providers.has(cacheKey)) {
      return this.providers.get(cacheKey)!;
    }

    // Create rate limiter if configured
    let rateLimiter: RateLimiter | undefined;
    if (config.rateLimits) {
      rateLimiter = new RateLimiter(config.rateLimits, organizationId);
      this.rateLimiters.set(cacheKey, rateLimiter);
    }

    // Create cost tracker if configured
    let costTracker: CostTracker | undefined;
    if (config.costTracking?.enabled) {
      costTracker = new CostTracker(config.costTracking, organizationId);
      this.costTrackers.set(cacheKey, costTracker);
    }

    // Create provider instance
    const provider = await this.instantiateProvider(config, rateLimiter, costTracker);
    
    // Cache and return
    this.providers.set(cacheKey, provider);
    return provider;
  }

  /**
   * Create provider with fallback configuration
   */
  static async createProviderWithFallback(
    primaryConfig: AIProviderConfig,
    fallbackConfigs: AIProviderConfig[],
    organizationId: string
  ): Promise<MeetingDocumentAIProvider> {
    const fallbackConfig: ProviderFallback = {
      primaryProvider: primaryConfig.provider,
      fallbackProviders: fallbackConfigs.map(c => c.provider),
      fallbackTriggers: [
        { type: 'RATE_LIMIT', cooldownPeriod: 60000 },
        { type: 'ERROR', threshold: 3, cooldownPeriod: 30000 },
        { type: 'TIMEOUT', cooldownPeriod: 15000 }
      ],
      maxRetries: 3
    };

    const cacheKey = `${organizationId}-fallback-${primaryConfig.provider}`;
    this.fallbackConfigs.set(cacheKey, fallbackConfig);

    // Create primary provider
    const primaryProvider = await this.createProvider(primaryConfig, organizationId);

    // Create fallback providers
    const fallbackProviders = await Promise.all(
      fallbackConfigs.map(config => this.createProvider(config, organizationId))
    );

    // Return wrapped provider with fallback logic
    return new FallbackProviderWrapper(
      primaryProvider,
      fallbackProviders,
      fallbackConfig,
      organizationId
    );
  }

  /**
   * Get provider configuration from environment variables
   */
  static getConfigFromEnv(organizationId?: string): AIProviderConfig {
    const provider = (process.env.AI_PROVIDER as AIProviderType) || 'gemini';
    
    const baseConfig: AIProviderConfig = {
      provider,
      apiKey: this.getApiKeyForProvider(provider),
      model: this.getModelForProvider(provider),
      temperature: parseFloat(process.env.AI_TEMPERATURE || '0.7'),
      maxTokens: parseInt(process.env.AI_MAX_TOKENS || '4000'),
      timeout: parseInt(process.env.AI_TIMEOUT || '30000'),
      retryAttempts: parseInt(process.env.AI_RETRY_ATTEMPTS || '3')
    };

    // Add rate limiting if configured
    if (process.env.AI_RATE_LIMIT_ENABLED === 'true') {
      baseConfig.rateLimits = {
        requestsPerMinute: parseInt(process.env.AI_REQUESTS_PER_MINUTE || '60'),
        tokensPerMinute: parseInt(process.env.AI_TOKENS_PER_MINUTE || '100000'),
        requestsPerDay: parseInt(process.env.AI_REQUESTS_PER_DAY || '1000'),
        tokensPerDay: parseInt(process.env.AI_TOKENS_PER_DAY || '1000000')
      };
    }

    // Add cost tracking if configured
    if (process.env.AI_COST_TRACKING_ENABLED === 'true') {
      baseConfig.costTracking = {
        enabled: true,
        budgetLimit: parseFloat(process.env.AI_BUDGET_LIMIT || '1000'),
        alertThreshold: parseFloat(process.env.AI_ALERT_THRESHOLD || '0.8'),
        trackByOrganization: true
      };
    }

    return baseConfig;
  }

  /**
   * Get usage metrics for organization
   */
  static async getUsageMetrics(organizationId: string): Promise<UsageMetrics[]> {
    const metrics: UsageMetrics[] = [];
    
    for (const [key, tracker] of this.costTrackers.entries()) {
      if (key.startsWith(organizationId)) {
        const usage = await tracker.getUsageMetrics();
        metrics.push(usage);
      }
    }
    
    return metrics;
  }

  /**
   * Clear cached providers (useful for testing or config changes)
   */
  static clearCache(): void {
    this.providers.clear();
    this.rateLimiters.clear();
    this.costTrackers.clear();
    this.fallbackConfigs.clear();
  }

  /**
   * Instantiate specific provider type
   */
  private static async instantiateProvider(
    config: AIProviderConfig,
    rateLimiter?: RateLimiter,
    costTracker?: CostTracker
  ): Promise<MeetingDocumentAIProvider> {
    switch (config.provider) {
      case 'mock':
        return new MockProvider(config, rateLimiter, costTracker);
      
      case 'openai':
      case 'azure-openai':
      case 'gemini':
      case 'claude':
      default:
        // Use unified LLM provider for all real AI providers
        // This leverages the existing BYOK LLM infrastructure
        return new UnifiedLLMProvider(config, rateLimiter, costTracker);
    }
  }

  /**
   * Get API key for specific provider from environment
   */
  private static getApiKeyForProvider(provider: AIProviderType): string {
    switch (provider) {
      case 'openai':
        return process.env.OPENAI_API_KEY || '';
      case 'azure-openai':
        return process.env.AZURE_OPENAI_API_KEY || '';
      case 'gemini':
        return process.env.GEMINI_API_KEY || '';
      case 'claude':
        return process.env.CLAUDE_API_KEY || '';
      case 'mock':
        return 'mock-key';
      default:
        return '';
    }
  }

  /**
   * Get default model for specific provider
   */
  private static getModelForProvider(provider: AIProviderType): string {
    switch (provider) {
      case 'openai':
        return process.env.OPENAI_MODEL || process.env.AI_MODEL || 'gpt-4';
      case 'azure-openai':
        return process.env.AZURE_OPENAI_MODEL || process.env.AI_MODEL || 'gpt-4';
      case 'gemini':
        return process.env.GEMINI_MODEL || process.env.AI_MODEL || 'gemini-2.0-flash-exp';
      case 'claude':
        return process.env.CLAUDE_MODEL || process.env.AI_MODEL || 'claude-3-sonnet-20240229';
      case 'mock':
        return 'mock-model';
      default:
        // Fallback to existing BYOK configuration
        return process.env.AI_MODEL || 'gpt-3.5-turbo';
    }
  }
}

/**
 * Wrapper class that implements fallback logic between providers
 */
class FallbackProviderWrapper implements MeetingDocumentAIProvider {
  private currentProviderIndex = 0;
  private retryCount = 0;
  private lastFailureTime = 0;

  constructor(
    private primaryProvider: MeetingDocumentAIProvider,
    private fallbackProviders: MeetingDocumentAIProvider[],
    private fallbackConfig: ProviderFallback,
    private organizationId: string
  ) {}

  async extractRequirements(content: string, documentType: any, options?: any) {
    return this.executeWithFallback('extractRequirements', content, documentType, options);
  }

  async generateDocument(requirements: any, documentType: any, templateStructure?: any, options?: any) {
    return this.executeWithFallback('generateDocument', requirements, documentType, templateStructure, options);
  }

  async polishDocument(draft: any, options?: any) {
    return this.executeWithFallback('polishDocument', draft, options);
  }

  async generateProcessFlows(requirements: any, options?: any) {
    return this.executeWithFallback('generateProcessFlows', requirements, options);
  }

  async validateQuality(document: any, requirements: any) {
    return this.executeWithFallback('validateQuality', document, requirements);
  }

  async extractStakeholders(content: string, options?: any) {
    return this.executeWithFallback('extractStakeholders', content, options);
  }

  async generateTraceability(requirements: any, sources: any, options?: any) {
    return this.executeWithFallback('generateTraceability', requirements, sources, options);
  }

  /**
   * Execute method with fallback logic
   */
  private async executeWithFallback(methodName: string, ...args: any[]): Promise<any> {
    const allProviders = [this.primaryProvider, ...this.fallbackProviders];
    
    for (let attempt = 0; attempt < this.fallbackConfig.maxRetries; attempt++) {
      try {
        const provider = allProviders[this.currentProviderIndex];
        const result = await (provider as any)[methodName](...args);
        
        // Reset on success
        this.currentProviderIndex = 0;
        this.retryCount = 0;
        
        return result;
      } catch (error) {
        logger.warn(`Provider ${this.currentProviderIndex} failed for ${methodName}:`, error);
        
        // Check if we should fallback
        if (this.shouldFallback(error)) {
          this.currentProviderIndex = (this.currentProviderIndex + 1) % allProviders.length;
          this.retryCount++;
          this.lastFailureTime = Date.now();
          
          // Wait before retry if configured
          const trigger = this.fallbackConfig.fallbackTriggers.find(t => 
            this.matchesTrigger(t, error)
          );
          if (trigger?.cooldownPeriod) {
            await new Promise(resolve => setTimeout(resolve, trigger.cooldownPeriod));
          }
          
          continue;
        }
        
        throw error;
      }
    }
    
    throw new Error(`All providers failed after ${this.fallbackConfig.maxRetries} attempts`);
  }

  /**
   * Determine if error should trigger fallback
   */
  private shouldFallback(error: any): boolean {
    return this.fallbackConfig.fallbackTriggers.some(trigger => 
      this.matchesTrigger(trigger, error)
    );
  }

  /**
   * Check if error matches fallback trigger
   */
  private matchesTrigger(trigger: any, error: any): boolean {
    switch (trigger.type) {
      case 'RATE_LIMIT':
        return error.message?.includes('rate limit') || error.status === 429;
      case 'ERROR':
        return this.retryCount < (trigger.threshold || 3);
      case 'TIMEOUT':
        return error.message?.includes('timeout') || error.code === 'TIMEOUT';
      case 'COST_LIMIT':
        return error.message?.includes('budget') || error.message?.includes('cost');
      default:
        return false;
    }
  }
}