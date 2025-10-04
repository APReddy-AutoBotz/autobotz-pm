import { PrismaClient } from '@prisma/client';
import { 
  SystemRole, 
  Resource, 
  Action, 
  Scope, 
  Permission, 
  RBACRole, 
  UserRole, 
  PermissionContext,
  ShareLink 
} from './types';
import { getSystemRolePermissions, hasPermission } from './permissions';
import { AuditService } from '../../audit/service';
import { logger } from '../../lib/logger';

export class RBACService {
  constructor(
    private prisma: PrismaClient,
    private auditService: AuditService
  ) {}

  async initializeSystemRoles(organizationId: string): Promise<void> {
    const systemRoles = Object.values(SystemRole);
    
    for (const role of systemRoles) {
      const permissions = getSystemRolePermissions(role);
      
      await this.prisma.role.upsert({
        where: {
          name_organizationId: {
            name: role,
            organizationId
          }
        },
        update: {
          permissions: JSON.stringify(permissions)
        },
        create: {
          name: role,
          organizationId,
          permissions: JSON.stringify(permissions),
          isSystemRole: true,
          description: this.getSystemRoleDescription(role)
        }
      });
    }
  }

  async assignRole(userId: string, roleId: string, organizationId: string, options: {
    projectId?: string;
    grantedBy: string;
    expiresAt?: Date;
  }): Promise<UserRole> {
    // Verify role exists and belongs to organization
    const role = await this.prisma.role.findFirst({
      where: { id: roleId, organizationId }
    });
    
    if (!role) {
      throw new Error('Role not found or does not belong to organization');
    }

    // Check if user already has this role in this context
    const existingAssignment = await this.prisma.userRole.findFirst({
      where: {
        userId,
        roleId,
        organizationId,
        projectId: options.projectId || null
      }
    });

    if (existingAssignment) {
      throw new Error('User already has this role assignment');
    }

    const userRole = await this.prisma.userRole.create({
      data: {
        userId,
        roleId,
        organizationId,
        projectId: options.projectId,
        grantedBy: options.grantedBy,
        expiresAt: options.expiresAt
      }
    });

    await this.auditService.log({
      action: 'rbac.role.assigned',
      entityType: 'user',
      entityId: userId,
      metadata: { 
        roleId, 
        roleName: role.name,
        projectId: options.projectId,
        grantedBy: options.grantedBy 
      },
      orgId: organizationId,
      userId: options.grantedBy
    });

    return userRole;
  }

  async revokeRole(userId: string, roleId: string, organizationId: string, options: {
    projectId?: string;
    revokedBy: string;
  }): Promise<void> {
    const deleted = await this.prisma.userRole.deleteMany({
      where: {
        userId,
        roleId,
        organizationId,
        projectId: options.projectId || null
      }
    });

    if (deleted.count === 0) {
      throw new Error('Role assignment not found');
    }

    const role = await this.prisma.role.findUnique({ where: { id: roleId } });

    await this.auditService.log({
      action: 'rbac.role.revoked',
      entityType: 'user',
      entityId: userId,
      metadata: { 
        roleId, 
        roleName: role?.name,
        projectId: options.projectId,
        revokedBy: options.revokedBy 
      },
      orgId: organizationId,
      userId: options.revokedBy
    });
  }

  async getUserPermissions(userId: string, organizationId: string, projectId?: string): Promise<Permission[]> {
    // Get user's role assignments
    const userRoles = await this.prisma.userRole.findMany({
      where: {
        userId,
        organizationId,
        OR: [
          { projectId: null }, // Organization-level roles
          { projectId } // Project-level roles
        ],
        OR: [
          { expiresAt: null },
          { expiresAt: { gt: new Date() } }
        ]
      },
      include: {
        role: true
      }
    });

    // Aggregate permissions from all roles
    const allPermissions: Permission[] = [];
    
    for (const userRole of userRoles) {
      const rolePermissions = JSON.parse(userRole.role.permissions) as Permission[];
      allPermissions.push(...rolePermissions);
    }

    // Remove duplicates
    return this.deduplicatePermissions(allPermissions);
  }

  async checkPermission(
    userId: string, 
    resource: Resource, 
    action: Action, 
    context: PermissionContext
  ): Promise<boolean> {
    const userPermissions = await this.getUserPermissions(
      userId, 
      context.organizationId, 
      context.projectId
    );

    // Check direct permissions
    if (hasPermission(userPermissions, resource, action, { 
      scope: this.determineScope(context),
      conditions: context.metadata 
    })) {
      return true;
    }

    // Check resource ownership for OWN scope
    if (context.resourceOwnerId === userId) {
      return hasPermission(userPermissions, resource, action, { scope: Scope.OWN });
    }

    return false;
  }

  async createCustomRole(
    name: string, 
    permissions: Permission[], 
    organizationId: string, 
    createdBy: string,
    description?: string
  ): Promise<RBACRole> {
    const role = await this.prisma.role.create({
      data: {
        name,
        organizationId,
        permissions: JSON.stringify(permissions),
        isSystemRole: false,
        description
      }
    });

    await this.auditService.log({
      action: 'rbac.role.created',
      entityType: 'role',
      entityId: role.id,
      metadata: { name, permissionCount: permissions.length },
      orgId: organizationId,
      userId: createdBy
    });

    return role;
  }

  async createShareLink(
    resourceType: Resource,
    resourceId: string,
    permissions: Permission[],
    createdBy: string,
    organizationId: string,
    expiresAt?: Date
  ): Promise<ShareLink> {
    const token = this.generateSecureToken();
    
    const shareLink = await this.prisma.shareLink.create({
      data: {
        token,
        resourceType,
        resourceId,
        permissions: JSON.stringify(permissions),
        createdBy,
        organizationId,
        expiresAt,
        accessCount: 0,
        isActive: true
      }
    });

    await this.auditService.log({
      action: 'rbac.share_link.created',
      entityType: resourceType,
      entityId: resourceId,
      metadata: { 
        token: token.substring(0, 8) + '...',
        expiresAt: expiresAt?.toISOString() 
      },
      orgId: organizationId,
      userId: createdBy
    });

    return shareLink;
  }

  async validateShareLink(token: string): Promise<{ isValid: boolean; permissions?: Permission[]; resourceId?: string }> {
    const shareLink = await this.prisma.shareLink.findUnique({
      where: { token }
    });

    if (!shareLink || !shareLink.isActive) {
      return { isValid: false };
    }

    if (shareLink.expiresAt && shareLink.expiresAt < new Date()) {
      await this.prisma.shareLink.update({
        where: { id: shareLink.id },
        data: { isActive: false }
      });
      return { isValid: false };
    }

    // Update access count
    await this.prisma.shareLink.update({
      where: { id: shareLink.id },
      data: { 
        accessCount: { increment: 1 },
        lastAccessed: new Date()
      }
    });

    return {
      isValid: true,
      permissions: JSON.parse(shareLink.permissions),
      resourceId: shareLink.resourceId
    };
  }

  private deduplicatePermissions(permissions: Permission[]): Permission[] {
    const seen = new Set<string>();
    return permissions.filter(permission => {
      const key = `${permission.resource}:${permission.action}:${permission.scope}`;
      if (seen.has(key)) {
        return false;
      }
      seen.add(key);
      return true;
    });
  }

  private determineScope(context: PermissionContext): Scope {
    if (context.projectId) return Scope.PROJECT;
    return Scope.ORGANIZATION;
  }

  private generateSecureToken(): string {
    const crypto = require('crypto');
    return crypto.randomBytes(32).toString('hex');
  }

  private getSystemRoleDescription(role: SystemRole): string {
    const descriptions = {
      [SystemRole.OWNER]: 'Full access to organization and all resources',
      [SystemRole.ADMIN]: 'Administrative access to organization resources',
      [SystemRole.MANAGER]: 'Project management and team coordination',
      [SystemRole.CONTRIBUTOR]: 'Content creation and collaboration',
      [SystemRole.VIEWER]: 'Read-only access to assigned projects'
    };
    return descriptions[role];
  }
}