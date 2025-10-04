import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import request from 'supertest';
import express from 'express';
import { PrismaClient } from '@prisma/client';
import { createDocumentSecurityRoutes } from '../security-routes';
import jwt from 'jsonwebtoken';

const prisma = new PrismaClient({
  datasources: {
    db: {
      url: 'file:./test-security-routes.db'
    }
  }
});

const JWT_SECRET = 'test-secret';

describe('Document Security Routes', () => {
  let app: express.Application;
  let testOrgId: string;
  let testUserId: string;
  let adminUserId: string;
  let testDocumentId: string;
  let userToken: string;
  let adminToken: string;

  beforeEach(async () => {
    // Create test organization
    const org = await prisma.organization.create({
      data: {
        name: 'Test Security Routes Org'
      }
    });
    testOrgId = org.id;

    // Create test users
    const user = await prisma.user.create({
      data: {
        email: 'user@test.com',
        passwordHash: 'hashed',
        name: 'Test User',
        role: 'MEMBER',
        orgId: testOrgId
      }
    });
    testUserId = user.id;

    const admin = await prisma.user.create({
      data: {
        email: 'admin@test.com',
        passwordHash: 'hashed',
        name: 'Admin User',
        role: 'ADMIN',
        orgId: testOrgId
      }
    });
    adminUserId = admin.id;

    // Create test document
    const document = await prisma.document.create({
      data: {
        title: 'Test Security Routes Document',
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

    // Create JWT tokens
    userToken = jwt.sign(
      { id: testUserId, email: 'user@test.com', orgId: testOrgId, role: 'MEMBER' },
      JWT_SECRET
    );

    adminToken = jwt.sign(
      { id: adminUserId, email: 'admin@test.com', orgId: testOrgId, role: 'ADMIN' },
      JWT_SECRET
    );

    // Setup Express app
    app = express();
    app.use(express.json());

    // Mock auth middleware
    app.use((req: any, res, next) => {
      const token = req.headers.authorization?.replace('Bearer ', '');
      if (token) {
        try {
          const decoded = jwt.verify(token, JWT_SECRET) as any;
          req.user = decoded;
        } catch (error) {
          return res.status(401).json({ error: { code: 'INVALID_TOKEN' } });
        }
      }
      next();
    });

    app.use('/documents', createDocumentSecurityRoutes(prisma));
  });

  afterEach(async () => {
    await prisma.complianceTemplate.deleteMany();
    await prisma.documentAccessLog.deleteMany();
    await prisma.documentPermission.deleteMany();
    await prisma.documentApproval.deleteMany();
    await prisma.document.deleteMany();
    await prisma.user.deleteMany();
    await prisma.organization.deleteMany();
  });

  describe('PUT /:id/security', () => {
    it('should apply security configuration', async () => {
      const securityConfig = {
        securityLevel: 'CONFIDENTIAL',
        accessLevel: 'AUTHOR_ONLY',
        isEncrypted: true,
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

      const response = await request(app)
        .put(`/documents/${testDocumentId}/security`)
        .set('Authorization', `Bearer ${userToken}`)
        .send(securityConfig)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.document.securityLevel).toBe('CONFIDENTIAL');
      expect(response.body.document.accessLevel).toBe('AUTHOR_ONLY');
      expect(response.body.document.isEncrypted).toBe(true);
      expect(response.body.document.approvalRequired).toBe(true);
    });

    it('should return 400 for invalid security configuration', async () => {
      const invalidConfig = {
        securityLevel: 'INVALID_LEVEL',
        accessLevel: 'ORGANIZATION',
        isEncrypted: 'not-boolean',
      };

      const response = await request(app)
        .put(`/documents/${testDocumentId}/security`)
        .set('Authorization', `Bearer ${userToken}`)
        .send(invalidConfig)
        .expect(400);

      expect(response.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('should return 401 for unauthenticated request', async () => {
      const securityConfig = {
        securityLevel: 'INTERNAL',
        accessLevel: 'ORGANIZATION',
        isEncrypted: false,
        approvalRequired: false,
      };

      await request(app)
        .put(`/documents/${testDocumentId}/security`)
        .send(securityConfig)
        .expect(401);
    });
  });

  describe('POST /:id/permissions', () => {
    it('should grant permission to user', async () => {
      const permission = {
        userId: adminUserId,
        permission: 'READ',
      };

      const response = await request(app)
        .post(`/documents/${testDocumentId}/permissions`)
        .set('Authorization', `Bearer ${userToken}`)
        .send(permission)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.permission.userId).toBe(adminUserId);
      expect(response.body.permission.permission).toBe('READ');
    });

    it('should grant permission to role', async () => {
      const permission = {
        role: 'ADMIN',
        permission: 'WRITE',
      };

      const response = await request(app)
        .post(`/documents/${testDocumentId}/permissions`)
        .set('Authorization', `Bearer ${userToken}`)
        .send(permission)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.permission.role).toBe('ADMIN');
      expect(response.body.permission.permission).toBe('WRITE');
    });

    it('should grant permission with expiration', async () => {
      const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
      const permission = {
        userId: adminUserId,
        permission: 'READ',
        expiresAt,
      };

      const response = await request(app)
        .post(`/documents/${testDocumentId}/permissions`)
        .set('Authorization', `Bearer ${userToken}`)
        .send(permission)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(new Date(response.body.permission.expiresAt).toISOString()).toBe(expiresAt);
    });

    it('should return 400 for invalid permission data', async () => {
      const invalidPermission = {
        permission: 'INVALID_PERMISSION',
      };

      const response = await request(app)
        .post(`/documents/${testDocumentId}/permissions`)
        .set('Authorization', `Bearer ${userToken}`)
        .send(invalidPermission)
        .expect(400);

      expect(response.body.error.code).toBe('VALIDATION_ERROR');
    });
  });

  describe('DELETE /:id/permissions', () => {
    beforeEach(async () => {
      // Grant a permission to revoke
      await prisma.documentPermission.create({
        data: {
          documentId: testDocumentId,
          userId: adminUserId,
          permission: 'READ',
          grantedBy: testUserId,
        }
      });
    });

    it('should revoke permission from user', async () => {
      const response = await request(app)
        .delete(`/documents/${testDocumentId}/permissions`)
        .set('Authorization', `Bearer ${userToken}`)
        .query({
          userId: adminUserId,
          permission: 'READ',
        })
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.result.revokedCount).toBe(1);
    });

    it('should return 400 for missing permission parameter', async () => {
      const response = await request(app)
        .delete(`/documents/${testDocumentId}/permissions`)
        .set('Authorization', `Bearer ${userToken}`)
        .query({
          userId: adminUserId,
        })
        .expect(400);

      expect(response.body.error.code).toBe('MISSING_PERMISSION');
    });
  });

  describe('GET /:id/permissions', () => {
    beforeEach(async () => {
      // Create some permissions
      await prisma.documentPermission.createMany({
        data: [
          {
            documentId: testDocumentId,
            userId: adminUserId,
            permission: 'READ',
            grantedBy: testUserId,
          },
          {
            documentId: testDocumentId,
            role: 'ADMIN',
            permission: 'WRITE',
            grantedBy: testUserId,
          }
        ]
      });
    });

    it('should return document permissions', async () => {
      const response = await request(app)
        .get(`/documents/${testDocumentId}/permissions`)
        .set('Authorization', `Bearer ${userToken}`)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.permissions).toHaveLength(2);
      expect(response.body.total).toBe(2);
    });
  });

  describe('GET /:id/access-logs', () => {
    beforeEach(async () => {
      // Create some access logs
      await prisma.documentAccessLog.createMany({
        data: [
          {
            documentId: testDocumentId,
            userId: testUserId,
            action: 'VIEW',
            ipAddress: '127.0.0.1',
            userAgent: 'test-agent',
          },
          {
            documentId: testDocumentId,
            userId: adminUserId,
            action: 'EDIT',
            ipAddress: '127.0.0.1',
            userAgent: 'test-agent',
          }
        ]
      });
    });

    it('should return document access logs', async () => {
      const response = await request(app)
        .get(`/documents/${testDocumentId}/access-logs`)
        .set('Authorization', `Bearer ${userToken}`)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.logs.length).toBeGreaterThan(0);
      expect(response.body.total).toBeGreaterThan(0);
    });

    it('should support pagination', async () => {
      const response = await request(app)
        .get(`/documents/${testDocumentId}/access-logs`)
        .set('Authorization', `Bearer ${userToken}`)
        .query({ limit: 1, offset: 0 })
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.logs.length).toBeLessThanOrEqual(1);
    });
  });

  describe('POST /:id/approvals', () => {
    it('should create approval workflow', async () => {
      const approvalData = {
        approverIds: [adminUserId],
      };

      const response = await request(app)
        .post(`/documents/${testDocumentId}/approvals`)
        .set('Authorization', `Bearer ${userToken}`)
        .send(approvalData)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.approvals).toHaveLength(1);
      expect(response.body.approvals[0].approverId).toBe(adminUserId);
      expect(response.body.approvals[0].status).toBe('PENDING');
    });

    it('should return 400 for empty approver list', async () => {
      const approvalData = {
        approverIds: [],
      };

      const response = await request(app)
        .post(`/documents/${testDocumentId}/approvals`)
        .set('Authorization', `Bearer ${userToken}`)
        .send(approvalData)
        .expect(400);

      expect(response.body.error.code).toBe('INVALID_APPROVERS');
    });
  });

  describe('PUT /:id/approvals/:approverId', () => {
    beforeEach(async () => {
      // Create approval workflow
      await prisma.documentApproval.create({
        data: {
          documentId: testDocumentId,
          approverId: adminUserId,
          status: 'PENDING',
        }
      });
    });

    it('should process approval', async () => {
      const approvalData = {
        status: 'APPROVED',
        comments: 'Looks good to me',
        signature: 'digital-signature-hash',
      };

      const response = await request(app)
        .put(`/documents/${testDocumentId}/approvals/${adminUserId}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send(approvalData)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.approval.status).toBe('APPROVED');
      expect(response.body.approval.comments).toBe('Looks good to me');
      expect(response.body.approval.signature).toBe('digital-signature-hash');
    });

    it('should process rejection', async () => {
      const approvalData = {
        status: 'REJECTED',
        comments: 'Needs more work',
      };

      const response = await request(app)
        .put(`/documents/${testDocumentId}/approvals/${adminUserId}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send(approvalData)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.approval.status).toBe('REJECTED');
      expect(response.body.approval.comments).toBe('Needs more work');
    });

    it('should return 400 for invalid approval data', async () => {
      const invalidData = {
        status: 'INVALID_STATUS',
      };

      const response = await request(app)
        .put(`/documents/${testDocumentId}/approvals/${adminUserId}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send(invalidData)
        .expect(400);

      expect(response.body.error.code).toBe('VALIDATION_ERROR');
    });
  });

  describe('GET /:id/secure-content', () => {
    it('should return secure document content', async () => {
      const response = await request(app)
        .get(`/documents/${testDocumentId}/secure-content`)
        .set('Authorization', `Bearer ${userToken}`)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.document.id).toBe(testDocumentId);
      expect(response.body.document.content).toBeDefined();
    });

    it('should return 403 for unauthorized access', async () => {
      // Set document to AUTHOR_ONLY
      await prisma.document.update({
        where: { id: testDocumentId },
        data: { accessLevel: 'AUTHOR_ONLY' }
      });

      await request(app)
        .get(`/documents/${testDocumentId}/secure-content`)
        .set('Authorization', `Bearer ${adminToken}`) // Admin is not the author
        .expect(403);
    });
  });

  describe('Compliance Routes', () => {
    describe('POST /compliance/templates', () => {
      it('should create compliance template', async () => {
        const templateData = {
          name: 'Test SOX Template',
          type: 'SOX',
          requirements: [
            {
              id: 'sox-001',
              name: 'Document Approval',
              description: 'All financial documents must be approved',
              mandatory: true,
              category: 'approval'
            }
          ],
          retentionPolicy: {
            retentionPeriodDays: 2555,
            autoArchive: true,
            autoDelete: false,
            archiveAfterDays: 1825,
          }
        };

        const response = await request(app)
          .post('/documents/compliance/templates')
          .set('Authorization', `Bearer ${adminToken}`)
          .send(templateData)
          .expect(200);

        expect(response.body.success).toBe(true);
        expect(response.body.template.name).toBe('Test SOX Template');
        expect(response.body.template.type).toBe('SOX');
      });

      it('should return 400 for invalid template data', async () => {
        const invalidData = {
          name: '',
          type: 'INVALID',
        };

        const response = await request(app)
          .post('/documents/compliance/templates')
          .set('Authorization', `Bearer ${adminToken}`)
          .send(invalidData)
          .expect(400);

        expect(response.body.error.code).toBe('VALIDATION_ERROR');
      });
    });

    describe('GET /compliance/templates', () => {
      beforeEach(async () => {
        // Create test templates
        await prisma.complianceTemplate.createMany({
          data: [
            {
              name: 'SOX Template',
              type: 'SOX',
              requirements: JSON.stringify([]),
              retention: JSON.stringify({ retentionPeriodDays: 2555, autoArchive: true, autoDelete: false }),
              orgId: testOrgId,
              isActive: true,
            },
            {
              name: 'GDPR Template',
              type: 'GDPR',
              requirements: JSON.stringify([]),
              retention: JSON.stringify({ retentionPeriodDays: 1095, autoArchive: true, autoDelete: true }),
              orgId: testOrgId,
              isActive: true,
            }
          ]
        });
      });

      it('should return all compliance templates', async () => {
        const response = await request(app)
          .get('/documents/compliance/templates')
          .set('Authorization', `Bearer ${userToken}`)
          .expect(200);

        expect(response.body.success).toBe(true);
        expect(response.body.templates).toHaveLength(2);
        expect(response.body.total).toBe(2);
      });

      it('should filter templates by type', async () => {
        const response = await request(app)
          .get('/documents/compliance/templates')
          .set('Authorization', `Bearer ${userToken}`)
          .query({ type: 'SOX' })
          .expect(200);

        expect(response.body.success).toBe(true);
        expect(response.body.templates).toHaveLength(1);
        expect(response.body.templates[0].type).toBe('SOX');
      });
    });

    describe('POST /:id/compliance/:templateId', () => {
      let templateId: string;

      beforeEach(async () => {
        const template = await prisma.complianceTemplate.create({
          data: {
            name: 'Test Template',
            type: 'SOX',
            requirements: JSON.stringify([
              {
                id: 'sox-001',
                name: 'Approval Required',
                description: 'Document must be approved',
                mandatory: true,
                category: 'approval'
              }
            ]),
            retention: JSON.stringify({
              retentionPeriodDays: 2555,
              autoArchive: true,
              autoDelete: false,
            }),
            orgId: testOrgId,
            isActive: true,
          }
        });
        templateId = template.id;
      });

      it('should apply compliance template to document', async () => {
        const response = await request(app)
          .post(`/documents/${testDocumentId}/compliance/${templateId}`)
          .set('Authorization', `Bearer ${userToken}`)
          .expect(200);

        expect(response.body.success).toBe(true);
        expect(response.body.result.appliedTemplate).toBe('Test Template');
      });
    });

    describe('GET /:id/compliance', () => {
      it('should check document compliance', async () => {
        const response = await request(app)
          .get(`/documents/${testDocumentId}/compliance`)
          .set('Authorization', `Bearer ${userToken}`)
          .expect(200);

        expect(response.body.success).toBe(true);
        expect(response.body.compliance.documentId).toBe(testDocumentId);
        expect(typeof response.body.compliance.isCompliant).toBe('boolean');
        expect(Array.isArray(response.body.compliance.violations)).toBe(true);
        expect(typeof response.body.compliance.complianceScore).toBe('number');
      });
    });

    describe('GET /compliance/report', () => {
      it('should generate compliance report', async () => {
        const response = await request(app)
          .get('/documents/compliance/report')
          .set('Authorization', `Bearer ${userToken}`)
          .expect(200);

        expect(response.body.success).toBe(true);
        expect(response.body.report.organizationId).toBe(testOrgId);
        expect(typeof response.body.report.totalDocuments).toBe('number');
        expect(typeof response.body.report.compliantDocuments).toBe('number');
        expect(typeof response.body.report.compliancePercentage).toBe('number');
        expect(Array.isArray(response.body.report.violations)).toBe(true);
        expect(response.body.report.retentionStatus).toBeDefined();
      });
    });

    describe('POST /compliance/retention/execute', () => {
      it('should simulate retention actions in dry run mode', async () => {
        const response = await request(app)
          .post('/documents/compliance/retention/execute')
          .set('Authorization', `Bearer ${adminToken}`)
          .send({ dryRun: true })
          .expect(200);

        expect(response.body.success).toBe(true);
        expect(response.body.result.dryRun).toBe(true);
        expect(typeof response.body.result.totalActions).toBe('number');
        expect(Array.isArray(response.body.result.actions)).toBe(true);
      });

      it('should require admin privileges', async () => {
        const response = await request(app)
          .post('/documents/compliance/retention/execute')
          .set('Authorization', `Bearer ${userToken}`)
          .send({ dryRun: true })
          .expect(403);

        expect(response.body.error.code).toBe('ADMIN_REQUIRED');
      });
    });

    describe('POST /compliance/templates/defaults', () => {
      it('should create default compliance templates', async () => {
        const response = await request(app)
          .post('/documents/compliance/templates/defaults')
          .set('Authorization', `Bearer ${adminToken}`)
          .expect(200);

        expect(response.body.success).toBe(true);
        expect(response.body.templates.length).toBeGreaterThan(0);
        expect(response.body.created).toBeGreaterThan(0);
      });

      it('should require admin privileges', async () => {
        const response = await request(app)
          .post('/documents/compliance/templates/defaults')
          .set('Authorization', `Bearer ${userToken}`)
          .expect(403);

        expect(response.body.error.code).toBe('ADMIN_REQUIRED');
      });
    });
  });
});
