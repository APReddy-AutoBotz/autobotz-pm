import { PrismaClient } from '@prisma/client';
import { 
  SCIMUser, 
  SCIMGroup, 
  SCIMListResponse, 
  SCIMError, 
  SCIMPatchRequest,
  SCIM_SCHEMAS 
} from './types';
import { SystemRole } from '../rbac/types';
import { RBACService } from '../rbac/service';
import { AuditService } from '../../audit/service';
import { logger } from '../../lib/logger';

export class SCIMService {
  constructor(
    private prisma: PrismaClient,
    private rbacService: RBACService,
    private auditService: AuditService
  ) {}

  // User Management
  async createUser(scimUser: SCIMUser, organizationId: string): Promise<SCIMUser> {
    try {
      // Validate required fields
      if (!scimUser.userName || !scimUser.emails?.[0]?.value) {
        throw new Error('userName and email are required');
      }

      const email = scimUser.emails[0].value;
      const existingUser = await this.prisma.user.findFirst({
        where: { email, orgId: organizationId }
      });

      if (existingUser) {
        throw new Error('User already exists');
      }

      // Create user
      const user = await this.prisma.user.create({
        data: {
          email,
          name: scimUser.name.formatted || `${scimUser.name.givenName} ${scimUser.name.familyName}`,
          orgId: organizationId,
          ssoId: scimUser.externalId,
          isActive: scimUser.active,
          preferences: JSON.stringify({
            scimManaged: true,
            scimId: scimUser.id
          })
        }
      });

      // Assign default role (Contributor)
      const defaultRole = await this.prisma.role.findFirst({
        where: { 
          name: SystemRole.CONTRIBUTOR, 
          organizationId,
          isSystemRole: true 
        }
      });

      if (defaultRole) {
        await this.rbacService.assignRole(user.id, defaultRole.id, organizationId, {
          grantedBy: 'system'
        });
      }

      await this.auditService.log({
        action: 'scim.user.created',
        entityType: 'user',
        entityId: user.id,
        metadata: { 
          scimId: scimUser.id,
          userName: scimUser.userName,
          email 
        },
        orgId: organizationId
      });

      return this.mapUserToSCIM(user);
    } catch (error) {
      logger.error('SCIM user creation failed', { error: error.message, organizationId });
      throw error;
    }
  }

  async getUser(userId: string, organizationId: string): Promise<SCIMUser> {
    const user = await this.prisma.user.findFirst({
      where: { id: userId, orgId: organizationId }
    });

    if (!user) {
      throw new Error('User not found');
    }

    return this.mapUserToSCIM(user);
  }

  async updateUser(userId: string, scimUser: SCIMUser, organizationId: string): Promise<SCIMUser> {
    const existingUser = await this.prisma.user.findFirst({
      where: { id: userId, orgId: organizationId }
    });

    if (!existingUser) {
      throw new Error('User not found');
    }

    const updatedUser = await this.prisma.user.update({
      where: { id: userId },
      data: {
        email: scimUser.emails?.[0]?.value || existingUser.email,
        name: scimUser.name.formatted || `${scimUser.name.givenName} ${scimUser.name.familyName}`,
        isActive: scimUser.active
      }
    });

    await this.auditService.log({
      action: 'scim.user.updated',
      entityType: 'user',
      entityId: userId,
      metadata: { 
        scimId: scimUser.id,
        changes: {
          email: scimUser.emails?.[0]?.value,
          name: scimUser.name.formatted,
          active: scimUser.active
        }
      },
      orgId: organizationId
    });

    return this.mapUserToSCIM(updatedUser);
  }

  async patchUser(userId: string, patchRequest: SCIMPatchRequest, organizationId: string): Promise<SCIMUser> {
    const user = await this.prisma.user.findFirst({
      where: { id: userId, orgId: organizationId }
    });

    if (!user) {
      throw new Error('User not found');
    }

    const updates: any = {};

    for (const operation of patchRequest.Operations) {
      switch (operation.op) {
        case 'replace':
          if (operation.path === 'active') {
            updates.isActive = operation.value;
          } else if (operation.path === 'emails[0].value') {
            updates.email = operation.value;
          } else if (operation.path === 'name.givenName') {
            const currentName = user.name.split(' ');
            updates.name = `${operation.value} ${currentName[1] || ''}`.trim();
          } else if (operation.path === 'name.familyName') {
            const currentName = user.name.split(' ');
            updates.name = `${currentName[0] || ''} ${operation.value}`.trim();
          }
          break;
        case 'add':
          // Handle add operations
          break;
        case 'remove':
          // Handle remove operations
          break;
      }
    }

    const updatedUser = await this.prisma.user.update({
      where: { id: userId },
      data: updates
    });

    await this.auditService.log({
      action: 'scim.user.patched',
      entityType: 'user',
      entityId: userId,
      metadata: { 
        operations: patchRequest.Operations,
        updates 
      },
      orgId: organizationId
    });

    return this.mapUserToSCIM(updatedUser);
  }

  async deleteUser(userId: string, organizationId: string): Promise<void> {
    const user = await this.prisma.user.findFirst({
      where: { id: userId, orgId: organizationId }
    });

    if (!user) {
      throw new Error('User not found');
    }

    // Soft delete - deactivate user
    await this.prisma.user.update({
      where: { id: userId },
      data: { isActive: false }
    });

    await this.auditService.log({
      action: 'scim.user.deleted',
      entityType: 'user',
      entityId: userId,
      metadata: { email: user.email },
      orgId: organizationId
    });
  }

  async listUsers(
    organizationId: string,
    startIndex: number = 1,
    count: number = 20,
    filter?: string
  ): Promise<SCIMListResponse<SCIMUser>> {
    const skip = Math.max(0, startIndex - 1);
    const take = Math.min(count, 100); // Max 100 per page

    let where: any = { orgId: organizationId };

    // Simple filter support
    if (filter) {
      const emailMatch = filter.match(/emails\s+eq\s+"([^"]+)"/);
      const userNameMatch = filter.match(/userName\s+eq\s+"([^"]+)"/);
      
      if (emailMatch) {
        where.email = emailMatch[1];
      } else if (userNameMatch) {
        where.email = userNameMatch[1]; // Assuming userName is email
      }
    }

    const [users, total] = await Promise.all([
      this.prisma.user.findMany({
        where,
        skip,
        take,
        orderBy: { createdAt: 'asc' }
      }),
      this.prisma.user.count({ where })
    ]);

    return {
      schemas: [SCIM_SCHEMAS.LIST_RESPONSE],
      totalResults: total,
      startIndex,
      itemsPerPage: users.length,
      Resources: users.map(user => this.mapUserToSCIM(user))
    };
  }

  // Group Management
  async createGroup(scimGroup: SCIMGroup, organizationId: string): Promise<SCIMGroup> {
    // For now, we'll map groups to roles
    const role = await this.rbacService.createCustomRole(
      scimGroup.displayName,
      [], // Empty permissions - will be managed separately
      organizationId,
      'scim',
      `SCIM managed group: ${scimGroup.displayName}`
    );

    await this.auditService.log({
      action: 'scim.group.created',
      entityType: 'role',
      entityId: role.id,
      metadata: { 
        scimId: scimGroup.id,
        displayName: scimGroup.displayName 
      },
      orgId: organizationId
    });

    return this.mapRoleToSCIMGroup(role);
  }

  async getGroup(groupId: string, organizationId: string): Promise<SCIMGroup> {
    const role = await this.prisma.role.findFirst({
      where: { id: groupId, organizationId }
    });

    if (!role) {
      throw new Error('Group not found');
    }

    return this.mapRoleToSCIMGroup(role);
  }

  async listGroups(
    organizationId: string,
    startIndex: number = 1,
    count: number = 20
  ): Promise<SCIMListResponse<SCIMGroup>> {
    const skip = Math.max(0, startIndex - 1);
    const take = Math.min(count, 100);

    const [roles, total] = await Promise.all([
      this.prisma.role.findMany({
        where: { organizationId, isSystemRole: false },
        skip,
        take,
        orderBy: { createdAt: 'asc' }
      }),
      this.prisma.role.count({ 
        where: { organizationId, isSystemRole: false } 
      })
    ]);

    return {
      schemas: [SCIM_SCHEMAS.LIST_RESPONSE],
      totalResults: total,
      startIndex,
      itemsPerPage: roles.length,
      Resources: roles.map(role => this.mapRoleToSCIMGroup(role))
    };
  }

  // Utility methods
  private mapUserToSCIM(user: any): SCIMUser {
    const nameParts = user.name.split(' ');
    
    return {
      id: user.id,
      userName: user.email,
      name: {
        givenName: nameParts[0] || '',
        familyName: nameParts.slice(1).join(' ') || '',
        formatted: user.name
      },
      emails: [{
        value: user.email,
        type: 'work',
        primary: true
      }],
      active: user.isActive,
      meta: {
        resourceType: 'User',
        created: user.createdAt.toISOString(),
        lastModified: user.updatedAt.toISOString(),
        location: `/scim/v2/Users/${user.id}`
      },
      schemas: [SCIM_SCHEMAS.USER],
      externalId: user.ssoId
    };
  }

  private mapRoleToSCIMGroup(role: any): SCIMGroup {
    return {
      id: role.id,
      displayName: role.name,
      meta: {
        resourceType: 'Group',
        created: role.createdAt.toISOString(),
        lastModified: role.updatedAt.toISOString(),
        location: `/scim/v2/Groups/${role.id}`
      },
      schemas: [SCIM_SCHEMAS.GROUP]
    };
  }

  createSCIMError(status: string, detail: string, scimType?: string): SCIMError {
    return {
      schemas: [SCIM_SCHEMAS.ERROR],
      status,
      detail,
      scimType
    };
  }
}