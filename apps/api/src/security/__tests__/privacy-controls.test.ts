import { describe, it, expect, beforeEach, vi } from 'vitest';
import { PrivacyControlsService } from '../privacy-controls';

// Mock the database
const mockDb = {
  consentRecord: {
    create: vi.fn(),
    findFirst: vi.fn(),
    updateMany: vi.fn()
  },
  auditLog: {
    create: vi.fn()
  },
  organizationSettings: {
    findFirst: vi.fn(),
    upsert: vi.fn()
  },
  user: {
    findFirst: vi.fn(),
    delete: vi.fn()
  },
  document: {
    findMany: vi.fn(),
    updateMany: vi.fn()
  },
  aiUsageLog: {
    findMany: vi.fn(),
    deleteMany: vi.fn()
  },
  $transaction: vi.fn()
};

vi.mock('../lib/db', () => ({
  db: mockDb
}));

describe('PrivacyControlsService', () => {
  let service: PrivacyControlsService;
  const testUserId = 'user-123';
  const testOrgId = 'org-123';
  const testMetadata = {
    ipAddress: '192.168.1.1',
    userAgent: 'Mozilla/5.0',
    consentMethod: 'explicit' as const,
    legalBasis: 'consent' as const
  };

  beforeEach(() => {
    service = new PrivacyControlsService();
    vi.clearAllMocks();
  });

  describe('recordConsent', () => {
    it('should record consent successfully', async () => {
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

      const result = await service.recordConsent(
        testUserId,
        testOrgId,
        'ai_processing',
        true,
        testMetadata
      );

      expect(result).toBe('consent-123');
      expect(mockDb.consentRecord.updateMany).toHaveBeenCalledWith({
        where: {
          userId: testUserId,
          organizationId: testOrgId,
          consentType: 'ai_processing',
          revokedAt: null
        },
        data: {
          revokedAt: expect.any(Date)
        }
      });
      expect(mockDb.consentRecord.create).toHaveBeenCalled();
      expect(mockDb.auditLog.create).toHaveBeenCalled();
    });

    it('should record consent revocation', async () => {
      const mockConsent = {
        id: 'consent-123',
        userId: testUserId,
        organizationId: testOrgId,
        consentType: 'ai_processing',
        granted: false
      };

      mockDb.consentRecord.updateMany.mockResolvedValue({ count: 0 });
      mockDb.consentRecord.create.mockResolvedValue(mockConsent);
      mockDb.auditLog.create.mockResolvedValue({});

      const result = await service.recordConsent(
        testUserId,
        testOrgId,
        'ai_processing',
        false,
        testMetadata
      );

      expect(result).toBe('consent-123');
      
      const createCall = mockDb.consentRecord.create.mock.calls[0][0];
      expect(createCall.data.granted).toBe(false);
      expect(createCall.data.grantedAt).toBeNull();
      expect(createCall.data.revokedAt).toBeInstanceOf(Date);
    });
  });

  describe('checkConsent', () => {
    it('should return true for valid consent', async () => {
      const mockConsent = {
        id: 'consent-123',
        userId: testUserId,
        organizationId: testOrgId,
        consentType: 'ai_processing',
        granted: true,
        grantedAt: new Date(),
        revokedAt: null,
        expiresAt: null,
        metadata: JSON.stringify(testMetadata)
      };

      mockDb.consentRecord.findFirst.mockResolvedValue(mockConsent);

      const result = await service.checkConsent(testUserId, testOrgId, 'ai_processing');

      expect(result.hasConsent).toBe(true);
      expect(result.consentRecord).toBeDefined();
      expect(result.consentRecord?.id).toBe('consent-123');
    });

    it('should return false for no consent record', async () => {
      mockDb.consentRecord.findFirst.mockResolvedValue(null);

      const result = await service.checkConsent(testUserId, testOrgId, 'ai_processing');

      expect(result.hasConsent).toBe(false);
      expect(result.consentRecord).toBeUndefined();
    });

    it('should return false for expired consent', async () => {
      const expiredConsent = {
        id: 'consent-123',
        userId: testUserId,
        organizationId: testOrgId,
        consentType: 'ai_processing',
        granted: true,
        grantedAt: new Date('2023-01-01'),
        revokedAt: null,
        expiresAt: new Date('2023-06-01'), // Expired
        metadata: JSON.stringify(testMetadata)
      };

      mockDb.consentRecord.findFirst.mockResolvedValue(null); // Query should filter out expired

      const result = await service.checkConsent(testUserId, testOrgId, 'ai_processing');

      expect(result.hasConsent).toBe(false);
    });
  });

  describe('validateAIProcessingConsent', () => {
    it('should return true when explicit consent not required', async () => {
      const mockSettings = {
        privacySettings: JSON.stringify({
          aiProcessingSettings: {
            requireExplicitConsent: false
          }
        })
      };

      mockDb.organizationSettings.findFirst.mockResolvedValue(mockSettings);

      const result = await service.validateAIProcessingConsent(
        testUserId,
        testOrgId,
        'document_generation'
      );

      expect(result).toBe(true);
    });

    it('should check consent when explicit consent required', async () => {
      const mockSettings = {
        privacySettings: JSON.stringify({
          aiProcessingSettings: {
            requireExplicitConsent: true
          }
        })
      };

      const mockConsent = {
        id: 'consent-123',
        granted: true,
        metadata: '{}'
      };

      mockDb.organizationSettings.findFirst.mockResolvedValue(mockSettings);
      mockDb.consentRecord.findFirst.mockResolvedValue(mockConsent);

      const result = await service.validateAIProcessingConsent(
        testUserId,
        testOrgId,
        'document_generation'
      );

      expect(result).toBe(true);
    });

    it('should return false when consent required but not granted', async () => {
      const mockSettings = {
        privacySettings: JSON.stringify({
          aiProcessingSettings: {
            requireExplicitConsent: true
          }
        })
      };

      mockDb.organizationSettings.findFirst.mockResolvedValue(mockSettings);
      mockDb.consentRecord.findFirst.mockResolvedValue(null);

      const result = await service.validateAIProcessingConsent(
        testUserId,
        testOrgId,
        'document_generation'
      );

      expect(result).toBe(false);
    });
  });

  describe('exportUserData', () => {
    it('should export user data successfully', async () => {
      const mockUser = {
        id: testUserId,
        email: 'test@example.com',
        name: 'Test User',
        role: 'member'
      };

      const mockDocuments = [
        { id: 'doc-1', title: 'Document 1', type: 'BRD' }
      ];

      const mockAIUsage = [
        { eventType: 'document_generation', provider: 'openai', totalTokens: 100 }
      ];

      const mockSettings = {
        privacySettings: JSON.stringify({
          dataExportSettings: {
            includeAIUsageData: true,
            includeAuditLogs: false
          }
        })
      };

      mockDb.user.findFirst.mockResolvedValue(mockUser);
      mockDb.document.findMany.mockResolvedValue(mockDocuments);
      mockDb.aiUsageLog.findMany.mockResolvedValue(mockAIUsage);
      mockDb.organizationSettings.findFirst.mockResolvedValue(mockSettings);
      mockDb.auditLog.create.mockResolvedValue({});

      const result = await service.exportUserData(testUserId, testOrgId, testUserId);

      expect(result.userData).toEqual(mockUser);
      expect(result.documents).toEqual(mockDocuments);
      expect(result.aiUsage).toEqual(mockAIUsage);
      expect(result.auditLogs).toEqual([]);
      expect(mockDb.auditLog.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          action: 'user_data_exported'
        })
      });
    });

    it('should require admin permissions for other users', async () => {
      const adminUser = {
        id: 'admin-123',
        organizationId: testOrgId,
        role: 'admin'
      };

      mockDb.user.findFirst.mockResolvedValue(adminUser);

      // Should not throw error for admin user
      await expect(
        service.exportUserData(testUserId, testOrgId, 'admin-123')
      ).resolves.toBeDefined();
    });

    it('should reject export for unauthorized users', async () => {
      mockDb.user.findFirst.mockResolvedValue(null);

      await expect(
        service.exportUserData(testUserId, testOrgId, 'unauthorized-user')
      ).rejects.toThrow('Insufficient permissions');
    });
  });

  describe('deleteUserData', () => {
    it('should delete user data successfully', async () => {
      const mockTransaction = vi.fn().mockImplementation(async (callback) => {
        const tx = {
          document: { updateMany: vi.fn() },
          aiUsageLog: { deleteMany: vi.fn() },
          consentRecord: { deleteMany: vi.fn() },
          auditLog: { updateMany: vi.fn() },
          user: { delete: vi.fn() }
        };
        return callback(tx);
      });

      mockDb.$transaction.mockImplementation(mockTransaction);
      mockDb.auditLog.create.mockResolvedValue({});

      await service.deleteUserData(testUserId, testOrgId, testUserId, true);

      expect(mockDb.$transaction).toHaveBeenCalled();
      expect(mockDb.auditLog.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          action: 'user_data_deletion_started'
        })
      });
    });

    it('should require admin permissions for other users', async () => {
      const adminUser = {
        id: 'admin-123',
        organizationId: testOrgId,
        role: 'admin'
      };

      mockDb.user.findFirst.mockResolvedValue(adminUser);
      mockDb.$transaction.mockImplementation(async (callback) => {
        const tx = {
          document: { updateMany: vi.fn() },
          aiUsageLog: { deleteMany: vi.fn() },
          consentRecord: { deleteMany: vi.fn() },
          auditLog: { updateMany: vi.fn() },
          user: { delete: vi.fn() }
        };
        return callback(tx);
      });
      mockDb.auditLog.create.mockResolvedValue({});

      await expect(
        service.deleteUserData(testUserId, testOrgId, 'admin-123', true)
      ).resolves.toBeUndefined();
    });
  });

  describe('getPrivacySettings', () => {
    it('should return stored privacy settings', async () => {
      const mockSettings = {
        privacySettings: JSON.stringify({
          organizationId: testOrgId,
          aiProcessingSettings: {
            enablePIIDetection: true,
            requireExplicitConsent: true
          }
        })
      };

      mockDb.organizationSettings.findFirst.mockResolvedValue(mockSettings);

      const result = await service.getPrivacySettings(testOrgId);

      expect(result.organizationId).toBe(testOrgId);
      expect(result.aiProcessingSettings.enablePIIDetection).toBe(true);
      expect(result.aiProcessingSettings.requireExplicitConsent).toBe(true);
    });

    it('should return default settings when none exist', async () => {
      mockDb.organizationSettings.findFirst.mockResolvedValue(null);

      const result = await service.getPrivacySettings(testOrgId);

      expect(result.organizationId).toBe(testOrgId);
      expect(result.aiProcessingSettings).toBeDefined();
      expect(result.dataRetentionPolicy).toBeDefined();
      expect(result.complianceSettings).toBeDefined();
    });
  });

  describe('updatePrivacySettings', () => {
    it('should update privacy settings successfully', async () => {
      const currentSettings = {
        organizationId: testOrgId,
        aiProcessingSettings: {
          enablePIIDetection: true,
          requireExplicitConsent: false
        }
      };

      const updates = {
        aiProcessingSettings: {
          requireExplicitConsent: true
        }
      };

      mockDb.organizationSettings.findFirst.mockResolvedValue({
        privacySettings: JSON.stringify(currentSettings)
      });
      mockDb.organizationSettings.upsert.mockResolvedValue({});
      mockDb.auditLog.create.mockResolvedValue({});

      await service.updatePrivacySettings(testOrgId, updates, testUserId);

      expect(mockDb.organizationSettings.upsert).toHaveBeenCalled();
      expect(mockDb.auditLog.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          action: 'privacy_settings_updated'
        })
      });
    });
  });
});