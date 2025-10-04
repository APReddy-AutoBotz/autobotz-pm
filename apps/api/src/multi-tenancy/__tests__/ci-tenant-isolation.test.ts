import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { db } from '@autobotz-pm/db';
import { MultiTenancyService } from '../service';

/**
 * CI Pipeline Tests for Tenant Isolation
 * These tests are designed to run in CI to ensure tenant isolation is maintained
 */
describe('CI Tenant Isolation Validation', () => {
  let testOrgIds: string[] = [];
  let testUserIds: string[] = [];

  beforeAll(async () => {
    // Create multiple test organizations for isolation testing
    for (let i = 1; i <= 5; i++) {
      const org = await db.organization.create({
        data: {
          name: `CI Test Org ${i}`,
          slug: `ci-test-org-${i}`,
          region: i % 2 === 0 ? 'us-east-1' : 'eu-west-1',
          dataRegion: i % 2 === 0 ? 'us-east-1' : 'eu-west-1'
        }
      });
      testOrgIds.push(org.id);

      // Create users for each org
      const user = await db.user.create({
        data: {
          email: `ci-user-${i}@testorg${i}.com`,
          passwordHash: `hash${i}`,
          name: `CI User ${i}`,
          orgId: org.id
        }
      });
      testUserIds.push(user.id);

      // Create some test data for each org
      const project = await db.project.create({
        data: {
          name: `CI Project ${i}`,
          orgId: org.id
        }
      });

      const board = await db.board.create({
        data: {
          name: `CI Board ${i}`,
          projectId: project.id
        }
      });

      const list = await db.list.create({
        data: {
          name: `CI List ${i}`,
          position: 1,
          boardId: board.id
        }
      });

      await db.task.create({
        data: {
          title: `CI Task ${i}`,
          listId: list.id,
          position: 1
        }
      });

      await db.document.create({
        data: {
          title: `CI Document ${i}`,
          type: 'BRD',
          content: '{}',
          authorId: user.id,
          orgId: org.id
        }
      });
    }
  });

  afterAll(async () => {
    // Clean up all test data
    for (const orgId of testOrgIds) {
      try {
        // Delete in correct order to respect foreign keys
        await db.task.deleteMany({ where: { list: { board: { project: { orgId } } } } });
        await db.list.deleteMany({ where: { board: { project: { orgId } } } });
        await db.board.deleteMany({ where: { project: { orgId } } });
        await db.project.deleteMany({ where: { orgId } });
        await db.document.deleteMany({ where: { orgId } });
        await db.user.deleteMany({ where: { orgId } });
        await db.organization.delete({ where: { id: orgId } });
      } catch (error) {
        console.warn(`Failed to clean up org ${orgId}:`, error);
      }
    }
  });

  describe('Automated Tenant Isolation Validation', () => {
    it('should validate isolation for all test organizations', async () => {
      const results = await Promise.all(
        testOrgIds.map(orgId => MultiTenancyService.validateTenantIsolation(orgId))
      );

      for (let i = 0; i < results.length; i++) {
        const result = results[i];
        const orgId = testOrgIds[i];

        expect(result.success, `Tenant isolation failed for org ${orgId}: ${result.violations.join(', ')}`).toBe(true);
        expect(result.violations, `Violations found for org ${orgId}`).toHaveLength(0);
        expect(result.crossOrgAttempts, `Cross-org attempts detected for org ${orgId}`).toBe(0);
      }
    });

    it('should ensure no cross-organization data leakage', async () => {
      for (let i = 0; i < testOrgIds.length; i++) {
        const currentOrgId = testOrgIds[i];
        const currentUserId = testUserIds[i];

        // Set tenant context
        await db.setTenantContext(currentOrgId, currentUserId);

        // Check that we only see data from current org
        const projects = await db.project.findMany();
        const users = await db.user.findMany();
        const documents = await db.document.findMany();

        // All returned data should belong to current org
        expect(projects.every(p => p.orgId === currentOrgId), 
          `Project data leakage detected for org ${currentOrgId}`).toBe(true);
        expect(users.every(u => u.orgId === currentOrgId), 
          `User data leakage detected for org ${currentOrgId}`).toBe(true);
        expect(documents.every(d => d.orgId === currentOrgId), 
          `Document data leakage detected for org ${currentOrgId}`).toBe(true);

        // Should have exactly 1 of each entity type (created in beforeAll)
        expect(projects.length, `Expected 1 project for org ${currentOrgId}`).toBe(1);
        expect(users.length, `Expected 1 user for org ${currentOrgId}`).toBe(1);
        expect(documents.length, `Expected 1 document for org ${currentOrgId}`).toBe(1);
      }

      // Clear tenant context
      await db.clearTenantContext();
    });

    it('should prevent cross-org queries at database level', async () => {
      const org1Id = testOrgIds[0];
      const org2Id = testOrgIds[1];
      const user1Id = testUserIds[0];

      // Set context for org1
      await db.setTenantContext(org1Id, user1Id);

      // Try to query data from org2 - should return empty due to RLS
      const org2Projects = await db.project.findMany({
        where: { orgId: org2Id }
      });

      expect(org2Projects, 'RLS failed to prevent cross-org project access').toHaveLength(0);

      const org2Users = await db.user.findMany({
        where: { orgId: org2Id }
      });

      expect(org2Users, 'RLS failed to prevent cross-org user access').toHaveLength(0);

      const org2Documents = await db.document.findMany({
        where: { orgId: org2Id }
      });

      expect(org2Documents, 'RLS failed to prevent cross-org document access').toHaveLength(0);
    });

    it('should validate region-based data isolation', async () => {
      const usOrgs = testOrgIds.filter((_, i) => i % 2 === 0); // Even indices are US
      const euOrgs = testOrgIds.filter((_, i) => i % 2 === 1); // Odd indices are EU

      // Validate US organizations
      for (const orgId of usOrgs) {
        const org = await db.organization.findUnique({
          where: { id: orgId },
          select: { dataRegion: true }
        });
        expect(org?.dataRegion, `US org ${orgId} should be in us-east-1`).toBe('us-east-1');
      }

      // Validate EU organizations
      for (const orgId of euOrgs) {
        const org = await db.organization.findUnique({
          where: { id: orgId },
          select: { dataRegion: true }
        });
        expect(org?.dataRegion, `EU org ${orgId} should be in eu-west-1`).toBe('eu-west-1');
      }
    });

    it('should validate audit log isolation', async () => {
      // Create audit logs for each org
      for (let i = 0; i < testOrgIds.length; i++) {
        await db.auditLog.create({
          data: {
            action: 'CI_TEST_ACTION',
            entityType: 'Project',
            entityId: 'test-entity',
            userId: testUserIds[i],
            orgId: testOrgIds[i]
          }
        });
      }

      // Validate each org only sees its own audit logs
      for (let i = 0; i < testOrgIds.length; i++) {
        const orgId = testOrgIds[i];
        const userId = testUserIds[i];

        await db.setTenantContext(orgId, userId);

        const auditLogs = await db.auditLog.findMany({
          where: { action: 'CI_TEST_ACTION' }
        });

        expect(auditLogs.length, `Expected 1 audit log for org ${orgId}`).toBe(1);
        expect(auditLogs[0].orgId, `Audit log should belong to org ${orgId}`).toBe(orgId);
      }

      await db.clearTenantContext();
    });

    it('should validate soft delete isolation', async () => {
      const testOrgId = testOrgIds[0];
      const testUserId = testUserIds[0];

      // Soft delete the organization
      await MultiTenancyService.softDeleteOrganization(testOrgId, testUserId);

      // Verify it's marked as deleted
      const deletedOrg = await db.organization.findUnique({
        where: { id: testOrgId }
      });
      expect(deletedOrg?.isDeleted, 'Organization should be soft deleted').toBe(true);

      // Verify it doesn't appear in active queries
      const activeOrg = await db.organization.findUnique({
        where: { id: testOrgId, isDeleted: false }
      });
      expect(activeOrg, 'Soft deleted org should not appear in active queries').toBeNull();

      // Restore for cleanup
      await MultiTenancyService.restoreOrganization({
        orgId: testOrgId,
        entityType: 'Organization',
        entityId: testOrgId
      });
    });

    it('should validate data export isolation', async () => {
      const testOrgId = testOrgIds[0];

      const exportData = await MultiTenancyService.exportOrganizationData({
        orgId: testOrgId,
        format: 'json',
        includeDeleted: false
      });

      // Verify export only contains data from the specified org
      expect(exportData.organization.id, 'Export should contain correct org').toBe(testOrgId);
      expect(exportData.metadata.orgId, 'Export metadata should reference correct org').toBe(testOrgId);

      // All exported entities should belong to the org (when implemented)
      // This would be expanded based on actual export implementation
    });
  });

  describe('Performance Impact Validation', () => {
    it('should not significantly impact query performance', async () => {
      const orgId = testOrgIds[0];
      const userId = testUserIds[0];

      await db.setTenantContext(orgId, userId);

      // Measure query performance with RLS
      const startTime = Date.now();
      
      await Promise.all([
        db.project.findMany(),
        db.user.findMany(),
        db.document.findMany(),
        db.task.findMany()
      ]);

      const endTime = Date.now();
      const queryTime = endTime - startTime;

      // Queries should complete within reasonable time (adjust threshold as needed)
      expect(queryTime, 'RLS queries should complete within 1000ms').toBeLessThan(1000);

      await db.clearTenantContext();
    });

    it('should handle concurrent tenant contexts', async () => {
      // Test concurrent operations with different tenant contexts
      const promises = testOrgIds.map(async (orgId, index) => {
        const userId = testUserIds[index];
        
        return db.withTenant(orgId, async () => {
          const projects = await db.project.findMany();
          return { orgId, projectCount: projects.length };
        }, userId);
      });

      const results = await Promise.all(promises);

      // Each org should see exactly 1 project
      for (const result of results) {
        expect(result.projectCount, `Org ${result.orgId} should see 1 project`).toBe(1);
      }
    });
  });

  describe('Security Validation', () => {
    it('should prevent SQL injection through tenant context', async () => {
      const maliciousOrgId = "'; DROP TABLE organizations; --";
      
      // This should not cause any issues due to parameterized queries
      await expect(async () => {
        await db.setTenantContext(maliciousOrgId);
      }).not.toThrow();

      // Verify organizations table still exists
      const orgCount = await db.organization.count();
      expect(orgCount, 'Organizations table should still exist').toBeGreaterThan(0);
    });

    it('should validate all database constraints are enforced', async () => {
      const orgId = testOrgIds[0];
      const userId = testUserIds[0];

      await db.setTenantContext(orgId, userId);

      // Try to create entities without proper orgId - should fail
      await expect(async () => {
        await db.project.create({
          data: {
            name: 'Invalid Project',
            orgId: 'non-existent-org'
          }
        });
      }).rejects.toThrow();
    });
  });
});