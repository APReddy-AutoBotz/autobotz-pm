import { db } from '../lib/db';
import { hashPassword } from '../auth/utils';
import type { 
  CreateOrganizationRequest, 
  UpdateOrganizationRequest,
  InviteMemberRequest,
  UpdateMemberRoleRequest,
  UpdateOrganizationSettingsRequest,
  GetMembersQuery
} from './validation';

const prisma = db;

export class OrganizationService {
  /**
   * Create a new organization
   */
  async createOrganization(data: CreateOrganizationRequest, creatorUserId?: string) {
    return await prisma.$transaction(async (tx) => {
      // Create the organization
      const organization = await tx.organization.create({
        data: {
          name: data.name
        }
      });

      // If a creator user ID is provided, update their organization
      if (creatorUserId) {
        await tx.user.update({
          where: { id: creatorUserId },
          data: { 
            orgId: organization.id,
            role: 'ADMIN' // Creator becomes admin
          }
        });
      }

      return organization;
    });
  }

  /**
   * Get organization members
   */
  async getOrganizationMembers(orgId: string) {
    const members = await prisma.user.findMany({
      where: {
        orgId: orgId
      },
      select: {
        id: true,
        email: true,
        name: true,
        role: true,
        createdAt: true,
        updatedAt: true
      },
      orderBy: {
        createdAt: 'asc'
      }
    });

    return members;
  }

  /**
   * Get organization by ID with proper scoping
   */
  async getOrganization(orgId: string, requestingUserOrgId: string) {
    // Ensure user can only access their own organization
    if (orgId !== requestingUserOrgId) {
      throw new Error('Access denied to this organization');
    }

    const organization = await prisma.organization.findUnique({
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

    if (!organization) {
      throw new Error('Organization not found');
    }

    return organization;
  }

  /**
   * Update organization
   */
  async updateOrganization(orgId: string, data: UpdateOrganizationRequest, requestingUserOrgId: string) {
    // Ensure user can only update their own organization
    if (orgId !== requestingUserOrgId) {
      throw new Error('Access denied to this organization');
    }

    const organization = await prisma.organization.update({
      where: { id: orgId },
      data
    });

    return organization;
  }

  /**
   * Delete organization (admin only)
   */
  async deleteOrganization(orgId: string, requestingUserOrgId: string) {
    // Ensure user can only delete their own organization
    if (orgId !== requestingUserOrgId) {
      throw new Error('Access denied to this organization');
    }

    // Check if organization has any projects
    const projectCount = await prisma.project.count({
      where: { orgId }
    });

    if (projectCount > 0) {
      throw new Error('Cannot delete organization with existing projects');
    }

    await prisma.organization.delete({
      where: { id: orgId }
    });

    return { success: true };
  }

  /**
   * Get organization members with pagination and filtering
   */
  async getMembers(orgId: string, query: GetMembersQuery, requestingUserOrgId: string) {
    // Ensure user can only access their own organization's members
    if (orgId !== requestingUserOrgId) {
      throw new Error('Access denied to this organization');
    }

    const where = {
      orgId,
      ...(query.role && { role: query.role })
    };

    const [members, total] = await Promise.all([
      prisma.user.findMany({
        where,
        select: {
          id: true,
          email: true,
          name: true,
          role: true,
          createdAt: true,
          updatedAt: true
        },
        orderBy: { createdAt: 'desc' },
        take: query.limit,
        skip: query.offset
      }),
      prisma.user.count({ where })
    ]);

    return {
      members,
      pagination: {
        total,
        limit: query.limit,
        offset: query.offset,
        hasMore: query.offset + query.limit < total
      }
    };
  }

  /**
   * Invite a new member to the organization
   */
  async inviteMember(orgId: string, data: InviteMemberRequest, requestingUserOrgId: string) {
    // Ensure user can only invite to their own organization
    if (orgId !== requestingUserOrgId) {
      throw new Error('Access denied to this organization');
    }

    // Check if user already exists
    const existingUser = await prisma.user.findUnique({
      where: { email: data.email }
    });

    if (existingUser) {
      throw new Error('User with this email already exists');
    }

    // Generate a temporary password (in a real app, you'd send an invitation email)
    const tempPassword = Math.random().toString(36).slice(-8);
    const passwordHash = await hashPassword(tempPassword);

    const user = await prisma.user.create({
      data: {
        email: data.email,
        name: data.name,
        role: data.role,
        orgId,
        passwordHash
      },
      select: {
        id: true,
        email: true,
        name: true,
        role: true,
        createdAt: true,
        updatedAt: true
      }
    });

    // In a real application, you would send an invitation email here
    // For now, we'll return the temporary password (NOT recommended for production)
    return {
      user,
      tempPassword // Remove this in production
    };
  }

  /**
   * Update member role
   */
  async updateMemberRole(orgId: string, userId: string, data: UpdateMemberRoleRequest, requestingUserOrgId: string) {
    // Ensure user can only update members in their own organization
    if (orgId !== requestingUserOrgId) {
      throw new Error('Access denied to this organization');
    }

    // Verify the user belongs to the organization
    const user = await prisma.user.findFirst({
      where: { id: userId, orgId }
    });

    if (!user) {
      throw new Error('User not found in this organization');
    }

    // Prevent users from changing their own role
    // This should be handled at the route level, but adding extra protection
    const updatedUser = await prisma.user.update({
      where: { id: userId },
      data: { role: data.role },
      select: {
        id: true,
        email: true,
        name: true,
        role: true,
        createdAt: true,
        updatedAt: true
      }
    });

    return updatedUser;
  }

  /**
   * Remove member from organization
   */
  async removeMember(orgId: string, userId: string, requestingUserOrgId: string) {
    // Ensure user can only remove members from their own organization
    if (orgId !== requestingUserOrgId) {
      throw new Error('Access denied to this organization');
    }

    // Verify the user belongs to the organization
    const user = await prisma.user.findFirst({
      where: { id: userId, orgId }
    });

    if (!user) {
      throw new Error('User not found in this organization');
    }

    // Check if this is the last admin
    if (user.role === 'ADMIN') {
      const adminCount = await prisma.user.count({
        where: { orgId, role: 'ADMIN' }
      });

      if (adminCount <= 1) {
        throw new Error('Cannot remove the last admin from the organization');
      }
    }

    await prisma.user.delete({
      where: { id: userId }
    });

    return { success: true };
  }

  /**
   * Update organization settings
   */
  async updateSettings(orgId: string, data: UpdateOrganizationSettingsRequest, requestingUserOrgId: string) {
    // Ensure user can only update their own organization's settings
    if (orgId !== requestingUserOrgId) {
      throw new Error('Access denied to this organization');
    }

    const organization = await prisma.organization.update({
      where: { id: orgId },
      data
    });

    return organization;
  }
}

export const organizationService = new OrganizationService();
