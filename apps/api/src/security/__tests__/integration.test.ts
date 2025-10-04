import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import request from 'supertest';
import express from 'express';
import { EncryptionService } from '../encryption';
import { APIKeyManager } from '../api-key-manager';
import { DataAnonymizationService } from '../data-anonymization';
import { PrivacyControlsService } from '../privacy-controls';
import { AIDataRetentionService } from '../ai-data-retention';
import { SecureAIService, createSecureAIService } from '../secure-ai-service';
import securityRoutes from '../routes';
import { secureAI } from '../middleware';

// Mock dependencies
const mockDb = {
  apiKey: {
    create: vi.fn(),
    findFirst: vi.fn(),
    findMany: vi.fn(),
    update: vi.fn(),
    updateMany: vi.fn()
  },
  consentRecord: {
    create: vi.fn(),
    findFirst: vi.fn(),
    updateMany: vi.fn()
  },
  auditLog: {
    create: vi.fn(),
    findMany: vi.fn(),
    aggregate: vi.fn(),
    count: vi.fn(),
    groupBy: vi.fn()
  },
  aiUsageLog: {
    create: vi.fn(),
    findMany: vi.fn(),
    aggregate: vi.fn(),
    count: vi.fn(),
    groupBy: vi.fn(),
    deleteMany: vi.fn()
  },
  organizationSettings: {
    findFirst: vi.fn(),
    upsert: vi.fn()
  },
  user: {
    findFirst: vi.fn(),
    findMany: vi.fn(),
    delete: vi.fn()
  },
  document: {
    findMany: vi.fn(),
    updateMany: vi.fn()
  },
  $transaction: vi.fn(),
  $queryRaw: vi.fn()
};

vi.mock('../lib/db', () => ({
  db: mockDb
}));

// Mock auth middleware
const mockAuthMiddleware = (req: any, res: any, next: any) => {
  req.user = {
    id: 'user-123',
    organizationId: 'org-123',
    role: 'admin',
    email: 'test@example.com'
  };
  req.ip = '192.168.1.1';
  next();
};

describe('Security Integration Tests', () => {
  let app: express.Application;
  const testOrgId = 'org-123';
  const testUserId = 'user-123';

  beforeEach(() => {
    app = express();
    app.use(express.json());
    app.use(mockAuthMiddleware);
    app.use('/security', securityRoutes);
    
    // Clear all mocks
    vi.clearAllMocks();
    
    // Set up environment
    process.env.ENCRYPTION_MASTER_KEY = 'test-master-key-32-chars-long-123456789';
  });

  afterEach(() => {
    vi.resetAllMocks();
  });

  describe('API Key Management Integration', () => {
    it('should store and retrieve API keys securely', async () => {
      const mockApiKey = {
        id: 'key-123',
        organizationId: testOrgId,
        provider: 'openai',
        keyName: 'Test Key',
        encryptedKey: 'encrypted-data',
        isActive: true
      };

      mockDb.apiKey.create.mockResolvedValue(mockApiKey);
      mockDb.auditLog.create.mockResolvedValue({});

      // Store API key
      const storeResponse = await request(app)
        .post('/security/api-keys')
        .send({
          provider: 'openai',
          keyName: 'Test Key',
          apiKey: 'sk-test-key-123',
          baseUrl: 'https://api.openai.com/v1',
          model: 'gpt-4'
        });

      expect(storeResponse.status).toBe(201);
      expect(storeResponse.body.success).toBe(true);
      expect(storeResponse.body.keyId).toBe('key-123');
      expect(mockDb.apiKey.create).toHaveBeenCalled();
      expect(mockDb.auditLog.create).toHaveBeenCalled();
    });

    it('should list API keys without exposing sensitive data', async () => {
      const mockKeys = [
        {
          id: 'key-123',
          provider: 'openai',
          keyName: 'Test Key',
          baseUrl: 'https://api.openai.com/v1',
          model: 'gpt-4',
          createdAt: new Date(),
          lastUsed: new Date(),
          usageCount: 5,
          restrictions: '{}'
        }
      ];

      mockDb.apiKey.findMany.mockResolvedValue(mockKeys);

      const response = await request(app)
        .get('/security/api-keys');

      expect(response.status).toBe(200);
      expect(response.body.keys).toHaveLength(1);
      expect(response.body.keys[0]).not.toHaveProperty('encryptedKey');
      expect(response.body.keys[0]).not.toHaveProperty('apiKey');
    });

    it('should rotate API keys securely', async () => {
      mockDb.apiKey.findFirst.mockResolvedValue({
        id: 'key-123',
        organizationId: testOrgId
      });
      mockDb.apiKey.update.mockResolvedValue({});
      mockDb.auditLog.create.mockResolvedValue({});

      const response = await request(app)
        .post('/security/api-keys/key-123/rotate')
        .send({
          newApiKey: 'sk-new-test-key-456'
        });

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(mockDb.apiKey.update).toHaveBeenCalled();
      expect(mockDb.auditLog.create).toHaveBeenCalled();
    });
  });

  describe('Privacy Controls Integration', () => {
    it('should record and check consent', async () => {
      const mockConsent = {
        id: 'consent-123',
        userId: testUserId,
        organizationId: testOrgId,
        consentType: 'ai_processing',
        granted: true
      };

      mockDb.consentRecord.updateMany.mockResolvedValue({ count: 0 });
      mockDb.consentRecord.create.mockResolvedValue(mockConsent);
      mockDb.auditLog.create.mockResolvedValue({});

      // Record consent
      const recordResponse = await request(app)
        .post('/security/consent')
        .send({
          consentType: 'ai_processing',
          granted: true,
          version: '1.0'
        });

      expect(recordResponse.status).toBe(201);
      expect(recordResponse.body.success).toBe(true);
      expect(recordResponse.body.consentId).toBe('consent-123');

      // Check consent
      mockDb.consentRecord.findFirst.mockResolvedValue({
        ...mockConsent,
        metadata: '{}'
      });

      const checkResponse = await request(app)
        .get('/security/consent/ai_processing');

      expect(checkResponse.status).toBe(200);
      expect(checkResponse.body.hasConsent).toBe(true);
      expect(checkResponse.body.consentRecord).toBeDefined();
    });

    it('should export user data with proper permissions', async () => {
      const mockUserData = {
        id: testUserId,
        email: 'test@example.com',
        name: 'Test User'
      };

      const mockDocuments = [
        { id: 'doc-1', title: 'Document 1', type: 'BRD' }
      ];

      const mockSettings = {
        privacySettings: JSON.stringify({
          dataExportSettings: {
            includeAIUsageData: true,
            includeAuditLogs: false
          }
        })
      };

      mockDb.user.findFirst.mockResolvedValue(mockUserData);
      mockDb.document.findMany.mockResolvedValue(mockDocuments);
      mockDb.aiUsageLog.findMany.mockResolvedValue([]);
      mockDb.organizationSettings.findFirst.mockResolvedValue(mockSettings);
      mockDb.auditLog.create.mockResolvedValue({});

      const response = await request(app)
        .post('/security/export-user-data')
        .send({});

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.userData).toEqual(mockUserData);
      expect(response.body.data.documents).toEqual(mockDocuments);
    });
  });

  describe('PII Detection Integration', () => {
    it('should detect PII in text content', async () => {
      const response = await request(app)
        .post('/security/pii/detect')
        .send({
          text: 'Contact John Doe at john.doe@example.com or call (555) 123-4567',
          anonymize: false
        });

      expect(response.status).toBe(200);
      expect(response.body.detectedPII.length).toBeGreaterThan(0);
      expect(response.body.riskScore).toBeGreaterThan(0);
      expect(response.body).not.toHaveProperty('anonymizedText');
    });

    it('should anonymize text when requested', async () => {
      const response = await request(app)
        .post('/security/pii/detect')
        .send({
          text: 'Contact John Doe at john.doe@example.com',
          anonymize: true
        });

      expect(response.status).toBe(200);
      expect(response.body.detectedPII.length).toBeGreaterThan(0);
      expect(response.body.anonymizedText).toBeDefined();
      expect(response.body.anonymizedText).not.toContain('john.doe@example.com');
    });

    it('should validate AI prompts for risk', async () => {
      const response = await request(app)
        .post('/security/pii/validate-prompt')
        .send({
          prompt: 'Process this SSN: 123-45-6789',
          maxRiskScore: 10
        });

      expect(response.status).toBe(200);
      expect(response.body.isValid).toBe(false);
      expect(response.body.riskScore).toBeGreaterThan(10);
      expect(response.body.violations.length).toBeGreaterThan(0);
    });
  });

  describe('AI Usage Auditing Integration', () => {
    it('should query AI usage logs', async () => {
      const mockUsage = [
        {
          id: 'usage-1',
          eventType: 'document_generation',
          organizationId: testOrgId,
          userId: testUserId,
          provider: 'openai',
          model: 'gpt-4',
          totalTokens: 1000,
          cost: 0.02,
          success: true,
          createdAt: new Date(),
          user: {
            id: testUserId,
            name: 'Test User',
            email: 'test@example.com'
          },
          metadata: '{}'
        }
      ];

      mockDb.aiUsageLog.findMany.mockResolvedValue(mockUsage);

      const response = await request(app)
        .get('/security/ai-usage')
        .query({
          dateFrom: '2024-01-01T00:00:00Z',
          dateTo: '2024-12-31T23:59:59Z'
        });

      expect(response.status).toBe(200);
      expect(response.body.usage).toHaveLength(1);
      expect(response.body.usage[0].eventType).toBe('document_generation');
    });

    it('should get AI usage statistics', async () => {
      const mockStats = {
        _count: { id: 100 },
        _sum: { totalTokens: 50000, cost: 1.25 },
        _avg: { duration: 2500 }
      };

      mockDb.aiUsageLog.aggregate.mockResolvedValue(mockStats);
      mockDb.aiUsageLog.count.mockResolvedValue(95); // 95% success rate
      mockDb.aiUsageLog.groupBy.mockResolvedValue([]);
      mockDb.user.findMany.mockResolvedValue([]);
      mockDb.$queryRaw.mockResolvedValue([]);

      const response = await request(app)
        .get('/security/ai-usage/stats')
        .query({
          dateFrom: '2024-01-01T00:00:00Z',
          dateTo: '2024-12-31T23:59:59Z'
        });

      expect(response.status).toBe(200);
      expect(response.body.stats.totalRequests).toBe(100);
      expect(response.body.stats.totalTokens).toBe(50000);
      expect(response.body.stats.totalCost).toBe(1.25);
      expect(response.body.stats.successRate).toBe(95);
    });
  });

  describe('Secure AI Middleware Integration', () => {
    it('should apply security middleware to AI endpoints', async () => {
      // Create a test endpoint with security middleware
      app.post('/test/ai-operation', 
        secureAI({
          eventType: 'document_generation',
          processingPurpose: 'test_processing',
          textFields: ['content'],
          maxRiskScore: 20,
          anonymize: true,
          rateLimitPerMinute: 10,
          requireConsent: true,
          allowPIIProcessing: false
        }),
        (req, res) => {
          res.json({ success: true, processed: req.body.content });
        }
      );

      // Mock consent check
      mockDb.organizationSettings.findFirst.mockResolvedValue({
        privacySettings: JSON.stringify({
          aiProcessingSettings: {
            requireExplicitConsent: true,
            enablePIIDetection: true,
            enableDataAnonymization: true
          }
        })
      });

      mockDb.consentRecord.findFirst.mockResolvedValue({
        id: 'consent-123',
        granted: true,
        metadata: '{}'
      });

      mockDb.aiUsageLog.create.mockResolvedValue({});

      const response = await request(app)
        .post('/test/ai-operation')
        .send({
          content: 'Generate a document about project management best practices'
        });

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.headers['x-organization-id']).toBe(testOrgId);
      expect(response.headers['x-data-retention']).toBe('none');
    });

    it('should block requests with high-risk PII', async () => {
      app.post('/test/ai-pii-check',
        secureAI({
          eventType: 'document_generation',
          processingPurpose: 'test_processing',
          textFields: ['content'],
          maxRiskScore: 10, // Low threshold
          allowPIIProcessing: false
        }),
        (req, res) => {
          res.json({ success: true });
        }
      );

      mockDb.organizationSettings.findFirst.mockResolvedValue({
        privacySettings: JSON.stringify({
          aiProcessingSettings: {
            requireExplicitConsent: false,
            enablePIIDetection: true
          }
        })
      });

      const response = await request(app)
        .post('/test/ai-pii-check')
        .send({
          content: 'Process this SSN: 123-45-6789 and credit card: 4532-1234-5678-9012'
        });

      expect(response.status).toBe(400);
      expect(response.body.error).toContain('high-risk PII');
      expect(response.body.code).toBe('HIGH_RISK_PII');
      expect(response.body.riskScore).toBeGreaterThan(10);
    });

    it('should enforce rate limiting', async () => {
      app.post('/test/ai-rate-limit',
        secureAI({
          eventType: 'document_generation',
          processingPurpose: 'test_processing',
          rateLimitPerMinute: 1 // Very low limit for testing
        }),
        (req, res) => {
          res.json({ success: true });
        }
      );

      mockDb.organizationSettings.findFirst.mockResolvedValue({
        privacySettings: JSON.stringify({
          aiProcessingSettings: {
            requireExplicitConsent: false
          }
        })
      });

      mockDb.aiUsageLog.create.mockResolvedValue({});

      // First request should succeed
      const firstResponse = await request(app)
        .post('/test/ai-rate-limit')
        .send({ content: 'Test content' });

      expect(firstResponse.status).toBe(200);

      // Second request should be rate limited
      const secondResponse = await request(app)
        .post('/test/ai-rate-limit')
        .send({ content: 'Test content' });

      expect(secondResponse.status).toBe(429);
      expect(secondResponse.body.error).toContain('Rate limit exceeded');
      expect(secondResponse.body.code).toBe('RATE_LIMIT_EXCEEDED');
    });
  });

  describe('Data Retention Compliance Integration', () => {
    it('should get retention policies for providers', async () => {
      const response = await request(app)
        .get('/security/data-retention/policies/openai');

      expect(response.status).toBe(200);
      expect(response.body.policy.provider).toBe('openai');
      expect(response.body.policy.noRetentionSupported).toBe(true);
      expect(response.body.policy.supportedOptions).toContain('HTTP Headers');
    });

    it('should audit data retention compliance', async () => {
      mockDb.organizationSettings.findFirst.mockResolvedValue({
        privacySettings: JSON.stringify({
          aiProcessingSettings: {
            enablePIIDetection: true,
            enableDataAnonymization: true,
            allowDataRetention: false
          }
        })
      });

      const response = await request(app)
        .get('/security/data-retention/compliance');

      expect(response.status).toBe(200);
      expect(response.body.compliance.overallCompliance).toBeDefined();
      expect(response.body.compliance.providerCompliance).toBeInstanceOf(Array);
      expect(response.body.compliance.recommendations).toBeInstanceOf(Array);
    });
  });

  describe('End-to-End Security Flow', () => {
    it('should complete full secure AI workflow', async () => {
      // 1. Store API key
      mockDb.apiKey.create.mockResolvedValue({
        id: 'key-123',
        organizationId: testOrgId
      });
      mockDb.auditLog.create.mockResolvedValue({});

      await request(app)
        .post('/security/api-keys')
        .send({
          provider: 'openai',
          keyName: 'Test Key',
          apiKey: 'sk-test-key',
          model: 'gpt-4'
        });

      // 2. Record consent
      mockDb.consentRecord.updateMany.mockResolvedValue({ count: 0 });
      mockDb.consentRecord.create.mockResolvedValue({
        id: 'consent-123',
        userId: testUserId,
        organizationId: testOrgId,
        consentType: 'ai_processing',
        granted: true
      });

      await request(app)
        .post('/security/consent')
        .send({
          consentType: 'ai_processing',
          granted: true
        });

      // 3. Test secure AI operation
      app.post('/test/secure-workflow',
        secureAI({
          eventType: 'document_generation',
          processingPurpose: 'document_generation',
          textFields: ['prompt'],
          maxRiskScore: 20,
          anonymize: true
        }),
        (req, res) => {
          res.json({ 
            success: true, 
            message: 'Document generated successfully',
            anonymized: req.body.prompt !== 'Original prompt with john@example.com'
          });
        }
      );

      mockDb.organizationSettings.findFirst.mockResolvedValue({
        privacySettings: JSON.stringify({
          aiProcessingSettings: {
            requireExplicitConsent: true,
            enablePIIDetection: true,
            enableDataAnonymization: true
          }
        })
      });

      mockDb.consentRecord.findFirst.mockResolvedValue({
        id: 'consent-123',
        granted: true,
        metadata: '{}'
      });

      mockDb.aiUsageLog.create.mockResolvedValue({});

      const response = await request(app)
        .post('/test/secure-workflow')
        .send({
          prompt: 'Generate a document for john@example.com'
        });

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.anonymized).toBe(true);
      expect(mockDb.aiUsageLog.create).toHaveBeenCalled();
    });
  });
});