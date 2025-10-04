import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import request from 'supertest';
import express from 'express';
import securityRoutes from '../routes';

// Mock the security service
vi.mock('../security-hardening-service', () => ({
  SecurityHardeningService: vi.fn().mockImplementation(() => ({
    performSecurityHealthCheck: vi.fn().mockResolvedValue({
      overall: 'healthy',
      checks: [
        { name: 'JWT Rotation', status: 'pass', message: 'JWT rotation enabled' },
        { name: 'DLP Guardrails', status: 'pass', message: 'DLP guardrails active' }
      ]
    }),
    getSecurityMetrics: vi.fn().mockReturnValue({
      jwt: { tokensIssued: 100, tokensRevoked: 5 },
      dlp: { requestsProcessed: 50, piiDetected: 10, requestsBlocked: 2 },
      encryption: { documentsEncrypted: 25, keysRotated: 1 },
      incidents: { activeIncidents: 1, resolvedIncidents: 5 }
    }),
    configureBYOK: vi.fn().mockResolvedValue(undefined),
    encryptDocument: vi.fn().mockResolvedValue({
      id: 'doc123',
      keyVersion: 'v1',
      organizationId: 'org123'
    }),
    decryptDocument: vi.fn().mockResolvedValue('decrypted content'),
    rotateEncryptionKeys: vi.fn().mockResolvedValue({
      rotated: 5,
      failed: 0,
      errors: []
    }),
    processAIPrompt: vi.fn().mockResolvedValue({
      originalText: 'test prompt',
      maskedText: 'test prompt',
      detectedPII: [],
      riskScore: 0,
      blocked: false
    }),
    validateModelCompliance: vi.fn().mockResolvedValue({
      compliant: true,
      noRetention: true,
      recommendations: []
    }),
    getDLPMetrics: vi.fn().mockReturnValue({
      totalRequests: 100,
      blockedRequests: 2,
      piiDetections: 10,
      averageRiskScore: 2.5
    }),
    runSecurityAudit: vi.fn().mockResolvedValue({
      overallScore: 85,
      recommendations: ['Keep dependencies updated']
    }),
    runDependencyAudit: vi.fn().mockResolvedValue({
      timestamp: new Date().toISOString(),
      summary: { total: 0, critical: 0, high: 0, medium: 0, low: 0 },
      vulnerabilities: [],
      recommendations: []
    }),
    generateSBOM: vi.fn().mockResolvedValue({
      bomFormat: 'CycloneDX',
      components: []
    }),
    createSecurityIncident: vi.fn().mockResolvedValue({
      id: 'INC-123',
      title: 'Test Incident',
      severity: 'medium',
      status: 'open'
    }),
    updateIncident: vi.fn().mockResolvedValue({
      id: 'INC-123',
      status: 'investigating'
    }),
    containIncident: vi.fn().mockResolvedValue(true),
    collectForensicEvidence: vi.fn().mockResolvedValue(undefined),
    generateIncidentReport: vi.fn().mockResolvedValue({
      incident: { id: 'INC-123' },
      forensicSummary: 'Test summary',
      recommendations: [],
      lessonsLearned: []
    }),
    performMaintenance: vi.fn().mockResolvedValue(undefined)
  }))
}));

// Mock auth middleware
vi.mock('../../auth/middleware', () => ({
  authMiddleware: (req: any, res: any, next: any) => {
    req.user = { id: 'user123', orgId: 'org123', email: 'test@example.com' };
    next();
  }
}));

// Mock admin middleware
vi.mock('../../admin/middleware', () => ({
  adminMiddleware: (req: any, res: any, next: any) => {
    next();
  }
}));

describe('Security Hardening Routes', () => {
  let app: express.Application;

  beforeEach(() => {
    app = express();
    app.use(express.json());
    app.use('/api/security', securityRoutes);
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  describe('GET /health', () => {
    it('should return security health check', async () => {
      const response = await request(app)
        .get('/api/security/health')
        .expect(200);

      expect(response.body).toHaveProperty('overall');
      expect(response.body).toHaveProperty('checks');
      expect(response.body.overall).toBe('healthy');
      expect(response.body.checks).toBeInstanceOf(Array);
    });

    it('should handle health check errors', async () => {
      // Mock service to throw error
      const { SecurityHardeningService } = await import('../security-hardening-service');
      const mockService = new SecurityHardeningService();
      vi.mocked(mockService.performSecurityHealthCheck).mockRejectedValueOnce(
        new Error('Health check failed')
      );

      const response = await request(app)
        .get('/api/security/health')
        .expect(500);

      expect(response.body).toHaveProperty('error');
      expect(response.body.error).toBe('Security health check failed');
    });
  });

  describe('GET /metrics', () => {
    it('should return security metrics for authenticated admin', async () => {
      const response = await request(app)
        .get('/api/security/metrics')
        .expect(200);

      expect(response.body).toHaveProperty('jwt');
      expect(response.body).toHaveProperty('dlp');
      expect(response.body).toHaveProperty('encryption');
      expect(response.body).toHaveProperty('incidents');
    });
  });

  describe('POST /byok/configure', () => {
    it('should configure BYOK for organization', async () => {
      const response = await request(app)
        .post('/api/security/byok/configure')
        .send({
          organizationId: 'org123',
          keyId: 'test-key-123'
        })
        .expect(200);

      expect(response.body).toHaveProperty('message');
      expect(response.body.message).toBe('BYOK configuration successful');
      expect(response.body.organizationId).toBe('org123');
      expect(response.body.keyId).toBe('test-key-123');
    });

    it('should validate required fields', async () => {
      const response = await request(app)
        .post('/api/security/byok/configure')
        .send({
          organizationId: 'org123'
          // Missing keyId
        })
        .expect(400);

      expect(response.body).toHaveProperty('error');
      expect(response.body.error).toBe('Missing required fields');
    });
  });

  describe('POST /encrypt/document', () => {
    it('should encrypt document', async () => {
      const response = await request(app)
        .post('/api/security/encrypt/document')
        .send({
          content: 'This is sensitive content',
          documentId: 'doc123'
        })
        .expect(200);

      expect(response.body).toHaveProperty('message');
      expect(response.body.message).toBe('Document encrypted successfully');
      expect(response.body).toHaveProperty('documentId');
      expect(response.body).toHaveProperty('keyVersion');
    });

    it('should validate required content', async () => {
      const response = await request(app)
        .post('/api/security/encrypt/document')
        .send({
          // Missing content
          documentId: 'doc123'
        })
        .expect(400);

      expect(response.body).toHaveProperty('error');
      expect(response.body.error).toBe('Missing required fields');
    });
  });

  describe('POST /decrypt/document', () => {
    it('should decrypt document', async () => {
      const encryptedDocument = {
        id: 'doc123',
        organizationId: 'org123',
        encryptedContent: { ciphertext: 'encrypted', keyId: 'key123' }
      };

      const response = await request(app)
        .post('/api/security/decrypt/document')
        .send({ encryptedDocument })
        .expect(200);

      expect(response.body).toHaveProperty('message');
      expect(response.body.message).toBe('Document decrypted successfully');
      expect(response.body).toHaveProperty('content');
      expect(response.body.content).toBe('decrypted content');
    });
  });

  describe('POST /encryption/rotate-keys', () => {
    it('should rotate encryption keys', async () => {
      const response = await request(app)
        .post('/api/security/encryption/rotate-keys')
        .send({ organizationId: 'org123' })
        .expect(200);

      expect(response.body).toHaveProperty('message');
      expect(response.body.message).toBe('Key rotation completed');
      expect(response.body).toHaveProperty('rotated');
      expect(response.body).toHaveProperty('failed');
    });
  });

  describe('POST /dlp/process-prompt', () => {
    it('should process AI prompt with DLP', async () => {
      const response = await request(app)
        .post('/api/security/dlp/process-prompt')
        .send({
          text: 'Analyze this data for insights',
          modelName: 'gpt-4'
        })
        .expect(200);

      expect(response.body).toHaveProperty('message');
      expect(response.body.message).toBe('Prompt processed successfully');
      expect(response.body).toHaveProperty('maskedText');
      expect(response.body).toHaveProperty('detectedPII');
      expect(response.body).toHaveProperty('riskScore');
    });

    it('should block high-risk prompts', async () => {
      // Mock service to return blocked result
      const { SecurityHardeningService } = await import('../security-hardening-service');
      const mockService = new SecurityHardeningService();
      vi.mocked(mockService.processAIPrompt).mockResolvedValueOnce({
        originalText: 'high risk text',
        maskedText: '',
        detectedPII: [],
        riskScore: 9,
        blocked: true,
        reason: 'High-risk PII detected'
      });

      const response = await request(app)
        .post('/api/security/dlp/process-prompt')
        .send({
          text: 'SSN: 123-45-6789',
          modelName: 'gpt-4'
        })
        .expect(403);

      expect(response.body).toHaveProperty('error');
      expect(response.body.error).toBe('Request blocked by DLP');
    });
  });

  describe('POST /dlp/validate-model', () => {
    it('should validate model compliance', async () => {
      const response = await request(app)
        .post('/api/security/dlp/validate-model')
        .send({ modelName: 'gpt-4' })
        .expect(200);

      expect(response.body).toHaveProperty('compliant');
      expect(response.body).toHaveProperty('noRetention');
      expect(response.body).toHaveProperty('recommendations');
    });
  });

  describe('GET /dlp/metrics', () => {
    it('should return DLP metrics', async () => {
      const response = await request(app)
        .get('/api/security/dlp/metrics')
        .expect(200);

      expect(response.body).toHaveProperty('totalRequests');
      expect(response.body).toHaveProperty('blockedRequests');
      expect(response.body).toHaveProperty('piiDetections');
      expect(response.body).toHaveProperty('averageRiskScore');
    });
  });

  describe('POST /audit/run', () => {
    it('should run comprehensive security audit', async () => {
      const response = await request(app)
        .post('/api/security/audit/run')
        .expect(200);

      expect(response.body).toHaveProperty('message');
      expect(response.body.message).toBe('Security audit completed');
      expect(response.body).toHaveProperty('overallScore');
      expect(response.body).toHaveProperty('recommendations');
    });
  });

  describe('POST /audit/dependencies', () => {
    it('should run dependency audit', async () => {
      const response = await request(app)
        .post('/api/security/audit/dependencies')
        .expect(200);

      expect(response.body).toHaveProperty('message');
      expect(response.body.message).toBe('Dependency audit completed');
      expect(response.body).toHaveProperty('timestamp');
      expect(response.body).toHaveProperty('summary');
    });
  });

  describe('GET /audit/sbom', () => {
    it('should generate SBOM', async () => {
      const response = await request(app)
        .get('/api/security/audit/sbom')
        .expect(200);

      expect(response.body).toHaveProperty('message');
      expect(response.body.message).toBe('SBOM generated successfully');
      expect(response.body).toHaveProperty('sbom');
      expect(response.body.sbom).toHaveProperty('bomFormat');
    });
  });

  describe('POST /incidents', () => {
    it('should create security incident', async () => {
      const response = await request(app)
        .post('/api/security/incidents')
        .send({
          title: 'Test Security Incident',
          description: 'This is a test incident',
          severity: 'medium',
          category: 'unauthorized_access',
          source: 'user-report'
        })
        .expect(201);

      expect(response.body).toHaveProperty('message');
      expect(response.body.message).toBe('Security incident created');
      expect(response.body).toHaveProperty('incident');
      expect(response.body.incident).toHaveProperty('id');
    });

    it('should validate required fields for incident creation', async () => {
      const response = await request(app)
        .post('/api/security/incidents')
        .send({
          title: 'Test Incident'
          // Missing required fields
        })
        .expect(400);

      expect(response.body).toHaveProperty('error');
      expect(response.body.error).toBe('Missing required fields');
    });
  });

  describe('PUT /incidents/:id', () => {
    it('should update security incident', async () => {
      const response = await request(app)
        .put('/api/security/incidents/INC-123')
        .send({
          status: 'investigating',
          assignedTo: 'security-team'
        })
        .expect(200);

      expect(response.body).toHaveProperty('message');
      expect(response.body.message).toBe('Incident updated successfully');
      expect(response.body).toHaveProperty('incident');
    });

    it('should handle non-existent incident', async () => {
      // Mock service to return null
      const { SecurityHardeningService } = await import('../security-hardening-service');
      const mockService = new SecurityHardeningService();
      vi.mocked(mockService.updateIncident).mockResolvedValueOnce(null);

      const response = await request(app)
        .put('/api/security/incidents/non-existent')
        .send({ status: 'investigating' })
        .expect(404);

      expect(response.body).toHaveProperty('error');
      expect(response.body.error).toBe('Incident not found');
    });
  });

  describe('POST /incidents/:id/contain', () => {
    it('should contain security incident', async () => {
      const response = await request(app)
        .post('/api/security/incidents/INC-123/contain')
        .send({
          actions: ['Isolate affected systems', 'Reset passwords']
        })
        .expect(200);

      expect(response.body).toHaveProperty('message');
      expect(response.body.message).toBe('Incident contained successfully');
      expect(response.body).toHaveProperty('incidentId');
      expect(response.body).toHaveProperty('actions');
    });

    it('should validate containment actions', async () => {
      const response = await request(app)
        .post('/api/security/incidents/INC-123/contain')
        .send({
          // Missing actions
        })
        .expect(400);

      expect(response.body).toHaveProperty('error');
      expect(response.body.error).toBe('Missing containment actions');
    });
  });

  describe('POST /incidents/:id/evidence', () => {
    it('should collect forensic evidence', async () => {
      const response = await request(app)
        .post('/api/security/incidents/INC-123/evidence')
        .send({
          type: 'logs',
          data: {
            timestamp: new Date().toISOString(),
            message: 'Suspicious activity detected'
          }
        })
        .expect(200);

      expect(response.body).toHaveProperty('message');
      expect(response.body.message).toBe('Forensic evidence collected');
      expect(response.body).toHaveProperty('incidentId');
      expect(response.body).toHaveProperty('evidenceType');
    });
  });

  describe('GET /incidents/:id/report', () => {
    it('should generate incident report', async () => {
      const response = await request(app)
        .get('/api/security/incidents/INC-123/report')
        .expect(200);

      expect(response.body).toHaveProperty('message');
      expect(response.body.message).toBe('Incident report generated');
      expect(response.body).toHaveProperty('report');
      expect(response.body.report).toHaveProperty('incident');
      expect(response.body.report).toHaveProperty('forensicSummary');
    });
  });

  describe('POST /csp-report', () => {
    it('should handle CSP violation reports', async () => {
      const response = await request(app)
        .post('/api/security/csp-report')
        .send({
          'csp-report': {
            'document-uri': 'https://example.com',
            'violated-directive': 'script-src',
            'blocked-uri': 'https://malicious.com/script.js'
          }
        })
        .expect(204);

      expect(response.body).toEqual({});
    });
  });

  describe('POST /maintenance', () => {
    it('should perform security maintenance', async () => {
      const response = await request(app)
        .post('/api/security/maintenance')
        .expect(200);

      expect(response.body).toHaveProperty('message');
      expect(response.body.message).toBe('Security maintenance completed successfully');
    });
  });

  describe('Error Handling', () => {
    it('should handle service errors gracefully', async () => {
      // Mock service to throw error
      const { SecurityHardeningService } = await import('../security-hardening-service');
      const mockService = new SecurityHardeningService();
      vi.mocked(mockService.getSecurityMetrics).mockImplementationOnce(() => {
        throw new Error('Service unavailable');
      });

      const response = await request(app)
        .get('/api/security/metrics')
        .expect(500);

      expect(response.body).toHaveProperty('error');
      expect(response.body.error).toBe('Failed to retrieve security metrics');
      expect(response.body).toHaveProperty('message');
      expect(response.body.message).toBe('Service unavailable');
    });
  });
});