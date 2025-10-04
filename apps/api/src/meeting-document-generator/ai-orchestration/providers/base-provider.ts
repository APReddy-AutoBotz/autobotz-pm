// Base AI Provider for Meeting Document Generator
// Abstract base class with common functionality for all AI providers

import type { 
  MeetingDocumentAIProvider,
  AIProviderConfig,
  RequirementExtractionResult,
  GeneratedDocument,
  PolishedDocument,
  ProcessFlowSet,
  QualityValidationResult,
  IdentifiedStakeholder,
  TraceabilityEntry,
  DocumentDraft,
  ExtractedRequirement,
  SourceContent,
  RequirementExtractionOptions,
  DocumentGenerationOptions,
  PolishingOptions,
  FlowGenerationOptions,
  StakeholderExtractionOptions,
  TraceabilityOptions,
  TokenUsage,
  AIProviderType
} from '../types.js';
import type { DocumentType } from '@autobotz-pm/types/meeting-document-generator';
import { RateLimiter, RateLimitError } from '../rate-limiter.js';
import { CostTracker, BudgetExceededError } from '../cost-tracker.js';
import { logger } from '../../../lib/logger.js';

export abstract class BaseAIProvider implements MeetingDocumentAIProvider {
  protected readonly config: AIProviderConfig;
  protected readonly rateLimiter?: RateLimiter;
  protected readonly costTracker?: CostTracker;

  constructor(
    config: AIProviderConfig,
    rateLimiter?: RateLimiter,
    costTracker?: CostTracker
  ) {
    this.config = config;
    this.rateLimiter = rateLimiter;
    this.costTracker = costTracker;
    this.validateConfig();
  }

  // ============================================================================
  // Abstract Methods - Must be implemented by concrete providers
  // ============================================================================

  protected abstract makeRequest(
    prompt: string,
    systemPrompt?: string,
    options?: RequestOptions
  ): Promise<AIResponse>;

  protected abstract estimateTokens(text: string): number;

  protected abstract getProviderType(): AIProviderType;

  // ============================================================================
  // Public Interface Implementation
  // ============================================================================

  async extractRequirements(
    content: string,
    documentType: DocumentType,
    options: RequirementExtractionOptions = {}
  ): Promise<RequirementExtractionResult> {
    const startTime = Date.now();
    
    try {
      // Check rate limits and budget
      await this.checkLimitsAndBudget(content);

      // Build extraction prompt
      const systemPrompt = this.buildRequirementExtractionSystemPrompt(documentType, options);
      const userPrompt = this.buildRequirementExtractionPrompt(content, documentType, options);

      // Make AI request
      const response = await this.makeRequest(userPrompt, systemPrompt, {
        temperature: 0.3,
        maxTokens: 4000
      });

      // Track usage
      await this.trackUsage(response.tokenUsage, Date.now() - startTime);

      // Parse and validate response
      const result = this.parseRequirementExtractionResponse(response.content, options);
      
      logger.info(`Requirements extracted successfully for ${documentType}`, {
        requirementCount: result.requirements.length,
        stakeholderCount: result.stakeholders.length,
        confidence: result.confidence,
        processingTime: Date.now() - startTime
      });

      return result;
    } catch (error) {
      logger.error('Requirement extraction failed:', error);
      throw this.wrapError(error, 'extractRequirements');
    }
  }

  async generateDocument(
    requirements: ExtractedRequirement[],
    documentType: DocumentType,
    templateStructure?: any,
    options: DocumentGenerationOptions = {}
  ): Promise<GeneratedDocument> {
    const startTime = Date.now();
    
    try {
      const requirementsText = this.serializeRequirements(requirements);
      await this.checkLimitsAndBudget(requirementsText);

      const systemPrompt = this.buildDocumentGenerationSystemPrompt(documentType, options);
      const userPrompt = this.buildDocumentGenerationPrompt(requirements, documentType, templateStructure, options);

      const response = await this.makeRequest(userPrompt, systemPrompt, {
        temperature: 0.4,
        maxTokens: 6000
      });

      await this.trackUsage(response.tokenUsage, Date.now() - startTime);

      const result = this.parseDocumentGenerationResponse(response.content, documentType, requirements);
      
      logger.info(`Document generated successfully for ${documentType}`, {
        sectionCount: result.sections.length,
        wordCount: result.sections.reduce((sum, s) => sum + s.wordCount, 0),
        confidence: result.confidence,
        processingTime: Date.now() - startTime
      });

      return result;
    } catch (error) {
      logger.error('Document generation failed:', error);
      throw this.wrapError(error, 'generateDocument');
    }
  }

  async polishDocument(
    draft: DocumentDraft,
    options: PolishingOptions = {}
  ): Promise<PolishedDocument> {
    const startTime = Date.now();
    
    try {
      await this.checkLimitsAndBudget(draft.content);

      const systemPrompt = this.buildPolishingSystemPrompt(options);
      const userPrompt = this.buildPolishingPrompt(draft, options);

      const response = await this.makeRequest(userPrompt, systemPrompt, {
        temperature: 0.2,
        maxTokens: 8000
      });

      await this.trackUsage(response.tokenUsage, Date.now() - startTime);

      const result = this.parsePolishingResponse(response.content, draft);
      
      logger.info('Document polished successfully', {
        improvementCount: result.improvements.length,
        qualityScore: result.qualityScore,
        processingTime: Date.now() - startTime
      });

      return result;
    } catch (error) {
      logger.error('Document polishing failed:', error);
      throw this.wrapError(error, 'polishDocument');
    }
  }

  async generateProcessFlows(
    requirements: ExtractedRequirement[],
    options: FlowGenerationOptions = {}
  ): Promise<ProcessFlowSet> {
    const startTime = Date.now();
    
    try {
      const requirementsText = this.serializeRequirements(requirements);
      await this.checkLimitsAndBudget(requirementsText);

      const systemPrompt = this.buildFlowGenerationSystemPrompt(options);
      const userPrompt = this.buildFlowGenerationPrompt(requirements, options);

      const response = await this.makeRequest(userPrompt, systemPrompt, {
        temperature: 0.3,
        maxTokens: 5000
      });

      await this.trackUsage(response.tokenUsage, Date.now() - startTime);

      const result = this.parseFlowGenerationResponse(response.content, options);
      
      logger.info('Process flows generated successfully', {
        hasAsIs: !!result.asIsFlow,
        hasToBe: !!result.toBeFlow,
        improvementCount: result.improvements.length,
        confidence: result.confidence,
        processingTime: Date.now() - startTime
      });

      return result;
    } catch (error) {
      logger.error('Process flow generation failed:', error);
      throw this.wrapError(error, 'generateProcessFlows');
    }
  }

  async validateQuality(
    document: GeneratedDocument,
    requirements: ExtractedRequirement[]
  ): Promise<QualityValidationResult> {
    const startTime = Date.now();
    
    try {
      const documentText = document.sections.map(s => s.content).join('\n');
      const requirementsText = this.serializeRequirements(requirements);
      const combinedText = `${documentText}\n\n${requirementsText}`;
      
      await this.checkLimitsAndBudget(combinedText);

      const systemPrompt = this.buildQualityValidationSystemPrompt();
      const userPrompt = this.buildQualityValidationPrompt(document, requirements);

      const response = await this.makeRequest(userPrompt, systemPrompt, {
        temperature: 0.1,
        maxTokens: 3000
      });

      await this.trackUsage(response.tokenUsage, Date.now() - startTime);

      const result = this.parseQualityValidationResponse(response.content);
      
      logger.info('Quality validation completed', {
        overallScore: result.overallScore,
        validationCount: result.validations.length,
        criticalIssueCount: result.criticalIssues.length,
        processingTime: Date.now() - startTime
      });

      return result;
    } catch (error) {
      logger.error('Quality validation failed:', error);
      throw this.wrapError(error, 'validateQuality');
    }
  }

  async extractStakeholders(
    content: string,
    options: StakeholderExtractionOptions = {}
  ): Promise<IdentifiedStakeholder[]> {
    const startTime = Date.now();
    
    try {
      await this.checkLimitsAndBudget(content);

      const systemPrompt = this.buildStakeholderExtractionSystemPrompt(options);
      const userPrompt = this.buildStakeholderExtractionPrompt(content, options);

      const response = await this.makeRequest(userPrompt, systemPrompt, {
        temperature: 0.2,
        maxTokens: 2000
      });

      await this.trackUsage(response.tokenUsage, Date.now() - startTime);

      const result = this.parseStakeholderExtractionResponse(response.content, options);
      
      logger.info('Stakeholders extracted successfully', {
        stakeholderCount: result.length,
        processingTime: Date.now() - startTime
      });

      return result;
    } catch (error) {
      logger.error('Stakeholder extraction failed:', error);
      throw this.wrapError(error, 'extractStakeholders');
    }
  }

  async generateTraceability(
    requirements: ExtractedRequirement[],
    sources: SourceContent[],
    options: TraceabilityOptions = {}
  ): Promise<TraceabilityEntry[]> {
    const startTime = Date.now();
    
    try {
      const requirementsText = this.serializeRequirements(requirements);
      const sourcesText = sources.map(s => s.content).join('\n');
      const combinedText = `${requirementsText}\n\n${sourcesText}`;
      
      await this.checkLimitsAndBudget(combinedText);

      const systemPrompt = this.buildTraceabilitySystemPrompt(options);
      const userPrompt = this.buildTraceabilityPrompt(requirements, sources, options);

      const response = await this.makeRequest(userPrompt, systemPrompt, {
        temperature: 0.1,
        maxTokens: 4000
      });

      await this.trackUsage(response.tokenUsage, Date.now() - startTime);

      const result = this.parseTraceabilityResponse(response.content, requirements, sources);
      
      logger.info('Traceability matrix generated successfully', {
        entryCount: result.length,
        processingTime: Date.now() - startTime
      });

      return result;
    } catch (error) {
      logger.error('Traceability generation failed:', error);
      throw this.wrapError(error, 'generateTraceability');
    }
  }

  // ============================================================================
  // Protected Helper Methods
  // ============================================================================

  protected async checkLimitsAndBudget(content: string): Promise<void> {
    const estimatedTokens = this.estimateTokens(content);

    // Check rate limits
    if (this.rateLimiter) {
      const rateLimitResult = await this.rateLimiter.checkAndConsume(estimatedTokens);
      if (!rateLimitResult.allowed) {
        throw new RateLimitError(
          rateLimitResult.reason!,
          rateLimitResult.retryAfter!,
          rateLimitResult.currentUsage,
          this.rateLimiter.getOrganizationId()
        );
      }
    }

    // Check budget limits
    if (this.costTracker && !this.costTracker.isWithinBudget()) {
      const breakdown = this.costTracker.getCostBreakdown();
      throw new BudgetExceededError(
        breakdown.monthly,
        breakdown.budgetLimit || 0,
        this.costTracker.getOrganizationId()
      );
    }
  }

  protected async trackUsage(tokenUsage: TokenUsage, processingTime: number): Promise<void> {
    if (this.costTracker) {
      await this.costTracker.trackUsage(
        this.getProviderType(),
        this.config.model,
        tokenUsage,
        processingTime
      );
    }

    if (this.rateLimiter) {
      // Update actual token usage if different from estimate
      const estimatedTokens = tokenUsage.totalTokens;
      this.rateLimiter.updateActualUsage(tokenUsage.totalTokens, estimatedTokens);
    }
  }

  protected validateConfig(): void {
    if (!this.config.apiKey && this.config.provider !== 'mock') {
      throw new Error(`API key is required for provider: ${this.config.provider}`);
    }
    
    if (!this.config.model) {
      throw new Error('Model is required in AI provider configuration');
    }
  }

  protected wrapError(error: any, operation: string): Error {
    if (error instanceof RateLimitError || error instanceof BudgetExceededError) {
      return error;
    }
    
    return new Error(`AI provider error in ${operation}: ${error.message}`);
  }

  protected serializeRequirements(requirements: ExtractedRequirement[]): string {
    return requirements.map(req => 
      `${req.type}: ${req.title}\n${req.description}\nPriority: ${req.priority}\nConfidence: ${req.confidence}`
    ).join('\n\n');
  }

  // ============================================================================
  // Abstract Prompt Building Methods - Must be implemented by concrete providers
  // ============================================================================

  protected abstract buildRequirementExtractionSystemPrompt(
    documentType: DocumentType,
    options: RequirementExtractionOptions
  ): string;

  protected abstract buildRequirementExtractionPrompt(
    content: string,
    documentType: DocumentType,
    options: RequirementExtractionOptions
  ): string;

  protected abstract buildDocumentGenerationSystemPrompt(
    documentType: DocumentType,
    options: DocumentGenerationOptions
  ): string;

  protected abstract buildDocumentGenerationPrompt(
    requirements: ExtractedRequirement[],
    documentType: DocumentType,
    templateStructure: any,
    options: DocumentGenerationOptions
  ): string;

  protected abstract buildPolishingSystemPrompt(options: PolishingOptions): string;
  protected abstract buildPolishingPrompt(draft: DocumentDraft, options: PolishingOptions): string;
  protected abstract buildFlowGenerationSystemPrompt(options: FlowGenerationOptions): string;
  protected abstract buildFlowGenerationPrompt(requirements: ExtractedRequirement[], options: FlowGenerationOptions): string;
  protected abstract buildQualityValidationSystemPrompt(): string;
  protected abstract buildQualityValidationPrompt(document: GeneratedDocument, requirements: ExtractedRequirement[]): string;
  protected abstract buildStakeholderExtractionSystemPrompt(options: StakeholderExtractionOptions): string;
  protected abstract buildStakeholderExtractionPrompt(content: string, options: StakeholderExtractionOptions): string;
  protected abstract buildTraceabilitySystemPrompt(options: TraceabilityOptions): string;
  protected abstract buildTraceabilityPrompt(requirements: ExtractedRequirement[], sources: SourceContent[], options: TraceabilityOptions): string;

  // ============================================================================
  // Abstract Response Parsing Methods - Must be implemented by concrete providers
  // ============================================================================

  protected abstract parseRequirementExtractionResponse(content: string, options: RequirementExtractionOptions): RequirementExtractionResult;
  protected abstract parseDocumentGenerationResponse(content: string, documentType: DocumentType, requirements: ExtractedRequirement[]): GeneratedDocument;
  protected abstract parsePolishingResponse(content: string, draft: DocumentDraft): PolishedDocument;
  protected abstract parseFlowGenerationResponse(content: string, options: FlowGenerationOptions): ProcessFlowSet;
  protected abstract parseQualityValidationResponse(content: string): QualityValidationResult;
  protected abstract parseStakeholderExtractionResponse(content: string, options: StakeholderExtractionOptions): IdentifiedStakeholder[];
  protected abstract parseTraceabilityResponse(content: string, requirements: ExtractedRequirement[], sources: SourceContent[]): TraceabilityEntry[];
}

// ============================================================================
// Supporting Types
// ============================================================================

export interface AIResponse {
  content: string;
  tokenUsage: TokenUsage;
  model: string;
  finishReason: string;
}

export interface RequestOptions {
  temperature?: number;
  maxTokens?: number;
  stream?: boolean;
  timeout?: number;
}

export class AIProviderError extends Error {
  constructor(
    message: string,
    public readonly provider: AIProviderType,
    public readonly statusCode?: number,
    public readonly originalError?: Error
  ) {
    super(message);
    this.name = 'AIProviderError';
  }
}