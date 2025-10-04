import { SystemRole, Resource, Action, Scope, Permission } from './types';

// Define system role permissions
export const SYSTEM_ROLE_PERMISSIONS: Record<SystemRole, Permission[]> = {
  [SystemRole.OWNER]: [
    // Organization management
    { resource: Resource.ORGANIZATION, action: Action.MANAGE, scope: Scope.ORGANIZATION },
    { resource: Resource.USER, action: Action.MANAGE, scope: Scope.ORGANIZATION },
    { resource: Resource.USER, action: Action.INVITE, scope: Scope.ORGANIZATION },
    
    // All project permissions
    { resource: Resource.PROJECT, action: Action.CREATE, scope: Scope.ORGANIZATION },
    { resource: Resource.PROJECT, action: Action.READ, scope: Scope.ORGANIZATION },
    { resource: Resource.PROJECT, action: Action.UPDATE, scope: Scope.ORGANIZATION },
    { resource: Resource.PROJECT, action: Action.DELETE, scope: Scope.ORGANIZATION },
    { resource: Resource.PROJECT, action: Action.MANAGE, scope: Scope.ORGANIZATION },
    
    // All resource permissions
    { resource: Resource.BOARD, action: Action.CREATE, scope: Scope.ORGANIZATION },
    { resource: Resource.BOARD, action: Action.READ, scope: Scope.ORGANIZATION },
    { resource: Resource.BOARD, action: Action.UPDATE, scope: Scope.ORGANIZATION },
    { resource: Resource.BOARD, action: Action.DELETE, scope: Scope.ORGANIZATION },
    
    { resource: Resource.TASK, action: Action.CREATE, scope: Scope.ORGANIZATION },
    { resource: Resource.TASK, action: Action.READ, scope: Scope.ORGANIZATION },
    { resource: Resource.TASK, action: Action.UPDATE, scope: Scope.ORGANIZATION },
    { resource: Resource.TASK, action: Action.DELETE, scope: Scope.ORGANIZATION },
    
    { resource: Resource.DOCUMENT, action: Action.CREATE, scope: Scope.ORGANIZATION },
    { resource: Resource.DOCUMENT, action: Action.READ, scope: Scope.ORGANIZATION },
    { resource: Resource.DOCUMENT, action: Action.UPDATE, scope: Scope.ORGANIZATION },
    { resource: Resource.DOCUMENT, action: Action.DELETE, scope: Scope.ORGANIZATION },
    { resource: Resource.DOCUMENT, action: Action.SHARE, scope: Scope.ORGANIZATION },
    { resource: Resource.DOCUMENT, action: Action.EXPORT, scope: Scope.ORGANIZATION },
    
    { resource: Resource.TEMPLATE, action: Action.CREATE, scope: Scope.ORGANIZATION },
    { resource: Resource.TEMPLATE, action: Action.READ, scope: Scope.ORGANIZATION },
    { resource: Resource.TEMPLATE, action: Action.UPDATE, scope: Scope.ORGANIZATION },
    { resource: Resource.TEMPLATE, action: Action.DELETE, scope: Scope.ORGANIZATION },
    
    { resource: Resource.FLOW, action: Action.CREATE, scope: Scope.ORGANIZATION },
    { resource: Resource.FLOW, action: Action.READ, scope: Scope.ORGANIZATION },
    { resource: Resource.FLOW, action: Action.UPDATE, scope: Scope.ORGANIZATION },
    { resource: Resource.FLOW, action: Action.DELETE, scope: Scope.ORGANIZATION },
    
    { resource: Resource.REPORT, action: Action.READ, scope: Scope.ORGANIZATION },
    { resource: Resource.REPORT, action: Action.EXPORT, scope: Scope.ORGANIZATION }
  ],

  [SystemRole.ADMIN]: [
    // User management (except owner actions)
    { resource: Resource.USER, action: Action.READ, scope: Scope.ORGANIZATION },
    { resource: Resource.USER, action: Action.UPDATE, scope: Scope.ORGANIZATION },
    { resource: Resource.USER, action: Action.INVITE, scope: Scope.ORGANIZATION },
    
    // Project management
    { resource: Resource.PROJECT, action: Action.CREATE, scope: Scope.ORGANIZATION },
    { resource: Resource.PROJECT, action: Action.READ, scope: Scope.ORGANIZATION },
    { resource: Resource.PROJECT, action: Action.UPDATE, scope: Scope.ORGANIZATION },
    { resource: Resource.PROJECT, action: Action.DELETE, scope: Scope.ORGANIZATION },
    
    // All content permissions
    { resource: Resource.BOARD, action: Action.CREATE, scope: Scope.ORGANIZATION },
    { resource: Resource.BOARD, action: Action.READ, scope: Scope.ORGANIZATION },
    { resource: Resource.BOARD, action: Action.UPDATE, scope: Scope.ORGANIZATION },
    { resource: Resource.BOARD, action: Action.DELETE, scope: Scope.ORGANIZATION },
    
    { resource: Resource.TASK, action: Action.CREATE, scope: Scope.ORGANIZATION },
    { resource: Resource.TASK, action: Action.READ, scope: Scope.ORGANIZATION },
    { resource: Resource.TASK, action: Action.UPDATE, scope: Scope.ORGANIZATION },
    { resource: Resource.TASK, action: Action.DELETE, scope: Scope.ORGANIZATION },
    
    { resource: Resource.DOCUMENT, action: Action.CREATE, scope: Scope.ORGANIZATION },
    { resource: Resource.DOCUMENT, action: Action.READ, scope: Scope.ORGANIZATION },
    { resource: Resource.DOCUMENT, action: Action.UPDATE, scope: Scope.ORGANIZATION },
    { resource: Resource.DOCUMENT, action: Action.DELETE, scope: Scope.ORGANIZATION },
    { resource: Resource.DOCUMENT, action: Action.SHARE, scope: Scope.ORGANIZATION },
    { resource: Resource.DOCUMENT, action: Action.EXPORT, scope: Scope.ORGANIZATION },
    
    { resource: Resource.TEMPLATE, action: Action.CREATE, scope: Scope.ORGANIZATION },
    { resource: Resource.TEMPLATE, action: Action.READ, scope: Scope.ORGANIZATION },
    { resource: Resource.TEMPLATE, action: Action.UPDATE, scope: Scope.ORGANIZATION },
    
    { resource: Resource.FLOW, action: Action.CREATE, scope: Scope.ORGANIZATION },
    { resource: Resource.FLOW, action: Action.READ, scope: Scope.ORGANIZATION },
    { resource: Resource.FLOW, action: Action.UPDATE, scope: Scope.ORGANIZATION },
    { resource: Resource.FLOW, action: Action.DELETE, scope: Scope.ORGANIZATION },
    
    { resource: Resource.REPORT, action: Action.READ, scope: Scope.ORGANIZATION },
    { resource: Resource.REPORT, action: Action.EXPORT, scope: Scope.ORGANIZATION }
  ],

  [SystemRole.MANAGER]: [
    // Project-level management
    { resource: Resource.PROJECT, action: Action.READ, scope: Scope.PROJECT },
    { resource: Resource.PROJECT, action: Action.UPDATE, scope: Scope.PROJECT },
    
    // Team management within projects
    { resource: Resource.USER, action: Action.READ, scope: Scope.PROJECT },
    { resource: Resource.USER, action: Action.INVITE, scope: Scope.PROJECT },
    
    // Content management within projects
    { resource: Resource.BOARD, action: Action.CREATE, scope: Scope.PROJECT },
    { resource: Resource.BOARD, action: Action.READ, scope: Scope.PROJECT },
    { resource: Resource.BOARD, action: Action.UPDATE, scope: Scope.PROJECT },
    { resource: Resource.BOARD, action: Action.DELETE, scope: Scope.PROJECT },
    
    { resource: Resource.TASK, action: Action.CREATE, scope: Scope.PROJECT },
    { resource: Resource.TASK, action: Action.READ, scope: Scope.PROJECT },
    { resource: Resource.TASK, action: Action.UPDATE, scope: Scope.PROJECT },
    { resource: Resource.TASK, action: Action.DELETE, scope: Scope.PROJECT },
    
    { resource: Resource.DOCUMENT, action: Action.CREATE, scope: Scope.PROJECT },
    { resource: Resource.DOCUMENT, action: Action.READ, scope: Scope.PROJECT },
    { resource: Resource.DOCUMENT, action: Action.UPDATE, scope: Scope.PROJECT },
    { resource: Resource.DOCUMENT, action: Action.DELETE, scope: Scope.PROJECT },
    { resource: Resource.DOCUMENT, action: Action.SHARE, scope: Scope.PROJECT },
    { resource: Resource.DOCUMENT, action: Action.EXPORT, scope: Scope.PROJECT },
    
    { resource: Resource.FLOW, action: Action.CREATE, scope: Scope.PROJECT },
    { resource: Resource.FLOW, action: Action.READ, scope: Scope.PROJECT },
    { resource: Resource.FLOW, action: Action.UPDATE, scope: Scope.PROJECT },
    { resource: Resource.FLOW, action: Action.DELETE, scope: Scope.PROJECT },
    
    { resource: Resource.TEMPLATE, action: Action.READ, scope: Scope.ORGANIZATION },
    { resource: Resource.REPORT, action: Action.READ, scope: Scope.PROJECT }
  ],

  [SystemRole.CONTRIBUTOR]: [
    // Read access to projects they're part of
    { resource: Resource.PROJECT, action: Action.READ, scope: Scope.PROJECT },
    
    // Content creation and editing
    { resource: Resource.TASK, action: Action.CREATE, scope: Scope.PROJECT },
    { resource: Resource.TASK, action: Action.READ, scope: Scope.PROJECT },
    { resource: Resource.TASK, action: Action.UPDATE, scope: Scope.OWN },
    
    { resource: Resource.DOCUMENT, action: Action.CREATE, scope: Scope.PROJECT },
    { resource: Resource.DOCUMENT, action: Action.READ, scope: Scope.PROJECT },
    { resource: Resource.DOCUMENT, action: Action.UPDATE, scope: Scope.OWN },
    { resource: Resource.DOCUMENT, action: Action.EXPORT, scope: Scope.PROJECT },
    
    { resource: Resource.FLOW, action: Action.CREATE, scope: Scope.PROJECT },
    { resource: Resource.FLOW, action: Action.READ, scope: Scope.PROJECT },
    { resource: Resource.FLOW, action: Action.UPDATE, scope: Scope.OWN },
    
    { resource: Resource.BOARD, action: Action.READ, scope: Scope.PROJECT },
    { resource: Resource.TEMPLATE, action: Action.READ, scope: Scope.ORGANIZATION }
  ],

  [SystemRole.VIEWER]: [
    // Read-only access
    { resource: Resource.PROJECT, action: Action.READ, scope: Scope.PROJECT },
    { resource: Resource.BOARD, action: Action.READ, scope: Scope.PROJECT },
    { resource: Resource.TASK, action: Action.READ, scope: Scope.PROJECT },
    { resource: Resource.DOCUMENT, action: Action.READ, scope: Scope.PROJECT },
    { resource: Resource.DOCUMENT, action: Action.EXPORT, scope: Scope.PROJECT },
    { resource: Resource.FLOW, action: Action.READ, scope: Scope.PROJECT },
    { resource: Resource.TEMPLATE, action: Action.READ, scope: Scope.ORGANIZATION }
  ]
};

export function getSystemRolePermissions(role: SystemRole): Permission[] {
  return SYSTEM_ROLE_PERMISSIONS[role] || [];
}

export function hasPermission(
  userPermissions: Permission[],
  requiredResource: Resource,
  requiredAction: Action,
  context: { scope?: Scope; conditions?: Record<string, any> } = {}
): boolean {
  return userPermissions.some(permission => {
    // Check resource and action match
    if (permission.resource !== requiredResource || permission.action !== requiredAction) {
      return false;
    }
    
    // Check scope compatibility
    if (context.scope && !isScopeCompatible(permission.scope, context.scope)) {
      return false;
    }
    
    // Check conditions if present
    if (permission.conditions && context.conditions) {
      return evaluateConditions(permission.conditions, context.conditions);
    }
    
    return true;
  });
}

function isScopeCompatible(permissionScope: Scope, requiredScope: Scope): boolean {
  const scopeHierarchy = {
    [Scope.ORGANIZATION]: 4,
    [Scope.PROJECT]: 3,
    [Scope.TEAM]: 2,
    [Scope.OWN]: 1
  };
  
  return scopeHierarchy[permissionScope] >= scopeHierarchy[requiredScope];
}

function evaluateConditions(permissionConditions: Record<string, any>, contextConditions: Record<string, any>): boolean {
  // Simple condition evaluation - can be extended for complex rules
  for (const [key, value] of Object.entries(permissionConditions)) {
    if (contextConditions[key] !== value) {
      return false;
    }
  }
  return true;
}