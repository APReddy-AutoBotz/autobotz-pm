import { AIService } from '../ai/service';
import { apiKeyManager } from './api-key-manager';
import { dataAnonymizationService } from './data-anonymization';
import { aiAuditLogger } from './ai-audit-logger';
import { privacyControlsService } from './privacy-controls';
import { aiDataRetentionService } from './ai-data-retention';
import { logger } from '../middleware/logging';
import type { AIConfig, AIResponse } from '../ai/types';

export interface SecureAIRequest {
  userId: string;
  organizationId: string;
  sessionId?: string;
  ipAddress?: string;
  userAgent?: string;
}

export interface SecureAIConfig extends AIConfig {
  organizationId: string;
  apiKeyId?: string;
  enablePIIDetection: boolean;
  enableDataAnonymization: boolean;
  requireConsent: boolean;
  noDataRetention: boolean;
}

export class SecureAIService {
  private aiService: AIService;
  private config: SecureAIConfig;

  constructor(config: SecureAIConfig) {
    this.config = config;
    this.aiService = new AIService(config);
  }

  async convertSpecToTasks(
    specification: string,
    request: SecureAIRequest
  ): Promise<AIResponse<any>> {
    return this.executeSecureAIOperation(
      'spec_to_tasks',
      specification,
      request,
      async (anonymizedInput) => {
        return this.aiService.convertSpecToTasks(anonymizedInput, request.organizationId);
      }
    );
  }

  async convertEmailToTask(
    emailContent: string,
    request: SecureAIRequest
  ): Promise<AIResponse<any>> {
    return this.executeSecureAIOperation(
      'email_to_task',
      emailContent,
      request,
      async (anonymizedInput) => {
        return this.aiService.convertEmailToTask(anonymizedInput, request.organizationId);
      }
    );
  }

  async generateDocument(
    transcriptData: any,
    documentType: string,
    templateStructure: any,
    request: SecureAIRequest
  ): Promise<AIResponse<any>> {
    const inputText = JSON.stringify(transcriptData);
    
    return this.executeSecureAIOperation(
      'document_generation',
      inputText,
      request,
      async (anonymizedInput) => {
        const anonymizedTranscriptData = JSON.parse(anonymizedInput);
        return this.aiService.generateDocument(
          anonymizedTranscriptData,
          documentType,
          templateStructure,
          request.organizationId
        );
      },
      { documentType }
    );
  }

  async analyzeTranscript(
    transcriptContent: string,
    request: SecureAIRequest
  ): Promise<AIResponse<any>> {
    return this.executeSecureAIOperation(
      'transcript_analysis',
      transcriptContent,
      request,
      async (anonymizedInput) => {
        return this.aiService.analyzeTranscript(anonymizedInput, request.organizationId);
      }
    );
  }

  async extractTasksFromDocument(
    documentContent: any,
    documentType: string,
    request: SecureAIRequest
  ): Promise<AIResponse<any>> {
    const inputText = JSON.stringify(documentContent);
    
    return this.executeSecureAIOperation(
      'task_extraction',
      inputText,
      request,
      async (anonymizedInput) => {
        const anonymizedDocumentContent = JSON.parse(anonymizedInput);
        return this.aiService.extractTasksFromDocument(
          anonymizedDocumentContent,
          documentType,
          request.organizationId
        );
      },
      { documentType }
    );
  }

  async categorizeDocument(
    documentContent: any,
    existingTags: string[],
    request: SecureAIRequest
  ): Promise<AIResponse<any>> {
    const inputText = JSON.stringify(documentContent);
    
    return this.executeSecureAIOperation(
      'document_categorization',
      inputText,
      request,
      async (anonymizedInput) => {
        const anonymizedDocumentContent = JSON.parse(anonymizedInput);
        return this.aiService.categorizeDocument(
          anonymizedDocumentContent,
          existingTags,
          request.organizationId
        );
      }
    );
  }

  private async executeSecureAIOperation<T>(
    operationType: string,
    inputText: string,
    request: SecureAIRequest,
    aiOperation: (anonymizedInput: string) => Promise<AIResponse<T>>,
    metadata: Record<string, any> = {}
  ): Promise<AIResponse<T>> {
    const startTime = Date.now();
    let success = false;
    let errorMessage: string | undefined;
    let inputTokens = 0;
    let outputTokens = 0;
    let totalTokens = 0;
    let cost = 0;

    try {
      // 1. Check user consent for AI processing
      if (this.config.requireConsent) {
        const hasConsent = await privacyControlsService.validateAIProcessingConsent(
          request.userId,
          request.organizationId,
          operationType
        );

        if (!hasConsent) {
          throw new Error('User consent required for AI processing');
        }
      }

      // 2. Validate and anonymize input data
      let processedInput = inputText;
      let piiDetected = false;
      let riskScore = 0;

      if (this.config.enablePIIDetection || this.config.enableDataAnonymization) {
        const anonymizationResult = await dataAnonymizationService.anonymizeForAI(
          inputText,
          request.organizationId,
          {
            documentType: metadata.documentType,
            userId: request.userId
          }
        );

        processedInput = anonymizationResult.anonymizedText;
        piiDetected = anonymizationResult.detectedPII.length > 0;
        riskScore = anonymizationResult.riskScore;

        // Log PII detection if found
        if (piiDetected) {
          logger.warn('PII detected in AI processing request', {
            userId: request.userId,
            organizationId: request.organizationId,
            operationType,
            piiCount: anonymizationResult.detectedPII.length,
            riskScore
          });
        }
      }

      // 3. Validate prompt risk score
      const promptValidation = await dataAnonymizationService.validateAIPrompt(
        processedInput,
        request.organizationId,
        20 // Max risk score
      );

      if (!promptValidation.isValid) {
        throw new Error(`AI prompt validation failed: ${promptValidation.violations.join(', ')}`);
      }

      // 4. Configure no-retention headers if required
      let retentionHeaders: Record<string, string> = {};
      if (this.config.noDataRetention) {
        const retentionConfig = await aiDataRetentionService.configureNoRetention({
          provider: this.config.provider as any,
          organizationId: request.organizationId,
          baseUrl: this.config.baseUrl || '',
          apiKey: this.config.apiKey || '',
          model: this.config.model || '',
          dataRetentionSettings: {
            enableNoRetention: true,
            retentionPeriodDays: 0,
            deleteAfterProcessing: true,
            anonymizeBeforeSending: this.config.enableDataAnonymization
          }
        });

        retentionHeaders = retentionConfig.headers;

        if (!retentionConfig.configured) {
          logger.warn('Failed to configure no-retention for AI request', {
            organizationId: request.organizationId,
            warnings: retentionConfig.warnings
          });
        }
      }

      // 5. Execute AI operation with security measures
      const result = await aiOperation(processedInput);

      // 6. Calculate token usage and cost (mock implementation)
      inputTokens = Math.ceil(processedInput.length / 4); // Rough token estimation
      outputTokens = Math.ceil(JSON.stringify(result.data).length / 4);
      totalTokens = inputTokens + outputTokens;
      cost = this.calculateCost(totalTokens, this.config.model || 'gpt-3.5-turbo');

      success = true;
      return result;

    } catch (error) {
      success = false;
      errorMessage = error instanceof Error ? error.message : 'Unknown error';
      logger.error('Secure AI operation failed', {
        error: errorMessage,
        operationType,
        userId: request.userId,
        organizationId: request.organizationId
      });
      throw error;

    } finally {
      // 7. Audit log the AI usage
      const duration = Date.now() - startTime;
      
      await aiAuditLogger.logAIUsage({
        eventType: operationType as any,
        organizationId: request.organizationId,
        userId: request.userId,
        sessionId: request.sessionId,
        provider: this.config.provider || 'unknown',
        model: this.config.model || 'unknown',
        inputTokens,
        outputTokens,
        totalTokens,
        cost,
        duration,
        success,
        errorMessage,
        metadata: {
          ...metadata,
          piiDetected,
          riskScore,
          promptLength: inputText.length,
          responseLength: success ? JSON.stringify(arguments[0]).length : 0,
          ipAddress: request.ipAddress,
          userAgent: request.userAgent
        }
      });
    }
  }

  private calculateCost(tokens: number, model: string): number {
    // Mock cost calculation - in real implementation, use actual provider pricing
    const costPerToken = model.includes('gpt-4') ? 0.00003 : 0.000002;
    return tokens * costPerToken;
  }

  async validateConfiguration(): Promise<{
    valid: boolean;
    issues: string[];
    recommendations: string[];
  }> {
    const issues: string[] = [];
    const recommendations: string[] = [];

    try {
      // Check API key configuration
      if (this.config.apiKeyId) {
        try {
          await apiKeyManager.retrieveAPIKey(this.config.apiKeyId, 'system');
        } catch (error) {
          issues.push('API key configuration is invalid or inaccessible');
        }
      } else {
        issues.push('No API key configured for AI operations');
      }

      // Check privacy settings
      const privacySettings = await privacyControlsService.getPrivacySettings(this.config.organizationId);
      
      if (privacySettings.aiProcessingSettings.requireExplicitConsent && !this.config.requireConsent) {
        issues.push('Organization requires explicit consent but service not configured for consent checking');
      }

      if (!privacySettings.aiProcessingSettings.enablePIIDetection && this.config.enablePIIDetection) {
        recommendations.push('Consider enabling PII detection in organization settings');
      }

      // Check data retention compliance
      if (this.config.noDataRetention) {
        const complianceCheck = await aiDataRetentionService.verifyNoRetentionCompliance(
          this.config.provider || 'unknown',
          this.config.organizationId,
          {}
        );

        if (!complianceCheck.compliant) {
          issues.push(...complianceCheck.issues);
          recommendations.push(...complianceCheck.recommendations);
        }
      }

      return {
        valid: issues.length === 0,
        issues,
        recommendations
      };

    } catch (error) {
      return {
        valid: false,
        issues: [`Configuration validation failed: ${error instanceof Error ? error.message : 'Unknown error'}`],
        recommendations: ['Review AI service configuration and try again']
      };
    }
  }

  async getUsageStats(dateFrom: Date, dateTo: Date) {
    return aiAuditLogger.getUsageStats(this.config.organizationId, dateFrom, dateTo);
  }

  async detectAnomalousUsage() {
    return aiAuditLogger.detectAnomalousUsage(this.config.organizationId);
  }

  updateConfig(newConfig: Partial<SecureAIConfig>): void {
    this.config = { ...this.config, ...newConfig };
    this.aiService.updateConfig(newConfig);
  }
}

export async function createSecureAIService(
  organizationId: string,
  apiKeyId?: string,
  overrides: Partial<SecureAIConfig> = {}
): Promise<SecureAIService> {
  // Get privacy settings for the organization
  const privacySettings = await privacyControlsService.getPrivacySettings(organizationId);
  
  // Retrieve API key if provided
  let apiKey = '';
  let provider = 'mock';
  let model = 'gpt-3.5-turbo';
  
  if (apiKeyId) {
    try {
      apiKey = await apiKeyManager.retrieveAPIKey(apiKeyId, 'system');
      // In a real implementation, you'd also retrieve provider and model from the key config
    } catch (error) {
      logger.warn('Failed to retrieve API key, falling back to mock provider', {
        organizationId,
        apiKeyId,
        error: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  }

  const config: SecureAIConfig = {
    enabled: true,
    provider,
    apiKey,
    model,
    organizationId,
    apiKeyId,
    enablePIIDetection: privacySettings.aiProcessingSettings.enablePIIDetection,
    enableDataAnonymization: privacySettings.aiProcessingSettings.enableDataAnonymization,
    requireConsent: privacySettings.aiProcessingSettings.requireExplicitConsent,
    noDataRetention: !privacySettings.aiProcessingSettings.allowDataRetention,
    ...overrides
  };

  return new SecureAIService(config);
}