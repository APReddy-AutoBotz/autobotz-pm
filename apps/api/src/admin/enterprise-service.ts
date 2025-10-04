import { PrismaClient } from '@prisma/client';
import { RBACService } from '../auth/rbac/service';
import { AuditService } from '../audit/service';
import { logger } from '../lib/logger';

export interface SeatUsageMetrics {
  totalSeats: number;
  activeUsers: number;
  inactiveUsers: number;
  ssoUsers: number;
  localUsers: number;
  lastLoginStats: {
    last7Days: number;
    last30Days: number;
    never: number;
  };
}

export interface APIKeyInfo {
  id: string;
  name: string;
  keyPrefix: string;
  permissions: string[];
  lastUsed?: Date;
  createdAt: Date;
  expiresAt?: Date;
  isActive: boolean;
}

export interface BYOKLLMConfig {
  id: string;
  provider: 'openai' | 'azure';
  name: string;
  isActive: boolean;
  lastUsed?: Date;
  tokenUsage: {
    thisMonth: number;
    lastMonth: number;
    totalTokens: number;
  };
  costEstimate: {
    thisMonth: number;
    lastMonth: number;
    total: number;
  };
}

export interface AuditLogEntry {
  id: string;
  action: string;
  entityType: string;
  entityId: string;
  userId?: string;
  userName?: string;
  ipAddress?: string;
  userAgent?: string;
  changes?: any;
  metadata?: any;
  createdAt: Date;
}

export interface AuditLogFilters {
  startDate?: Date;
  endDate?: Date;
  userId?: string;
  action?: string;
  entityType?: string;
  limit?: number;
  offset?: number;
}

export class EnterpriseAdminService {
  constructor(
    private prisma: PrismaClient,
    private rbacService: RBACService,
    private auditService: AuditService
  ) {}

  // Seat Usage Management
  async getSeatUsage(organizationId: string): Promise<SeatUsageMetrics> {
    const [
      totalUsers,
      activeUsers,
      ssoUsers,
      recentLogins7Days,
      recentLogins30Days,
      neverLoggedIn
    ] = await Promise.all([
      this.prisma.user.count({ where: { orgId: organizationId } }),
      this.prisma.user.count({ where: { orgId: organizationId, isActive: true } }),
      this.prisma.user.count({ where: { orgId: organizationId, ssoId: { not: null } } }),
      this.prisma.user.count({
        where: {
          orgId: organizationId,
          lastLoginAt: { gte: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000) }
        }
      }),
      this.prisma.user.count({
        where: {
          orgId: organizationId,
          lastLoginAt: { gte: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000) }
        }
      }),
      this.prisma.user.count({
        where: { orgId: organizationId, lastLoginAt: null }
      })
    ]);

    return {
      totalSeats: totalUsers,
      activeUsers,
      inactiveUsers: totalUsers - activeUsers,
      ssoUsers,
      localUsers: totalUsers - ssoUsers,
      lastLoginStats: {
        last7Days: recentLogins7Days,
        last30Days: recentLogins30Days,
        never: neverLoggedIn
      }
    };
  }

  async deactivateUser(userId: string, organizationId: string, adminUserId: string): Promise<void> {
    const user = await this.prisma.user.findFirst({
      where: { id: userId, orgId: organizationId }
    });

    if (!user) {
      throw new Error('User not found');
    }

    await this.prisma.user.update({
      where: { id: userId },
      data: { isActive: false }
    });

    await this.auditService.log({
      action: 'admin.user.deactivated',
      entityType: 'user',
      entityId: userId,
      metadata: { deactivatedBy: adminUserId },
      orgId: organizationId,
      userId: adminUserId
    });
  }

  async reactivateUser(userId: string, organizationId: string, adminUserId: string): Promise<void> {
    const user = await this.prisma.user.findFirst({
      where: { id: userId, orgId: organizationId }
    });

    if (!user) {
      throw new Error('User not found');
    }

    await this.prisma.user.update({
      where: { id: userId },
      data: { isActive: true }
    });

    await this.auditService.log({
      action: 'admin.user.reactivated',
      entityType: 'user',
      entityId: userId,
      metadata: { reactivatedBy: adminUserId },
      orgId: organizationId,
      userId: adminUserId
    });
  }

  // API Key Management
  async createAPIKey(
    name: string,
    permissions: string[],
    organizationId: string,
    createdBy: string,
    expiresAt?: Date
  ): Promise<{ apiKey: APIKeyInfo; secretKey: string }> {
    const secretKey = this.generateSecureAPIKey();
    const keyPrefix = secretKey.substring(0, 8);

    const apiKey = await this.prisma.apiKey.create({
      data: {
        name,
        keyHash: await this.hashAPIKey(secretKey),
        keyPrefix,
        permissions: JSON.stringify(permissions),
        organizationId,
        createdBy,
        expiresAt,
        isActive: true
      }
    });

    await this.auditService.log({
      action: 'admin.api_key.created',
      entityType: 'api_key',
      entityId: apiKey.id,
      metadata: { name, keyPrefix, permissions },
      orgId: organizationId,
      userId: createdBy
    });

    return {
      apiKey: {
        id: apiKey.id,
        name: apiKey.name,
        keyPrefix,
        permissions,
        createdAt: apiKey.createdAt,
        expiresAt: apiKey.expiresAt,
        isActive: apiKey.isActive
      },
      secretKey
    };
  }

  async listAPIKeys(organizationId: string): Promise<APIKeyInfo[]> {
    const apiKeys = await this.prisma.apiKey.findMany({
      where: { organizationId },
      orderBy: { createdAt: 'desc' }
    });

    return apiKeys.map(key => ({
      id: key.id,
      name: key.name,
      keyPrefix: key.keyPrefix,
      permissions: JSON.parse(key.permissions),
      lastUsed: key.lastUsed,
      createdAt: key.createdAt,
      expiresAt: key.expiresAt,
      isActive: key.isActive
    }));
  }

  async revokeAPIKey(keyId: string, organizationId: string, revokedBy: string): Promise<void> {
    const apiKey = await this.prisma.apiKey.findFirst({
      where: { id: keyId, organizationId }
    });

    if (!apiKey) {
      throw new Error('API key not found');
    }

    await this.prisma.apiKey.update({
      where: { id: keyId },
      data: { isActive: false }
    });

    await this.auditService.log({
      action: 'admin.api_key.revoked',
      entityType: 'api_key',
      entityId: keyId,
      metadata: { name: apiKey.name, revokedBy },
      orgId: organizationId,
      userId: revokedBy
    });
  }

  // BYOK LLM Management
  async configureBYOKLLM(
    provider: 'openai' | 'azure',
    name: string,
    config: any,
    organizationId: string,
    configuredBy: string
  ): Promise<BYOKLLMConfig> {
    // Encrypt the API key
    const encryptedConfig = await this.encryptLLMConfig(config);

    const llmConfig = await this.prisma.llmConfig.create({
      data: {
        provider,
        name,
        config: encryptedConfig,
        organizationId,
        isActive: true,
        createdBy: configuredBy
      }
    });

    await this.auditService.log({
      action: 'admin.byok_llm.configured',
      entityType: 'llm_config',
      entityId: llmConfig.id,
      metadata: { provider, name },
      orgId: organizationId,
      userId: configuredBy
    });

    return {
      id: llmConfig.id,
      provider,
      name,
      isActive: true,
      tokenUsage: {
        thisMonth: 0,
        lastMonth: 0,
        totalTokens: 0
      },
      costEstimate: {
        thisMonth: 0,
        lastMonth: 0,
        total: 0
      }
    };
  }

  async getBYOKLLMConfigs(organizationId: string): Promise<BYOKLLMConfig[]> {
    const configs = await this.prisma.llmConfig.findMany({
      where: { organizationId },
      include: {
        _count: {
          select: { usageMetrics: true }
        }
      }
    });

    const results: BYOKLLMConfig[] = [];

    for (const config of configs) {
      const usage = await this.getLLMUsageMetrics(config.id);
      
      results.push({
        id: config.id,
        provider: config.provider as 'openai' | 'azure',
        name: config.name,
        isActive: config.isActive,
        lastUsed: config.lastUsed,
        tokenUsage: usage.tokens,
        costEstimate: usage.costs
      });
    }

    return results;
  }

  async deactivateBYOKLLM(configId: string, organizationId: string, deactivatedBy: string): Promise<void> {
    const config = await this.prisma.llmConfig.findFirst({
      where: { id: configId, organizationId }
    });

    if (!config) {
      throw new Error('LLM configuration not found');
    }

    await this.prisma.llmConfig.update({
      where: { id: configId },
      data: { isActive: false }
    });

    await this.auditService.log({
      action: 'admin.byok_llm.deactivated',
      entityType: 'llm_config',
      entityId: configId,
      metadata: { name: config.name, deactivatedBy },
      orgId: organizationId,
      userId: deactivatedBy
    });
  }

  // Audit Log Management
  async getAuditLogs(organizationId: string, filters: AuditLogFilters = {}): Promise<{
    logs: AuditLogEntry[];
    total: number;
    hasMore: boolean;
  }> {
    const {
      startDate,
      endDate,
      userId,
      action,
      entityType,
      limit = 50,
      offset = 0
    } = filters;

    const where: any = { orgId: organizationId };

    if (startDate || endDate) {
      where.createdAt = {};
      if (startDate) where.createdAt.gte = startDate;
      if (endDate) where.createdAt.lte = endDate;
    }

    if (userId) where.userId = userId;
    if (action) where.action = { contains: action };
    if (entityType) where.entityType = entityType;

    const [logs, total] = await Promise.all([
      this.prisma.auditLog.findMany({
        where,
        include: {
          user: {
            select: { name: true, email: true }
          }
        },
        orderBy: { createdAt: 'desc' },
        take: limit,
        skip: offset
      }),
      this.prisma.auditLog.count({ where })
    ]);

    return {
      logs: logs.map(log => ({
        id: log.id,
        action: log.action,
        entityType: log.entityType,
        entityId: log.entityId,
        userId: log.userId,
        userName: log.user?.name || log.user?.email,
        ipAddress: log.ipAddress,
        userAgent: log.userAgent,
        changes: log.changes,
        metadata: log.metadata,
        createdAt: log.createdAt
      })),
      total,
      hasMore: offset + logs.length < total
    };
  }

  async exportAuditLogs(organizationId: string, filters: AuditLogFilters = {}): Promise<string> {
    const { logs } = await this.getAuditLogs(organizationId, { ...filters, limit: 10000 });
    
    // Convert to CSV format
    const headers = ['Timestamp', 'Action', 'Entity Type', 'Entity ID', 'User', 'IP Address', 'Details'];
    const rows = logs.map(log => [
      log.createdAt.toISOString(),
      log.action,
      log.entityType,
      log.entityId,
      log.userName || 'System',
      log.ipAddress || '',
      JSON.stringify(log.metadata || {})
    ]);

    const csv = [headers, ...rows]
      .map(row => row.map(cell => `"${cell}"`).join(','))
      .join('\n');

    return csv;
  }

  // Private utility methods
  private generateSecureAPIKey(): string {
    const crypto = require('crypto');
    return `ak_${crypto.randomBytes(32).toString('hex')}`;
  }

  private async hashAPIKey(key: string): Promise<string> {
    const crypto = require('crypto');
    return crypto.createHash('sha256').update(key).digest('hex');
  }

  private async encryptLLMConfig(config: any): Promise<string> {
    // Implementation would use proper encryption
    return JSON.stringify(config);
  }

  private async getLLMUsageMetrics(configId: string) {
    // This would fetch actual usage metrics from the database
    return {
      tokens: {
        thisMonth: 0,
        lastMonth: 0,
        totalTokens: 0
      },
      costs: {
        thisMonth: 0,
        lastMonth: 0,
        total: 0
      }
    };
  }
}