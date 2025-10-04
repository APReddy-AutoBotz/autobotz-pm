import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { PrismaClient } from '@prisma/client';
import { DocumentSecurityService } from '../security-service';

const prisma = new PrismaClient({
  datasources: {
    db: {
      url: 'file:./test-security.db'
    }
  }
});

describe('DocumentSecurityService', () => {
  let securityService: DocumentSecurityService;
  let testOrgId: string;
  let testUserId: string;
  let testDocumentId: string;

  beforeEach(async () => {
    securityService = new DocumentSecurityService(prisma);

    // Create test organization
    const org = await prisma.organization.create({
      data: {
        name: 'Test Security Org'
      }
    });
    testOrgId = org.id;

    // Create test user
    const user = await prisma.user.create({
      data: {
        email: 'security@test.com',
        passwordHash: 'hashed',
        name: 'Security User',
        role: 'MEMBER',
        orgId: testOrgId
      }
    });
    testUserId = user.id;

    // Create test document
    const document = await prisma.document.create({
      data: {
        title: 'Test Security Document',
        type: 'BRD',
        content: JSON.stringify({ sections: [], metadata: {} }),
        status: 'DRAFT',
        authorId: testUserId,
        orgId: testOrgId
      }
    });
    testDocumentId = document.id;
  });

  afterEach(async () => {
    await prisma.documentAccessLog.deleteMany();
    await prisma.documentPermission.deleteMany();
    await prisma.documentApproval.deleteMany();
    await prisma.document.deleteMany();
    await prisma.user.deleteMany();
    await prisma.organization.deleteMany();
  });

  describe('applySecurityConfig', () => {
    it('should apply basic security configuration', async () => {
      const config = {
        securityLevel: 'CONFIDENTIAL' as const,
        accessLevel: 'AUTHOR_ONLY' as const,
        isEncrypted: false,
        approvalRequired: true,
        complianceFlags: {
          sox: true,
          gdpr: false,
        },
        retentionPolicy: {
          retentionPeriodDays: 365,
          autoArchive: true,
          autoDelete: false,
          archiveAfterDays: 180,
        }
      };

      const result = await securityService.applySecurityConfig(
        testDocumentId,
        config,
        testUserId,
        testOrgId
      );

      expect(result.securityLevel).toBe('CONFIDENTIAL');
      expect(result.accessLevel).toBe('AUTHOR_ONLY');
      expect(result.approvalRequired).toBe(true);
      expect(result.watermark).toContain('CONFIDENTIAL');
      expect(result.complianceFlags).toContain('sox');
      expect(result.retentionPolicy).toContain('365');
    });

    it('should handle encryption configuration', async () => {
      const config = {
        securityLevel: 'RESTRICTED' as const,
        accessLevel: 'CUSTOM' as const,
        isEncrypted: true,
        approvalRequired: false,
      };

      const result = await securityService.applySecurityConfig(
        testDocumentId,
        config,
        testUserId,
        testOrgId
      );

      expect(result.isEncrypted).toBe(true);
      expect(result.encryptionKey).toBeTruthy();
      expect(result.content).not.toBe(JSON.stringify({ sections: [], metadata: {} }));
    });

    it('should throw error for non-existent document', async () => {
      const config = {
        securityLevel: 'INTERNAL' as const,
        accessLevel: 'ORGANIZATION' as const,
        isEncrypted: false,
        approvalRequired: false,
      };

      await expect(
        securityService.applySecurityConfig('non-existent', config, testUserId, testOrgId)
      ).rejects.toThrow('Document not found');
    });
  });

  describe('grantPermission', () => {
    it('should grant permission to user', async () => {
      const permission = {
        userId: testUserId,
        permission: 'READ' as const,
      };

      const result = await securityService.grantPermission(
        testDocumentId,
        permission,
        testUserId,
        testOrgId
      );

      expect(result.documentId).toBe(testDocumentId);
      expect(result.userId).toBe(testUserId);
      expect(result.permission).toBe('READ');
      expect(result.grantedBy).toBe(testUserId);
    });

    it('should grant permission to role', async () => {
      const permission = {
        role: 'ADMIN',
        permission: 'WRITE' as const,
      };

      const result = await securityService.grantPermission(
        testDocumentId,
        permission,
        testUserId,
        testOrgId
      );

      expect(result.documentId).toBe(testDocumentId);
      expect(result.role).toBe('ADMIN');
      expect(result.permission).toBe('WRITE');
    });

    it('should grant permission with expiration', async () => {
      const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000); // 24 hours
      const permission = {
        userId: testUserId,
        permission: 'READ' as const,
        expiresAt,
      };

      const result = await securityService.grantPermission(
        testDocumentId,
        permission,
        testUserId,
        testOrgId
      );

      expect(result.expiresAt).toEqual(expiresAt);
    });
  });

  describe('checkPermission', () => {
    it('should allow document author full access', async () => {
      const context = {
        userId: testUserId,
        userRole: 'MEMBER',
      };

      const hasAccess = await securityService.checkPermission(
        testDocumentId,
        testUserId,
        'WRITE',
        context
      );

      expect(hasAccess).toBe(true);
    });

    it('should allow admin full access', async () => {
      // Create admin user
      const adminUser = await prisma.user.create({
        data: {
          email: 'admin@test.com',
          passwordHash: 'hashed',
          name: 'Admin User',
          role: 'ADMIN',
          orgId: testOrgId
        }
      });

      const context = {
        userId: adminUser.id,
        userRole: 'ADMIN',
      };

      const hasAccess = await securityService.checkPermission(
        testDocumentId,
        adminUser.id,
        'DELETE',
        context
      );

      expect(hasAccess).toBe(true);
    });

    it('should check explicit permissions', async () => {
      // Create another user
      const otherUser = await prisma.user.create({
        data: {
          email: 'other@test.com',
          passwordHash: 'hashed',
          name: 'Other User',
          role: 'MEMBER',
          orgId: testOrgId
        }
      });

      // Grant explicit permission
      await securityService.grantPermission(
        testDocumentId,
        { userId: otherUser.id, permission: 'READ' },
        testUserId,
        testOrgId
      );

      const context = {
        userId: otherUser.id,
        userRole: 'MEMBER',
      };

      const hasReadAccess = await securityService.checkPermission(
        testDocumentId,
        otherUser.id,
        'READ',
        context
      );

      const hasWriteAccess = await securityService.checkPermission(
        testDocumentId,
        otherUser.id,
        'WRITE',
        context
      );

      expect(hasReadAccess).toBe(true);
      expect(hasWriteAccess).toBe(false);
    });

    it('should respect access level restrictions', async () => {
      // Set document to AUTHOR_ONLY
      await prisma.document.update({
        where: { id: testDocumentId },
        data: { accessLevel: 'AUTHOR_ONLY' }
      });

      // Create another user
      const otherUser = await prisma.user.create({
        data: {
          email: 'other@test.com',
          passwordHash: 'hashed',
          name: 'Other User',
          role: 'MEMBER',
          orgId: testOrgId
        }
      });

      const context = {
        userId: otherUser.id,
        userRole: 'MEMBER',
      };

      const hasAccess = await securityService.checkPermission(
        testDocumentId,
        otherUser.id,
        'READ',
        context
      );

      expect(hasAccess).toBe(false);
    });

    it('should handle expired permissions', async () => {
      // Create another user
      const otherUser = await prisma.user.create({
        data: {
          email: 'other@test.com',
          passwordHash: 'hashed',
          name: 'Other User',
          role: 'MEMBER',
          orgId: testOrgId
        }
      });

      // Grant expired permission
      const expiredDate = new Date(Date.now() - 24 * 60 * 60 * 1000); // 24 hours ago
      await securityService.grantPermission(
        testDocumentId,
        { userId: otherUser.id, permission: 'READ', expiresAt: expiredDate },
        testUserId,
        testOrgId
      );

      const context = {
        userId: otherUser.id,
        userRole: 'MEMBER',
      };

      const hasAccess = await securityService.checkPermission(
        testDocumentId,
        otherUser.id,
        'READ',
        context
      );

      expect(hasAccess).toBe(false);
    });
  });

  describe('getSecureDocumentContent', () => {
    it('should return decrypted content for authorized user', async () => {
      const context = {
        userId: testUserId,
        userRole: 'MEMBER',
        ipAddress: '127.0.0.1',
        userAgent: 'test-agent',
      };

      const result = await securityService.getSecureDocumentContent(
        testDocumentId,
        testUserId,
        context
      );

      expect(result.id).toBe(testDocumentId);
      expect(result.content).toEqual({ sections: [], metadata: {} });
    });

    it('should apply watermark for confidential documents', async () => {
      // Set document as confidential with watermark
      await securityService.applySecurityConfig(
        testDocumentId,
        {
          securityLevel: 'CONFIDENTIAL',
          accessLevel: 'ORGANIZATION',
          isEncrypted: false,
          approvalRequired: false,
          watermark: 'CONFIDENTIAL - TEST'
        },
        testUserId,
        testOrgId
      );

      const context = {
        userId: testUserId,
        userRole: 'MEMBER',
        ipAddress: '127.0.0.1',
        userAgent: 'test-agent',
      };

      const result = await securityService.getSecureDocumentContent(
        testDocumentId,
        testUserId,
        context
      );

      expect(result.content.watermark).toBe('CONFIDENTIAL - TEST');
    });

    it('should throw access denied for unauthorized user', async () => {
      // Set document to AUTHOR_ONLY
      await prisma.document.update({
        where: { id: testDocumentId },
        data: { accessLevel: 'AUTHOR_ONLY' }
      });

      // Create another user
      const otherUser = await prisma.user.create({
        data: {
          email: 'other@test.com',
          passwordHash: 'hashed',
          name: 'Other User',
          role: 'MEMBER',
          orgId: testOrgId
        }
      });

      const context = {
        userId: otherUser.id,
        userRole: 'MEMBER',
        ipAddress: '127.0.0.1',
        userAgent: 'test-agent',
      };

      await expect(
        securityService.getSecureDocumentContent(testDocumentId, otherUser.id, context)
      ).rejects.toThrow('Access denied');
    });
  });

  describe('createApprovalWorkflow', () => {
    it('should create approval workflow', async () => {
      // Create approver user
      const approver = await prisma.user.create({
        data: {
          email: 'approver@test.com',
          passwordHash: 'hashed',
          name: 'Approver User',
          role: 'ADMIN',
          orgId: testOrgId
        }
      });

      const approvals = await securityService.createApprovalWorkflow(
        testDocumentId,
        [approver.id],
        testUserId,
        testOrgId
      );

      expect(approvals).toHaveLength(1);
      expect(approvals[0].documentId).toBe(testDocumentId);
      expect(approvals[0].approverId).toBe(approver.id);
      expect(approvals[0].status).toBe('PENDING');
    });

    it('should create multiple approvals', async () => {
      // Create multiple approver users
      const approver1 = await prisma.user.create({
        data: {
          email: 'approver1@test.com',
          passwordHash: 'hashed',
          name: 'Approver 1',
          role: 'ADMIN',
          orgId: testOrgId
        }
      });

      const approver2 = await prisma.user.create({
        data: {
          email: 'approver2@test.com',
          passwordHash: 'hashed',
          name: 'Approver 2',
          role: 'ADMIN',
          orgId: testOrgId
        }
      });

      const approvals = await securityService.createApprovalWorkflow(
        testDocumentId,
        [approver1.id, approver2.id],
        testUserId,
        testOrgId
      );

      expect(approvals).toHaveLength(2);
      expect(approvals.map(a => a.approverId)).toContain(approver1.id);
      expect(approvals.map(a => a.approverId)).toContain(approver2.id);
    });
  });

  describe('processApproval', () => {
    let approverId: string;

    beforeEach(async () => {
      // Create approver user
      const approver = await prisma.user.create({
        data: {
          email: 'approver@test.com',
          passwordHash: 'hashed',
          name: 'Approver User',
          role: 'ADMIN',
          orgId: testOrgId
        }
      });
      approverId = approver.id;

      // Create approval workflow
      await securityService.createApprovalWorkflow(
        testDocumentId,
        [approverId],
        testUserId,
        testOrgId
      );
    });

    it('should process approval successfully', async () => {
      const result = await securityService.processApproval(
        testDocumentId,
        approverId,
        'APPROVED',
        'Looks good to me',
        'digital-signature-hash',
        testOrgId
      );

      expect(result.status).toBe('APPROVED');
      expect(result.comments).toBe('Looks good to me');
      expect(result.signature).toBe('digital-signature-hash');
      expect(result.approvedAt).toBeTruthy();
    });

    it('should process rejection', async () => {
      const result = await securityService.processApproval(
        testDocumentId,
        approverId,
        'REJECTED',
        'Needs more work',
        undefined,
        testOrgId
      );

      expect(result.status).toBe('REJECTED');
      expect(result.comments).toBe('Needs more work');
      expect(result.signature).toBeNull();
    });

    it('should update document status when all approvals complete', async () => {
      await securityService.processApproval(
        testDocumentId,
        approverId,
        'APPROVED',
        'Approved',
        undefined,
        testOrgId
      );

      const document = await prisma.document.findUnique({
        where: { id: testDocumentId }
      });

      expect(document?.status).toBe('APPROVED');
    });

    it('should reset document to draft when rejected', async () => {
      await securityService.processApproval(
        testDocumentId,
        approverId,
        'REJECTED',
        'Rejected',
        undefined,
        testOrgId
      );

      const document = await prisma.document.findUnique({
        where: { id: testDocumentId }
      });

      expect(document?.status).toBe('DRAFT');
    });

    it('should throw error for non-existent approval', async () => {
      await expect(
        securityService.processApproval(
          testDocumentId,
          'non-existent-approver',
          'APPROVED',
          undefined,
          undefined,
          testOrgId
        )
      ).rejects.toThrow('Approval record not found');
    });

    it('should throw error for already processed approval', async () => {
      // Process approval first time
      await securityService.processApproval(
        testDocumentId,
        approverId,
        'APPROVED',
        'First approval',
        undefined,
        testOrgId
      );

      // Try to process again
      await expect(
        securityService.processApproval(
          testDocumentId,
          approverId,
          'REJECTED',
          'Second attempt',
          undefined,
          testOrgId
        )
      ).rejects.toThrow('Approval already processed');
    });
  });

  describe('getDocumentPermissions', () => {
    it('should return document permissions', async () => {
      // Grant some permissions
      await securityService.grantPermission(
        testDocumentId,
        { userId: testUserId, permission: 'READ' },
        testUserId,
        testOrgId
      );

      await securityService.grantPermission(
        testDocumentId,
        { role: 'ADMIN', permission: 'WRITE' },
        testUserId,
        testOrgId
      );

      const permissions = await securityService.getDocumentPermissions(testDocumentId, testOrgId);

      expect(permissions).toHaveLength(2);
      expect(permissions.some(p => p.userId === testUserId && p.permission === 'READ')).toBe(true);
      expect(permissions.some(p => p.role === 'ADMIN' && p.permission === 'WRITE')).toBe(true);
    });

    it('should return empty array for document with no permissions', async () => {
      const permissions = await securityService.getDocumentPermissions(testDocumentId, testOrgId);
      expect(permissions).toHaveLength(0);
    });
  });

  describe('getDocumentAccessLogs', () => {
    it('should return access logs with pagination', async () => {
      // Create some access logs by checking permissions
      const context = {
        userId: testUserId,
        userRole: 'MEMBER',
        ipAddress: '127.0.0.1',
        userAgent: 'test-agent',
      };

      // Generate some access logs
      await securityService.checkPermission(testDocumentId, testUserId, 'READ', context);
      await securityService.checkPermission(testDocumentId, testUserId, 'WRITE', context);

      const result = await securityService.getDocumentAccessLogs(testDocumentId, testOrgId, 10, 0);

      expect(result.logs.length).toBeGreaterThan(0);
      expect(result.total).toBeGreaterThan(0);
      expect(result.logs[0].documentId).toBe(testDocumentId);
      expect(result.logs[0].userId).toBe(testUserId);
    });

    it('should handle pagination correctly', async () => {
      const result = await securityService.getDocumentAccessLogs(testDocumentId, testOrgId, 5, 0);
      
      expect(result.logs.length).toBeLessThanOrEqual(5);
      expect(typeof result.hasMore).toBe('boolean');
    });
  });
});
