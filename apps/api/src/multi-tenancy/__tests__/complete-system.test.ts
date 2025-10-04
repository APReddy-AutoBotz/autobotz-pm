import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import request from 'supertest';
import { app } from '../../index';
import { db } from '@autobotz-pm/db';
import { MultiTenancyService } from '../service';
import { DataExportService } from '../data-export';
import jwt from 'jsonwebtoken';

describe('Complete Multi-Tenancy System Integration', () => {
  let org1Id: string;
  let org2Id: string;
  let admin1Id: string;
  let admin2Id: string;
  let user1Id: string;
  let user2Id: string;
  let admin1Token: string;
  let admin2Token: string;
  let user1Token: string;
  let user2Token: string;

  beforeEach(async () => {
    // Create test organizations with different regions
    const org1 = await db.organization.create({
      data: {
        name: 'US Organization',
        slug: 'us-org',
        region: 'us-east-1',
        dataRegion: 'us-east-1',
        settings: { timezone: 'America/New_York' },
        retentionPolicy: { defaultRetentionDays: 30 }
      }
    });
    org1Id = org1.id;

    const org2 = await db.organization.create({
      data: {
        name: 'EU Organization',
        slug: 'eu-org',
        region: 'eu-west-1',
        dataRegion: 'eu-west-1',
        settings: { timezone: 'Europe/London' },
        retentionPolicy: { defaultRetentionDays: 60 }
      }
    });
    org2Id = org2.id;

    // Create admin users
    const admin1 = await db.user.create({
      data: {
        email: 'admin1@usorg.com',
        passwordHash: 'hash1',
        name: 'Admin 1',
        role: 'ADMIN',
        orgId: org1Id
      }
    });
    admin1Id = admin1.id;

    const admin2 = await db.user.create({
      data: {
        email: 'admin2@euorg.com',
        passwordHash: 'hash2',
        name: 'Admin 2',
        role: 'ADMIN',
        orgId: org2Id
      }
    });
    admin2Id = admin2.id;

    // Create regular users
    const user1 = await db.user.create({
      data: {
        email: 'user1@usorg.com',
        passwordHash: 'hash3',
        name: 'User 1',
        role: 'MEMBER',
        orgId: org1Id
      }
    });
    user1Id = user1.id;

    const user2 = await db.user.create({
      data: {
        email: 'user2@euorg.com',
        passwordHash: 'hash4',
        name: 'User 2',
        role: 'MEMBER',
        orgId: org2Id
      }
    });
    user2Id = user2.id;

    // Create JWT tokens
    const jwtSecret = process.env.JWT_SECRET || 'test-secret';
    
    admin1Token = jwt.sign(
      { userId: admin1Id, orgId: org1Id, role: 'ADMIN' },
      jwtSecret
    );

    admin2Token = jwt.sign(
      { userId: admin2Id, orgId: org2Id, role: 'ADMIN' },
      jwtSecret
    );

    user1Token = jwt.sign(
      { userId: user1Id, orgId: org1Id, role: 'MEMBER' },
      jwtSecret
    );

    user2Token = jwt.sign(
      { userId: user2Id, orgId: org2Id, role: 'MEMBER' },
      jwtSecret
    );

    // Create comprehensive test data for each organization
    await createTestData(org1Id, admin1Id, user1Id);
    await createTestData(org2Id, admin2Id, user2Id);
  });

  afterEach(async () => {
    // Clean up all test data
    await cleanupTestData([org1Id, org2Id]);
  });

  describe('End-to-End Tenant Isolation', () => {
    it('should maintain complete data isolation between organizations', async () => {
      // Test project isolation
      const org1Projects = await request(app)
        .get('/api/projects')
        .set('Authorization', `Bearer ${admin1Token}`)
        .expect(200);

      const org2Projects = await request(app)
        .get('/api/projects')
        .set('Authorization', `Bearer ${admin2Token}`)
        .expect(200);

      expect(org1Projects.body.data).toHaveLength(1);
      expect(org2Projects.body.data).toHaveLength(1);
      expect(org1Projects.body.data[0].orgId).toBe(org1Id);
      expect(org2Projects.body.data[0].orgId).toBe(org2Id);

      // Test user isolation
      const org1Users = await request(app)
        .get('/api/users')
        .set('Authorization', `Bearer ${admin1Token}`)
        .expect(200);

      const org2Users = await request(app)
        .get('/api/users')
        .set('Authorization', `Bearer ${admin2Token}`)
        .expect(200);

      expect(org1Users.body.data).toHaveLength(2); // admin + user
      expect(org2Users.body.data).toHaveLength(2); // admin + user
      expect(org1Users.body.data.every((u: any) => u.orgId === org1Id)).toBe(true);
      expect(org2Users.body.data.every((u: any) => u.orgId === org2Id)).toBe(true);

      // Test document isolation
      const org1Docs = await request(app)
        .get('/api/documents')
        .set('Authorization', `Bearer ${admin1Token}`)
        .expect(200);

      const org2Docs = await request(app)
        .get('/api/documents')
        .set('Authorization', `Bearer ${admin2Token}`)
        .expect(200);

      expect(org1Docs.body.data).toHaveLength(1);
      expect(org2Docs.body.data).toHaveLength(1);
      expect(org1Docs.body.data[0].orgId).toBe(org1Id);
      expect(org2Docs.body.data[0].orgId).toBe(org2Id);
    });

    it('should prevent cross-organization access attempts', async () => {
      // Try to access org2 project with org1 token
      const org2Projects = await request(app)
        .get('/api/projects')
        .set('Authorization', `Bearer ${admin2Token}`)
        .expect(200);

      const org2ProjectId = org2Projects.body.data[0].id;

      await request(app)
        .get(`/api/projects/${org2ProjectId}`)
        .set('Authorization', `Bearer ${admin1Token}`)
        .expect(404); // Should not find due to tenant isolation

      // Try to create project in wrong org
      await request(app)
        .post('/api/projects')
        .set('Authorization', `Bearer ${admin1Token}`)
        .send({
          name: 'Malicious Project',
          orgId: org2Id
        })
        .expect(403);
    });

    it('should enforce region-based compliance', async () => {
      // Test correct region access
      await request(app)
        .get('/api/projects')
        .set('Authorization', `Bearer ${admin1Token}`)
        .set('X-Region', 'us-east-1')
        .expect(200);

      // Test incorrect region access
      await request(app)
        .get('/api/projects')
        .set('Authorization', `Bearer ${admin1Token}`)
        .set('X-Region', 'eu-west-1')
        .expect(403);
    });
  });

  describe('Tenant Isolation Validation API', () => {
    it('should validate tenant isolation successfully', async () => {
      const response = await request(app)
        .get('/api/multi-tenancy/isolation/validate')
        .set('Authorization', `Bearer ${admin1Token}`)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.success).toBe(true);
      expect(response.body.data.violations).toHaveLength(0);
      expect(response.body.data.crossOrgAttempts).toBe(0);
    });

    it('should return organization context', async () => {
      const response = await request(app)
        .get('/api/multi-tenancy/organization/context')
        .set('Authorization', `Bearer ${admin1Token}`)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.orgId).toBe(org1Id);
      expect(response.body.data.region).toBe('us-east-1');
      expect(response.body.data.dataRegion).toBe('us-east-1');
    });
  });

  describe('Soft Delete and Restore', () => {
    it('should soft delete organization (admin only)', async () => {
      // Regular user should not be able to delete
      await request(app)
        .post('/api/multi-tenancy/soft-delete')
        .set('Authorization', `Bearer ${user1Token}`)
        .send({ retentionDays: 30 })
        .expect(403);

      // Admin should be able to delete
      const response = await request(app)
        .post('/api/multi-tenancy/soft-delete')
        .set('Authorization', `Bearer ${admin1Token}`)
        .send({ retentionDays: 30 })
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.orgId).toBe(org1Id);

      // Verify organization is marked as deleted
      const org = await db.organization.findUnique({
        where: { id: org1Id }
      });
      expect(org?.isDeleted).toBe(true);
    });

    it('should restore soft-deleted organization', async () => {
      // First soft delete
      await MultiTenancyService.softDeleteOrganization(org1Id, admin1Id);

      // Then restore
      const response = await request(app)
        .post('/api/multi-tenancy/restore')
        .set('Authorization', `Bearer ${admin1Token}`)
        .send({})
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.orgId).toBe(org1Id);

      // Verify organization is restored
      const org = await db.organization.findUnique({
        where: { id: org1Id }
      });
      expect(org?.isDeleted).toBe(false);
    });
  });

  describe('Data Export', () => {
    it('should export organization data (admin only)', async () => {
      // Regular user should not be able to export
      await request(app)
        .post('/api/multi-tenancy/export')
        .set('Authorization', `Bearer ${user1Token}`)
        .send({ format: 'json' })
        .expect(403);

      // Admin should be able to export
      const response = await request(app)
        .post('/api/multi-tenancy/export')
        .set('Authorization', `Bearer ${admin1Token}`)
        .send({ format: 'json' })
        .expect(200);

      expect(response.headers['content-type']).toContain('application/json');
      expect(response.headers['content-disposition']).toContain('attachment');

      const exportData = JSON.parse(response.text);
      expect(exportData.organization.id).toBe(org1Id);
      expect(exportData.metadata.orgId).toBe(org1Id);
    });

    it('should export data in different formats', async () => {
      // Test CSV export
      const csvResponse = await request(app)
        .post('/api/multi-tenancy/export')
        .set('Authorization', `Bearer ${admin1Token}`)
        .send({ format: 'csv' })
        .expect(200);

      expect(csvResponse.headers['content-type']).toContain('text/csv');

      // Test XML export
      const xmlResponse = await request(app)
        .post('/api/multi-tenancy/export')
        .set('Authorization', `Bearer ${admin1Token}`)
        .send({ format: 'xml' })
        .expect(200);

      expect(xmlResponse.headers['content-type']).toContain('application/xml');
    });

    it('should respect date range filters in export', async () => {
      const yesterday = new Date(Date.now() - 24 * 60 * 60 * 1000);
      const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000);

      const response = await request(app)
        .post('/api/multi-tenancy/export')
        .set('Authorization', `Bearer ${admin1Token}`)
        .send({
          format: 'json',
          dateRange: {
            start: yesterday.toISOString(),
            end: tomorrow.toISOString()
          }
        })
        .expect(200);

      const exportData = JSON.parse(response.text);
      expect(exportData.metadata.dateRange).toBeDefined();
    });
  });

  describe('Performance and Scalability', () => {
    it('should handle concurrent tenant operations', async () => {
      const promises = [
        request(app)
          .get('/api/projects')
          .set('Authorization', `Bearer ${admin1Token}`),
        request(app)
          .get('/api/projects')
          .set('Authorization', `Bearer ${admin2Token}`),
        request(app)
          .get('/api/users')
          .set('Authorization', `Bearer ${admin1Token}`),
        request(app)
          .get('/api/users')
          .set('Authorization', `Bearer ${admin2Token}`),
        request(app)
          .get('/api/documents')
          .set('Authorization', `Bearer ${admin1Token}`),
        request(app)
          .get('/api/documents')
          .set('Authorization', `Bearer ${admin2Token}`)
      ];

      const results = await Promise.all(promises);

      // All requests should succeed
      results.forEach(result => {
        expect(result.status).toBe(200);
      });

      // Verify data isolation is maintained
      expect(results[0].body.data[0].orgId).toBe(org1Id); // org1 projects
      expect(results[1].body.data[0].orgId).toBe(org2Id); // org2 projects
    });

    it('should maintain performance with RLS enabled', async () => {
      const startTime = Date.now();

      // Perform multiple operations
      await Promise.all([
        request(app).get('/api/projects').set('Authorization', `Bearer ${admin1Token}`),
        request(app).get('/api/users').set('Authorization', `Bearer ${admin1Token}`),
        request(app).get('/api/documents').set('Authorization', `Bearer ${admin1Token}`),
        request(app).get('/api/audit-logs').set('Authorization', `Bearer ${admin1Token}`)
      ]);

      const endTime = Date.now();
      const duration = endTime - startTime;

      // Operations should complete within reasonable time
      expect(duration).toBeLessThan(2000); // 2 seconds
    });
  });

  describe('Security Validation', () => {
    it('should prevent privilege escalation through tenant switching', async () => {
      // User should not be able to access admin endpoints even with valid token
      await request(app)
        .post('/api/multi-tenancy/soft-delete')
        .set('Authorization', `Bearer ${user1Token}`)
        .send({ retentionDays: 30 })
        .expect(403);

      await request(app)
        .post('/api/multi-tenancy/export')
        .set('Authorization', `Bearer ${user1Token}`)
        .send({ format: 'json' })
        .expect(403);
    });

    it('should validate all input parameters for tenant context', async () => {
      // Test with malicious orgId in request
      await request(app)
        .post('/api/projects')
        .set('Authorization', `Bearer ${admin1Token}`)
        .send({
          name: 'Test Project',
          orgId: "'; DROP TABLE organizations; --"
        })
        .expect(403); // Should be blocked by tenant isolation middleware
    });
  });
});

// Helper functions
async function createTestData(orgId: string, adminId: string, userId: string) {
  // Create a project
  const project = await db.project.create({
    data: {
      name: `Test Project for ${orgId}`,
      orgId
    }
  });

  // Create a board
  const board = await db.board.create({
    data: {
      name: `Test Board for ${orgId}`,
      projectId: project.id
    }
  });

  // Create a list
  const list = await db.list.create({
    data: {
      name: `Test List for ${orgId}`,
      position: 1,
      boardId: board.id
    }
  });

  // Create a task
  await db.task.create({
    data: {
      title: `Test Task for ${orgId}`,
      listId: list.id,
      position: 1,
      assigneeId: userId
    }
  });

  // Create a document
  await db.document.create({
    data: {
      title: `Test Document for ${orgId}`,
      type: 'BRD',
      content: JSON.stringify({ sections: [] }),
      authorId: adminId,
      orgId
    }
  });

  // Create custom field
  await db.customField.create({
    data: {
      name: `Test Field for ${orgId}`,
      type: 'TEXT',
      orgId
    }
  });

  // Create saved view
  await db.savedView.create({
    data: {
      name: `Test View for ${orgId}`,
      filters: JSON.stringify({}),
      createdBy: adminId,
      orgId
    }
  });
}

async function cleanupTestData(orgIds: string[]) {
  for (const orgId of orgIds) {
    try {
      // Delete in correct order to respect foreign keys
      await db.customValue.deleteMany({ where: { field: { orgId } } });
      await db.customField.deleteMany({ where: { orgId } });
      await db.savedView.deleteMany({ where: { orgId } });
      await db.documentVersion.deleteMany({ where: { document: { orgId } } });
      await db.document.deleteMany({ where: { orgId } });
      await db.task.deleteMany({ where: { list: { board: { project: { orgId } } } } });
      await db.list.deleteMany({ where: { board: { project: { orgId } } } });
      await db.board.deleteMany({ where: { project: { orgId } } });
      await db.project.deleteMany({ where: { orgId } });
      await db.auditLog.deleteMany({ where: { orgId } });
      await db.user.deleteMany({ where: { orgId } });
      await db.organization.delete({ where: { id: orgId } });
    } catch (error) {
      console.warn(`Failed to clean up org ${orgId}:`, error);
    }
  }
}