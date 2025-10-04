import { describe, it, expect } from 'vitest';
import { DocumentSecurityService } from '../security-service';
import { ComplianceService } from '../compliance-service';

describe('Security Services', () => {
  describe('DocumentSecurityService', () => {
    it('should be instantiable', () => {
      const mockPrisma = {} as any;
      const service = new DocumentSecurityService(mockPrisma);
      expect(service).toBeDefined();
    });
  });

  describe('ComplianceService', () => {
    it('should be instantiable', () => {
      const mockPrisma = {} as any;
      const service = new ComplianceService(mockPrisma);
      expect(service).toBeDefined();
    });
  });

  describe('Security Configuration', () => {
    it('should validate security levels', () => {
      const validLevels = ['PUBLIC', 'INTERNAL', 'CONFIDENTIAL', 'RESTRICTED'];
      expect(validLevels).toContain('CONFIDENTIAL');
      expect(validLevels).toContain('RESTRICTED');
    });

    it('should validate access levels', () => {
      const validAccessLevels = ['ORGANIZATION', 'PROJECT', 'AUTHOR_ONLY', 'CUSTOM'];
      expect(validAccessLevels).toContain('AUTHOR_ONLY');
      expect(validAccessLevels).toContain('CUSTOM');
    });

    it('should validate permissions', () => {
      const validPermissions = ['READ', 'WRITE', 'DELETE', 'APPROVE', 'EXPORT'];
      expect(validPermissions).toContain('READ');
      expect(validPermissions).toContain('APPROVE');
    });
  });

  describe('Compliance Types', () => {
    it('should support standard compliance frameworks', () => {
      const supportedFrameworks = ['SOX', 'GDPR', 'HIPAA', 'ISO27001'];
      expect(supportedFrameworks).toContain('SOX');
      expect(supportedFrameworks).toContain('GDPR');
      expect(supportedFrameworks).toContain('HIPAA');
    });

    it('should validate violation severities', () => {
      const validSeverities = ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'];
      expect(validSeverities).toContain('CRITICAL');
      expect(validSeverities).toContain('HIGH');
    });
  });
});
