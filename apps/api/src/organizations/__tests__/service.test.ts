import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { PrismaClient } from '@prisma/client';
import { OrganizationService } from '../service.js';

// Mock Prisma
vi.mock('@autobotz-pm/db');
const mockPrisma = {
  organization: {
    create: vi.fn(),
    findUnique: vi.fn(),
    update: vi.fn(),
    delete: vi.fn(),
  },
  user: {
    findUnique: vi.fn(),
    findFirst: vi.fn(),
    findMany: vi.fn(),
    count: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    delete: vi.fn(),
  },
  project: {
    count: vi.fn(),
  },
  $transaction: vi.fn(),
};

vi.mocked(PrismaClient).mockImplementation(() => mockPrisma as any);

describe('OrganizationService', () => {
  let service: OrganizationService;

  beforeEach(() => {
    service = new OrganizationService();
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.resetAllMocks();
  });

  describe('createOrganization', () => {
    it('should create organization without creator', async () => {
      const orgData = { name: 'Test Org' };
      const mockOrg = { id: 'org1', name: 'Test Org', createdAt: new Date(), updatedAt: new Date() };

      mockPrisma.$transaction.mockImplementation(async (callback) => {
        const mockTx = {
          organization: {
            create: vi.fn().mockResolvedValue(mockOrg),
          },
          user: {
            update: vi.fn(),
          },
        };
        return callback(mockTx);
      });

      const result = await service.createOrganization(orgData);

      expect(result).toEqual(mockOrg);
      expect(mockPrisma.$transaction).toHaveBeenCalledOnce();
    });

    it('should create organization with creator and make them admin', async () => {
      const orgData = { name: 'Test Org' };
      const creatorId = 'user1';
      const mockOrg = { id: 'org1', name: 'Test Org', createdAt: new Date(), updatedAt: new Date() };

      mockPrisma.$transaction.mockImplementation(async (callback) => {
        const mockTx = {
          organization: {
            create: vi.fn().mockResolvedValue(mockOrg),
          },
          user: {
            update: vi.fn().mockResolvedValue({}),
          },
        };
        return callback(mockTx);
      });

      const result = await service.createOrganization(orgData, creatorId);

      expect(result).toEqual(mockOrg);
      expect(mockPrisma.$transaction).toHaveBeenCalledOnce();
    });
  });

  describe('getOrganization', () => {
    it('should get organization when user has access', async () => {
      const orgId = 'org1';
      const userOrgId = 'org1';
      const mockOrg = {
        id: 'org1',
        name: 'Test Org',
        createdAt: new Date(),
        updatedAt: new Date(),
        _count: { users: 5, projects: 3 }
      };

      mockPrisma.organization.findUnique.mockResolvedValue(mockOrg);

      const result = await service.getOrganization(orgId, userOrgId);

      expect(result).toEqual(mockOrg);
      expect(mockPrisma.organization.findUnique).toHaveBeenCalledWith({
        where: { id: orgId },
        include: {
          _count: {
            select: {
              users: true,
              projects: true
            }
          }
        }
      });
    });

    it('should throw error when user tries to access different organization', async () => {
      const orgId = 'org1';
      const userOrgId = 'org2';

      await expect(service.getOrganization(orgId, userOrgId))
        .rejects.toThrow('Access denied to this organization');
    });

    it('should throw error when organization not found', async () => {
      const orgId = 'org1';
      const userOrgId = 'org1';

      mockPrisma.organization.findUnique.mockResolvedValue(null);

      await expect(service.getOrganization(orgId, userOrgId))
        .rejects.toThrow('Organization not found');
    });
  });

  describe('updateOrganization', () => {
    it('should update organization when user has access', async () => {
      const orgId = 'org1';
      const userOrgId = 'org1';
      const updateData = { name: 'Updated Org' };
      const mockOrg = { id: 'org1', name: 'Updated Org', createdAt: new Date(), updatedAt: new Date() };

      mockPrisma.organization.update.mockResolvedValue(mockOrg);

      const result = await service.updateOrganization(orgId, updateData, userOrgId);

      expect(result).toEqual(mockOrg);
      expect(mockPrisma.organization.update).toHaveBeenCalledWith({
        where: { id: orgId },
        data: updateData
      });
    });

    it('should throw error when user tries to update different organization', async () => {
      const orgId = 'org1';
      const userOrgId = 'org2';
      const updateData = { name: 'Updated Org' };

      await expect(service.updateOrganization(orgId, updateData, userOrgId))
        .rejects.toThrow('Access denied to this organization');
    });
  });

  describe('deleteOrganization', () => {
    it('should delete organization when no projects exist', async () => {
      const orgId = 'org1';
      const userOrgId = 'org1';

      mockPrisma.project.count.mockResolvedValue(0);
      mockPrisma.organization.delete.mockResolvedValue({});

      const result = await service.deleteOrganization(orgId, userOrgId);

      expect(result).toEqual({ success: true });
      expect(mockPrisma.organization.delete).toHaveBeenCalledWith({
        where: { id: orgId }
      });
    });

    it('should throw error when organization has projects', async () => {
      const orgId = 'org1';
      const userOrgId = 'org1';

      mockPrisma.project.count.mockResolvedValue(2);

      await expect(service.deleteOrganization(orgId, userOrgId))
        .rejects.toThrow('Cannot delete organization with existing projects');
    });

    it('should throw error when user tries to delete different organization', async () => {
      const orgId = 'org1';
      const userOrgId = 'org2';

      await expect(service.deleteOrganization(orgId, userOrgId))
        .rejects.toThrow('Access denied to this organization');
    });
  });

  describe('getMembers', () => {
    it('should get members with pagination', async () => {
      const orgId = 'org1';
      const userOrgId = 'org1';
      const query = { limit: 10, offset: 0 };
      const mockMembers = [
        { id: 'user1', email: 'user1@test.com', name: 'User 1', role: 'ADMIN', createdAt: new Date(), updatedAt: new Date() },
        { id: 'user2', email: 'user2@test.com', name: 'User 2', role: 'MEMBER', createdAt: new Date(), updatedAt: new Date() }
      ];

      mockPrisma.user.findMany.mockResolvedValue(mockMembers);
      mockPrisma.user.count.mockResolvedValue(2);

      const result = await service.getMembers(orgId, query, userOrgId);

      expect(result.members).toEqual(mockMembers);
      expect(result.pagination).toEqual({
        total: 2,
        limit: 10,
        offset: 0,
        hasMore: false
      });
    });

    it('should filter members by role', async () => {
      const orgId = 'org1';
      const userOrgId = 'org1';
      const query = { limit: 10, offset: 0, role: 'ADMIN' as const };

      mockPrisma.user.findMany.mockResolvedValue([]);
      mockPrisma.user.count.mockResolvedValue(0);

      await service.getMembers(orgId, query, userOrgId);

      expect(mockPrisma.user.findMany).toHaveBeenCalledWith({
        where: { orgId, role: 'ADMIN' },
        select: {
          id: true,
          email: true,
          name: true,
          role: true,
          createdAt: true,
          updatedAt: true
        },
        orderBy: { createdAt: 'desc' },
        take: 10,
        skip: 0
      });
    });

    it('should throw error when user tries to access different organization members', async () => {
      const orgId = 'org1';
      const userOrgId = 'org2';
      const query = { limit: 10, offset: 0 };

      await expect(service.getMembers(orgId, query, userOrgId))
        .rejects.toThrow('Access denied to this organization');
    });
  });

  describe('inviteMember', () => {
    it('should invite new member successfully', async () => {
      const orgId = 'org1';
      const userOrgId = 'org1';
      const inviteData = { email: 'new@test.com', name: 'New User', role: 'MEMBER' as const };
      const mockUser = {
        id: 'user3',
        email: 'new@test.com',
        name: 'New User',
        role: 'MEMBER',
        createdAt: new Date(),
        updatedAt: new Date()
      };

      mockPrisma.user.findUnique.mockResolvedValue(null); // User doesn't exist
      mockPrisma.user.create.mockResolvedValue(mockUser);

      const result = await service.inviteMember(orgId, inviteData, userOrgId);

      expect(result.user).toEqual(mockUser);
      expect(result.tempPassword).toBeDefined();
      expect(typeof result.tempPassword).toBe('string');
    });

    it('should throw error when user already exists', async () => {
      const orgId = 'org1';
      const userOrgId = 'org1';
      const inviteData = { email: 'existing@test.com', name: 'Existing User', role: 'MEMBER' as const };

      mockPrisma.user.findUnique.mockResolvedValue({ id: 'existing' });

      await expect(service.inviteMember(orgId, inviteData, userOrgId))
        .rejects.toThrow('User with this email already exists');
    });

    it('should throw error when user tries to invite to different organization', async () => {
      const orgId = 'org1';
      const userOrgId = 'org2';
      const inviteData = { email: 'new@test.com', name: 'New User', role: 'MEMBER' as const };

      await expect(service.inviteMember(orgId, inviteData, userOrgId))
        .rejects.toThrow('Access denied to this organization');
    });
  });

  describe('updateMemberRole', () => {
    it('should update member role successfully', async () => {
      const orgId = 'org1';
      const userId = 'user2';
      const userOrgId = 'org1';
      const roleData = { role: 'ADMIN' as const };
      const mockUser = {
        id: 'user2',
        email: 'user2@test.com',
        name: 'User 2',
        role: 'ADMIN',
        createdAt: new Date(),
        updatedAt: new Date()
      };

      mockPrisma.user.findFirst.mockResolvedValue({ id: 'user2', orgId: 'org1' });
      mockPrisma.user.update.mockResolvedValue(mockUser);

      const result = await service.updateMemberRole(orgId, userId, roleData, userOrgId);

      expect(result).toEqual(mockUser);
      expect(mockPrisma.user.update).toHaveBeenCalledWith({
        where: { id: userId },
        data: { role: 'ADMIN' },
        select: {
          id: true,
          email: true,
          name: true,
          role: true,
          createdAt: true,
          updatedAt: true
        }
      });
    });

    it('should throw error when user not found in organization', async () => {
      const orgId = 'org1';
      const userId = 'user2';
      const userOrgId = 'org1';
      const roleData = { role: 'ADMIN' as const };

      mockPrisma.user.findFirst.mockResolvedValue(null);

      await expect(service.updateMemberRole(orgId, userId, roleData, userOrgId))
        .rejects.toThrow('User not found in this organization');
    });
  });

  describe('removeMember', () => {
    it('should remove member successfully', async () => {
      const orgId = 'org1';
      const userId = 'user2';
      const userOrgId = 'org1';

      mockPrisma.user.findFirst.mockResolvedValue({ id: 'user2', role: 'MEMBER' });
      mockPrisma.user.delete.mockResolvedValue({});

      const result = await service.removeMember(orgId, userId, userOrgId);

      expect(result).toEqual({ success: true });
      expect(mockPrisma.user.delete).toHaveBeenCalledWith({
        where: { id: userId }
      });
    });

    it('should throw error when trying to remove last admin', async () => {
      const orgId = 'org1';
      const userId = 'user1';
      const userOrgId = 'org1';

      mockPrisma.user.findFirst.mockResolvedValue({ id: 'user1', role: 'ADMIN' });
      mockPrisma.user.count.mockResolvedValue(1); // Only one admin

      await expect(service.removeMember(orgId, userId, userOrgId))
        .rejects.toThrow('Cannot remove the last admin from the organization');
    });

    it('should throw error when user not found in organization', async () => {
      const orgId = 'org1';
      const userId = 'user2';
      const userOrgId = 'org1';

      mockPrisma.user.findFirst.mockResolvedValue(null);

      await expect(service.removeMember(orgId, userId, userOrgId))
        .rejects.toThrow('User not found in this organization');
    });
  });
});
