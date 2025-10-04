import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import request from 'supertest';
import { app } from '../../index';
import { db } from '@autobotz-pm/db';
import jwt from 'jsonwebtoken';

describe('Cross-Organization Access Prevention', () => {
  let org1Id: string;
  let org2Id: string;
  let user1Id: string;
  let user2Id: string;
  let user1Token: string;
  let user2Token: string;
  let project1Id: string;
  let project2Id: string;

  beforeEach(async () => {
    // Create test organizations
    const org1 = await db.organization.create({
      data: {
        name: 'Org 1',
        slug: 'org-1',
        region: 'us-east-1'
      }
    });
    org1Id = org1.id;

    const org2 = await db.organization.create({
      data: {
        name: 'Org 2',
        slug: 'org-2',
        region: 'us-west-2'
      }
    });
    org2Id = org2.id;

    // Create test users
    const user1 = await db.user.create({
      data: {
        email: 'user1@org1.com',
        passwordHash: 'hash1',
        name: 'User 1',
        orgId: org1Id,
        role: 'ADMIN'
      }
    });
    user1Id = user1.id;

    const user2 = await db.user.create({
      data: {
        email: 'user2@org2.com',
        passwordHash: 'hash2',
        name: 'User 2',
        orgId: org2Id,
        role: 'ADMIN'
      }
    });
    user2Id = user2.id;

    // Create JWT tokens
    user1Token = jwt.sign(
      { userId: user1Id, orgId: org1Id, role: 'ADMIN' },
      process.env.JWT_SECRET || 'test-secret'
    );

    user2Token = jwt.sign(
      { userId: user2Id, orgId: org2Id, role: 'ADMIN' },
      process.env.JWT_SECRET || 'test-secret'
    );

    // Create test projects
    const project1 = await db.project.create({
      data: {
        name: 'Project 1',
        orgId: org1Id
      }
    });
    project1Id = project1.id;

    const project2 = await db.project.create({
      data: {
        name: 'Project 2',
        orgId: org2Id
      }
    });
    project2Id = project2.id;
  });

  afterEach(async () => {
    // Clean up test data
    await db.project.deleteMany({
      where: { id: { in: [project1Id, project2Id] } }
    });
    await db.user.deleteMany({
      where: { id: { in: [user1Id, user2Id] } }
    });
    await db.organization.deleteMany({
      where: { id: { in: [org1Id, org2Id] } }
    });
  });

  describe('Project Access Control', () => {
    it('should only return projects from user organization', async () => {
      const response = await request(app)
        .get('/api/projects')
        .set('Authorization', `Bearer ${user1Token}`)
        .expect(200);

      expect(response.body.data).toHaveLength(1);
      expect(response.body.data[0].id).toBe(project1Id);
      expect(response.body.data[0].orgId).toBe(org1Id);
    });

    it('should prevent access to other organization projects', async () => {
      const response = await request(app)
        .get(`/api/projects/${project2Id}`)
        .set('Authorization', `Bearer ${user1Token}`)
        .expect(404);

      expect(response.body.error).toBe('PROJECT_NOT_FOUND');
    });

    it('should prevent creating project in other organization', async () => {
      const response = await request(app)
        .post('/api/projects')
        .set('Authorization', `Bearer ${user1Token}`)
        .send({
          name: 'Malicious Project',
          orgId: org2Id // Trying to create in different org
        })
        .expect(403);

      expect(response.body.error).toBe('TENANT_ISOLATION_ERROR');
    });

    it('should prevent updating project with different orgId', async () => {
      const response = await request(app)
        .put(`/api/projects/${project1Id}`)
        .set('Authorization', `Bearer ${user1Token}`)
        .send({
          name: 'Updated Project',
          orgId: org2Id // Trying to move to different org
        })
        .expect(403);

      expect(response.body.error).toBe('TENANT_ISOLATION_ERROR');
    });
  });

  describe('User Access Control', () => {
    it('should only return users from same organization', async () => {
      const response = await request(app)
        .get('/api/users')
        .set('Authorization', `Bearer ${user1Token}`)
        .expect(200);

      expect(response.body.data).toHaveLength(1);
      expect(response.body.data[0].id).toBe(user1Id);
      expect(response.body.data[0].orgId).toBe(org1Id);
    });

    it('should prevent access to users from other organizations', async () => {
      const response = await request(app)
        .get(`/api/users/${user2Id}`)
        .set('Authorization', `Bearer ${user1Token}`)
        .expect(404);

      expect(response.body.error).toBe('USER_NOT_FOUND');
    });

    it('should prevent creating user in other organization', async () => {
      const response = await request(app)
        .post('/api/users')
        .set('Authorization', `Bearer ${user1Token}`)
        .send({
          email: 'malicious@example.com',
          name: 'Malicious User',
          orgId: org2Id,
          role: 'ADMIN'
        })
        .expect(403);

      expect(response.body.error).toBe('TENANT_ISOLATION_ERROR');
    });
  });

  describe('Document Access Control', () => {
    let doc1Id: string;
    let doc2Id: string;

    beforeEach(async () => {
      const doc1 = await db.document.create({
        data: {
          title: 'Document 1',
          type: 'BRD',
          content: '{}',
          authorId: user1Id,
          orgId: org1Id
        }
      });
      doc1Id = doc1.id;

      const doc2 = await db.document.create({
        data: {
          title: 'Document 2',
          type: 'PRD',
          content: '{}',
          authorId: user2Id,
          orgId: org2Id
        }
      });
      doc2Id = doc2.id;
    });

    afterEach(async () => {
      await db.document.deleteMany({
        where: { id: { in: [doc1Id, doc2Id] } }
      });
    });

    it('should only return documents from user organization', async () => {
      const response = await request(app)
        .get('/api/documents')
        .set('Authorization', `Bearer ${user1Token}`)
        .expect(200);

      expect(response.body.data).toHaveLength(1);
      expect(response.body.data[0].id).toBe(doc1Id);
      expect(response.body.data[0].orgId).toBe(org1Id);
    });

    it('should prevent access to documents from other organizations', async () => {
      const response = await request(app)
        .get(`/api/documents/${doc2Id}`)
        .set('Authorization', `Bearer ${user1Token}`)
        .expect(404);

      expect(response.body.error).toBe('DOCUMENT_NOT_FOUND');
    });
  });

  describe('Audit Log Isolation', () => {
    it('should only return audit logs for user organization', async () => {
      // Create audit logs for both organizations
      await db.auditLog.create({
        data: {
          action: 'PROJECT_CREATED',
          entityType: 'Project',
          entityId: project1Id,
          userId: user1Id,
          orgId: org1Id
        }
      });

      await db.auditLog.create({
        data: {
          action: 'PROJECT_CREATED',
          entityType: 'Project',
          entityId: project2Id,
          userId: user2Id,
          orgId: org2Id
        }
      });

      const response = await request(app)
        .get('/api/audit-logs')
        .set('Authorization', `Bearer ${user1Token}`)
        .expect(200);

      // Should only see logs from org1
      const org1Logs = response.body.data.filter((log: any) => log.orgId === org1Id);
      const org2Logs = response.body.data.filter((log: any) => log.orgId === org2Id);

      expect(org1Logs.length).toBeGreaterThan(0);
      expect(org2Logs.length).toBe(0);
    });
  });

  describe('API Token Isolation', () => {
    let apiToken1: string;
    let apiToken2: string;

    beforeEach(async () => {
      const token1 = await db.apiToken.create({
        data: {
          name: 'Test Token 1',
          token: 'token1',
          permissions: '{}',
          orgId: org1Id
        }
      });
      apiToken1 = token1.token;

      const token2 = await db.apiToken.create({
        data: {
          name: 'Test Token 2',
          token: 'token2',
          permissions: '{}',
          orgId: org2Id
        }
      });
      apiToken2 = token2.token;
    });

    afterEach(async () => {
      await db.apiToken.deleteMany({
        where: { token: { in: [apiToken1, apiToken2] } }
      });
    });

    it('should only return API tokens for user organization', async () => {
      const response = await request(app)
        .get('/api/admin/api-tokens')
        .set('Authorization', `Bearer ${user1Token}`)
        .expect(200);

      expect(response.body.data).toHaveLength(1);
      expect(response.body.data[0].orgId).toBe(org1Id);
    });

    it('should prevent access to API tokens from other organizations', async () => {
      const token2Record = await db.apiToken.findFirst({
        where: { token: apiToken2 }
      });

      const response = await request(app)
        .get(`/api/admin/api-tokens/${token2Record?.id}`)
        .set('Authorization', `Bearer ${user1Token}`)
        .expect(404);

      expect(response.body.error).toBe('API_TOKEN_NOT_FOUND');
    });
  });

  describe('Cross-Org Parameter Injection', () => {
    it('should reject requests with orgId in URL params', async () => {
      const response = await request(app)
        .get(`/api/organizations/${org2Id}/projects`)
        .set('Authorization', `Bearer ${user1Token}`)
        .expect(403);

      expect(response.body.error).toBe('TENANT_ISOLATION_ERROR');
    });

    it('should reject requests with orgId in query params', async () => {
      const response = await request(app)
        .get('/api/projects')
        .query({ orgId: org2Id })
        .set('Authorization', `Bearer ${user1Token}`)
        .expect(403);

      expect(response.body.error).toBe('TENANT_ISOLATION_ERROR');
    });

    it('should reject requests with orgId in request body', async () => {
      const response = await request(app)
        .post('/api/projects')
        .set('Authorization', `Bearer ${user1Token}`)
        .send({
          name: 'Test Project',
          orgId: org2Id
        })
        .expect(403);

      expect(response.body.error).toBe('TENANT_ISOLATION_ERROR');
    });
  });

  describe('Region Compliance', () => {
    it('should enforce region-based access', async () => {
      const response = await request(app)
        .get('/api/projects')
        .set('Authorization', `Bearer ${user1Token}`)
        .set('X-Region', 'eu-west-1') // Wrong region for org1
        .expect(403);

      expect(response.body.error).toBe('REGION_COMPLIANCE_VIOLATION');
      expect(response.body.requiredRegion).toBe('us-east-1');
    });

    it('should allow access from correct region', async () => {
      const response = await request(app)
        .get('/api/projects')
        .set('Authorization', `Bearer ${user1Token}`)
        .set('X-Region', 'us-east-1') // Correct region for org1
        .expect(200);

      expect(response.body.data).toHaveLength(1);
    });
  });
});