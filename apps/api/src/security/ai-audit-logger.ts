import { db } from '../lib/db';
import { logger } from '../middleware/logging';

export interface AIUsageEvent {
  eventType: 'document_generation' | 'flow_generation' | 'task_extraction' | 'ai_completion' | 'prompt_validation';
  organizationId: string;
  userId?: string;
  sessionId?: string;
  provider: string;
  model: string;
  inputTokens: number;
  outputTokens: number;
  totalTokens: number;
  cost?: number;
  duration: number;
  success: boolean;
  errorMessage?: string;
  metadata: {
    documentType?: string;
    projectId?: string;
    promptLength?: number;
    responseLength?: number;
    piiDetected?: boolean;
    riskScore?: number;
    ipAddress?: string;
    userAgent?: string;
  };
}

export interface AIAuditQuery {
  organizationId?: string;
  userId?: string;
  eventType?: string;
  provider?: string;
  dateFrom?: Date;
  dateTo?: Date;
  success?: boolean;
  limit?: number;
  offset?: number;
}

export interface AIUsageStats {
  totalRequests: number;
  totalTokens: number;
  totalCost: number;
  averageResponseTime: number;
  successRate: number;
  topUsers: Array<{ userId: string; userName: string; requestCount: number }>;
  topModels: Array<{ model: string; requestCount: number; tokenCount: number }>;
  dailyUsage: Array<{ date: string; requests: number; tokens: number; cost: number }>;
}

export class AIAuditLogger {
  async logAIUsage(event: AIUsageEvent): Promise<void> {
    try {
      // Store in audit log table
      await db.auditLog.create({
        data: {
          action: `ai_${event.eventType}`,
          entityType: 'ai_usage',
          entityId: event.sessionId || 'unknown',
          userId: event.userId,
          organizationId: event.organizationId,
          metadata: JSON.stringify({
            provider: event.provider,
            model: event.model,
            inputTokens: event.inputTokens,
            outputTokens: event.outputTokens,
            totalTokens: event.totalTokens,
            cost: event.cost,
            duration: event.duration,
            success: event.success,
            errorMessage: event.errorMessage,
            ...event.metadata
          }),
          ipAddress: event.metadata.ipAddress,
          userAgent: event.metadata.userAgent
        }
      });

      // Store in specialized AI usage table for analytics
      await db.aiUsageLog.create({
        data: {
          eventType: event.eventType,
          organizationId: event.organizationId,
          userId: event.userId,
          sessionId: event.sessionId,
          provider: event.provider,
          model: event.model,
          inputTokens: event.inputTokens,
          outputTokens: event.outputTokens,
          totalTokens: event.totalTokens,
          cost: event.cost,
          duration: event.duration,
          success: event.success,
          errorMessage: event.errorMessage,
          metadata: JSON.stringify(event.metadata)
        }
      });

      // Log to application logger for real-time monitoring
      logger.info('AI usage logged', {
        eventType: event.eventType,
        organizationId: event.organizationId,
        userId: event.userId,
        provider: event.provider,
        model: event.model,
        totalTokens: event.totalTokens,
        cost: event.cost,
        duration: event.duration,
        success: event.success
      });
    } catch (error) {
      logger.error('Failed to log AI usage', {
        error: error.message,
        event: {
          ...event,
          metadata: { ...event.metadata, errorLogged: true }
        }
      });
      // Don't throw error to avoid breaking AI functionality
    }
  }

  async queryAIUsage(query: AIAuditQuery): Promise<any[]> {
    try {
      const whereClause: any = {};
      
      if (query.organizationId) {
        whereClause.organizationId = query.organizationId;
      }
      
      if (query.userId) {
        whereClause.userId = query.userId;
      }
      
      if (query.eventType) {
        whereClause.eventType = query.eventType;
      }
      
      if (query.provider) {
        whereClause.provider = query.provider;
      }
      
      if (query.success !== undefined) {
        whereClause.success = query.success;
      }
      
      if (query.dateFrom || query.dateTo) {
        whereClause.createdAt = {};
        if (query.dateFrom) {
          whereClause.createdAt.gte = query.dateFrom;
        }
        if (query.dateTo) {
          whereClause.createdAt.lte = query.dateTo;
        }
      }

      const results = await db.aiUsageLog.findMany({
        where: whereClause,
        orderBy: { createdAt: 'desc' },
        take: query.limit || 100,
        skip: query.offset || 0,
        include: {
          user: {
            select: {
              id: true,
              name: true,
              email: true
            }
          }
        }
      });

      return results.map(result => ({
        ...result,
        metadata: JSON.parse(result.metadata || '{}')
      }));
    } catch (error) {
      logger.error('Failed to query AI usage', {
        error: error.message,
        query
      });
      throw new Error('Failed to query AI usage logs');
    }
  }

  async getUsageStats(
    organizationId: string,
    dateFrom: Date,
    dateTo: Date
  ): Promise<AIUsageStats> {
    try {
      // Get basic stats
      const basicStats = await db.aiUsageLog.aggregate({
        where: {
          organizationId,
          createdAt: {
            gte: dateFrom,
            lte: dateTo
          }
        },
        _count: { id: true },
        _sum: {
          totalTokens: true,
          cost: true
        },
        _avg: {
          duration: true
        }
      });

      // Get success rate
      const successCount = await db.aiUsageLog.count({
        where: {
          organizationId,
          createdAt: { gte: dateFrom, lte: dateTo },
          success: true
        }
      });

      // Get top users
      const topUsers = await db.aiUsageLog.groupBy({
        by: ['userId'],
        where: {
          organizationId,
          createdAt: { gte: dateFrom, lte: dateTo },
          userId: { not: null }
        },
        _count: { id: true },
        orderBy: { _count: { id: 'desc' } },
        take: 10
      });

      // Get user names for top users
      const userIds = topUsers.map(u => u.userId).filter(Boolean);
      const users = await db.user.findMany({
        where: { id: { in: userIds } },
        select: { id: true, name: true }
      });

      const topUsersWithNames = topUsers.map(user => ({
        userId: user.userId || 'unknown',
        userName: users.find(u => u.id === user.userId)?.name || 'Unknown',
        requestCount: user._count.id
      }));

      // Get top models
      const topModels = await db.aiUsageLog.groupBy({
        by: ['model'],
        where: {
          organizationId,
          createdAt: { gte: dateFrom, lte: dateTo }
        },
        _count: { id: true },
        _sum: { totalTokens: true },
        orderBy: { _count: { id: 'desc' } },
        take: 10
      });

      // Get daily usage
      const dailyUsage = await db.$queryRaw`
        SELECT 
          DATE(created_at) as date,
          COUNT(*) as requests,
          SUM(total_tokens) as tokens,
          SUM(cost) as cost
        FROM ai_usage_logs 
        WHERE organization_id = ${organizationId}
          AND created_at >= ${dateFrom}
          AND created_at <= ${dateTo}
        GROUP BY DATE(created_at)
        ORDER BY date DESC
      ` as Array<{ date: string; requests: bigint; tokens: bigint; cost: number }>;

      return {
        totalRequests: basicStats._count.id || 0,
        totalTokens: basicStats._sum.totalTokens || 0,
        totalCost: basicStats._sum.cost || 0,
        averageResponseTime: basicStats._avg.duration || 0,
        successRate: basicStats._count.id > 0 ? (successCount / basicStats._count.id) * 100 : 0,
        topUsers: topUsersWithNames,
        topModels: topModels.map(model => ({
          model: model.model,
          requestCount: model._count.id,
          tokenCount: model._sum.totalTokens || 0
        })),
        dailyUsage: dailyUsage.map(day => ({
          date: day.date,
          requests: Number(day.requests),
          tokens: Number(day.tokens),
          cost: day.cost || 0
        }))
      };
    } catch (error) {
      logger.error('Failed to get usage stats', {
        error: error.message,
        organizationId,
        dateFrom,
        dateTo
      });
      throw new Error('Failed to get AI usage statistics');
    }
  }

  async exportAuditLog(
    organizationId: string,
    dateFrom: Date,
    dateTo: Date,
    format: 'csv' | 'json' = 'csv'
  ): Promise<string> {
    try {
      const logs = await this.queryAIUsage({
        organizationId,
        dateFrom,
        dateTo,
        limit: 10000 // Large limit for export
      });

      if (format === 'json') {
        return JSON.stringify(logs, null, 2);
      }

      // CSV format
      const headers = [
        'Timestamp',
        'Event Type',
        'User ID',
        'Provider',
        'Model',
        'Input Tokens',
        'Output Tokens',
        'Total Tokens',
        'Cost',
        'Duration (ms)',
        'Success',
        'Error Message'
      ];

      const csvRows = logs.map(log => [
        log.createdAt.toISOString(),
        log.eventType,
        log.userId || '',
        log.provider,
        log.model,
        log.inputTokens,
        log.outputTokens,
        log.totalTokens,
        log.cost || 0,
        log.duration,
        log.success,
        log.errorMessage || ''
      ]);

      const csvContent = [
        headers.join(','),
        ...csvRows.map(row => row.map(cell => `"${cell}"`).join(','))
      ].join('\n');

      return csvContent;
    } catch (error) {
      logger.error('Failed to export audit log', {
        error: error.message,
        organizationId,
        dateFrom,
        dateTo,
        format
      });
      throw new Error('Failed to export audit log');
    }
  }

  async detectAnomalousUsage(organizationId: string): Promise<Array<{
    type: string;
    severity: 'low' | 'medium' | 'high';
    description: string;
    data: any;
  }>> {
    try {
      const anomalies: Array<{
        type: string;
        severity: 'low' | 'medium' | 'high';
        description: string;
        data: any;
      }> = [];

      const now = new Date();
      const oneDayAgo = new Date(now.getTime() - 24 * 60 * 60 * 1000);
      const oneWeekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);

      // Check for unusual spike in usage
      const todayUsage = await db.aiUsageLog.count({
        where: {
          organizationId,
          createdAt: { gte: oneDayAgo }
        }
      });

      const weeklyAverage = await db.aiUsageLog.count({
        where: {
          organizationId,
          createdAt: { gte: oneWeekAgo }
        }
      }) / 7;

      if (todayUsage > weeklyAverage * 3) {
        anomalies.push({
          type: 'usage_spike',
          severity: 'medium',
          description: `Unusual spike in AI usage: ${todayUsage} requests today vs ${Math.round(weeklyAverage)} daily average`,
          data: { todayUsage, weeklyAverage }
        });
      }

      // Check for high error rate
      const recentErrors = await db.aiUsageLog.count({
        where: {
          organizationId,
          createdAt: { gte: oneDayAgo },
          success: false
        }
      });

      const errorRate = todayUsage > 0 ? (recentErrors / todayUsage) * 100 : 0;
      
      if (errorRate > 20) {
        anomalies.push({
          type: 'high_error_rate',
          severity: 'high',
          description: `High error rate detected: ${errorRate.toFixed(1)}% of requests failed`,
          data: { errorRate, totalRequests: todayUsage, errors: recentErrors }
        });
      }

      // Check for unusual cost patterns
      const todayCost = await db.aiUsageLog.aggregate({
        where: {
          organizationId,
          createdAt: { gte: oneDayAgo }
        },
        _sum: { cost: true }
      });

      const weeklyCost = await db.aiUsageLog.aggregate({
        where: {
          organizationId,
          createdAt: { gte: oneWeekAgo }
        },
        _sum: { cost: true }
      });

      const dailyAverageCost = (weeklyCost._sum.cost || 0) / 7;
      const todayTotalCost = todayCost._sum.cost || 0;

      if (todayTotalCost > dailyAverageCost * 5) {
        anomalies.push({
          type: 'cost_spike',
          severity: 'high',
          description: `Unusual cost spike: $${todayTotalCost.toFixed(2)} today vs $${dailyAverageCost.toFixed(2)} daily average`,
          data: { todayCost: todayTotalCost, dailyAverage: dailyAverageCost }
        });
      }

      return anomalies;
    } catch (error) {
      logger.error('Failed to detect anomalous usage', {
        error: error.message,
        organizationId
      });
      return [];
    }
  }
}

export const aiAuditLogger = new AIAuditLogger();