import { describe, it, expect, beforeEach, vi } from 'vitest';
import { AIDataRetentionService } from '../ai-data-retention';

// Mock the privacy controls service
const mockPrivacyControlsService = {
  getPrivacySettings: vi.fn()
};

vi.mock('../privacy-controls', () => ({
  privacyControlsService: mockPrivacyControlsService
}));

describe('AIDataRetentionService', () => {
  let service: AIDataRetentionService;
  const testOrgId = 'org-123';

  beforeEach(() => {
    service = new AIDataRetentionService();
    vi.clearAllMocks();
  });

  describe('configureNoRetention', () => {
    it('should configure OpenAI no retention successfully', async () => {
      const config = {
        provider: 'openai',
        organizationId: testOrgId,
        baseUrl: 'https://api.openai.com/v1',
        apiKey: 'sk-test',
        model: 'gpt-4',
        dataRetentionSettings: {
          enableNoRetention: true,
          retentionPeriodDays: 0,
          deleteAfterProcessing: true,
          anonymizeBeforeSending: true
        }
      };

      const mockPrivacySettings = {
        complianceSettings: {
          gdprCompliant: true,
          ccpaCompliant: false,
          hipaaCompliant: false
        }
      };

      mockPrivacyControlsService.getPrivacySettings.mockResolvedValue(mockPrivacySettings);

      const result = await service.configureNoRetention(config);

      expect(result.configured).toBe(true);
      expect(result.headers).toHaveProperty('OpenAI-Organization', testOrgId);
      expect(result.headers).toHaveProperty('OpenAI-Project', `autobotz-${testOrgId}`);
      expect(result.headers).toHaveProperty('X-GDPR-Compliant', 'true');
      expect(result.bodyParams).toHaveProperty('data_retention', 'none');
      expect(result.bodyParams).toHaveProperty('gdpr_compliance', 'true');
      expect(result.warnings).toHaveLength(0);
    });

    it('should configure Azure OpenAI no retention successfully', async () => {
      const config = {
        provider: 'azure',
        organizationId: testOrgId,
        baseUrl: 'https://test.openai.azure.com',
        apiKey: 'test-key',
        model: 'gpt-4',
        dataRetentionSettings: {
          enableNoRetention: true,
          retentionPeriodDays: 0,
          deleteAfterProcessing: true,
          anonymizeBeforeSending: true
        }
      };

      const mockPrivacySettings = {
        complianceSettings: {
          gdprCompliant: false,
          ccpaCompliant: true,
          hipaaCompliant: true
        }
      };

      mockPrivacyControlsService.getPrivacySettings.mockResolvedValue(mockPrivacySettings);

      const result = await service.configureNoRetention(config);

      expect(result.configured).toBe(true);
      expect(result.headers).toHaveProperty('ms-azure-ai-data-retention', 'none');
      expect(result.headers).toHaveProperty('X-CCPA-Compliant', 'true');
      expect(result.headers).toHaveProperty('X-HIPAA-Compliant', 'true');
      expect(result.warnings).toHaveLength(0);
    });

    it('should handle unsupported provider', async () => {
      const config = {
        provider: 'unsupported-provider',
        organizationId: testOrgId,
        baseUrl: 'https://api.example.com',
        apiKey: 'test-key',
        model: 'test-model',
        dataRetentionSettings: {
          enableNoRetention: true,
          retentionPeriodDays: 0,
          deleteAfterProcessing: true,
          anonymizeBeforeSending: true
        }
      };

      const result = await service.configureNoRetention(config);

      expect(result.configured).toBe(false);
      expect(result.warnings).toContain('No retention configuration available for provider: unsupported-provider');
    });

    it('should warn when no retention is disabled', async () => {
      const config = {
        provider: 'openai',
        organizationId: testOrgId,
        baseUrl: 'https://api.openai.com/v1',
        apiKey: 'sk-test',
        model: 'gpt-4',
        dataRetentionSettings: {
          enableNoRetention: false,
          retentionPeriodDays: 30,
          deleteAfterProcessing: false,
          anonymizeBeforeSending: true
        }
      };

      const mockPrivacySettings = {
        complianceSettings: {
          gdprCompliant: false,
          ccpaCompliant: false,
          hipaaCompliant: false
        }
      };

      mockPrivacyControlsService.getPrivacySettings.mockResolvedValue(mockPrivacySettings);

      const result = await service.configureNoRetention(config);

      expect(result.warnings).toContain('No-retention is disabled in organization settings');
    });
  });

  describe('verifyNoRetentionCompliance', () => {
    it('should verify compliant OpenAI headers', async () => {
      const headers = {
        'OpenAI-Organization': testOrgId,
        'OpenAI-Project': `autobotz-${testOrgId}`,
        'X-No-Data-Retention': 'true'
      };

      const mockPrivacySettings = {
        aiProcessingSettings: {
          allowDataRetention: false
        },
        complianceSettings: {
          gdprCompliant: false,
          ccpaCompliant: false,
          hipaaCompliant: false
        }
      };

      mockPrivacyControlsService.getPrivacySettings.mockResolvedValue(mockPrivacySettings);

      const result = await service.verifyNoRetentionCompliance('openai', testOrgId, headers);

      expect(result.compliant).toBe(true);
      expect(result.issues).toHaveLength(0);
    });

    it('should detect missing required headers', async () => {
      const headers = {}; // Missing required headers

      const mockPrivacySettings = {
        aiProcessingSettings: {
          allowDataRetention: false
        },
        complianceSettings: {
          gdprCompliant: true,
          ccpaCompliant: false,
          hipaaCompliant: false
        }
      };

      mockPrivacyControlsService.getPrivacySettings.mockResolvedValue(mockPrivacySettings);

      const result = await service.verifyNoRetentionCompliance('openai', testOrgId, headers);

      expect(result.compliant).toBe(false);
      expect(result.issues.length).toBeGreaterThan(0);
      expect(result.issues.some(issue => issue.includes('no data retention'))).toBe(true);
      expect(result.issues.some(issue => issue.includes('GDPR compliance'))).toBe(true);
    });

    it('should detect HIPAA compliance issues', async () => {
      const headers = {
        'OpenAI-Organization': testOrgId
      };

      const mockPrivacySettings = {
        aiProcessingSettings: {
          allowDataRetention: true
        },
        complianceSettings: {
          gdprCompliant: false,
          ccpaCompliant: false,
          hipaaCompliant: true
        }
      };

      mockPrivacyControlsService.getPrivacySettings.mockResolvedValue(mockPrivacySettings);

      const result = await service.verifyNoRetentionCompliance('openai', testOrgId, headers);

      expect(result.compliant).toBe(false);
      expect(result.issues.some(issue => issue.includes('HIPAA compliance'))).toBe(true);
      expect(result.recommendations.some(rec => rec.includes('X-HIPAA-Compliant'))).toBe(true);
    });

    it('should handle unsupported provider', async () => {
      const result = await service.verifyNoRetentionCompliance('unsupported', testOrgId, {});

      expect(result.compliant).toBe(false);
      expect(result.issues).toContain('No retention configuration found for provider: unsupported');
    });
  });

  describe('getRetentionPolicy', () => {
    it('should return OpenAI retention policy', async () => {
      const result = await service.getRetentionPolicy('openai');

      expect(result.provider).toBe('openai');
      expect(result.noRetentionSupported).toBe(true);
      expect(result.policyUrl).toContain('openai.com');
      expect(result.supportedOptions).toContain('HTTP Headers');
      expect(result.supportedOptions).toContain('Request Body Parameters');
      expect(result.configurationInstructions.length).toBeGreaterThan(0);
    });

    it('should return Azure retention policy', async () => {
      const result = await service.getRetentionPolicy('azure');

      expect(result.provider).toBe('azure');
      expect(result.noRetentionSupported).toBe(true);
      expect(result.policyUrl).toContain('microsoft.com');
      expect(result.supportedOptions).toContain('HTTP Headers');
    });

    it('should handle unsupported provider', async () => {
      const result = await service.getRetentionPolicy('unsupported');

      expect(result.provider).toBe('unsupported');
      expect(result.noRetentionSupported).toBe(false);
      expect(result.supportedOptions).toHaveLength(0);
      expect(result.configurationInstructions).toContain('Provider not supported for data retention configuration');
    });
  });

  describe('auditDataRetentionCompliance', () => {
    it('should audit compliance for all providers', async () => {
      const mockPrivacySettings = {
        aiProcessingSettings: {
          enablePIIDetection: true,
          enableDataAnonymization: true,
          allowDataRetention: false
        }
      };

      mockPrivacyControlsService.getPrivacySettings.mockResolvedValue(mockPrivacySettings);

      const result = await service.auditDataRetentionCompliance(testOrgId);

      expect(result.overallCompliance).toBe(true);
      expect(result.providerCompliance.length).toBeGreaterThan(0);
      
      // Check that all supported providers are included
      const providerNames = result.providerCompliance.map(p => p.provider);
      expect(providerNames).toContain('openai');
      expect(providerNames).toContain('azure');
      expect(providerNames).toContain('anthropic');
      
      // All providers should be compliant since they support no retention
      expect(result.providerCompliance.every(p => p.compliant)).toBe(true);
    });

    it('should generate recommendations for privacy settings', async () => {
      const mockPrivacySettings = {
        aiProcessingSettings: {
          enablePIIDetection: false,
          enableDataAnonymization: false,
          allowDataRetention: true
        }
      };

      mockPrivacyControlsService.getPrivacySettings.mockResolvedValue(mockPrivacySettings);

      const result = await service.auditDataRetentionCompliance(testOrgId);

      expect(result.recommendations).toContain('Enable PII detection for better data protection');
      expect(result.recommendations).toContain('Enable data anonymization before AI processing');
      expect(result.recommendations).toContain('Consider disabling data retention for enhanced privacy');
    });

    it('should detect non-compliant providers', async () => {
      const mockPrivacySettings = {
        aiProcessingSettings: {
          enablePIIDetection: true,
          enableDataAnonymization: true,
          allowDataRetention: false
        }
      };

      mockPrivacyControlsService.getPrivacySettings.mockResolvedValue(mockPrivacySettings);

      // Mock a scenario where a provider doesn't support no retention
      const originalConfigs = service['retentionConfigs'];
      service['retentionConfigs'].set('test-provider', {
        provider: 'test-provider',
        noRetentionSupported: false,
        configurationOptions: {}
      });

      const result = await service.auditDataRetentionCompliance(testOrgId);

      // Should detect the non-compliant provider
      const testProvider = result.providerCompliance.find(p => p.provider === 'test-provider');
      expect(testProvider?.compliant).toBe(false);
      expect(testProvider?.issues.length).toBeGreaterThan(0);

      // Restore original configs
      service['retentionConfigs'] = originalConfigs;
    });
  });

  describe('Error Handling', () => {
    it('should handle privacy settings fetch errors gracefully', async () => {
      mockPrivacyControlsService.getPrivacySettings.mockRejectedValue(new Error('Database error'));

      const config = {
        provider: 'openai',
        organizationId: testOrgId,
        baseUrl: 'https://api.openai.com/v1',
        apiKey: 'sk-test',
        model: 'gpt-4',
        dataRetentionSettings: {
          enableNoRetention: true,
          retentionPeriodDays: 0,
          deleteAfterProcessing: true,
          anonymizeBeforeSending: true
        }
      };

      const result = await service.configureNoRetention(config);

      expect(result.configured).toBe(false);
      expect(result.warnings.some(w => w.includes('Failed to configure'))).toBe(true);
    });

    it('should handle compliance verification errors gracefully', async () => {
      mockPrivacyControlsService.getPrivacySettings.mockRejectedValue(new Error('Database error'));

      const result = await service.verifyNoRetentionCompliance('openai', testOrgId, {});

      expect(result.compliant).toBe(false);
      expect(result.issues.some(issue => issue.includes('Compliance verification failed'))).toBe(true);
    });

    it('should handle audit errors gracefully', async () => {
      mockPrivacyControlsService.getPrivacySettings.mockRejectedValue(new Error('Database error'));

      const result = await service.auditDataRetentionCompliance(testOrgId);

      expect(result.overallCompliance).toBe(false);
      expect(result.providerCompliance).toHaveLength(0);
      expect(result.recommendations).toContain('Failed to complete compliance audit - review configuration');
    });
  });
});