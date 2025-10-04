import { db } from '../lib/db';
import { TokenUsageTracker } from '../middleware/rate-limiter';
import { Redis } from 'ioredis';

export interface CostThreshold {
  id: string;
  orgId: string;
  type: 'warning' | 'limit';
  amount: number;
  period: 'daily' | 'monthly';
  enabled: boolean;
  actions: {
    notify?: boolean;
    disableAI?: boolean;
    webhook?: string;
  };
}

export interface UsageReport {
  orgId: string;
  period: {
    start: Date;
    end: Date;
    type: 'daily' | 'monthly';
  };
  usage: {
    totalTokens: number;
    totalCost: number;
    totalRequests: number;
    breakdown: {
      model: string;
      tokens: number;
      cost: number;
      requests: number;
    }[];
  };
  trends: {
    previousPeriod: {
      tokens: number;
      cost: number;
      requests: number;
    };
    growth: {
      tokens: number;
      cost: number;
      requests: number;
    };
  };
}

export class CostManagementService {
  private tokenTracker: TokenUsageTracker;
  private redis: Redis;

  constructor(redis: Redis) {
    this.redis = redis;
    this.tokenTracker = new TokenUsageTracker(redis);
  }

  async createThreshold(threshold: Omit<CostThreshold, 'id'>): Promise<CostThreshold> {
    const result = await db.costThreshold.create({
      data: {
        orgId: threshold.orgId,
        type: threshold.type,
        amount: threshold.amount,
        period: threshold.period,
        enabled: threshold.enabled,
        actions: threshold.actions
      }
    });

    return {
      id: result.id,
      orgId: result.orgId,
      type: result.type as 'warning' | 'limit',
      amount: result.amount,
      period: result.period as 'daily' | 'monthly',
      enabled: result.enabled,
      actions: result.actions as any
    };
  }

  async getThresholds(orgId: string): Promise<CostThreshold[]> {
    const results = await db.costThreshold.findMany({
      where: { orgId, enabled: true }
    });

    return results.map(result => ({
      id: result.id,
      orgId: result.orgId,
      type: result.type as 'warning' | 'limit',
      amount: result.amount,
      period: result.period as 'daily' | 'monthly',
      enabled: result.enabled,
      actions: result.actions as any
    }));
  }

  async checkThresholds(orgId: string): Promise<{
    violations: Array<{
      threshold: CostThreshold;
      currentUsage: number;
      percentage: number;
    }>;
    shouldDisableAI: boolean;
  }> {
    const thresholds = await this.getThresholds(orgId);
    const violations = [];
    let shouldDisableAI = false;

    for (const threshold of thresholds) {
      const usage = await this.tokenTracker.getUsage(
        orgId, 
        threshold.period === 'daily' ? 'day' : 'month'
      );

      const percentage = (usage.cost / threshold.amount) * 100;

      if (usage.cost >= threshold.amount) {
        violations.push({
          threshold,
          currentUsage: usage.cost,
          percentage
        });

        if (threshold.type === 'limit' && threshold.actions.disableAI) {
          shouldDisableAI = true;
        }
      }
    }

    return { violations, shouldDisableAI };
  }

  async generateUsageReport(orgId: string, period: 'daily' | 'monthly', date?: Date): Promise<UsageReport> {
    const targetDate = date || new Date();
    let start: Date, end: Date, previousStart: Date, previousEnd: Date;

    if (period === 'daily') {
      start = new Date(targetDate);
      start.setHours(0, 0, 0, 0);
      end = new Date(targetDate);
      end.setHours(23, 59, 59, 999);
      
      previousStart = new Date(start);
      previousStart.setDate(previousStart.getDate() - 1);
      previousEnd = new Date(end);
      previousEnd.setDate(previousEnd.getDate() - 1);
    } else {
      start = new Date(targetDate.getFullYear(), targetDate.getMonth(), 1);
      end = new Date(targetDate.getFullYear(), targetDate.getMonth() + 1, 0, 23, 59, 59, 999);
      
      previousStart = new Date(start);
      previousStart.setMonth(previousStart.getMonth() - 1);
      previousEnd = new Date(end);
      previousEnd.setMonth(previousEnd.getMonth() - 1);
    }

    // Get current period usage
    const currentUsage = await db.aiUsage.findMany({
      where: {
        orgId,
        timestamp: {
          gte: start,
          lte: end
        }
      }
    });

    // Get previous period usage for trends
    const previousUsage = await db.aiUsage.findMany({
      where: {
        orgId,
        timestamp: {
          gte: previousStart,
          lte: previousEnd
        }
      }
    });

    // Calculate totals
    const totalTokens = currentUsage.reduce((sum, usage) => sum + usage.tokens, 0);
    const totalCost = currentUsage.reduce((sum, usage) => sum + usage.cost, 0);
    const totalRequests = currentUsage.length;

    // Calculate breakdown by model
    const modelBreakdown = currentUsage.reduce((acc, usage) => {
      if (!acc[usage.model]) {
        acc[usage.model] = { tokens: 0, cost: 0, requests: 0 };
      }
      acc[usage.model].tokens += usage.tokens;
      acc[usage.model].cost += usage.cost;
      acc[usage.model].requests += 1;
      return acc;
    }, {} as Record<string, { tokens: number; cost: number; requests: number }>);

    const breakdown = Object.entries(modelBreakdown).map(([model, data]) => ({
      model,
      ...data
    }));

    // Calculate previous period totals for trends
    const previousTokens = previousUsage.reduce((sum, usage) => sum + usage.tokens, 0);
    const previousCost = previousUsage.reduce((sum, usage) => sum + usage.cost, 0);
    const previousRequests = previousUsage.length;

    return {
      orgId,
      period: {
        start,
        end,
        type: period
      },
      usage: {
        totalTokens,
        totalCost,
        totalRequests,
        breakdown
      },
      trends: {
        previousPeriod: {
          tokens: previousTokens,
          cost: previousCost,
          requests: previousRequests
        },
        growth: {
          tokens: previousTokens > 0 ? ((totalTokens - previousTokens) / previousTokens) * 100 : 0,
          cost: previousCost > 0 ? ((totalCost - previousCost) / previousCost) * 100 : 0,
          requests: previousRequests > 0 ? ((totalRequests - previousRequests) / previousRequests) * 100 : 0
        }
      }
    };
  }

  async getUsageAnalytics(orgId: string, days: number = 30): Promise<{
    dailyUsage: Array<{
      date: string;
      tokens: number;
      cost: number;
      requests: number;
    }>;
    topModels: Array<{
      model: string;
      tokens: number;
      cost: number;
      percentage: number;
    }>;
    topOperations: Array<{
      operation: string;
      requests: number;
      cost: number;
      percentage: number;
    }>;
  }> {
    const endDate = new Date();
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - days);

    const usage = await db.aiUsage.findMany({
      where: {
        orgId,
        timestamp: {
          gte: startDate,
          lte: endDate
        }
      },
      orderBy: {
        timestamp: 'asc'
      }
    });

    // Group by day
    const dailyUsage = usage.reduce((acc, record) => {
      const date = record.timestamp.toISOString().split('T')[0];
      if (!acc[date]) {
        acc[date] = { tokens: 0, cost: 0, requests: 0 };
      }
      acc[date].tokens += record.tokens;
      acc[date].cost += record.cost;
      acc[date].requests += 1;
      return acc;
    }, {} as Record<string, { tokens: number; cost: number; requests: number }>);

    const dailyUsageArray = Object.entries(dailyUsage).map(([date, data]) => ({
      date,
      ...data
    }));

    // Top models by cost
    const modelUsage = usage.reduce((acc, record) => {
      if (!acc[record.model]) {
        acc[record.model] = { tokens: 0, cost: 0 };
      }
      acc[record.model].tokens += record.tokens;
      acc[record.model].cost += record.cost;
      return acc;
    }, {} as Record<string, { tokens: number; cost: number }>);

    const totalCost = Object.values(modelUsage).reduce((sum, model) => sum + model.cost, 0);
    const topModels = Object.entries(modelUsage)
      .map(([model, data]) => ({
        model,
        tokens: data.tokens,
        cost: data.cost,
        percentage: totalCost > 0 ? (data.cost / totalCost) * 100 : 0
      }))
      .sort((a, b) => b.cost - a.cost)
      .slice(0, 10);

    // Top operations by requests
    const operationUsage = usage.reduce((acc, record) => {
      if (!acc[record.operation]) {
        acc[record.operation] = { requests: 0, cost: 0 };
      }
      acc[record.operation].requests += 1;
      acc[record.operation].cost += record.cost;
      return acc;
    }, {} as Record<string, { requests: number; cost: number }>);

    const totalRequests = Object.values(operationUsage).reduce((sum, op) => sum + op.requests, 0);
    const topOperations = Object.entries(operationUsage)
      .map(([operation, data]) => ({
        operation,
        requests: data.requests,
        cost: data.cost,
        percentage: totalRequests > 0 ? (data.requests / totalRequests) * 100 : 0
      }))
      .sort((a, b) => b.requests - a.requests)
      .slice(0, 10);

    return {
      dailyUsage: dailyUsageArray,
      topModels,
      topOperations
    };
  }

  async isAIDisabled(orgId: string): Promise<boolean> {
    const { shouldDisableAI } = await this.checkThresholds(orgId);
    return shouldDisableAI;
  }

  async recordTokenUsage(orgId: string, tokens: number, cost: number, model: string, operation: string): Promise<void> {
    await this.tokenTracker.recordUsage({
      orgId,
      tokens,
      cost,
      model,
      operation,
      timestamp: new Date()
    });

    // Check thresholds and trigger alerts if needed
    const { violations } = await this.checkThresholds(orgId);
    
    for (const violation of violations) {
      await this.triggerThresholdAlert(violation.threshold, violation.currentUsage, violation.percentage);
    }
  }

  private async triggerThresholdAlert(threshold: CostThreshold, currentUsage: number, percentage: number): Promise<void> {
    // Log the threshold violation
    console.warn(`Cost threshold ${threshold.type} exceeded for org ${threshold.orgId}:`, {
      threshold: threshold.amount,
      current: currentUsage,
      percentage
    });

    // Store alert in database
    await db.costAlert.create({
      data: {
        orgId: threshold.orgId,
        thresholdId: threshold.id,
        type: threshold.type,
        amount: threshold.amount,
        currentUsage,
        percentage,
        timestamp: new Date()
      }
    });

    // TODO: Implement notification system (email, webhook, etc.)
    if (threshold.actions.notify) {
      // Send notification
    }

    if (threshold.actions.webhook) {
      // Send webhook
    }
  }
}