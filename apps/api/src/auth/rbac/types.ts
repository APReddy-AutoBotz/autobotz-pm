export enum SystemRole {
  OWNER = 'OWNER',
  ADMIN = 'ADMIN',
  MANAGER = 'MANAGER',
  CONTRIBUTOR = 'CONTRIBUTOR',
  VIEWER = 'VIEWER'
}

export enum Resource {
  PROJECT = 'project',
  BOARD = 'board',
  TASK = 'task',
  DOCUMENT = 'document',
  TEMPLATE = 'template',
  USER = 'user',
  ORGANIZATION = 'organization',
  FLOW = 'flow',
  REPORT = 'report'
}

export enum Action {
  CREATE = 'create',
  READ = 'read',
  UPDATE = 'update',
  DELETE = 'delete',
  SHARE = 'share',
  EXPORT = 'export',
  MANAGE = 'manage',
  INVITE = 'invite'
}

export enum Scope {
  OWN = 'own',
  TEAM = 'team',
  PROJECT = 'project',
  ORGANIZATION = 'organization'
}

export interface Permission {
  resource: Resource;
  action: Action;
  scope: Scope;
  conditions?: Record<string, any>;
}

export interface RBACRole {
  id: string;
  name: string;
  permissions: Permission[];
  organizationId: string;
  isSystemRole: boolean;
  description?: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface UserRole {
  userId: string;
  roleId: string;
  organizationId: string;
  projectId?: string; // For project-level overrides
  grantedBy: string;
  grantedAt: Date;
  expiresAt?: Date;
}

export interface PermissionContext {
  userId: string;
  organizationId: string;
  projectId?: string;
  resourceId?: string;
  resourceOwnerId?: string;
  teamMembers?: string[];
  metadata?: Record<string, any>;
}

export interface ShareLink {
  id: string;
  token: string;
  resourceType: Resource;
  resourceId: string;
  permissions: Permission[];
  createdBy: string;
  organizationId: string;
  expiresAt?: Date;
  accessCount: number;
  lastAccessed?: Date;
  isActive: boolean;
}