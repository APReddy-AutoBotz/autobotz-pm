import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import type { Request, Response, NextFunction } from 'express';
import { PrismaClient } from '@prisma/client';
import { DocumentSecurityMiddleware, SecurityRequest } from '../security-middleware';

const prisma = new PrismaClient({
  datasources: {
    db: {
      url: 'file:./test-security-middleware.db'
    }
  }
});

describe('DocumentSecurityMiddleware', () => {
  let middleware: DocumentSecurityMiddleware;
  let testOrgId: string;
  let testUserId: string;
  let testDocumentId: string;
  let mockReq: Partial<SecurityRequest>;
  let mockRes: Partial<Response>;
  let mockNext: NextFunction;

  beforeEach(async () => {
    middleware = new DocumentSecurityMiddleware(prisma);

    // Create test organization
    const org = await prisma.organization.create({
      data: {
        name: 'Test Security Middleware Org'
      }
    });
    testOrgId = org.id;

    // Create test user
    const user = await prisma.user.create({
      data: {
        email: 'middleware@test.com',
        passwordHash: 'hashed',
        name: 'Middleware User',
        role: 'MEMBER',
        orgId: testOrgId
      }
    });
    testUserId = user.id;

    // Create test document
    const document = await prisma.document.create({
      data: {
        title: 'Test Middleware Document',
        type: 'BRD',
        content: JSON.stringify({ sections: [], metadata: {} }),
        status: 'DRAFT',
        authorId: testUserId,
        orgId: testOrgId,
        securityLevel: 'INTERNAL',
        accessLevel: 'ORGANIZATION',
      }
    });
    testDocumentId = document.id;

    // Setup mock request and response
    mockReq = {
      params: { id: testDocumentId },
      user: {
        id: testUserId,
        role: 'MEMBER',
        orgId: testOrgId
      },
      ip: '127.0.0.1',
      method: 'GET',
      path: '/documents/' + testDocumentId,
      get: vi.fn().mockReturnValue('test-user-agent'),
      connection: { remoteAddress: '127.0.0.1' } as any,
    };

    mockRes = {
      status: vi.fn().mockReturnThis(),
      json: vi.fn().mockReturnThis(),
      setHeader: vi.fn().mockReturnThis(),
    };

    mockNext = vi.fn();
  });

  afterEach(async () => {
    await prisma.documentAccessLog.deleteMany();
    await prisma.documentPermission.deleteMany();
    await prisma.documentApproval.deleteMany();
    await prisma.document.deleteMany();
    await prisma.user.deleteMany();
    await prisma.organization.deleteMany();
    vi.clearAllMocks();
  });

  describe('checkDocumentAccess', () => {
    it('should allow access for document author', async () => {
      const checkAccess = middleware.checkDocumentAccess('READ');
      
      await checkAccess(mockReq as SecurityRequest, mockRes as Response, mockNext);

      expect(mockNext).toHaveBeenCalled();
      expect(mockRes.status).not.toHaveBeenCalled();
      expect(mockReq.document).toBeDefined();
      expect(mockReq.securityContext?.hasAccess).toBe(true);
    });

    it('should allow access for admin user', async () => {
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

      mockReq.user = {
        id: adminUser.id,
        role: 'ADMIN',
        orgId: testOrgId
      };

      const checkAccess = middleware.checkDocumentAccess('WRITE');
      
      await checkAccess(mockReq as SecurityRequest, mockRes as Response, mockNext);

      expect(mockNext).toHaveBeenCalled();
      expect(mockRes.status).not.toHaveBeenCalled();
    });

    it('should deny access for unauthorized user', async () => {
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

      // Set document to AUTHOR_ONLY
      await prisma.document.update({
        where: { id: testDocumentId },
        data: { accessLevel: 'AUTHOR_ONLY' }
      });

      mockReq.user = {
        id: otherUser.id,
        role: 'MEMBER',
        orgId: testOrgId
      };

      const checkAccess = middleware.checkDocumentAccess('READ');
      
      await checkAccess(mockReq as SecurityRequest, mockRes as Response, mockNext);

      expect(mockNext).not.toHaveBeenCalled();
      expect(mockRes.status).toHaveBeenCalledWith(403);
      expect(mockRes.json).toHaveBeenCalledWith(
        expect.objectContaining({
          error: expect.objectContaining({
            code: 'ACCESS_DENIED'
          })
        })
      );
    });

    it('should return 401 for unauthenticated request', async () => {
      mockReq.user = undefined;

      const checkAccess = middleware.checkDocumentAccess('READ');
      
      await checkAccess(mockReq as SecurityRequest, mockRes as Response, mockNext);

      expect(mockNext).not.toHaveBeenCalled();
      expect(mockRes.status).toHaveBeenCalledWith(401);
      expect(mockRes.json).toHaveBeenCalledWith(
        expect.objectContaining({
          error: expect.objectContaining({
            code: 'UNAUTHORIZED'
          })
        })
      );
    });

    it('should return 400 for missing document ID', async () => {
      mockReq.params = {};

      const checkAccess = middleware.checkDocumentAccess('READ');
      
      await checkAccess(mockReq as SecurityRequest, mockRes as Response, mockNext);

      expect(mockNext).not.toHaveBeenCalled();
      expect(mockRes.status).toHaveBeenCalledWith(400);
      expect(mockRes.json).toHaveBeenCalledWith(
        expect.objectContaining({
          error: expect.objectContaining({
            code: 'MISSING_DOCUMENT_ID'
          })
        })
      );
    });

    it('should return 404 for non-existent document', async () => {
      mockReq.params = { id: 'non-existent' };

      const checkAccess = middleware.checkDocumentAccess('READ');
      
      await checkAccess(mockReq as SecurityRequest, mockRes as Response, mockNext);

      expect(mockNext).not.toHaveBeenCalled();
      expect(mockRes.status).toHaveBeenCalledWith(404);
      expect(mockRes.json).toHaveBeenCalledWith(
        expect.objectContaining({
          error: expect.objectContaining({
            code: 'DOCUMENT_NOT_FOUND'
          })
        })
      );
    });
  });

  describe('enforceSecurityLevel', () => {
    beforeEach(() => {
      mockReq.document = {
        id: testDocumentId,
        securityLevel: 'CONFIDENTIAL',
        authorId: testUserId,
      };
    });

    it('should allow access when security level is sufficient', async () => {
      const enforceLevel = middleware.enforceSecurityLevel('INTERNAL');
      
      enforceLevel(mockReq as SecurityRequest, mockRes as Response, mockNext);

      expect(mockNext).toHaveBeenCalled();
      expect(mockRes.status).not.toHaveBeenCalled();
    });

    it('should deny access when security level is insufficient', async () => {
      mockReq.document.securityLevel = 'INTERNAL';

      const enforceLevel = middleware.enforceSecurityLevel('CONFIDENTIAL');
      
      enforceLevel(mockReq as SecurityRequest, mockRes as Response, mockNext);

      expect(mockNext).not.toHaveBeenCalled();
      expect(mockRes.status).toHaveBeenCalledWith(403);
      expect(mockRes.json).toHaveBeenCalledWith(
        expect.objectContaining({
          error: expect.objectContaining({
            code: 'SECURITY_LEVEL_INSUFFICIENT'
          })
        })
      );
    });

    it('should enforce RESTRICTED document access', async () => {
      mockReq.document.securityLevel = 'RESTRICTED';
      
      // Create another user who is not the author
      const otherUser = await prisma.user.create({
        data: {
          email: 'other@test.com',
          passwordHash: 'hashed',
          name: 'Other User',
          role: 'MEMBER',
          orgId: testOrgId
        }
      });

      mockReq.user = {
        id: otherUser.id,
        role: 'MEMBER',
        orgId: testOrgId
      };

      const enforceLevel = middleware.enforceSecurityLevel('RESTRICTED');
      
      enforceLevel(mockReq as SecurityRequest, mockRes as Response, mockNext);

      expect(mockNext).not.toHaveBeenCalled();
      expect(mockRes.status).toHaveBeenCalledWith(403);
      expect(mockRes.json).toHaveBeenCalledWith(
        expect.objectContaining({
          error: expect.objectContaining({
            code: 'RESTRICTED_ACCESS_DENIED'
          })
        })
      );
    });

    it('should allow RESTRICTED access for admin', async () => {
      mockReq.document.securityLevel = 'RESTRICTED';
      mockReq.user!.role = 'ADMIN';

      const enforceLevel = middleware.enforceSecurityLevel('RESTRICTED');
      
      enforceLevel(mockReq as SecurityRequest, mockRes as Response, mockNext);

      expect(mockNext).toHaveBeenCalled();
      expect(mockRes.status).not.toHaveBeenCalled();
    });
  });

  describe('checkApprovalRequirement', () => {
    beforeEach(() => {
      mockReq.document = {
        id: testDocumentId,
        authorId: testUserId,
        approvalRequired: true,
        status: 'PUBLISHED',
      };
    });

    it('should skip approval check for GET requests', async () => {
      mockReq.method = 'GET';

      const checkApproval = middleware.checkApprovalRequirement();
      
      await checkApproval(mockReq as SecurityRequest, mockRes as Response, mockNext);

      expect(mockNext).toHaveBeenCalled();
      expect(mockRes.status).not.toHaveBeenCalled();
    });

    it('should skip approval check for document author', async () => {
      mockReq.method = 'PUT';

      const checkApproval = middleware.checkApprovalRequirement();
      
      await checkApproval(mockReq as SecurityRequest, mockRes as Response, mockNext);

      expect(mockNext).toHaveBeenCalled();
      expect(mockRes.status).not.toHaveBeenCalled();
    });

    it('should skip approval check for admin', async () => {
      mockReq.method = 'PUT';
      mockReq.user!.role = 'ADMIN';

      const checkApproval = middleware.checkApprovalRequirement();
      
      await checkApproval(mockReq as SecurityRequest, mockRes as Response, mockNext);

      expect(mockNext).toHaveBeenCalled();
      expect(mockRes.status).not.toHaveBeenCalled();
    });

    it('should require approval for published document without approvals', async () => {
      mockReq.method = 'PUT';
      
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

      mockReq.user = {
        id: otherUser.id,
        role: 'MEMBER',
        orgId: testOrgId
      };

      const checkApproval = middleware.checkApprovalRequirement();
      
      await checkApproval(mockReq as SecurityRequest, mockRes as Response, mockNext);

      expect(mockNext).not.toHaveBeenCalled();
      expect(mockRes.status).toHaveBeenCalledWith(403);
      expect(mockRes.json).toHaveBeenCalledWith(
        expect.objectContaining({
          error: expect.objectContaining({
            code: 'APPROVAL_REQUIRED'
          })
        })
      );
    });

    it('should allow modification when document has approvals', async () => {
      mockReq.method = 'PUT';
      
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

      mockReq.user = {
        id: otherUser.id,
        role: 'MEMBER',
        orgId: testOrgId
      };

      // Create approval
      await prisma.documentApproval.create({
        data: {
          documentId: testDocumentId,
          approverId: testUserId,
          status: 'APPROVED',
          approvedAt: new Date(),
        }
      });

      const checkApproval = middleware.checkApprovalRequirement();
      
      await checkApproval(mockReq as SecurityRequest, mockRes as Response, mockNext);

      expect(mockNext).toHaveBeenCalled();
      expect(mockRes.status).not.toHaveBeenCalled();
    });
  });

  describe('logDocumentAccess', () => {
    beforeEach(() => {
      mockReq.document = {
        id: testDocumentId,
        securityLevel: 'INTERNAL',
        isEncrypted: false,
      };
    });

    it('should log document access', async () => {
      const logAccess = middleware.logDocumentAccess();
      
      await logAccess(mockReq as SecurityRequest, mockRes as Response, mockNext);

      expect(mockNext).toHaveBeenCalled();

      // Wait for async logging to complete
      await new Promise(resolve => setTimeout(resolve, 100));

      const logs = await prisma.documentAccessLog.findMany({
        where: { documentId: testDocumentId }
      });

      expect(logs.length).toBeGreaterThan(0);
      expect(logs[0].userId).toBe(testUserId);
      expect(logs[0].action).toBe('VIEW');
      expect(logs[0].ipAddress).toBe('127.0.0.1');
    });

    it('should determine correct action from request', async () => {
      mockReq.method = 'POST';
      mockReq.path = '/documents/' + testDocumentId + '/approve';

      const logAccess = middleware.logDocumentAccess();
      
      await logAccess(mockReq as SecurityRequest, mockRes as Response, mockNext);

      expect(mockNext).toHaveBeenCalled();

      // Wait for async logging to complete
      await new Promise(resolve => setTimeout(resolve, 100));

      const logs = await prisma.documentAccessLog.findMany({
        where: { documentId: testDocumentId }
      });

      expect(logs[0].action).toBe('APPROVE');
    });
  });

  describe('addSecurityHeaders', () => {
    beforeEach(() => {
      mockReq.document = {
        id: testDocumentId,
        securityLevel: 'CONFIDENTIAL',
        watermark: 'CONFIDENTIAL - TEST',
      };
    });

    it('should add security headers for confidential documents', () => {
      const addHeaders = middleware.addSecurityHeaders();
      
      addHeaders(mockReq as SecurityRequest, mockRes as Response, mockNext);

      expect(mockNext).toHaveBeenCalled();
      expect(mockRes.setHeader).toHaveBeenCalledWith('Cache-Control', 'no-store, no-cache, must-revalidate, private');
      expect(mockRes.setHeader).toHaveBeenCalledWith('Pragma', 'no-cache');
      expect(mockRes.setHeader).toHaveBeenCalledWith('X-Content-Type-Options', 'nosniff');
      expect(mockRes.setHeader).toHaveBeenCalledWith('X-Frame-Options', 'DENY');
      expect(mockRes.setHeader).toHaveBeenCalledWith('X-XSS-Protection', '1; mode=block');
      expect(mockRes.setHeader).toHaveBeenCalledWith('X-Document-Watermark', 'CONFIDENTIAL - TEST');
    });

    it('should add appropriate headers for internal documents', () => {
      mockReq.document.securityLevel = 'INTERNAL';
      mockReq.document.watermark = undefined;

      const addHeaders = middleware.addSecurityHeaders();
      
      addHeaders(mockReq as SecurityRequest, mockRes as Response, mockNext);

      expect(mockNext).toHaveBeenCalled();
      expect(mockRes.setHeader).toHaveBeenCalledWith('Cache-Control', 'private, max-age=300');
      expect(mockRes.setHeader).toHaveBeenCalledWith('X-Content-Type-Options', 'nosniff');
    });

    it('should add public headers for public documents', () => {
      mockReq.document.securityLevel = 'PUBLIC';
      mockReq.document.watermark = undefined;

      const addHeaders = middleware.addSecurityHeaders();
      
      addHeaders(mockReq as SecurityRequest, mockRes as Response, mockNext);

      expect(mockNext).toHaveBeenCalled();
      expect(mockRes.setHeader).toHaveBeenCalledWith('Cache-Control', 'public, max-age=3600');
    });
  });

  describe('validateCompliance', () => {
    beforeEach(() => {
      mockReq.document = {
        id: testDocumentId,
        authorId: testUserId,
        complianceFlags: JSON.stringify({ gdpr: true, hipaa: true }),
      };
    });

    it('should skip compliance check for GET requests', async () => {
      mockReq.method = 'GET';

      const validateCompliance = middleware.validateCompliance();
      
      await validateCompliance(mockReq as SecurityRequest, mockRes as Response, mockNext);

      expect(mockNext).toHaveBeenCalled();
      expect(mockRes.status).not.toHaveBeenCalled();
    });

    it('should require GDPR permission for data modification', async () => {
      mockReq.method = 'PUT';
      
      // Create another user without explicit permission
      const otherUser = await prisma.user.create({
        data: {
          email: 'other@test.com',
          passwordHash: 'hashed',
          name: 'Other User',
          role: 'MEMBER',
          orgId: testOrgId
        }
      });

      mockReq.user = {
        id: otherUser.id,
        role: 'MEMBER',
        orgId: testOrgId
      };

      const validateCompliance = middleware.validateCompliance();
      
      await validateCompliance(mockReq as SecurityRequest, mockRes as Response, mockNext);

      expect(mockNext).not.toHaveBeenCalled();
      expect(mockRes.status).toHaveBeenCalledWith(403);
      expect(mockRes.json).toHaveBeenCalledWith(
        expect.objectContaining({
          error: expect.objectContaining({
            code: 'GDPR_COMPLIANCE_VIOLATION'
          })
        })
      );
    });

    it('should require access reason for HIPAA documents', async () => {
      mockReq.method = 'PUT';
      mockReq.headers = {}; // No access reason header

      const validateCompliance = middleware.validateCompliance();
      
      await validateCompliance(mockReq as SecurityRequest, mockRes as Response, mockNext);

      expect(mockNext).not.toHaveBeenCalled();
      expect(mockRes.status).toHaveBeenCalledWith(400);
      expect(mockRes.json).toHaveBeenCalledWith(
        expect.objectContaining({
          error: expect.objectContaining({
            code: 'HIPAA_ACCESS_REASON_REQUIRED'
          })
        })
      );
    });

    it('should allow HIPAA access with reason header', async () => {
      mockReq.method = 'PUT';
      mockReq.headers = { 'x-access-reason': 'Medical review required' };

      const validateCompliance = middleware.validateCompliance();
      
      await validateCompliance(mockReq as SecurityRequest, mockRes as Response, mockNext);

      expect(mockNext).toHaveBeenCalled();
      expect(mockRes.status).not.toHaveBeenCalled();
    });

    it('should allow document author to modify GDPR documents', async () => {
      mockReq.method = 'PUT';

      const validateCompliance = middleware.validateCompliance();
      
      await validateCompliance(mockReq as SecurityRequest, mockRes as Response, mockNext);

      expect(mockNext).toHaveBeenCalled();
      expect(mockRes.status).not.toHaveBeenCalled();
    });

    it('should allow admin to modify GDPR documents', async () => {
      mockReq.method = 'PUT';
      mockReq.user!.role = 'ADMIN';

      const validateCompliance = middleware.validateCompliance();
      
      await validateCompliance(mockReq as SecurityRequest, mockRes as Response, mockNext);

      expect(mockNext).toHaveBeenCalled();
      expect(mockRes.status).not.toHaveBeenCalled();
    });
  });
});
