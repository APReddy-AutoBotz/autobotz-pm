import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import request from 'supertest';
import { PrismaClient } from '@prisma/client';
import { SCIMService } from '../scim/service';
import { RBACService } from '../rbac/service';
import { AuditService } from '../../audit/service';
import { createSCIMRoutes } from '../scim/routes';
import { requireSCIMAuth, validateSCIMContentType } from '../scim/middleware';
import { SCIM_SCHEMAS } from '../scim/types';
import express from 'express';

describe('SCIM Integration Tests', () => {
  let app: express.Application;
  let prisma: PrismaClient;
  let scimService: SCIMService;
  let rbacService: RBACService;
  let auditService: AuditService;
  let testOrgId: string;
  let scimToken: string;

  beforeEach(async () => {
    prisma = new PrismaClient();
    auditService = new AuditService(prisma);
    rbacService = new RBACService(prisma, auditService);
    scimService = new SCIMService(prisma, rbacService, auditService);

    app = express();
    app.use(express.json());
    app.use(validateSCIMContentType);
    app.use(requireSCIMAuth(prisma));
    app.use('/scim/v2', createSCIMRoutes(scimService));

    // Create test organization with SCIM enabled
    scimToken = 'scim_test_token_123';
    const org = await prisma.organization.create({
      data: {
        name: 'Test SCIM Org',
        slug: 'test-scim-org',
        scimConfig: {
          enabled: true,
          bearerToken: scimToken,
          baseUrl: 'https://scim.example.com',
          userMapping: {
            userName: 'userName',
            email: 'emails[0].value',
            givenName: 'name.givenName',
            familyName: 'name.familyName'
          }
        }
      }
    });
    testOrgId = org.id;

    // Initialize system roles
    await rbacService.initializeSystemRoles(testOrgId);
  });

  afterEach(async () => {
    await prisma.organization.deleteMany();
    await prisma.user.deleteMany();
    await prisma.role.deleteMany();
    await prisma.$disconnect();
  });

  describe('SCIM Authentication', () => {
    it('should require Bearer token authentication', async () => {
      const response = await request(app)
        .get('/scim/v2/Users');

      expect(response.status).toBe(401);
      expect(response.body.schemas).toContain(SCIM_SCHEMAS.ERROR);
      expect(response.body.detail).toBe('Authentication required');
    });

    it('should reject invalid Bearer token', async () => {
      const response = await request(app)
        .get('/scim/v2/Users')
        .set('Authorization', 'Bearer invalid_token');

      expect(response.status).toBe(401);
      expect(response.body.detail).toBe('Invalid authentication token');
    });

    it('should accept valid Bearer token', async () => {
      const response = await request(app)
        .get('/scim/v2/Users')
        .set('Authorization', `Bearer ${scimToken}`);

      expect(response.status).toBe(200);
      expect(response.body.schemas).toContain(SCIM_SCHEMAS.LIST_RESPONSE);
    });
  });

  describe('Service Provider Configuration', () => {
    it('should return service provider configuration', async () => {
      const response = await request(app)
        .get('/scim/v2/ServiceProviderConfig')
        .set('Authorization', `Bearer ${scimToken}`);

      expect(response.status).toBe(200);
      expect(response.body.schemas).toContain('urn:ietf:params:scim:schemas:core:2.0:ServiceProviderConfig');
      expect(response.body.patch.supported).toBe(true);
      expect(response.body.filter.supported).toBe(true);
    });

    it('should return resource types', async () => {
      const response = await request(app)
        .get('/scim/v2/ResourceTypes')
        .set('Authorization', `Bearer ${scimToken}`);

      expect(response.status).toBe(200);
      expect(response.body.Resources).toHaveLength(2);
      expect(response.body.Resources[0].name).toBe('User');
      expect(response.body.Resources[1].name).toBe('Group');
    });

    it('should return schemas', async () => {
      const response = await request(app)
        .get('/scim/v2/Schemas')
        .set('Authorization', `Bearer ${scimToken}`);

      expect(response.status).toBe(200);
      expect(response.body.Resources).toHaveLength(2);
      expect(response.body.Resources[0].id).toBe(SCIM_SCHEMAS.USER);
      expect(response.body.Resources[1].id).toBe(SCIM_SCHEMAS.GROUP);
    });
  });

  describe('User Management', () => {
    it('should create a new user', async () => {
      const newUser = {
        schemas: [SCIM_SCHEMAS.USER],
        userName: 'testuser@example.com',
        name: {
          givenName: 'Test',
          familyName: 'User',
          formatted: 'Test User'
        },
        emails: [{
          value: 'testuser@example.com',
          type: 'work',
          primary: true
        }],
        active: true,
        externalId: 'ext_user_123'
      };

      const response = await request(app)
        .post('/scim/v2/Users')
        .set('Authorization', `Bearer ${scimToken}`)
        .set('Content-Type', 'application/scim+json')
        .send(newUser);

      expect(response.status).toBe(201);
      expect(response.body.schemas).toContain(SCIM_SCHEMAS.USER);
      expect(response.body.userName).toBe('testuser@example.com');
      expect(response.body.emails[0].value).toBe('testuser@example.com');
      expect(response.body.active).toBe(true);
      expect(response.body.id).toBeDefined();
    });

    it('should list users', async () => {
      // Create a test user first
      await prisma.user.create({
        data: {
          email: 'listtest@example.com',
          name: 'List Test User',
          orgId: testOrgId,
          ssoId: 'scim_list_test',
          isActive: true
        }
      });

      const response = await request(app)
        .get('/scim/v2/Users')
        .set('Authorization', `Bearer ${scimToken}`)
        .query({ startIndex: 1, count: 10 });

      expect(response.status).toBe(200);
      expect(response.body.schemas).toContain(SCIM_SCHEMAS.LIST_RESPONSE);
      expect(response.body.totalResults).toBeGreaterThan(0);
      expect(response.body.Resources).toBeDefined();
      expect(response.body.Resources[0].userName).toBe('listtest@example.com');
    });

    it('should get a specific user', async () => {
      const user = await prisma.user.create({
        data: {
          email: 'gettest@example.com',
          name: 'Get Test User',
          orgId: testOrgId,
          ssoId: 'scim_get_test',
          isActive: true
        }
      });

      const response = await request(app)
        .get(`/scim/v2/Users/${user.id}`)
        .set('Authorization', `Bearer ${scimToken}`);

      expect(response.status).toBe(200);
      expect(response.body.schemas).toContain(SCIM_SCHEMAS.USER);
      expect(response.body.id).toBe(user.id);
      expect(response.body.userName).toBe('gettest@example.com');
    });

    it('should update a user', async () => {
      const user = await prisma.user.create({
        data: {
          email: 'updatetest@example.com',
          name: 'Update Test User',
          orgId: testOrgId,
          ssoId: 'scim_update_test',
          isActive: true
        }
      });

      const updatedUser = {
        schemas: [SCIM_SCHEMAS.USER],
        id: user.id,
        userName: 'updatetest@example.com',
        name: {
          givenName: 'Updated',
          familyName: 'User',
          formatted: 'Updated User'
        },
        emails: [{
          value: 'updatetest@example.com',
          type: 'work',
          primary: true
        }],
        active: false
      };

      const response = await request(app)
        .put(`/scim/v2/Users/${user.id}`)
        .set('Authorization', `Bearer ${scimToken}`)
        .set('Content-Type', 'application/scim+json')
        .send(updatedUser);

      expect(response.status).toBe(200);
      expect(response.body.name.formatted).toBe('Updated User');
      expect(response.body.active).toBe(false);
    });

    it('should patch a user', async () => {
      const user = await prisma.user.create({
        data: {
          email: 'patchtest@example.com',
          name: 'Patch Test User',
          orgId: testOrgId,
          ssoId: 'scim_patch_test',
          isActive: true
        }
      });

      const patchRequest = {
        schemas: [SCIM_SCHEMAS.PATCH_OP],
        Operations: [{
          op: 'replace',
          path: 'active',
          value: false
        }]
      };

      const response = await request(app)
        .patch(`/scim/v2/Users/${user.id}`)
        .set('Authorization', `Bearer ${scimToken}`)
        .set('Content-Type', 'application/scim+json')
        .send(patchRequest);

      expect(response.status).toBe(200);
      expect(response.body.active).toBe(false);
    });

    it('should delete (deactivate) a user', async () => {
      const user = await prisma.user.create({
        data: {
          email: 'deletetest@example.com',
          name: 'Delete Test User',
          orgId: testOrgId,
          ssoId: 'scim_delete_test',
          isActive: true
        }
      });

      const response = await request(app)
        .delete(`/scim/v2/Users/${user.id}`)
        .set('Authorization', `Bearer ${scimToken}`);

      expect(response.status).toBe(204);

      // Verify user is deactivated
      const updatedUser = await prisma.user.findUnique({
        where: { id: user.id }
      });
      expect(updatedUser?.isActive).toBe(false);
    });

    it('should filter users by email', async () => {
      await prisma.user.create({
        data: {
          email: 'filter1@example.com',
          name: 'Filter Test 1',
          orgId: testOrgId,
          isActive: true
        }
      });

      await prisma.user.create({
        data: {
          email: 'filter2@example.com',
          name: 'Filter Test 2',
          orgId: testOrgId,
          isActive: true
        }
      });

      const response = await request(app)
        .get('/scim/v2/Users')
        .set('Authorization', `Bearer ${scimToken}`)
        .query({ filter: 'emails eq "filter1@example.com"' });

      expect(response.status).toBe(200);
      expect(response.body.totalResults).toBe(1);
      expect(response.body.Resources[0].emails[0].value).toBe('filter1@example.com');
    });
  });

  describe('Group Management', () => {
    it('should create a new group', async () => {
      const newGroup = {
        schemas: [SCIM_SCHEMAS.GROUP],
        displayName: 'Test Group',
        externalId: 'ext_group_123'
      };

      const response = await request(app)
        .post('/scim/v2/Groups')
        .set('Authorization', `Bearer ${scimToken}`)
        .set('Content-Type', 'application/scim+json')
        .send(newGroup);

      expect(response.status).toBe(201);
      expect(response.body.schemas).toContain(SCIM_SCHEMAS.GROUP);
      expect(response.body.displayName).toBe('Test Group');
      expect(response.body.id).toBeDefined();
    });

    it('should list groups', async () => {
      // Create a test role (mapped to group)
      await prisma.role.create({
        data: {
          name: 'Test Role',
          organizationId: testOrgId,
          permissions: JSON.stringify([]),
          isSystemRole: false,
          description: 'Test role for SCIM'
        }
      });

      const response = await request(app)
        .get('/scim/v2/Groups')
        .set('Authorization', `Bearer ${scimToken}`);

      expect(response.status).toBe(200);
      expect(response.body.schemas).toContain(SCIM_SCHEMAS.LIST_RESPONSE);
      expect(response.body.totalResults).toBeGreaterThan(0);
      expect(response.body.Resources[0].displayName).toBe('Test Role');
    });

    it('should get a specific group', async () => {
      const role = await prisma.role.create({
        data: {
          name: 'Get Test Group',
          organizationId: testOrgId,
          permissions: JSON.stringify([]),
          isSystemRole: false
        }
      });

      const response = await request(app)
        .get(`/scim/v2/Groups/${role.id}`)
        .set('Authorization', `Bearer ${scimToken}`);

      expect(response.status).toBe(200);
      expect(response.body.schemas).toContain(SCIM_SCHEMAS.GROUP);
      expect(response.body.id).toBe(role.id);
      expect(response.body.displayName).toBe('Get Test Group');
    });
  });

  describe('Error Handling', () => {
    it('should handle user not found', async () => {
      const response = await request(app)
        .get('/scim/v2/Users/nonexistent')
        .set('Authorization', `Bearer ${scimToken}`);

      expect(response.status).toBe(404);
      expect(response.body.schemas).toContain(SCIM_SCHEMAS.ERROR);
      expect(response.body.detail).toBe('User not found');
    });

    it('should handle duplicate user creation', async () => {
      // Create user first
      await prisma.user.create({
        data: {
          email: 'duplicate@example.com',
          name: 'Duplicate User',
          orgId: testOrgId,
          isActive: true
        }
      });

      const duplicateUser = {
        schemas: [SCIM_SCHEMAS.USER],
        userName: 'duplicate@example.com',
        name: {
          givenName: 'Duplicate',
          familyName: 'User'
        },
        emails: [{
          value: 'duplicate@example.com',
          primary: true
        }],
        active: true
      };

      const response = await request(app)
        .post('/scim/v2/Users')
        .set('Authorization', `Bearer ${scimToken}`)
        .set('Content-Type', 'application/scim+json')
        .send(duplicateUser);

      expect(response.status).toBe(409);
      expect(response.body.schemas).toContain(SCIM_SCHEMAS.ERROR);
      expect(response.body.scimType).toBe('uniqueness');
    });

    it('should handle invalid content type', async () => {
      const response = await request(app)
        .post('/scim/v2/Users')
        .set('Authorization', `Bearer ${scimToken}`)
        .set('Content-Type', 'application/json')
        .send({});

      expect(response.status).toBe(400);
      expect(response.body.detail).toBe('Content-Type must be application/scim+json');
    });
  });
});