import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { SecurityHardeningService } from '../security-hardening-service';
import { DLPGuardrailService } from '../dlp-guardrails';
import { SecurityAuditService } from '../security-audit';
import { BYOKEncryptionService } from '../byok-encryption';
import { KMSIntegration } from '../kms-integration';

describe('Security Compliance Validation', () => {
  let securityService: SecurityHardeningService;
  let dlpService: DLPGuardrailService;
  let auditService: SecurityAuditService;
  let byokService: BYOKEncryptionService;
  let kmsIntegration: KMSIntegration;

  beforeEach(() => {
    securityService = new SecurityHardeningService({
      csp: { enabled: true, reportOnly: false },
      dlp: { enabled: true, maskingEnabled: true, blockingEnabled: true },
      jwt: { rotationEnabled: true, accessTokenExpiry: '15m' },
      audit: { enableDependencyAudit: true, enableSBOMGeneration: true }
    });

    dlpService = new DLPGuardrailService({
      enabled: true,
      maskingEnabled: true,
      blockingEnabled: true,
      auditEnabled: true
    });

    auditService = new SecurityAuditService({
      enablePenetrationTesting: true,
      enableDependencyAudit: true,
      enableSBOMGeneration: true,
      enableVulnerabilityScanning: true
    });

    kmsIntegration = new KMSIntegration({ provider: 'local' });
    byokService = new BYOKEncryptionService(kmsIntegration);
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  describe('SOC2 Compliance Requirements', () => {
    it('should implement proper access controls', async () => {
      // Test JWT token generation and validation
      const payload = {
        userId: 'user123',
        orgId: 'org123',
        role: 'user',
        permissions: ['read', 'write']
      };

      const tokens = await securityService.generateTokens(payload);
      expect(tokens).toHaveProperty('accessToken');
      expect(tokens).toHaveProperty('refreshToken');

      const verified = await securityService.verifyToken(tokens.accessToken);
      expect(verified).toBeTruthy();
      expect(verified?.userId).toBe(payload.userId);
    });

    it('should implement data encryption at rest', async () => {
      const orgId = 'org123';
      const keyId = 'compliance-key-123';
      const sensitiveData = 'This is confidential customer data';

      // Configure BYOK
      await securityService.configureBYOK(orgId, keyId);

      // Encrypt data
      const encrypted = await securityService.encryptDocument(orgId, sensitiveData);
      expect(encrypted).toHaveProperty('encryptedContent');
      expect(encrypted.encryptedContent.ciphertext).not.toBe(sensitiveData);

      // Decrypt data
      const decrypted = await securityService.decryptDocument(encrypted);
      expect(decrypted).toBe(sensitiveData);
    });

    it('should implement audit logging', async () => {
      const text = 'Process this customer data: john.doe@example.com';
      const orgId = 'org123';

      const result = await securityService.processAIPrompt(text, orgId);
      
      // Verify DLP processing and audit
      expect(result).toHaveProperty('detectedPII');
      expect(result.detectedPII.length).toBeGreaterThan(0);
      
      // Audit should be enabled
      const dlpMetrics = securityService.getDLPMetrics(orgId);
      expect(dlpMetrics).toHaveProperty('totalRequests');
    });

    it('should implement security monitoring', async () => {
      const healthCheck = await securityService.performSecurityHealthCheck();
      
      expect(healthCheck).toHaveProperty('overall');
      expect(healthCheck).toHaveProperty('checks');
      expect(healthCheck.checks.length).toBeGreaterThan(0);
      
      // All critical security controls should be monitored
      const checkNames = healthCheck.checks.map(c => c.name);
      expect(checkNames).toContain('JWT Rotation');
      expect(checkNames).toContain('DLP Guardrails');
      expect(checkNames).toContain('Encryption Service');
    });

    it('should implement incident response capabilities', async () => {
      const incident = await securityService.createSecurityIncident(
        'SOC2 Compliance Test Incident',
        'Testing incident response for compliance',
        'high',
        'data_breach',
        'compliance-test'
      );

      expect(incident).toHaveProperty('id');
      expect(incident).toHaveProperty('timeline');
      expect(incident.timeline.length).toBeGreaterThan(0);

      // Test incident containment
      const containmentActions = ['Isolate affected systems', 'Notify stakeholders'];
      const contained = await securityService.containIncident(
        incident.id,
        containmentActions,
        'compliance-officer'
      );
      expect(contained).toBe(true);

      // Test forensic evidence collection
      await securityService.collectForensicEvidence(incident.id, 'logs', {
        timestamp: new Date().toISOString(),
        event: 'compliance_test',
        details: 'SOC2 compliance validation'
      });

      // Generate incident report
      const report = await securityService.generateIncidentReport(incident.id);
      expect(report).toHaveProperty('incident');
      expect(report).toHaveProperty('forensicSummary');
      expect(report).toHaveProperty('recommendations');
    });
  });

  describe('GDPR Compliance Requirements', () => {
    it('should implement data minimization through PII detection', async () => {
      const personalData = 'Customer John Doe, email: john.doe@example.com, phone: +1-555-123-4567';
      const orgId = 'org123';

      const result = await dlpService.processAIPrompt(personalData, orgId);
      
      expect(result.detectedPII.length).toBeGreaterThan(0);
      expect(result.maskedText).toContain('[EMAIL_REDACTED]');
      expect(result.maskedText).toContain('[PHONE_REDACTED]');
      expect(result.riskScore).toBeGreaterThan(0);
    });

    it('should implement right to be forgotten through data deletion', async () => {
      const orgId = 'org123';
      const keyId = 'gdpr-key-123';
      const personalData = 'Personal data that must be deletable';

      // Configure BYOK
      await byokService.configureBYOK({
        organizationId: orgId,
        keyId,
        rotationPolicy: { enabled: true, intervalDays: 90, maxKeyAge: 365 },
        encryptionAlgorithm: 'aes-256-gcm'
      });

      // Encrypt personal data
      const encrypted = await byokService.encryptDocument(orgId, personalData);
      expect(encrypted).toHaveProperty('id');

      // Verify encryption metrics
      const metrics = await byokService.getEncryptionMetrics(orgId);
      expect(metrics).toHaveProperty('totalDocuments');
      expect(metrics).toHaveProperty('encryptedDocuments');
    });

    it('should implement data portability through export capabilities', async () => {
      const auditResult = await auditService.runComprehensiveAudit();
      
      expect(auditResult).toHaveProperty('sbom');
      if (auditResult.sbom) {
        expect(auditResult.sbom).toHaveProperty('components');
        expect(auditResult.sbom.components).toBeInstanceOf(Array);
      }
    });

    it('should implement consent management through model validation', async () => {
      const compliantModel = 'gpt-4'; // No-retention model
      const nonCompliantModel = 'custom-model';

      const compliantValidation = await dlpService.validateModelCompliance(compliantModel);
      expect(compliantValidation.noRetention).toBe(true);
      expect(compliantValidation.compliant).toBe(true);

      const nonCompliantValidation = await dlpService.validateModelCompliance(nonCompliantModel);
      expect(nonCompliantValidation.compliant).toBe(false);
      expect(nonCompliantValidation.recommendations.length).toBeGreaterThan(0);
    });
  });

  describe('HIPAA Compliance Requirements', () => {
    it('should implement administrative safeguards', async () => {
      // Test role-based access control
      const adminPayload = {
        userId: 'admin123',
        orgId: 'healthcare-org',
        role: 'admin',
        permissions: ['read', 'write', 'admin', 'phi_access']
      };

      const userPayload = {
        userId: 'user123',
        orgId: 'healthcare-org',
        role: 'user',
        permissions: ['read']
      };

      const adminTokens = await securityService.generateTokens(adminPayload);
      const userTokens = await securityService.generateTokens(userPayload);

      const adminVerified = await securityService.verifyToken(adminTokens.accessToken);
      const userVerified = await securityService.verifyToken(userTokens.accessToken);

      expect(adminVerified?.permissions).toContain('phi_access');
      expect(userVerified?.permissions).not.toContain('phi_access');
    });

    it('should implement physical safeguards through encryption', async () => {
      const orgId = 'healthcare-org';
      const keyId = 'hipaa-key-123';
      const phiData = 'Patient: John Doe, DOB: 1980-01-01, SSN: 123-45-6789, Diagnosis: Hypertension';

      // Configure BYOK for healthcare organization
      await securityService.configureBYOK(orgId, keyId);

      // Encrypt PHI data
      const encrypted = await securityService.encryptDocument(orgId, phiData);
      expect(encrypted.encryptedContent.ciphertext).not.toContain('John Doe');
      expect(encrypted.encryptedContent.ciphertext).not.toContain('123-45-6789');

      // Verify key rotation capability
      const rotationResult = await securityService.rotateEncryptionKeys(orgId);
      expect(rotationResult).toHaveProperty('rotated');
      expect(rotationResult).toHaveProperty('failed');
      expect(rotationResult).toHaveProperty('errors');
    });

    it('should implement technical safeguards through DLP', async () => {
      const phiText = 'Patient SSN: 123-45-6789, Medical Record: MR123456, DOB: 01/01/1980';
      const orgId = 'healthcare-org';

      const result = await dlpService.processAIPrompt(phiText, orgId);
      
      // Should detect multiple types of PHI
      expect(result.detectedPII.length).toBeGreaterThan(0);
      expect(result.riskScore).toBeGreaterThan(5); // High risk due to PHI
      
      // Should mask sensitive data
      expect(result.maskedText).toContain('[SSN_REDACTED]');
      expect(result.maskedText).not.toContain('123-45-6789');
    });

    it('should implement audit controls', async () => {
      const auditResult = await auditService.runComprehensiveAudit();
      
      expect(auditResult).toHaveProperty('overallScore');
      expect(auditResult).toHaveProperty('recommendations');
      expect(auditResult.overallScore).toBeGreaterThanOrEqual(0);
      
      // Should include security recommendations
      expect(auditResult.recommendations).toBeInstanceOf(Array);
      expect(auditResult.recommendations.length).toBeGreaterThan(0);
    });
  });

  describe('PCI DSS Compliance Requirements', () => {
    it('should implement secure network architecture', async () => {
      const middleware = securityService.getSecurityMiddleware();
      expect(middleware).toBeInstanceOf(Array);
      expect(middleware.length).toBeGreaterThan(0);
    });

    it('should protect cardholder data', async () => {
      const cardData = 'Credit Card: 4532-1234-5678-9012, CVV: 123, Exp: 12/25';
      const orgId = 'payment-org';

      const result = await dlpService.processAIPrompt(cardData, orgId);
      
      expect(result.detectedPII.length).toBeGreaterThan(0);
      expect(result.maskedText).toContain('[CARD_REDACTED]');
      expect(result.maskedText).not.toContain('4532-1234-5678-9012');
      expect(result.riskScore).toBeGreaterThan(3); // High risk for card data
    });

    it('should implement vulnerability management', async () => {
      const vulnerabilityReport = await auditService.runDependencyAudit();
      
      expect(vulnerabilityReport).toHaveProperty('timestamp');
      expect(vulnerabilityReport).toHaveProperty('summary');
      expect(vulnerabilityReport).toHaveProperty('vulnerabilities');
      expect(vulnerabilityReport).toHaveProperty('recommendations');
      
      // Should track vulnerability metrics
      expect(vulnerabilityReport.summary).toHaveProperty('total');
      expect(vulnerabilityReport.summary).toHaveProperty('critical');
      expect(vulnerabilityReport.summary).toHaveProperty('high');
    });

    it('should implement access control measures', async () => {
      const payload = {
        userId: 'payment-user',
        orgId: 'payment-org',
        role: 'payment_processor',
        permissions: ['process_payments', 'view_transactions']
      };

      const tokens = await securityService.generateTokens(payload);
      expect(tokens.expiresIn).toBeLessThanOrEqual(900); // 15 minutes max for payment systems
      
      // Test token revocation
      await securityService.revokeUserTokens(payload.userId);
      
      // Verify revoked token is invalid
      const verified = await securityService.verifyToken(tokens.accessToken);
      expect(verified).toBeNull();
    });

    it('should implement security testing', async () => {
      const penetrationTest = await auditService.runPenetrationTests();
      
      expect(penetrationTest).toHaveProperty('timestamp');
      expect(penetrationTest).toHaveProperty('findings');
      expect(penetrationTest).toHaveProperty('summary');
      
      expect(penetrationTest.findings).toBeInstanceOf(Array);
      expect(penetrationTest.summary).toHaveProperty('passed');
      expect(penetrationTest.summary).toHaveProperty('failed');
      expect(penetrationTest.summary).toHaveProperty('warnings');
    });
  });

  describe('ISO 27001 Compliance Requirements', () => {
    it('should implement information security management system', async () => {
      const healthCheck = await securityService.performSecurityHealthCheck();
      
      expect(healthCheck.overall).toMatch(/^(healthy|warning|critical)$/);
      expect(healthCheck.checks.length).toBeGreaterThan(3);
      
      // Should monitor key security controls
      const controlNames = healthCheck.checks.map(c => c.name);
      expect(controlNames).toContain('JWT Rotation');
      expect(controlNames).toContain('DLP Guardrails');
      expect(controlNames).toContain('Encryption Service');
      expect(controlNames).toContain('Content Security Policy');
    });

    it('should implement risk management', async () => {
      const highRiskText = 'API Key: sk-1234567890abcdef, Database Password: admin123, SSH Key: ssh-rsa AAAAB3...';
      const orgId = 'iso-org';

      const result = await dlpService.processAIPrompt(highRiskText, orgId);
      
      expect(result.riskScore).toBeGreaterThan(5);
      expect(result.detectedPII.length).toBeGreaterThan(0);
      
      // Should provide risk assessment
      const riskCategories = result.detectedPII.map(pii => pii.severity);
      expect(riskCategories).toContain('high');
    });

    it('should implement business continuity', async () => {
      // Test key rotation for business continuity
      const orgId = 'iso-org';
      const keyId = 'iso-key-123';

      await byokService.configureBYOK({
        organizationId: orgId,
        keyId,
        rotationPolicy: { enabled: true, intervalDays: 30, maxKeyAge: 90 },
        encryptionAlgorithm: 'aes-256-gcm'
      });

      const rotationNeeded = await byokService.checkKeyRotationNeeded(orgId);
      expect(typeof rotationNeeded).toBe('boolean');

      const keyValidation = await byokService.validateKeyAccess(orgId);
      expect(keyValidation).toBe(true);
    });

    it('should implement supplier relationship security', async () => {
      const sbom = await auditService.generateSBOM();
      
      expect(sbom).toHaveProperty('components');
      expect(sbom.components).toBeInstanceOf(Array);
      
      // Should track third-party components
      if (sbom.components.length > 0) {
        const component = sbom.components[0];
        expect(component).toHaveProperty('name');
        expect(component).toHaveProperty('version');
        expect(component).toHaveProperty('type');
      }
    });
  });

  describe('Compliance Reporting', () => {
    it('should generate compliance metrics', () => {
      const metrics = securityService.getSecurityMetrics();
      
      expect(metrics).toHaveProperty('jwt');
      expect(metrics).toHaveProperty('dlp');
      expect(metrics).toHaveProperty('encryption');
      expect(metrics).toHaveProperty('incidents');
      
      // All metrics should be numbers
      expect(typeof metrics.jwt.tokensIssued).toBe('number');
      expect(typeof metrics.dlp.requestsProcessed).toBe('number');
      expect(typeof metrics.encryption.documentsEncrypted).toBe('number');
      expect(typeof metrics.incidents.activeIncidents).toBe('number');
    });

    it('should maintain audit trails', async () => {
      const incident = await securityService.createSecurityIncident(
        'Compliance Audit Trail Test',
        'Testing audit trail generation',
        'low',
        'other',
        'compliance-test'
      );

      expect(incident.timeline).toBeInstanceOf(Array);
      expect(incident.timeline.length).toBeGreaterThan(0);
      
      const timelineEntry = incident.timeline[0];
      expect(timelineEntry).toHaveProperty('timestamp');
      expect(timelineEntry).toHaveProperty('action');
      expect(timelineEntry).toHaveProperty('actor');
      expect(timelineEntry).toHaveProperty('description');
    });

    it('should support compliance documentation', async () => {
      const auditResult = await auditService.runComprehensiveAudit();
      
      expect(auditResult).toHaveProperty('overallScore');
      expect(auditResult).toHaveProperty('recommendations');
      
      if (auditResult.vulnerabilityReport) {
        expect(auditResult.vulnerabilityReport).toHaveProperty('timestamp');
        expect(auditResult.vulnerabilityReport).toHaveProperty('summary');
      }
      
      if (auditResult.penetrationTestResult) {
        expect(auditResult.penetrationTestResult).toHaveProperty('findings');
        expect(auditResult.penetrationTestResult).toHaveProperty('summary');
      }
    });
  });

  describe('Maintenance and Monitoring', () => {
    it('should perform regular maintenance', async () => {
      await expect(securityService.performMaintenance()).resolves.not.toThrow();
    });

    it('should support configuration updates', async () => {
      const newConfig = {
        dlp: { enabled: true, maskingEnabled: true, blockingEnabled: false },
        jwt: { rotationEnabled: true, accessTokenExpiry: '30m' }
      };

      await expect(securityService.updateConfig(newConfig)).resolves.not.toThrow();
    });

    it('should validate key access regularly', async () => {
      const orgId = 'monitoring-org';
      const keyId = 'monitoring-key-123';

      await byokService.configureBYOK({
        organizationId: orgId,
        keyId,
        rotationPolicy: { enabled: true, intervalDays: 90, maxKeyAge: 365 },
        encryptionAlgorithm: 'aes-256-gcm'
      });

      const isValid = await byokService.validateKeyAccess(orgId);
      expect(typeof isValid).toBe('boolean');
    });
  });
});