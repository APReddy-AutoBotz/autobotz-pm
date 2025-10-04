import { PrismaClient } from '@prisma/client';
import type { 
  ReportQuery, 
  OverdueReportQuery, 
  WeeklyReportQuery, 
  BlockedReportQuery,
  ReportCacheKey 
} from './validation';

interface TaskSummary {
  id: string;
  title: string;
  description: string | null;
  status: string;
  priority: string;
  dueDate: Date | null;
  createdAt: Date;
  updatedAt: Date;
  assignee: {
    id: string;
    name: string;
    email: string;
  } | null;
  project: {
    id: string;
    name: string;
  };
  board: {
    id: string;
    name: string;
  };
  list: {
    id: string;
    name: string;
  };
}

interface ReportResult<T = TaskSummary> {
  data: T[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    pages: number;
  };
  summary: {
    totalTasks: number;
    byStatus: Record<string, number>;
    byPriority: Record<string, number>;
  };
}

export class ReportService {
  private cache = new Map<string, { data: any; timestamp: number; ttl: number }>();

  constructor(private prisma: PrismaClient) {}

  /**
   * Generate cache key for report
   */
  private generateCacheKey(type: string, orgId: string, filters: Record<string, any>): string {
    const filterString = JSON.stringify(filters, Object.keys(filters).sort());
    return `report:${type}:${orgId}:${Buffer.from(filterString).toString('base64')}`;
  }

  /**
   * Get cached report data
   */
  private getCachedReport(key: string): any | null {
    const cached = this.cache.get(key);
    if (!cached) return null;

    const now = Date.now();
    if (now - cached.timestamp > cached.ttl * 1000) {
      this.cache.delete(key);
      return null;
    }

    return cached.data;
  }

  /**
   * Cache report data
   */
  private setCachedReport(key: string, data: any, ttl: number = 300): void {
    this.cache.set(key, {
      data,
      timestamp: Date.now(),
      ttl,
    });
  }

  /**
   * Clear expired cache entries
   */
  private cleanupCache(): void {
    const now = Date.now();
    for (const [key, cached] of this.cache.entries()) {
      if (now - cached.timestamp > cached.ttl * 1000) {
        this.cache.delete(key);
      }
    }
  }

  /**
   * Build base task query with common includes
   */
  private buildBaseTaskQuery(orgId: string) {
    return {
      where: {
        list: {
          board: {
            project: {
              orgId,
            },
          },
        },
      },
      include: {
        assignee: {
          select: {
            id: true,
            name: true,
            email: true,
          },
        },
        list: {
          select: {
            id: true,
            name: true,
            board: {
              select: {
                id: true,
                name: true,
                project: {
                  select: {
                    id: true,
                    name: true,
                  },
                },
              },
            },
          },
        },
      },
    };
  }

  /**
   * Apply common filters to task query
   */
  private applyFilters(baseWhere: any, filters: ReportQuery) {
    const where = { ...baseWhere };

    if (filters.projectId) {
      where.list.board.project.id = filters.projectId;
    }

    if (filters.assigneeId) {
      where.assigneeId = filters.assigneeId;
    }

    if (filters.priority) {
      where.priority = filters.priority;
    }

    if (filters.status) {
      where.status = filters.status;
    }

    return where;
  }

  /**
   * Generate summary statistics for tasks
   */
  private generateSummary(tasks: any[]): ReportResult<TaskSummary>['summary'] {
    const byStatus: Record<string, number> = {};
    const byPriority: Record<string, number> = {};

    tasks.forEach(task => {
      byStatus[task.status] = (byStatus[task.status] || 0) + 1;
      byPriority[task.priority] = (byPriority[task.priority] || 0) + 1;
    });

    return {
      totalTasks: tasks.length,
      byStatus,
      byPriority,
    };
  }

  /**
   * Transform task data for report output
   */
  private transformTaskData(tasks: any[]): TaskSummary[] {
    return tasks.map(task => ({
      id: task.id,
      title: task.title,
      description: task.description,
      status: task.status,
      priority: task.priority,
      dueDate: task.dueDate,
      createdAt: task.createdAt,
      updatedAt: task.updatedAt,
      assignee: task.assignee,
      project: task.list.board.project,
      board: {
        id: task.list.board.id,
        name: task.list.board.name,
      },
      list: {
        id: task.list.id,
        name: task.list.name,
      },
    }));
  }

  /**
   * Get overdue tasks report
   */
  async getOverdueReport(orgId: string, filters: OverdueReportQuery): Promise<ReportResult> {
    const cacheKey = this.generateCacheKey('overdue', orgId, filters);
    const cached = this.getCachedReport(cacheKey);
    if (cached) return cached;

    const { page, limit, sortBy, sortOrder, daysOverdue, ...otherFilters } = filters;
    const skip = (page - 1) * limit;

    // Calculate cutoff date for overdue tasks
    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - daysOverdue);

    const baseQuery = this.buildBaseTaskQuery(orgId);
    const where = this.applyFilters(baseQuery.where, otherFilters);

    // Add overdue condition
    where.dueDate = {
      lt: cutoffDate,
    };
    where.status = {
      not: 'DONE', // Exclude completed tasks
    };

    const [tasks, total] = await Promise.all([
      this.prisma.task.findMany({
        where,
        include: baseQuery.include,
        orderBy: { [sortBy]: sortOrder },
        skip,
        take: limit,
      }),
      this.prisma.task.count({ where }),
    ]);

    const transformedTasks = this.transformTaskData(tasks);
    const summary = this.generateSummary(tasks);

    const result: ReportResult = {
      data: transformedTasks,
      pagination: {
        page,
        limit,
        total,
        pages: Math.ceil(total / limit),
      },
      summary,
    };

    this.setCachedReport(cacheKey, result);
    return result;
  }

  /**
   * Get weekly tasks report
   */
  async getWeeklyReport(orgId: string, filters: WeeklyReportQuery): Promise<ReportResult> {
    const cacheKey = this.generateCacheKey('weekly', orgId, filters);
    const cached = this.getCachedReport(cacheKey);
    if (cached) return cached;

    const { page, limit, sortBy, sortOrder, weekOffset, ...otherFilters } = filters;
    const skip = (page - 1) * limit;

    // Calculate week start and end dates
    const now = new Date();
    const currentWeekStart = new Date(now);
    currentWeekStart.setDate(now.getDate() - now.getDay()); // Start of current week (Sunday)
    currentWeekStart.setHours(0, 0, 0, 0);

    const weekStart = new Date(currentWeekStart);
    weekStart.setDate(currentWeekStart.getDate() + (weekOffset * 7));

    const weekEnd = new Date(weekStart);
    weekEnd.setDate(weekStart.getDate() + 6);
    weekEnd.setHours(23, 59, 59, 999);

    const baseQuery = this.buildBaseTaskQuery(orgId);
    const where = this.applyFilters(baseQuery.where, otherFilters);

    // Add weekly date range condition (tasks due this week OR created this week)
    where.OR = [
      {
        dueDate: {
          gte: weekStart,
          lte: weekEnd,
        },
      },
      {
        createdAt: {
          gte: weekStart,
          lte: weekEnd,
        },
      },
    ];

    const [tasks, total] = await Promise.all([
      this.prisma.task.findMany({
        where,
        include: baseQuery.include,
        orderBy: { [sortBy]: sortOrder },
        skip,
        take: limit,
      }),
      this.prisma.task.count({ where }),
    ]);

    const transformedTasks = this.transformTaskData(tasks);
    const summary = this.generateSummary(tasks);

    const result: ReportResult = {
      data: transformedTasks,
      pagination: {
        page,
        limit,
        total,
        pages: Math.ceil(total / limit),
      },
      summary,
    };

    this.setCachedReport(cacheKey, result);
    return result;
  }

  /**
   * Get blocked tasks report
   */
  async getBlockedReport(orgId: string, filters: BlockedReportQuery): Promise<ReportResult> {
    const cacheKey = this.generateCacheKey('blocked', orgId, filters);
    const cached = this.getCachedReport(cacheKey);
    if (cached) return cached;

    const { page, limit, sortBy, sortOrder, blockedSince, ...otherFilters } = filters;
    const skip = (page - 1) * limit;

    const baseQuery = this.buildBaseTaskQuery(orgId);
    const where = this.applyFilters(baseQuery.where, otherFilters);

    // Add blocked status condition
    where.status = 'BLOCKED';

    // Add blocked since date filter if provided
    if (blockedSince) {
      where.updatedAt = {
        gte: new Date(blockedSince),
      };
    }

    const [tasks, total] = await Promise.all([
      this.prisma.task.findMany({
        where,
        include: baseQuery.include,
        orderBy: { [sortBy]: sortOrder },
        skip,
        take: limit,
      }),
      this.prisma.task.count({ where }),
    ]);

    const transformedTasks = this.transformTaskData(tasks);
    const summary = this.generateSummary(tasks);

    const result: ReportResult = {
      data: transformedTasks,
      pagination: {
        page,
        limit,
        total,
        pages: Math.ceil(total / limit),
      },
      summary,
    };

    this.setCachedReport(cacheKey, result);
    return result;
  }

  /**
   * Get report summary statistics without full data
   */
  async getReportSummary(orgId: string) {
    const baseQuery = this.buildBaseTaskQuery(orgId);

    const [
      overdueCount,
      thisWeekCount,
      blockedCount,
      totalTasks,
      tasksByStatus,
      tasksByPriority,
    ] = await Promise.all([
      // Overdue tasks
      this.prisma.task.count({
        where: {
          ...baseQuery.where,
          dueDate: { lt: new Date() },
          status: { not: 'DONE' },
        },
      }),
      // This week's tasks
      this.prisma.task.count({
        where: {
          ...baseQuery.where,
          OR: [
            {
              dueDate: {
                gte: new Date(new Date().setDate(new Date().getDate() - new Date().getDay())),
                lte: new Date(new Date().setDate(new Date().getDate() - new Date().getDay() + 6)),
              },
            },
            {
              createdAt: {
                gte: new Date(new Date().setDate(new Date().getDate() - new Date().getDay())),
                lte: new Date(new Date().setDate(new Date().getDate() - new Date().getDay() + 6)),
              },
            },
          ],
        },
      }),
      // Blocked tasks
      this.prisma.task.count({
        where: {
          ...baseQuery.where,
          status: 'BLOCKED',
        },
      }),
      // Total tasks
      this.prisma.task.count({
        where: baseQuery.where,
      }),
      // Tasks by status
      this.prisma.task.groupBy({
        by: ['status'],
        where: baseQuery.where,
        _count: true,
      }),
      // Tasks by priority
      this.prisma.task.groupBy({
        by: ['priority'],
        where: baseQuery.where,
        _count: true,
      }),
    ]);

    const statusCounts = tasksByStatus.reduce((acc, item) => {
      acc[item.status] = item._count;
      return acc;
    }, {} as Record<string, number>);

    const priorityCounts = tasksByPriority.reduce((acc, item) => {
      acc[item.priority] = item._count;
      return acc;
    }, {} as Record<string, number>);

    return {
      overview: {
        totalTasks,
        overdueCount,
        thisWeekCount,
        blockedCount,
      },
      breakdown: {
        byStatus: statusCounts,
        byPriority: priorityCounts,
      },
    };
  }

  /**
   * Clear all cached reports
   */
  clearCache(): void {
    this.cache.clear();
  }

  /**
   * Clear cached reports for specific organization
   */
  clearOrgCache(orgId: string): void {
    for (const [key] of this.cache.entries()) {
      if (key.includes(`:${orgId}:`)) {
        this.cache.delete(key);
      }
    }
  }

  /**
   * Get cache statistics
   */
  getCacheStats() {
    this.cleanupCache();
    return {
      totalEntries: this.cache.size,
      memoryUsage: JSON.stringify([...this.cache.entries()]).length,
    };
  }
}
