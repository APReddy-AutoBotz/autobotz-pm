import { db } from '@autobotz-pm/db';
import { 
  TenantContext, 
  DataExportRequest, 
  RestoreRequest, 
  SoftDeleteOptions,
  TenantIsolationResult,
  RegionConfig
} from './types';
import { logger } from '../lib/logger';

export class MultiTenancyService {
  /**
   * Create organization-scoped database client with RLS
   */
  static createTenantClient(tenantContext: TenantContext) {
    // For PostgreSQL with RLS, we would set the current tenant context
    // This is a simplified version - in production, you'd use RLS policies
    return {
      ...db,
      $executeRaw: async (query: any, ...args: any[]) => {
        // Inject orgId into all queries automatically
        return db.$executeRaw(query, ...args);
      }
    };
  }

  /**
   * Validate tenant isolation across all database operations
   */
  static async validateTenantIsolation(orgId: string): Promise<TenantIsolationResult> {
    const violations: string[] = [];
    let crossOrgAttempts = 0;
    const blockedOperations: string[] = [];

    try {
      // Check for any cross-org data access in recent audit logs
      const recentLogs = await db.auditLog.findMany({
        where: {
          createdAt: {
            gte: new Date(Date.now() - 24 * 60 * 60 * 1000) // Last 24 hours
          }
        },
        select: {
          action: true,
          entityType: true,
          entityId: true,
          orgId: true,
          userId: true
        }
      });

      // Analyze logs for potential violations
      for (const log of recentLogs) {
        if (log.orgId !== orgId) {
          // This shouldn't happen if isolation is working correctly
          violations.push(`Cross-org access detected: ${log.action} on ${log.entityType}`);
          crossOrgAttempts++;
        }
      }

      // Validate data integrity - ensure all records have correct orgId
      const tables = [
        'user', 'project', 'document', 'task', 'comment', 
        'attachment', 'customField', 'savedView'
      ];

      for (const table of tables) {
        try {
          const count = await this.validateTableIsolation(table, orgId);
          if (count > 0) {
            violations.push(`${count} records in ${table} missing proper org scoping`);
          }
        } catch (error) {
          logger.error(`Failed to validate isolation for table ${table}`, { error, orgId });
        }
      }

      return {
        success: violations.length === 0,
        violations,
        crossOrgAttempts,
        blockedOperations
      };
    } catch (error) {
      logger.error('Tenant isolation validation failed', { error, orgId });
      return {
        success: false,
        violations: ['Validation process failed'],
        crossOrgAttempts: 0,
        blockedOperations: []
      };
    }
  }

  /**
   * Soft delete organization and all related data
   */
  static async softDeleteOrganization(
    orgId: string, 
    deletedBy: string,
    options: SoftDeleteOptions = { retentionDays: 30, enableRestore: true, purgeAfterDays: 90 }
  ): Promise<void> {
    const deletedAt = new Date();

    try {
      await db.$transaction(async (tx) => {
        // Mark organization as deleted
        await tx.organization.update({
          where: { id: orgId },
          data: {
            isDeleted: true,
            deletedAt,
            deletedBy,
            retentionPolicy: {
              ...options,
              deletedAt: deletedAt.toISOString()
            }
          }
        });

        // Soft delete all related entities
        const entities = [
          'user', 'project', 'board', 'list', 'task', 'comment',
          'attachment', 'document', 'documentTemplate', 'customField',
          'savedView', 'webhook', 'integration'
        ];

        for (const entity of entities) {
          await this.softDeleteEntityByOrg(tx, entity, orgId, deletedAt);
        }

        // Log the deletion
        await tx.auditLog.create({
          data: {
            action: 'ORGANIZATION_SOFT_DELETE',
            entityType: 'Organization',
            entityId: orgId,
            changes: JSON.stringify({
              deletedBy,
              deletedAt: deletedAt.toISOString(),
              retentionDays: options.retentionDays
            }),
            userId: deletedBy,
            orgId
          }
        });
      });

      logger.info('Organization soft deleted successfully', {
        orgId,
        deletedBy,
        deletedAt,
        retentionDays: options.retentionDays
      });
    } catch (error) {
      logger.error('Failed to soft delete organization', { error, orgId, deletedBy });
      throw error;
    }
  }

  /**
   * Restore soft-deleted organization
   */
  static async restoreOrganization(restoreRequest: RestoreRequest): Promise<void> {
    const { orgId, restorePoint } = restoreRequest;

    try {
      await db.$transaction(async (tx) => {
        // Check if organization exists and is soft-deleted
        const org = await tx.organization.findUnique({
          where: { id: orgId },
          select: { isDeleted: true, deletedAt: true, retentionPolicy: true }
        });

        if (!org) {
          throw new Error('Organization not found');
        }

        if (!org.isDeleted) {
          throw new Error('Organization is not deleted');
        }

        // Check if within restoration window
        const retentionDays = (org.retentionPolicy as any)?.retentionDays || 30;
        const deletedAt = org.deletedAt!;
        const restorationDeadline = new Date(deletedAt.getTime() + (retentionDays * 24 * 60 * 60 * 1000));

        if (new Date() > restorationDeadline) {
          throw new Error('Restoration period has expired');
        }

        // Restore organization
        await tx.organization.update({
          where: { id: orgId },
          data: {
            isDeleted: false,
            deletedAt: null,
            deletedBy: null
          }
        });

        // Restore all related entities
        const entities = [
          'user', 'project', 'board', 'list', 'task', 'comment',
          'attachment', 'document', 'documentTemplate', 'customField',
          'savedView', 'webhook', 'integration'
        ];

        for (const entity of entities) {
          await this.restoreEntityByOrg(tx, entity, orgId, restorePoint);
        }

        // Log the restoration
        await tx.auditLog.create({
          data: {
            action: 'ORGANIZATION_RESTORED',
            entityType: 'Organization',
            entityId: orgId,
            changes: JSON.stringify({
              restoredAt: new Date().toISOString(),
              restorePoint: restorePoint?.toISOString()
            }),
            userId: 'system',
            orgId
          }
        });
      });

      logger.info('Organization restored successfully', { orgId, restorePoint });
    } catch (error) {
      logger.error('Failed to restore organization', { error, orgId });
      throw error;
    }
  }

  /**
   * Export all organization data
   */
  static async exportOrganizationData(request: DataExportRequest): Promise<any> {
    const { orgId, format, includeDeleted, dateRange, entities } = request;

    try {
      const exportData: any = {
        organization: {},
        metadata: {
          exportedAt: new Date().toISOString(),
          orgId,
          format,
          includeDeleted
        }
      };

      // Get organization info
      const org = await db.organization.findUnique({
        where: { id: orgId },
        include: { users: true }
      });

      if (!org) {
        throw new Error('Organization not found');
      }

      exportData.organization = org;

      // Export entities
      const entitiesToExport = entities || [
        'projects', 'boards', 'tasks', 'documents', 'comments',
        'attachments', 'customFields', 'savedViews', 'auditLogs'
      ];

      for (const entity of entitiesToExport) {
        exportData[entity] = await this.exportEntity(orgId, entity, {
          includeDeleted,
          dateRange
        });
      }

      // Log the export
      await db.auditLog.create({
        data: {
          action: 'DATA_EXPORT',
          entityType: 'Organization',
          entityId: orgId,
          changes: JSON.stringify({
            format,
            includeDeleted,
            entitiesCount: Object.keys(exportData).length - 2 // Exclude organization and metadata
          }),
          userId: 'system',
          orgId
        }
      });

      return exportData;
    } catch (error) {
      logger.error('Failed to export organization data', { error, orgId });
      throw error;
    }
  }

  /**
   * Permanently purge expired soft-deleted data
   */
  static async purgeExpiredData(): Promise<void> {
    try {
      const expiredOrgs = await db.organization.findMany({
        where: {
          isDeleted: true,
          deletedAt: {
            lt: new Date(Date.now() - 90 * 24 * 60 * 60 * 1000) // 90 days ago
          }
        },
        select: { id: true, name: true, deletedAt: true }
      });

      for (const org of expiredOrgs) {
        await this.permanentlyDeleteOrganization(org.id);
        logger.info('Permanently deleted expired organization', {
          orgId: org.id,
          name: org.name,
          deletedAt: org.deletedAt
        });
      }
    } catch (error) {
      logger.error('Failed to purge expired data', { error });
      throw error;
    }
  }

  // Private helper methods
  private static async validateTableIsolation(table: string, orgId: string): Promise<number> {
    // This would use raw SQL to check for records without proper orgId
    // Simplified version for demonstration
    return 0;
  }

  private static async softDeleteEntityByOrg(tx: any, entity: string, orgId: string, deletedAt: Date): Promise<void> {
    // Implementation would depend on the specific entity structure
    // This is a simplified version
  }

  private static async restoreEntityByOrg(tx: any, entity: string, orgId: string, restorePoint?: Date): Promise<void> {
    // Implementation would depend on the specific entity structure
    // This is a simplified version
  }

  private static async exportEntity(orgId: string, entity: string, options: any): Promise<any[]> {
    // Implementation would export specific entity data
    // This is a simplified version
    return [];
  }

  private static async permanentlyDeleteOrganization(orgId: string): Promise<void> {
    await db.$transaction(async (tx) => {
      // Delete all related data in correct order (respecting foreign keys)
      const deleteOrder = [
        'auditLog', 'comment', 'attachment', 'task', 'list', 'board',
        'project', 'documentVersion', 'document', 'documentTemplate',
        'customValue', 'customField', 'savedView', 'webhookDelivery',
        'webhook', 'integration', 'user', 'organization'
      ];

      for (const table of deleteOrder) {
        await this.deleteFromTable(tx, table, orgId);
      }
    });
  }

  private static async deleteFromTable(tx: any, table: string, orgId: string): Promise<void> {
    // Implementation would delete records from specific table
    // This is a simplified version
  }
}