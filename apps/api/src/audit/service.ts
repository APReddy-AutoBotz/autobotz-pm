import { PrismaClient } from '@prisma/client';

export interface AuditLogFilter {
  action?: string;
  entityType?: string;
  entityId?: string;
  userId?: string;
  startDate?: Date;
  endDate?: Date;
}

export interface AuditLogQuery {
  filters?: AuditLogFilter;
  page?: number;
  limit?: number;
  sortBy?: 'createdAt' | 'action' | 'entityType';
  sortOrder?: 'asc' | 'desc';
}

export interface AuditLogResult {
  id: string;
  action: string;
  entityType: string;
  entityId: string;
  changes: Record<string, any> | null;
  userId: string;
  orgId: string;
  createdAt: Date;
  user: {
    id: string;
    name: string;
    email: string;
  };
}

export interface PaginatedAuditLogs {
  logs: AuditLogResult[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
    hasNext: boolean;
    hasPrev: boolean;
  };
}

export class AuditService {
  constructor(private prisma: PrismaClient) {}

  /**
   * Query audit logs with filtering and pagination
   */
  async queryAuditLogs(orgId: string, query: AuditLogQuery = {}): Promise<PaginatedAuditLogs> {
    const {
      filters = {},
      page = 1,
      limit = 50,
      sortBy = 'createdAt',
      sortOrder = 'desc'
    } = query;

    // Validate pagination parameters
    const validatedPage = Math.max(1, page);
    const validatedLimit = Math.min(Math.max(1, limit), 100); // Max 100 items per page
    const skip = (validatedPage - 1) * validatedLimit;

    // Build where clause
    const where: any = {
      orgId,
      ...(filters.action && { action: filters.action }),
      ...(filters.entityType && { entityType: filters.entityType }),
      ...(filters.entityId && { entityId: filters.entityId }),
      ...(filters.userId && { userId: filters.userId }),
      ...(filters.startDate || filters.endDate) && {
        createdAt: {
          ...(filters.startDate && { gte: filters.startDate }),
          ...(filters.endDate && { lte: filters.endDate })
        }
      }
    };

    // Execute queries in parallel
    const [logs, total] = await Promise.all([
      this.prisma.auditLog.findMany({
        where,
        include: {
          user: {
            select: {
              id: true,
              name: true,
              email: true
            }
          }
        },
        orderBy: {
          [sortBy]: sortOrder
        },
        skip,
        take: validatedLimit
      }),
      this.prisma.auditLog.count({ where })
    ]);

    // Parse changes JSON
    const parsedLogs: AuditLogResult[] = logs.map(log => ({
      ...log,
      changes: log.changes ? this.safeJsonParse(log.changes) : null
    }));

    const totalPages = Math.ceil(total / validatedLimit);

    return {
      logs: parsedLogs,
      pagination: {
        page: validatedPage,
        limit: validatedLimit,
        total,
        totalPages,
        hasNext: validatedPage < totalPages,
        hasPrev: validatedPage > 1
      }
    };
  }

  /**
   * Get audit logs for a specific entity
   */
  async getEntityAuditLogs(
    orgId: string,
    entityType: string,
    entityId: string,
    limit: number = 20
  ): Promise<AuditLogResult[]> {
    const logs = await this.prisma.auditLog.findMany({
      where: {
        orgId,
        entityType,
        entityId
      },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true
          }
        }
      },
      orderBy: {
        createdAt: 'desc'
      },
      take: Math.min(limit, 100)
    });

    return logs.map(log => ({
      ...log,
      changes: log.changes ? this.safeJsonParse(log.changes) : null
    }));
  }

  /**
   * Get audit log statistics for an organization
   */
  async getAuditStats(orgId: string, days: number = 30): Promise<{
    totalLogs: number;
    actionBreakdown: Record<string, number>;
    entityBreakdown: Record<string, number>;
    userActivity: Array<{ userId: string; userName: string; count: number }>;
  }> {
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - days);

    const logs = await this.prisma.auditLog.findMany({
      where: {
        orgId,
        createdAt: {
          gte: startDate
        }
      },
      include: {
        user: {
          select: {
            id: true,
            name: true
          }
        }
      }
    });

    const actionBreakdown: Record<string, number> = {};
    const entityBreakdown: Record<string, number> = {};
    const userActivity: Record<string, { name: string; count: number }> = {};

    logs.forEach(log => {
      // Action breakdown
      actionBreakdown[log.action] = (actionBreakdown[log.action] || 0) + 1;
      
      // Entity breakdown
      entityBreakdown[log.entityType] = (entityBreakdown[log.entityType] || 0) + 1;
      
      // User activity
      if (!userActivity[log.userId]) {
        userActivity[log.userId] = {
          name: log.user.name,
          count: 0
        };
      }
      userActivity[log.userId].count++;
    });

    const userActivityArray = Object.entries(userActivity).map(([userId, data]) => ({
      userId,
      userName: data.name,
      count: data.count
    })).sort((a, b) => b.count - a.count);

    return {
      totalLogs: logs.length,
      actionBreakdown,
      entityBreakdown,
      userActivity: userActivityArray
    };
  }

  /**
   * Archive old audit logs based on retention policy
   */
  async archiveOldLogs(orgId: string, retentionDays: number = 365): Promise<number> {
    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - retentionDays);

    const result = await this.prisma.auditLog.deleteMany({
      where: {
        orgId,
        createdAt: {
          lt: cutoffDate
        }
      }
    });

    return result.count;
  }

  /**
   * Get recent activity for a user
   */
  async getUserActivity(
    orgId: string,
    userId: string,
    limit: number = 10
  ): Promise<AuditLogResult[]> {
    const logs = await this.prisma.auditLog.findMany({
      where: {
        orgId,
        userId
      },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true
          }
        }
      },
      orderBy: {
        createdAt: 'desc'
      },
      take: Math.min(limit, 50)
    });

    return logs.map(log => ({
      ...log,
      changes: log.changes ? this.safeJsonParse(log.changes) : null
    }));
  }

  /**
   * Safely parse JSON string
   */
  private safeJsonParse(jsonString: string): Record<string, any> | null {
    try {
      return JSON.parse(jsonString);
    } catch (error) {
      console.error('Failed to parse audit log changes:', error);
      return null;
    }
  }
}

/**
 * Create audit service instance
 */
export function createAuditService(prisma: PrismaClient): AuditService {
  return new AuditService(prisma);
}
