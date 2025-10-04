import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { PrismaClient } from '@prisma/client';
import { RBACService } from '../rbac/service';
import { AuditService } from '../../audit/service';
import { SystemRole, Resource, Action, Scope } from '../rbac/types';

describe('RBAC Integration Tests', () => {
  let prisma: PrismaClient;
  let rbacService: RBACService;
  let auditService: AuditService;
  let testOrgId: string;
  let testUserId: string;
  let testProjectId: string;

  beforeEach(async () => {
    prisma = new PrismaClient();
    auditService = new AuditService(prisma);
    rbacService = new RBACService(prisma, auditService);

    // Create test organization
    const org = await prisma.organization.create({
      data: {
        name: 'Test RBAC Org',
        slug: 'test-rbac-org'
      }
    });
    testOrgId = org.id;

    // Create test user
    const user = await prisma.user.create({
      data: {
        email: 'test@example.com',
        name: 'Test User',
        orgId: testOrgId
      }
    });
    testUserId = user.id;

    // Create test project
    const project = await prisma.project.create({
      data: {
        name: 'Test Project',
        orgId: testOrgId,
        createdBy: testUserId
      }
    });
    testProjectId = project.id;

    // Initialize system roles
    await rbacService.initializeSystemRoles(testOrgId);
  });

  afterEach(async () => {
    await prisma.organization.deleteMany();
    await prisma.user.deleteMany();
    await prisma.project.deleteMany();
    await prisma.role.deleteMany();
    await prisma.userRole.deleteMany();
    await prisma.$disconnect();
  });

  describe('System Role Initialization', () => {
    it('should create all system roles', async () => {
      const roles = await prisma.role.findMany({
        where: { organizationId: testOrgId, isSystemRole: true }
      });

      expect(roles).toHaveLength(5);
      
      const roleNames = roles.map(r => r.name);
      expect(roleNames).toContain(SystemRole.OWNER);
      expect(roleNames).toContain(SystemRole.ADMIN);
      expect(roleNames).toContain(SystemRole.MANAGER);
      expect(roleNames).toContain(SystemRole.CONTRIBUTOR);
      expect(roleNames).toContain(SystemRole.VIEWER);
    });

    it('should not duplicate system roles on re-initialization', async () => {
      await rbacService.initializeSystemRoles(testOrgId);
      
      const roles = await prisma.role.findMany({
        where: { organizationId: testOrgId, isSystemRole: true }
      });

      expect(roles).toHaveLength(5);
    });
  });

  describe('Role Assignment', () => {
    it('should assign organization-level role to user', async () => {
      const adminRole = await prisma.role.findFirst({
        where: { name: SystemRole.ADMIN, organizationId: testOrgId }
      });

      const userRole = await rbacService.assignRole(testUserId, adminRole!.id, testOrgId, {
        grantedBy: 'system'
      });

      expect(userRole.userId).toBe(testUserId);
      expect(userRole.roleId).toBe(adminRole!.id);
      expect(userRole.organizationId).toBe(testOrgId);
      expect(userRole.projectId).toBeNull();
    });

    it('should assign project-level role to user', async () => {
      const managerRole = await prisma.role.findFirst({
        where: { name: SystemRole.MANAGER, organizationId: testOrgId }
      });

      const userRole = await rbacService.assignRole(testUserId, managerRole!.id, testOrgId, {
        projectId: testProjectId,
        grantedBy: 'system'
      });

      expect(userRole.projectId).toBe(testProjectId);
    });

    it('should prevent duplicate role assignments', async () => {
      const contributorRole = await prisma.role.findFirst({
        where: { name: SystemRole.CONTRIBUTOR, organizationId: testOrgId }
      });

      await rbacService.assignRole(testUserId, contributorRole!.id, testOrgId, {
        grantedBy: 'system'
      });

      await expect(
        rbacService.assignRole(testUserId, contributorRole!.id, testOrgId, {
          grantedBy: 'system'
        })
      ).rejects.toThrow('User already has this role assignment');
    });

    it('should assign role with expiration', async () => {
      const viewerRole = await prisma.role.findFirst({
        where: { name: SystemRole.VIEWER, organizationId: testOrgId }
      });

      const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000); // 30 days

      const userRole = await rbacService.assignRole(testUserId, viewerRole!.id, testOrgId, {
        grantedBy: 'system',
        expiresAt
      });

      expect(userRole.expiresAt).toEqual(expiresAt);
    });
  });

  describe('Role Revocation', () => {
    it('should revoke user role', async () => {
      const contributorRole = await prisma.role.findFirst({
        where: { name: SystemRole.CONTRIBUTOR, organizationId: testOrgId }
      });

      await rbacService.assignRole(testUserId, contributorRole!.id, testOrgId, {
        grantedBy: 'system'
      });

      await rbacService.revokeRole(testUserId, contributorRole!.id, testOrgId, {
        revokedBy: 'admin'
      });

      const userRoles = await prisma.userRole.findMany({
        where: { userId: testUserId, roleId: contributorRole!.id }
      });

      expect(userRoles).toHaveLength(0);
    });

    it('should handle revoking non-existent role assignment', async () => {
      const adminRole = await prisma.role.findFirst({
        where: { name: SystemRole.ADMIN, organizationId: testOrgId }
      });

      await expect(
        rbacService.revokeRole(testUserId, adminRole!.id, testOrgId, {
          revokedBy: 'admin'
        })
      ).rejects.toThrow('Role assignment not found');
    });
  });

  describe('Permission Checking', () => {
    it('should grant permissions based on system roles', async () => {
      const adminRole = await prisma.role.findFirst({
        where: { name: SystemRole.ADMIN, organizationId: testOrgId }
      });

      await rbacService.assignRole(testUserId, adminRole!.id, testOrgId, {
        grantedBy: 'system'
      });

      const hasPermission = await rbacService.checkPermission(
        testUserId,
        Resource.PROJECT,
        Action.CREATE,
        {
          userId: testUserId,
          organizationId: testOrgId
        }
      );

      expect(hasPermission).toBe(true);
    });

    it('should deny permissions for insufficient roles', async () => {
      const viewerRole = await prisma.role.findFirst({
        where: { name: SystemRole.VIEWER, organizationId: testOrgId }
      });

      await rbacService.assignRole(testUserId, viewerRole!.id, testOrgId, {
        grantedBy: 'system'
      });

      const hasPermission = await rbacService.checkPermission(
        testUserId,
        Resource.PROJECT,
        Action.DELETE,
        {
          userId: testUserId,
          organizationId: testOrgId
        }
      );

      expect(hasPermission).toBe(false);
    });

    it('should respect project-level permissions', async () => {
      const managerRole = await prisma.role.findFirst({
        where: { name: SystemRole.MANAGER, organizationId: testOrgId }
      });

      await rbacService.assignRole(testUserId, managerRole!.id, testOrgId, {
        projectId: testProjectId,
        grantedBy: 'system'
      });

      const hasPermission = await rbacService.checkPermission(
        testUserId,
        Resource.TASK,
        Action.CREATE,
        {
          userId: testUserId,
          organizationId: testOrgId,
          projectId: testProjectId
        }
      );

      expect(hasPermission).toBe(true);
    });

    it('should allow resource owners to access their own resources', async () => {
      const contributorRole = await prisma.role.findFirst({
        where: { name: SystemRole.CONTRIBUTOR, organizationId: testOrgId }
      });

      await rbacService.assignRole(testUserId, contributorRole!.id, testOrgId, {
        grantedBy: 'system'
      });

      const hasPermission = await rbacService.checkPermission(
        testUserId,
        Resource.DOCUMENT,
        Action.UPDATE,
        {
          userId: testUserId,
          organizationId: testOrgId,
          resourceOwnerId: testUserId
        }
      );

      expect(hasPermission).toBe(true);
    });

    it('should handle expired role assignments', async () => {
      const contributorRole = await prisma.role.findFirst({
        where: { name: SystemRole.CONTRIBUTOR, organizationId: testOrgId }
      });

      const expiredDate = new Date(Date.now() - 24 * 60 * 60 * 1000); // Yesterday

      await rbacService.assignRole(testUserId, contributorRole!.id, testOrgId, {
        grantedBy: 'system',
        expiresAt: expiredDate
      });

      const permissions = await rbacService.getUserPermissions(testUserId, testOrgId);
      expect(permissions).toHaveLength(0);
    });
  });

  describe('Custom Roles', () => {
    it('should create custom role with specific permissions', async () => {
      const customPermissions = [
        { resource: Resource.DOCUMENT, action: Action.READ, scope: Scope.PROJECT },
        { resource: Resource.DOCUMENT, action: Action.CREATE, scope: Scope.PROJECT }
      ];

      const customRole = await rbacService.createCustomRole(
        'Document Editor',
        customPermissions,
        testOrgId,
        testUserId,
        'Custom role for document editing'
      );

      expect(customRole.name).toBe('Document Editor');
      expect(customRole.isSystemRole).toBe(false);
      expect(JSON.parse(customRole.permissions)).toEqual(customPermissions);
    });

    it('should assign and use custom role', async () => {
      const customPermissions = [
        { resource: Resource.TASK, action: Action.READ, scope: Scope.ORGANIZATION }
      ];

      const customRole = await rbacService.createCustomRole(
        'Task Reader',
        customPermissions,
        testOrgId,
        testUserId
      );

      await rbacService.assignRole(testUserId, customRole.id, testOrgId, {
        grantedBy: 'admin'
      });

      const hasPermission = await rbacService.checkPermission(
        testUserId,
        Resource.TASK,
        Action.READ,
        {
          userId: testUserId,
          organizationId: testOrgId
        }
      );

      expect(hasPermission).toBe(true);
    });
  });

  describe('Share Links', () => {
    it('should create secure share link', async () => {
      const permissions = [
        { resource: Resource.DOCUMENT, action: Action.READ, scope: Scope.OWN }
      ];

      const shareLink = await rbacService.createShareLink(
        Resource.DOCUMENT,
        'doc123',
        permissions,
        testUserId,
        testOrgId
      );

      expect(shareLink.token).toBeDefined();
      expect(shareLink.token).toHaveLength(64); // 32 bytes hex = 64 chars
      expect(shareLink.resourceType).toBe(Resource.DOCUMENT);
      expect(shareLink.resourceId).toBe('doc123');
      expect(shareLink.isActive).toBe(true);
    });

    it('should validate active share link', async () => {
      const permissions = [
        { resource: Resource.DOCUMENT, action: Action.READ, scope: Scope.OWN }
      ];

      const shareLink = await rbacService.createShareLink(
        Resource.DOCUMENT,
        'doc456',
        permissions,
        testUserId,
        testOrgId
      );

      const validation = await rbacService.validateShareLink(shareLink.token);

      expect(validation.isValid).toBe(true);
      expect(validation.permissions).toEqual(permissions);
      expect(validation.resourceId).toBe('doc456');
    });

    it('should reject expired share link', async () => {
      const permissions = [
        { resource: Resource.DOCUMENT, action: Action.READ, scope: Scope.OWN }
      ];

      const expiredDate = new Date(Date.now() - 24 * 60 * 60 * 1000); // Yesterday

      const shareLink = await rbacService.createShareLink(
        Resource.DOCUMENT,
        'doc789',
        permissions,
        testUserId,
        testOrgId,
        expiredDate
      );

      const validation = await rbacService.validateShareLink(shareLink.token);

      expect(validation.isValid).toBe(false);
    });

    it('should track share link access', async () => {
      const permissions = [
        { resource: Resource.DOCUMENT, action: Action.READ, scope: Scope.OWN }
      ];

      const shareLink = await rbacService.createShareLink(
        Resource.DOCUMENT,
        'doc_access_test',
        permissions,
        testUserId,
        testOrgId
      );

      // Access the link multiple times
      await rbacService.validateShareLink(shareLink.token);
      await rbacService.validateShareLink(shareLink.token);

      const updatedLink = await prisma.shareLink.findUnique({
        where: { token: shareLink.token }
      });

      expect(updatedLink?.accessCount).toBe(2);
      expect(updatedLink?.lastAccessed).toBeDefined();
    });
  });

  describe('Permission Aggregation', () => {
    it('should aggregate permissions from multiple roles', async () => {
      const contributorRole = await prisma.role.findFirst({
        where: { name: SystemRole.CONTRIBUTOR, organizationId: testOrgId }
      });

      const managerRole = await prisma.role.findFirst({
        where: { name: SystemRole.MANAGER, organizationId: testOrgId }
      });

      // Assign both roles
      await rbacService.assignRole(testUserId, contributorRole!.id, testOrgId, {
        grantedBy: 'system'
      });

      await rbacService.assignRole(testUserId, managerRole!.id, testOrgId, {
        projectId: testProjectId,
        grantedBy: 'system'
      });

      const permissions = await rbacService.getUserPermissions(testUserId, testOrgId, testProjectId);

      // Should have permissions from both roles
      expect(permissions.length).toBeGreaterThan(0);
      
      // Check for specific permissions from different roles
      const hasContributorPermission = permissions.some(p => 
        p.resource === Resource.DOCUMENT && p.action === Action.CREATE && p.scope === Scope.PROJECT
      );
      
      const hasManagerPermission = permissions.some(p => 
        p.resource === Resource.BOARD && p.action === Action.DELETE && p.scope === Scope.PROJECT
      );

      expect(hasContributorPermission).toBe(true);
      expect(hasManagerPermission).toBe(true);
    });

    it('should deduplicate identical permissions', async () => {
      // Create two custom roles with overlapping permissions
      const permissions1 = [
        { resource: Resource.TASK, action: Action.READ, scope: Scope.PROJECT },
        { resource: Resource.TASK, action: Action.CREATE, scope: Scope.PROJECT }
      ];

      const permissions2 = [
        { resource: Resource.TASK, action: Action.READ, scope: Scope.PROJECT }, // Duplicate
        { resource: Resource.TASK, action: Action.UPDATE, scope: Scope.PROJECT }
      ];

      const role1 = await rbacService.createCustomRole('Role 1', permissions1, testOrgId, testUserId);
      const role2 = await rbacService.createCustomRole('Role 2', permissions2, testOrgId, testUserId);

      await rbacService.assignRole(testUserId, role1.id, testOrgId, { grantedBy: 'system' });
      await rbacService.assignRole(testUserId, role2.id, testOrgId, { grantedBy: 'system' });

      const userPermissions = await rbacService.getUserPermissions(testUserId, testOrgId);

      // Should have 3 unique permissions (READ should not be duplicated)
      const taskPermissions = userPermissions.filter(p => p.resource === Resource.TASK);
      expect(taskPermissions).toHaveLength(3);

      const actions = taskPermissions.map(p => p.action);
      expect(actions).toContain(Action.READ);
      expect(actions).toContain(Action.CREATE);
      expect(actions).toContain(Action.UPDATE);
    });
  });
});