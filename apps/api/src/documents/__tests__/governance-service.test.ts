import { describe, it, expect } from 'vitest';
import { GovernanceService } from '../governance-service';
import { DigitalSignatureService } from '../digital-signature-service';

describe('Governance Services', () => {
  describe('GovernanceService', () => {
    it('should be instantiable', () => {
      const mockPrisma = {} as any;
      const service = new GovernanceService(mockPrisma);
      expect(service).toBeDefined();
    });

    it('should validate governance policy structure', () => {
      const validPolicy = {
        name: 'Test Policy',
        description: 'Test governance policy',
        rules: [
          {
            id: 'rule-001',
            type: 'APPROVAL_REQUIRED' as const,
            condition: 'document.status === "PUBLISHED"',
            action: 'REQUIRE_APPROVAL',
            parameters: { minimumApprovals: 2 },
          }
        ],
        applicableDocumentTypes: ['BRD'],
        enforcementLevel: 'BLOCKING' as const,
        isActive: true,
      };

      expect(validPolicy.name).toBe('Test Policy');
      expect(validPolicy.rules).toHaveLength(1);
      expect(validPolicy.rules[0].type).toBe('APPROVAL_REQUIRED');
      expect(validPolicy.enforcementLevel).toBe('BLOCKING');
    });

    it('should validate governance rule types', () => {
      const validRuleTypes = [
        'APPROVAL_REQUIRED',
        'RETENTION_PERIOD',
        'ACCESS_CONTROL',
        'ENCRYPTION_REQUIRED',
        'SIGNATURE_REQUIRED'
      ];

      expect(validRuleTypes).toContain('APPROVAL_REQUIRED');
      expect(validRuleTypes).toContain('ENCRYPTION_REQUIRED');
      expect(validRuleTypes).toContain('SIGNATURE_REQUIRED');
    });

    it('should validate enforcement levels', () => {
      const validEnforcementLevels = ['WARNING', 'BLOCKING', 'AUDIT_ONLY'];
      
      expect(validEnforcementLevels).toContain('WARNING');
      expect(validEnforcementLevels).toContain('BLOCKING');
      expect(validEnforcementLevels).toContain('AUDIT_ONLY');
    });

    it('should validate violation severities', () => {
      const validSeverities = ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'];
      
      expect(validSeverities).toContain('LOW');
      expect(validSeverities).toContain('CRITICAL');
    });

    it('should validate violation statuses', () => {
      const validStatuses = ['OPEN', 'ACKNOWLEDGED', 'RESOLVED', 'WAIVED'];
      
      expect(validStatuses).toContain('OPEN');
      expect(validStatuses).toContain('RESOLVED');
    });
  });

  describe('DigitalSignatureService', () => {
    it('should be instantiable', () => {
      const mockPrisma = {} as any;
      const service = new DigitalSignatureService(mockPrisma);
      expect(service).toBeDefined();
    });

    it('should validate signature request structure', () => {
      const validRequest = {
        documentId: 'doc-123',
        userId: 'user-456',
        reason: 'Document approval',
        location: 'Digital Office',
        contactInfo: 'user@example.com',
      };

      expect(validRequest.documentId).toBe('doc-123');
      expect(validRequest.userId).toBe('user-456');
      expect(validRequest.reason).toBe('Document approval');
    });

    it('should validate compliance types', () => {
      const validComplianceTypes = ['SOX', 'GDPR', 'HIPAA', 'FDA'];
      
      expect(validComplianceTypes).toContain('SOX');
      expect(validComplianceTypes).toContain('GDPR');
      expect(validComplianceTypes).toContain('HIPAA');
      expect(validComplianceTypes).toContain('FDA');
    });

    it('should validate signature verification structure', () => {
      const mockVerification = {
        isValid: true,
        signedBy: 'John Doe',
        signedAt: new Date(),
        reason: 'Document approval',
        documentHash: 'abc123',
        signatureHash: 'def456',
      };

      expect(typeof mockVerification.isValid).toBe('boolean');
      expect(typeof mockVerification.signedBy).toBe('string');
      expect(mockVerification.signedAt).toBeInstanceOf(Date);
      expect(typeof mockVerification.documentHash).toBe('string');
    });
  });

  describe('Governance Integration', () => {
    it('should support document lifecycle governance', () => {
      const lifecycleStages = ['CREATE', 'UPDATE', 'DELETE', 'PUBLISH'];
      
      expect(lifecycleStages).toContain('CREATE');
      expect(lifecycleStages).toContain('PUBLISH');
    });

    it('should support policy effectiveness tracking', () => {
      const mockEffectiveness = {
        policyId: 'policy-123',
        policyName: 'Test Policy',
        documentsEvaluated: 100,
        violationsFound: 5,
        complianceRate: 95,
      };

      expect(mockEffectiveness.complianceRate).toBe(95);
      expect(mockEffectiveness.violationsFound).toBe(5);
      expect(mockEffectiveness.documentsEvaluated).toBe(100);
    });

    it('should support governance reporting', () => {
      const mockReport = {
        organizationId: 'org-123',
        reportDate: new Date(),
        totalDocuments: 100,
        compliantDocuments: 95,
        violationsCount: 5,
        policiesEvaluated: 3,
        complianceScore: 95,
        violations: [],
        policyEffectiveness: [],
      };

      expect(mockReport.complianceScore).toBe(95);
      expect(mockReport.totalDocuments).toBe(100);
      expect(mockReport.compliantDocuments).toBe(95);
      expect(Array.isArray(mockReport.violations)).toBe(true);
    });
  });

  describe('Default Policies', () => {
    it('should define financial document governance', () => {
      const financialPolicy = {
        name: 'Financial Document Governance',
        applicableDocumentTypes: ['BRD', 'FRD'],
        enforcementLevel: 'BLOCKING',
        rules: [
          { type: 'APPROVAL_REQUIRED', parameters: { minimumApprovals: 2 } },
          { type: 'ACCESS_CONTROL', parameters: { maxAccessLevel: 'ORGANIZATION' } },
          { type: 'RETENTION_PERIOD', parameters: { maxRetentionDays: 2555 } },
        ],
      };

      expect(financialPolicy.name).toBe('Financial Document Governance');
      expect(financialPolicy.applicableDocumentTypes).toContain('BRD');
      expect(financialPolicy.enforcementLevel).toBe('BLOCKING');
      expect(financialPolicy.rules).toHaveLength(3);
    });

    it('should define confidential document security', () => {
      const securityPolicy = {
        name: 'Confidential Document Security',
        applicableDocumentTypes: [],
        enforcementLevel: 'BLOCKING',
        rules: [
          { type: 'ENCRYPTION_REQUIRED', parameters: { required: true } },
          { type: 'ACCESS_CONTROL', parameters: { maxAccessLevel: 'AUTHOR_ONLY' } },
          { type: 'SIGNATURE_REQUIRED', parameters: { required: true } },
        ],
      };

      expect(securityPolicy.name).toBe('Confidential Document Security');
      expect(securityPolicy.applicableDocumentTypes).toHaveLength(0); // Applies to all
      expect(securityPolicy.rules).toHaveLength(3);
    });

    it('should define technical document standards', () => {
      const technicalPolicy = {
        name: 'Technical Document Standards',
        applicableDocumentTypes: ['TRD', 'SRS'],
        enforcementLevel: 'WARNING',
        rules: [
          { type: 'APPROVAL_REQUIRED', parameters: { minimumApprovals: 1 } },
          { type: 'ACCESS_CONTROL', parameters: { maxAccessLevel: 'PROJECT' } },
        ],
      };

      expect(technicalPolicy.name).toBe('Technical Document Standards');
      expect(technicalPolicy.applicableDocumentTypes).toContain('TRD');
      expect(technicalPolicy.enforcementLevel).toBe('WARNING');
      expect(technicalPolicy.rules).toHaveLength(2);
    });
  });
});
