// Multi-tenancy types and interfaces

export interface TenantContext {
  orgId: string;
  region: string;
  encryptionKeyId?: string;
  retentionPolicy: Record<string, any>;
}

export interface DataIsolationConfig {
  enableRLS: boolean;
  enforceOrgScoping: boolean;
  auditCrossOrgAccess: boolean;
  regionBasedStorage: boolean;
}

export interface SoftDeleteOptions {
  retentionDays: number;
  enableRestore: boolean;
  purgeAfterDays: number;
}

export interface RegionConfig {
  region: string;
  storageEndpoint: string;
  encryptionKeyId: string;
  complianceFlags: string[];
}

export interface TenantIsolationResult {
  success: boolean;
  violations: string[];
  crossOrgAttempts: number;
  blockedOperations: string[];
}

export interface DataExportRequest {
  orgId: string;
  format: 'json' | 'csv' | 'xml';
  includeDeleted: boolean;
  dateRange?: {
    start: Date;
    end: Date;
  };
  entities?: string[];
}

export interface RestoreRequest {
  orgId: string;
  entityType: string;
  entityId: string;
  restorePoint?: Date;
}

export class TenantIsolationError extends Error {
  constructor(
    message: string,
    public orgId: string,
    public attemptedOrgId: string,
    public operation: string
  ) {
    super(message);
    this.name = 'TenantIsolationError';
  }
}

export class RegionComplianceError extends Error {
  constructor(
    message: string,
    public orgId: string,
    public requiredRegion: string,
    public attemptedRegion: string
  ) {
    super(message);
    this.name = 'RegionComplianceError';
  }
}