import { logger } from '../middleware/logging';
import { privacyControlsService } from './privacy-controls';

export interface DataRetentionConfig {
  provider: 'openai' | 'azure' | 'anthropic';
  noRetentionSupported: boolean;
  retentionPolicyUrl?: string;
  configurationOptions: {
    headers?: Record<string, string>;
    queryParams?: Record<string, string>;
    bodyParams?: Record<string, string>;
  };
  verificationMethod?: 'header_check' | 'api_call' | 'manual';
}

export interface AIProviderConfig {
  provider: string;
  baseUrl: string;
  apiKey: string;
  model: string;
  organizationId: string;
  dataRetentionSettings: {
    enableNoRetention: boolean;
    retentionPeriodDays: number;
    deleteAfterProcessing: boolean;
    anonymizeBeforeSending: boolean;
  };
}

export class AIDataRetentionService {
  private readonly retentionConfigs: Map<string, DataRetentionConfig> = new Map([
    ['openai', {
      provider: 'openai',
      noRetentionSupported: true,
      retentionPolicyUrl: 'https://openai.com/policies/api-data-usage-policies',
      configurationOptions: {
        headers: {
          'OpenAI-Organization': '', // Will be set per request
          'OpenAI-Project': '' // Will be set per request
        },
        bodyParams: {
          'data_retention': 'none' // Custom parameter for no retention
        }
      },
      verificationMethod: 'header_check'
    }],
    ['azure', {
      provider: 'azure',
      noRetentionSupported: true,
      retentionPolicyUrl: 'https://docs.microsoft.com/en-us/azure/cognitive-services/openai/data-privacy',
      configurationOptions: {
        headers: {
          'ms-azure-ai-data-retention': 'none'
        }
      },
      verificationMethod: 'header_check'
    }],
    ['anthropic', {
      provider: 'anthropic',
      noRetentionSupported: true,
      retentionPolicyUrl: 'https://www.anthropic.com/privacy',
      configurationOptions: {
        headers: {
          'anthropic-data-retention': 'none'
        }
      },
      verificationMethod: 'header_check'
    }]
  ]);

  async configureNoRetention(config: AIProviderConfig): Promise<{
    configured: boolean;
    headers: Record<string, string>;
    bodyParams: Record<string, string>;
    warnings: string[];
  }> {
    try {
      const retentionConfig = this.retentionConfigs.get(config.provider);
      const warnings: string[] = [];

      if (!retentionConfig) {
        warnings.push(`No retention configuration available for provider: ${config.provider}`);
        return {
          configured: false,
          headers: {},
          bodyParams: {},
          warnings
        };
      }

      if (!retentionConfig.noRetentionSupported) {
        warnings.push(`Provider ${config.provider} does not support no-retention configuration`);
        return {
          configured: false,
          headers: {},
          bodyParams: {},
          warnings
        };
      }

      // Check organization privacy settings
      const privacySettings = await privacyControlsService.getPrivacySettings(config.organizationId);
      
      if (!config.dataRetentionSettings.enableNoRetention) {
        warnings.push('No-retention is disabled in organization settings');
      }

      // Configure headers for no retention
      const headers: Record<string, string> = {};
      if (retentionConfig.configurationOptions.headers) {
        Object.assign(headers, retentionConfig.configurationOptions.headers);
        
        // Set organization-specific values
        if (config.provider === 'openai') {
          headers['OpenAI-Organization'] = config.organizationId;
          headers['OpenAI-Project'] = `autobotz-${config.organizationId}`;
        }
      }

      // Configure body parameters for no retention
      const bodyParams: Record<string, string> = {};
      if (retentionConfig.configurationOptions.bodyParams) {
        Object.assign(bodyParams, retentionConfig.configurationOptions.bodyParams);
      }

      // Add privacy-specific configurations
      if (privacySettings.complianceSettings.gdprCompliant) {
        headers['X-GDPR-Compliant'] = 'true';
        bodyParams['gdpr_compliance'] = 'true';
      }

      if (privacySettings.complianceSettings.ccpaCompliant) {
        headers['X-CCPA-Compliant'] = 'true';
        bodyParams['ccpa_compliance'] = 'true';
      }

      if (privacySettings.complianceSettings.hipaaCompliant) {
        headers['X-HIPAA-Compliant'] = 'true';
        bodyParams['hipaa_compliance'] = 'true';
      }

      // Log the configuration
      logger.info('AI data retention configured', {
        provider: config.provider,
        organizationId: config.organizationId,
        noRetentionEnabled: config.dataRetentionSettings.enableNoRetention,
        complianceFlags: {
          gdpr: privacySettings.complianceSettings.gdprCompliant,
          ccpa: privacySettings.complianceSettings.ccpaCompliant,
          hipaa: privacySettings.complianceSettings.hipaaCompliant
        }
      });

      return {
        configured: true,
        headers,
        bodyParams,
        warnings
      };
    } catch (error) {
      logger.error('Failed to configure AI data retention', {
        error: error.message,
        provider: config.provider,
        organizationId: config.organizationId
      });
      
      return {
        configured: false,
        headers: {},
        bodyParams: {},
        warnings: [`Failed to configure data retention: ${error.message}`]
      };
    }
  }

  async verifyNoRetentionCompliance(
    provider: string,
    organizationId: string,
    requestHeaders: Record<string, string>
  ): Promise<{
    compliant: boolean;
    issues: string[];
    recommendations: string[];
  }> {
    try {
      const retentionConfig = this.retentionConfigs.get(provider);
      const issues: string[] = [];
      const recommendations: string[] = [];

      if (!retentionConfig) {
        issues.push(`No retention configuration found for provider: ${provider}`);
        return { compliant: false, issues, recommendations };
      }

      // Check if required headers are present
      const requiredHeaders = retentionConfig.configurationOptions.headers || {};
      for (const [headerName, expectedValue] of Object.entries(requiredHeaders)) {
        if (expectedValue && !requestHeaders[headerName]) {
          issues.push(`Missing required header: ${headerName}`);
          recommendations.push(`Add header: ${headerName}: ${expectedValue}`);
        }
      }

      // Check organization privacy settings
      const privacySettings = await privacyControlsService.getPrivacySettings(organizationId);
      
      if (!privacySettings.aiProcessingSettings.allowDataRetention) {
        if (!requestHeaders['X-No-Data-Retention'] && !requestHeaders['data-retention']) {
          issues.push('Organization policy requires no data retention but headers not configured');
          recommendations.push('Add no-retention headers to AI requests');
        }
      }

      // Compliance-specific checks
      if (privacySettings.complianceSettings.gdprCompliant) {
        if (!requestHeaders['X-GDPR-Compliant']) {
          issues.push('GDPR compliance required but not indicated in headers');
          recommendations.push('Add X-GDPR-Compliant: true header');
        }
      }

      if (privacySettings.complianceSettings.hipaaCompliant) {
        if (!requestHeaders['X-HIPAA-Compliant']) {
          issues.push('HIPAA compliance required but not indicated in headers');
          recommendations.push('Add X-HIPAA-Compliant: true header');
        }
      }

      const compliant = issues.length === 0;

      logger.info('Data retention compliance check completed', {
        provider,
        organizationId,
        compliant,
        issueCount: issues.length
      });

      return { compliant, issues, recommendations };
    } catch (error) {
      logger.error('Failed to verify data retention compliance', {
        error: error.message,
        provider,
        organizationId
      });
      
      return {
        compliant: false,
        issues: [`Compliance verification failed: ${error.message}`],
        recommendations: ['Review data retention configuration']
      };
    }
  }

  async getRetentionPolicy(provider: string): Promise<{
    provider: string;
    policyUrl?: string;
    supportedOptions: string[];
    noRetentionSupported: boolean;
    configurationInstructions: string[];
  }> {
    const retentionConfig = this.retentionConfigs.get(provider);
    
    if (!retentionConfig) {
      return {
        provider,
        supportedOptions: [],
        noRetentionSupported: false,
        configurationInstructions: ['Provider not supported for data retention configuration']
      };
    }

    const supportedOptions: string[] = [];
    const configurationInstructions: string[] = [];

    if (retentionConfig.configurationOptions.headers) {
      supportedOptions.push('HTTP Headers');
      configurationInstructions.push('Configure no-retention via HTTP headers');
    }

    if (retentionConfig.configurationOptions.bodyParams) {
      supportedOptions.push('Request Body Parameters');
      configurationInstructions.push('Configure no-retention via request body parameters');
    }

    if (retentionConfig.configurationOptions.queryParams) {
      supportedOptions.push('Query Parameters');
      configurationInstructions.push('Configure no-retention via query parameters');
    }

    return {
      provider: retentionConfig.provider,
      policyUrl: retentionConfig.retentionPolicyUrl,
      supportedOptions,
      noRetentionSupported: retentionConfig.noRetentionSupported,
      configurationInstructions
    };
  }

  async auditDataRetentionCompliance(organizationId: string): Promise<{
    overallCompliance: boolean;
    providerCompliance: Array<{
      provider: string;
      compliant: boolean;
      issues: string[];
      lastChecked: Date;
    }>;
    recommendations: string[];
  }> {
    try {
      const privacySettings = await privacyControlsService.getPrivacySettings(organizationId);
      const providerCompliance: Array<{
        provider: string;
        compliant: boolean;
        issues: string[];
        lastChecked: Date;
      }> = [];
      
      const recommendations: string[] = [];

      // Check each configured provider
      for (const [provider, config] of this.retentionConfigs.entries()) {
        const issues: string[] = [];
        
        if (!config.noRetentionSupported && privacySettings.aiProcessingSettings.allowDataRetention === false) {
          issues.push(`Provider ${provider} does not support no-retention but organization requires it`);
        }

        providerCompliance.push({
          provider,
          compliant: issues.length === 0,
          issues,
          lastChecked: new Date()
        });
      }

      // Generate recommendations
      if (!privacySettings.aiProcessingSettings.enablePIIDetection) {
        recommendations.push('Enable PII detection for better data protection');
      }

      if (!privacySettings.aiProcessingSettings.enableDataAnonymization) {
        recommendations.push('Enable data anonymization before AI processing');
      }

      if (privacySettings.aiProcessingSettings.allowDataRetention) {
        recommendations.push('Consider disabling data retention for enhanced privacy');
      }

      const overallCompliance = providerCompliance.every(p => p.compliant);

      logger.info('Data retention compliance audit completed', {
        organizationId,
        overallCompliance,
        providerCount: providerCompliance.length,
        issueCount: providerCompliance.reduce((sum, p) => sum + p.issues.length, 0)
      });

      return {
        overallCompliance,
        providerCompliance,
        recommendations
      };
    } catch (error) {
      logger.error('Failed to audit data retention compliance', {
        error: error.message,
        organizationId
      });
      
      return {
        overallCompliance: false,
        providerCompliance: [],
        recommendations: ['Failed to complete compliance audit - review configuration']
      };
    }
  }
}

export const aiDataRetentionService = new AIDataRetentionService();