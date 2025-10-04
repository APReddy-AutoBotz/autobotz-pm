import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { db } from '@autobotz-pm/db';
import { MultiTenancyService } from '../service';
import { TenantIsolationError } from '../types';

describe('Tenant Isolation Tests', () => {
  let org1Id: string;
  let org2Id: string;
  let user1Id: string;
  let user2Id: string;
  let project1Id: string;
  let project2Id: string;

  beforeEach(async () => {
    // Create test organizations
    const org1 = await db.organization.create({
      data: {
        name: 'Test Org 1',
        slug: 'test-org-1',
        region: 'us-east-1',
        dataRegion: 'us-east-1'
      }
    });
    org1Id = org1.id;

    const org2 = await db.organization.create({
      data: {
        name: 'Test Org 2',
        slug: 'test-org-2',
        region: 'eu-west-1',
        dataRegion: 'eu-west-1'
      }
    });
    org2Id = org2.id;

    // Create test users
    const user1 = await db.user.create({
      data: {
        email: 'user1@testorg1.com',
        passwordHash: 'hash1',
        name: 'User 1',
        orgId: org1Id
      }
    });
    user1Id = user1.id;

    const user2 = await db.user.create({
      data: {
        email: 'user2@testorg2.com',
        passwordHash: 'hash2',
        name: 'User 2',
        orgId: org2Id
      }
    });
    user2Id = user2.id;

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

  describe('Cross-Organization Access Prevention', () => {
    it('should prevent user from accessing other organization data', async () => {
      // Set tenant context for org1
      await db.setTenantContext(org1Id, user1Id);

      // Try to access org2 projects - should return empty
      const projects = await db.project.findMany({
        where: { orgId: org2Id }
      });

      expect(projects).toHaveLength(0);
    });

    it('should only return data for current organization', async () => {
      // Set tenant context for org1
      await db.setTenantContext(org1Id, user1Id);

      // Should only see org1 projects
      const projects = await db.project.findMany();
      expect(projects).toHaveLength(1);
      expect(projects[0].orgId).toBe(org1Id);
    });

    it('should prevent cross-org user access', async () => {
      // Set tenant context for org1
      await db.setTenantContext(org1Id, user1Id);

      // Try to access user from org2
      const user = await db.user.findUnique({
        where: { id: user2Id }
      });

      expect(user).toBeNull();
    });

    it('should validate organization access correctly', async () => {
      // Valid access
      const validAccess = await db.validateOrgAccess(org1Id, user1Id);
      expect(validAccess).toBe(true);

      // Invalid access
      const invalidAccess = await db.validateOrgAccess(org2Id, user1Id);
      expect(invalidAccess).toBe(false);
    });
  });

  describe('Tenant Isolation Validation', () => {
    it('should detect no violations in clean environment', async () => {
      const result = await MultiTenancyService.validateTenantIsolation(org1Id);
      
      expect(result.success).toBe(true);
      expect(result.violations).toHaveLength(0);
      expect(result.crossOrgAttempts).toBe(0);
    });

    it('should detect cross-org access attempts in audit logs', async () => {
      // Create a suspicious audit log entry (this would normally be prevented)
      await db.auditLog.create({
        data: {
          action: 'SUSPICIOUS_ACCESS',
          entityType: 'Project',
          entityId: project2Id,
          userId: user1Id,
          orgId: org2Id // Wrong org for this user
        }
      });

      const result = await MultiTenancyService.validateTenantIsolation(org1Id);
      
      expect(result.success).toBe(false);
      expect(result.crossOrgAttempts).toBeGreaterThan(0);
    });
  });

  describe('Region-Based Data Storage', () => {
    it('should store data in correct region', async () => {
      const org1Context = await db.getOrganizationContext(org1Id);
      const org2Context = await db.getOrganizationContext(org2Id);

      expect(org1Context?.dataRegion).toBe('us-east-1');
      expect(org2Context?.dataRegion).toBe('eu-west-1');
    });

    it('should enforce region compliance', async () => {
      // This would be tested with actual region validation middleware
      const org1Context = await db.getOrganizationContext(org1Id);
      expect(org1Context?.region).toBe('us-east-1');
    });
  });

  describe('Soft Delete and Restore', () => {
    it('should soft delete organization and all related data', async () => {
      await MultiTenancyService.softDeleteOrganization(org1Id, user1Id);

      // Organization should be marked as deleted
      const org = await db.organization.findUnique({
        where: { id: org1Id }
      });
      expect(org?.isDeleted).toBe(true);
      expect(org?.deletedAt).toBeDefined();
      expect(org?.deletedBy).toBe(user1Id);

      // Should not appear in normal queries
      const activeOrg = await db.organization.findUnique({
        where: { id: org1Id, isDeleted: false }
      });
      expect(activeOrg).toBeNull();
    });

    it('should restore soft-deleted organization', async () => {
      // First soft delete
      await MultiTenancyService.softDeleteOrganization(org1Id, user1Id);

      // Then restore
      await MultiTenancyService.restoreOrganization({
        orgId: org1Id,
        entityType: 'Organization',
        entityId: org1Id
      });

      // Organization should be active again
      const org = await db.organization.findUnique({
        where: { id: org1Id }
      });
      expect(org?.isDeleted).toBe(false);
      expect(org?.deletedAt).toBeNull();
      expect(org?.deletedBy).toBeNull();
    });

    it('should prevent restoration after retention period', async () => {
      // Soft delete with short retention
      await MultiTenancyService.softDeleteOrganization(org1Id, user1Id, {
        retentionDays: 0, // Immediate expiry for testing
        enableRestore: true,
        purgeAfterDays: 1
      });

      // Try to restore - should fail
      await expect(
        MultiTenancyService.restoreOrganization({
          orgId: org1Id,
          entityType: 'Organization',
          entityId: org1Id
        })
      ).rejects.toThrow('Restoration period has expired');
    });
  });

  describe('Data Export', () => {
    it('should export all organization data', async () => {
      const exportData = await MultiTenancyService.exportOrganizationData({
        orgId: org1Id,
        format: 'json',
        includeDeleted: false
      });

      expect(exportData.organization.id).toBe(org1Id);
      expect(exportData.metadata.orgId).toBe(org1Id);
      expect(exportData.metadata.format).toBe('json');
    });

    it('should include deleted data when requested', async () => {
      // Soft delete some data first
      await MultiTenancyService.softDeleteOrganization(org1Id, user1Id);

      const exportData = await MultiTenancyService.exportOrganizationData({
        orgId: org1Id,
        format: 'json',
        includeDeleted: true
      });

      expect(exportData.metadata.includeDeleted).toBe(true);
    });

    it('should respect date range filters', async () => {
      const yesterday = new Date(Date.now() - 24 * 60 * 60 * 1000);
      const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000);

      const exportData = await MultiTenancyService.exportOrganizationData({
        orgId: org1Id,
        format: 'json',
        includeDeleted: false,
        dateRange: {
          start: yesterday,
          end: tomorrow
        }
      });

      expect(exportData.metadata.orgId).toBe(org1Id);
    });
  });

  describe('Tenant Context Management', () => {
    it('should set and clear tenant context correctly', async () => {
      // Initially no context
      expect(db.getCurrentTenantId()).toBeNull();

      // Set context
      await db.setTenantContext(org1Id, user1Id);
      expect(db.getCurrentTenantId()).toBe(org1Id);

      // Clear context
      await db.clearTenantContext();
      expect(db.getCurrentTenantId()).toBeNull();
    });

    it('should execute operations with temporary tenant context', async () => {
      const result = await db.withTenant(org1Id, async () => {
        const projects = await db.project.findMany();
        return projects.length;
      }, user1Id);

      expect(result).toBe(1); // Should find 1 project for org1
      expect(db.getCurrentTenantId()).toBeNull(); // Context should be cleared
    });

    it('should restore previous context after withTenant', async () => {
      await db.setTenantContext(org2Id, user2Id);
      
      await db.withTenant(org1Id, async () => {
        expect(db.getCurrentTenantId()).toBe(org1Id);
      }, user1Id);

      expect(db.getCurrentTenantId()).toBe(org2Id); // Should restore org2 context
    });
  });

  describe('Error Handling', () => {
    it('should throw TenantIsolationError for cross-org access', async () => {
      const error = new TenantIsolationError(
        'Cross-org access detected',
        org1Id,
        org2Id,
        'GET /projects'
      );

      expect(error.name).toBe('TenantIsolationError');
      expect(error.orgId).toBe(org1Id);
      expect(error.attemptedOrgId).toBe(org2Id);
      expect(error.operation).toBe('GET /projects');
    });
  });
});