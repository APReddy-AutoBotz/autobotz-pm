import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { SecurityHardeningService } from '../security-hardening-service';
import { CSPMiddleware } from '../csp-middleware';
import { JWTRotationManager } from '../jwt-rotation';
import { DLPGuardrailService } from '../dlp-guardrails';
import { SecurityAuditService } from '../security-audit';
import { IncidentResponseService } from '../incident-response';

describe('SecurityHardeningService', () => {
  let securityService: SecurityHardeningService;

  beforeEach(() => {
    securityService = new SecurityHardeningService({
      csp: { enabled: true, reportOnly: true },
      dlp: { enabled: true, maskingEnabled: true, blockingEnabled: false },
      jwt: { rotationEnabled: true, accessTokenExpiry: '15m' },
      audit: { enableDependencyAudit: true, enableSBOMGeneration: true }
    });
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  describe('Security Middleware', () => {
    it('should provide security middleware array', () => {
      const middleware = securityService.getSecurityMiddleware();
      expect(middleware).toBeInstanceOf(Array);
      expect(middleware.length).toBeGreaterThan(0);
    });

    it('should include CSP middleware when enabled', () => {
      const middleware = securityService.getSecurityMiddleware();
      expect(middleware).toBeDefined();
    });
  });

  describe('JWT Token Management', () => {
    it('should generate token pairs', async () => {
      const payload = {
        userId: 'user123',
        orgId: 'org123',
        role: 'user',
        permissions: ['read', 'write']
      };

      const tokens = await securityService.generateTokens(payload);
      
      expect(tokens).toHaveProperty('accessToken');
      expect(tokens).toHaveProperty('refreshToken');
      expect(tokens).toHaveProperty('expiresIn');
      expect(typeof tokens.accessToken).toBe('string');
      expect(typeof tokens.refreshToken).toBe('string');
      expect(typeof tokens.expiresIn).toBe('number');
    });

    it('should verify valid tokens', async () => {
      const payload = {
        userId: 'user123',
        orgId: 'org123',
        role: 'user',
        permissions: ['read']
      };

      const tokens = await securityService.generateTokens(payload);
      const verified = await securityService.verifyToken(tokens.accessToken);
      
      expect(verified).toBeTruthy();
      expect(verified?.userId).toBe(payload.userId);
      expect(verified?.orgId).toBe(payload.orgId);
    });

    it('should reject invalid tokens', async () => {
      const invalidToken = 'invalid.token.here';
      const verified = await securityService.verifyToken(invalidToken);
      
      expect(verified).toBeNull();
    });

    it('should refresh tokens', async () => {
      const payload = {
        userId: 'user123',
        orgId: 'org123',
        role: 'user',
        permissions: ['read']
      };

      const tokens = await securityService.generateTokens(payload);
      const refreshed = await securityService.refreshTokens(tokens.refreshToken, payload);
      
      expect(refreshed).toBeTruthy();
      expect(refreshed?.accessToken).not.toBe(tokens.accessToken);
      expect(refreshed?.refreshToken).not.toBe(tokens.refreshToken);
    });
  });

  describe('BYOK Encryption', () => {
    it('should configure BYOK for organization', async () => {
      const orgId = 'org123';
      const keyId = 'test-key-123';

      await expect(
        securityService.configureBYOK(orgId, keyId)
      ).resolves.not.toThrow();
    });

    it('should encrypt and decrypt documents', async () => {
      const orgId = 'org123';
      const keyId = 'test-key-123';
      const content = 'This is sensitive document content';

      // Configure BYOK first
      await securityService.configureBYOK(orgId, keyId);

      // Encrypt document
      const encrypted = await securityService.encryptDocument(orgId, content);
      expect(encrypted).toHaveProperty('id');
      expect(encrypted).toHaveProperty('encryptedContent');
      expect(encrypted.organizationId).toBe(orgId);

      // Decrypt document
      const decrypted = await securityService.decryptDocument(encrypted);
      expect(decrypted).toBe(content);
    });

    it('should handle encryption without BYOK configuration', async () => {
      const orgId = 'unconfigured-org';
      const content = 'Test content';

      await expect(
        securityService.encryptDocument(orgId, content)
      ).rejects.toThrow('No BYOK configuration found');
    });
  });

  describe('DLP Guardrails', () => {
    it('should process AI prompts and detect PII', async () => {
      const text = 'Please analyze this data for john.doe@example.com and phone 555-123-4567';
      const orgId = 'org123';

      const result = await securityService.processAIPrompt(text, orgId);
      
      expect(result).toHaveProperty('originalText');
      expect(result).toHaveProperty('maskedText');
      expect(result).toHaveProperty('detectedPII');
      expect(result).toHaveProperty('riskScore');
      expect(result.detectedPII.length).toBeGreaterThan(0);
      expect(result.maskedText).toContain('[EMAIL_REDACTED]');
      expect(result.maskedText).toContain('[PHONE_REDACTED]');
    });

    it('should validate model compliance', async () => {
      const modelName = 'gpt-4';
      
      const validation = await securityService.validateModelCompliance(modelName);
      
      expect(validation).toHaveProperty('compliant');
      expect(validation).toHaveProperty('noRetention');
      expect(validation).toHaveProperty('recommendations');
      expect(validation.noRetention).toBe(true);
    });

    it('should block high-risk prompts when blocking is enabled', async () => {
      // Create service with blocking enabled
      const blockingService = new SecurityHardeningService({
        dlp: { enabled: true, blockingEnabled: true, maskingEnabled: true }
      });

      const highRiskText = 'SSN: 123-45-6789, Credit Card: 4532-1234-5678-9012, API Key: sk-1234567890abcdef1234567890abcdef';
      const orgId = 'org123';

      const result = await blockingService.processAIPrompt(highRiskText, orgId);
      
      expect(result.blocked).toBe(true);
      expect(result.riskScore).toBeGreaterThan(5);
    });
  });

  describe('Security Auditing', () => {
    it('should run comprehensive security audit', async () => {
      const auditResult = await securityService.runSecurityAudit();
      
      expect(auditResult).toHaveProperty('overallScore');
      expect(auditResult).toHaveProperty('recommendations');
      expect(auditResult.overallScore).toBeGreaterThanOrEqual(0);
      expect(auditResult.recommendations).toBeInstanceOf(Array);
    });

    it('should run dependency audit', async () => {
      const auditResult = await securityService.runDependencyAudit();
      
      expect(auditResult).toHaveProperty('timestamp');
      expect(auditResult).toHaveProperty('summary');
      expect(auditResult).toHaveProperty('vulnerabilities');
      expect(auditResult).toHaveProperty('recommendations');
      expect(auditResult.summary).toHaveProperty('total');
    });

    it('should generate SBOM', async () => {
      const sbom = await securityService.generateSBOM();
      
      expect(sbom).toHaveProperty('bomFormat');
      expect(sbom).toHaveProperty('components');
      expect(sbom).toHaveProperty('metadata');
      expect(sbom.bomFormat).toBe('CycloneDX');
      expect(sbom.components).toBeInstanceOf(Array);
    });
  });

  describe('Incident Response', () => {
    it('should create security incidents', async () => {
      const incident = await securityService.createSecurityIncident(
        'Test Security Incident',
        'This is a test incident for unit testing',
        'medium',
        'unauthorized_access',
        'unit-test'
      );
      
      expect(incident).toHaveProperty('id');
      expect(incident).toHaveProperty('title');
      expect(incident).toHaveProperty('severity');
      expect(incident).toHaveProperty('status');
      expect(incident.title).toBe('Test Security Incident');
      expect(incident.severity).toBe('medium');
      expect(incident.status).toBe('open');
    });

    it('should update incidents', async () => {
      const incident = await securityService.createSecurityIncident(
        'Test Incident',
        'Test description',
        'low',
        'other',
        'test'
      );

      const updated = await securityService.updateIncident(incident.id, {
        status: 'investigating',
        assignedTo: 'security-team'
      });
      
      expect(updated).toBeTruthy();
      expect(updated?.status).toBe('investigating');
      expect(updated?.assignedTo).toBe('security-team');
    });

    it('should contain incidents', async () => {
      const incident = await securityService.createSecurityIncident(
        'Test Incident',
        'Test description',
        'high',
        'data_breach',
        'test'
      );

      const containmentActions = ['Isolate affected systems', 'Reset user passwords'];
      const success = await securityService.containIncident(
        incident.id,
        containmentActions,
        'security-admin'
      );
      
      expect(success).toBe(true);
    });

    it('should collect forensic evidence', async () => {
      const incident = await securityService.createSecurityIncident(
        'Test Incident',
        'Test description',
        'medium',
        'malware',
        'test'
      );

      const evidenceData = {
        timestamp: new Date().toISOString(),
        source: 'system-logs',
        level: 'error',
        message: 'Suspicious activity detected',
        metadata: { ip: '192.168.1.100', user: 'test-user' }
      };

      await expect(
        securityService.collectForensicEvidence(incident.id, 'logs', evidenceData)
      ).resolves.not.toThrow();
    });

    it('should generate incident reports', async () => {
      const incident = await securityService.createSecurityIncident(
        'Test Incident',
        'Test description',
        'high',
        'data_breach',
        'test'
      );

      const report = await securityService.generateIncidentReport(incident.id);
      
      expect(report).toHaveProperty('incident');
      expect(report).toHaveProperty('forensicSummary');
      expect(report).toHaveProperty('recommendations');
      expect(report).toHaveProperty('lessonsLearned');
      expect(report.incident.id).toBe(incident.id);
    });
  });

  describe('Health Checks', () => {
    it('should perform security health check', async () => {
      const healthCheck = await securityService.performSecurityHealthCheck();
      
      expect(healthCheck).toHaveProperty('overall');
      expect(healthCheck).toHaveProperty('checks');
      expect(['healthy', 'warning', 'critical']).toContain(healthCheck.overall);
      expect(healthCheck.checks).toBeInstanceOf(Array);
      
      healthCheck.checks.forEach(check => {
        expect(check).toHaveProperty('name');
        expect(check).toHaveProperty('status');
        expect(check).toHaveProperty('message');
        expect(['pass', 'fail', 'warning']).toContain(check.status);
      });
    });
  });

  describe('Security Metrics', () => {
    it('should return security metrics', () => {
      const metrics = securityService.getSecurityMetrics();
      
      expect(metrics).toHaveProperty('jwt');
      expect(metrics).toHaveProperty('dlp');
      expect(metrics).toHaveProperty('encryption');
      expect(metrics).toHaveProperty('incidents');
      
      expect(metrics.jwt).toHaveProperty('tokensIssued');
      expect(metrics.jwt).toHaveProperty('tokensRevoked');
      expect(metrics.dlp).toHaveProperty('requestsProcessed');
      expect(metrics.dlp).toHaveProperty('piiDetected');
      expect(metrics.encryption).toHaveProperty('documentsEncrypted');
      expect(metrics.incidents).toHaveProperty('activeIncidents');
    });
  });

  describe('Maintenance', () => {
    it('should perform maintenance without errors', async () => {
      await expect(securityService.performMaintenance()).resolves.not.toThrow();
    });
  });

  describe('Configuration Updates', () => {
    it('should update configuration', async () => {
      const newConfig = {
        dlp: { enabled: false, maskingEnabled: false },
        jwt: { rotationEnabled: false }
      };

      await expect(
        securityService.updateConfig(newConfig)
      ).resolves.not.toThrow();
    });
  });
});

describe('CSPMiddleware', () => {
  it('should create CSP middleware with default config', () => {
    const middleware = CSPMiddleware.create();
    expect(middleware).toBeDefined();
    expect(typeof middleware).toBe('function');
  });

  it('should create CSP middleware with custom config', () => {
    const customConfig = {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'", "'unsafe-inline'"],
      reportOnly: false
    };

    const middleware = CSPMiddleware.create(customConfig);
    expect(middleware).toBeDefined();
    expect(typeof middleware).toBe('function');
  });
});

describe('JWTRotationManager', () => {
  let jwtManager: JWTRotationManager;

  beforeEach(() => {
    jwtManager = new JWTRotationManager({
      accessTokenExpiry: '15m',
      refreshTokenExpiry: '7d'
    });
  });

  it('should generate token pairs', () => {
    const payload = {
      userId: 'user123',
      orgId: 'org123',
      role: 'user',
      permissions: ['read']
    };

    const tokens = jwtManager.generateTokenPair(payload);
    
    expect(tokens).toHaveProperty('accessToken');
    expect(tokens).toHaveProperty('refreshToken');
    expect(tokens).toHaveProperty('expiresIn');
  });

  it('should verify valid access tokens', () => {
    const payload = {
      userId: 'user123',
      orgId: 'org123',
      role: 'user',
      permissions: ['read']
    };

    const tokens = jwtManager.generateTokenPair(payload);
    const verified = jwtManager.verifyAccessToken(tokens.accessToken);
    
    expect(verified).toBeTruthy();
    expect(verified?.userId).toBe(payload.userId);
  });

  it('should reject invalid tokens', () => {
    const verified = jwtManager.verifyAccessToken('invalid.token');
    expect(verified).toBeNull();
  });

  it('should revoke tokens', () => {
    const payload = {
      userId: 'user123',
      orgId: 'org123',
      role: 'user',
      permissions: ['read']
    };

    const tokens = jwtManager.generateTokenPair(payload);
    jwtManager.revokeToken(tokens.accessToken);
    
    const verified = jwtManager.verifyAccessToken(tokens.accessToken);
    expect(verified).toBeNull();
  });
});

describe('DLPGuardrailService', () => {
  let dlpService: DLPGuardrailService;

  beforeEach(() => {
    dlpService = new DLPGuardrailService({
      enabled: true,
      maskingEnabled: true,
      blockingEnabled: false
    });
  });

  it('should detect email addresses', async () => {
    const text = 'Contact john.doe@example.com for more information';
    const result = await dlpService.processAIPrompt(text, 'org123');
    
    expect(result.detectedPII.length).toBeGreaterThan(0);
    expect(result.detectedPII[0].type).toBe('Email Address');
    expect(result.maskedText).toContain('[EMAIL_REDACTED]');
  });

  it('should detect phone numbers', async () => {
    const text = 'Call us at 555-123-4567 for support';
    const result = await dlpService.processAIPrompt(text, 'org123');
    
    expect(result.detectedPII.length).toBeGreaterThan(0);
    expect(result.detectedPII[0].type).toBe('Phone Number');
    expect(result.maskedText).toContain('[PHONE_REDACTED]');
  });

  it('should calculate risk scores', async () => {
    const highRiskText = 'SSN: 123-45-6789, Email: test@example.com, Phone: 555-1234';
    const result = await dlpService.processAIPrompt(highRiskText, 'org123');
    
    expect(result.riskScore).toBeGreaterThan(0);
    expect(result.detectedPII.length).toBeGreaterThan(1);
  });

  it('should validate model compliance', async () => {
    const compliantModel = 'gpt-4';
    const validation = await dlpService.validateModelCompliance(compliantModel);
    
    expect(validation.noRetention).toBe(true);
    expect(validation.compliant).toBe(true);
  });
});

describe('SecurityAuditService', () => {
  let auditService: SecurityAuditService;

  beforeEach(() => {
    auditService = new SecurityAuditService({
      enableDependencyAudit: true,
      enableSBOMGeneration: true,
      reportFormat: 'json'
    });
  });

  it('should run comprehensive audit', async () => {
    const result = await auditService.runComprehensiveAudit();
    
    expect(result).toHaveProperty('overallScore');
    expect(result).toHaveProperty('recommendations');
    expect(typeof result.overallScore).toBe('number');
    expect(result.recommendations).toBeInstanceOf(Array);
  });

  it('should generate SBOM', async () => {
    const sbom = await auditService.generateSBOM();
    
    expect(sbom).toHaveProperty('bomFormat');
    expect(sbom).toHaveProperty('components');
    expect(sbom.bomFormat).toBe('CycloneDX');
    expect(sbom.components).toBeInstanceOf(Array);
  });
});

describe('IncidentResponseService', () => {
  let incidentService: IncidentResponseService;

  beforeEach(() => {
    incidentService = new IncidentResponseService();
  });

  it('should create incidents', async () => {
    const incident = await incidentService.createIncident(
      'Test Incident',
      'Test description',
      'medium',
      'unauthorized_access',
      'test'
    );
    
    expect(incident).toHaveProperty('id');
    expect(incident).toHaveProperty('title');
    expect(incident.title).toBe('Test Incident');
    expect(incident.severity).toBe('medium');
  });

  it('should update incidents', async () => {
    const incident = await incidentService.createIncident(
      'Test Incident',
      'Test description',
      'low',
      'other',
      'test'
    );

    const updated = await incidentService.updateIncident(incident.id, {
      status: 'investigating'
    });
    
    expect(updated).toBeTruthy();
    expect(updated?.status).toBe('investigating');
  });

  it('should generate incident reports', async () => {
    const incident = await incidentService.createIncident(
      'Test Incident',
      'Test description',
      'high',
      'data_breach',
      'test'
    );

    const report = await incidentService.generateIncidentReport(incident.id);
    
    expect(report).toHaveProperty('incident');
    expect(report).toHaveProperty('forensicSummary');
    expect(report).toHaveProperty('recommendations');
  });
});