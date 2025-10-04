import { db } from '../lib/db';
import { 
  UsageMetric, 
  UsageMetricType, 
  UsagePeriod, 
  PlanType, 
  UsageDashboardData, 
  UsageThreshold,
  UsageAlert,
  BillingExportData,
  PLAN_LIMITS
} from './types';

export class UsageMeteringService {
  /**
   * Record usage for an organization
   */
  async recordUsage(
    organizationId: string,
    metric: UsageMetricType,
    value: number,
    metadata: Record<string, any> = {}
  ): Promise<void> {
    const today = new Date();
    const dateKey = today.toISOString().split('T')[0];

    // Record daily usage
    await db.usageMetric.upsert({
      where: {
        orgId_metric_period_date: {
          orgId: organizationId,
          metric,
          period: 'daily',
          date: new Date(dateKey)
        }
      },
      update: {
        value: {
          increment: value
        },
        metadata,
        updatedAt: new Date()
      },
      create: {
        orgId: organizationId,
        metric,
        value,
        period: 'daily',
        date: new Date(dateKey),
        metadata
      }
    });

    // Check thresholds after recording usage
    await this.checkThresholds(organizationId, metric);
  }

  /**
   * Get current usage for an organization
   */
  async getCurrentUsage(
    organizationId: string,
    metric: UsageMetricType,
    period: UsagePeriod = 'monthly'
  ): Promise<number> {
    const { startDate, endDate } = this.getPeriodDates(period);

    const result = await db.usageMetric.aggregate({
      where: {
        orgId: organizationId,
        metric,
        date: {
          gte: startDate,
          lte: endDate
        }
      },
      _sum: {
        value: true
      }
    });

    return result._sum.value || 0;
  }

  /**
   * Get usage dashboard data for an organization
   */
  async getUsageDashboard(organizationId: string): Promise<UsageDashboardData> {
    const organization = await db.organization.findUnique({
      where: { id: organizationId }
    });

    if (!organization) {
      throw new Error('Organization not found');
    }

    const plan = (organization.plan || 'starter') as PlanType;
    const limits = PLAN_LIMITS[plan];
    const { startDate, endDate } = this.getPeriodDates('monthly');

    // Get current usage for all metrics
    const usagePromises = Object.keys(limits).map(async (metric) => {
      if (metric === 'features') return null;
      
      const current = await this.getCurrentUsage(organizationId, metric as UsageMetricType, 'monthly');
      const limit = limits[metric as keyof PlanLimits] as number;
      
      return {
        metric: metric as UsageMetricType,
        current,
        limit: limit === -1 ? Infinity : limit,
        percentage: limit === -1 ? 0 : (current / limit) * 100,
        trend: await this.getUsageTrend(organizationId, metric as UsageMetricType)
      };
    });

    const usageResults = (await Promise.all(usagePromises)).filter(Boolean);
    const usage = usageResults.reduce((acc, result) => {
      if (result) {
        acc[result.metric] = {
          current: result.current,
          limit: result.limit,
          percentage: result.percentage,
          trend: result.trend
        };
      }
      return acc;
    }, {} as any);

    // Get active alerts
    const alerts = await this.getActiveAlerts(organizationId);

    // Calculate costs (simplified - would integrate with billing system)
    const aiTokenUsage = usage.ai_tokens?.current || 0;
    const baseCost = this.getPlanBaseCost(plan);
    const overageCost = this.calculateOverageCost(plan, usage);
    
    return {
      organizationId,
      currentPlan: plan,
      billingPeriod: {
        start: startDate,
        end: endDate
      },
      usage,
      alerts,
      costs: {
        current: baseCost + overageCost,
        projected: this.projectMonthlyCost(baseCost, overageCost, usage),
        currency: 'USD'
      }
    };
  }

  /**
   * Export usage data for billing integration
   */
  async exportBillingData(
    organizationId: string,
    startDate: Date,
    endDate: Date
  ): Promise<BillingExportData> {
    const organization = await db.organization.findUnique({
      where: { id: organizationId }
    });

    if (!organization) {
      throw new Error('Organization not found');
    }

    const plan = (organization.plan || 'starter') as PlanType;

    // Get usage metrics for the period
    const usageMetrics = await db.usageMetric.findMany({
      where: {
        orgId: organizationId,
        date: {
          gte: startDate,
          lte: endDate
        }
      },
      orderBy: {
        date: 'asc'
      }
    });

    // Aggregate usage by metric
    const usage = usageMetrics.reduce((acc, metric) => {
      acc[metric.metric] = (acc[metric.metric] || 0) + metric.value;
      return acc;
    }, {} as Record<UsageMetricType, number>);

    // Calculate costs
    const baseCost = this.getPlanBaseCost(plan);
    const overageCost = this.calculateOverageCost(plan, usage);

    // Create detailed breakdown
    const details = usageMetrics.map(metric => ({
      date: metric.date.toISOString().split('T')[0],
      metric: metric.metric,
      value: metric.value,
      cost: this.calculateMetricCost(plan, metric.metric, metric.value)
    }));

    return {
      organizationId,
      organizationName: organization.name,
      plan,
      billingPeriod: {
        start: startDate.toISOString(),
        end: endDate.toISOString()
      },
      usage,
      costs: {
        base: baseCost,
        overages: overageCost,
        total: baseCost + overageCost,
        currency: 'USD'
      },
      details
    };
  }

  /**
   * Create or update usage threshold
   */
  async setUsageThreshold(
    organizationId: string,
    metric: UsageMetricType,
    threshold: number,
    alertPercentage: number = 0.8,
    autoThrottle: boolean = false
  ): Promise<UsageThreshold> {
    return await db.usageThreshold.upsert({
      where: {
        orgId_metric: {
          orgId: organizationId,
          metric
        }
      },
      update: {
        threshold,
        alertPercentage,
        autoThrottle,
        updatedAt: new Date()
      },
      create: {
        orgId: organizationId,
        metric,
        threshold,
        period: 'monthly',
        alertPercentage,
        autoThrottle,
        enabled: true
      }
    });
  }

  /**
   * Check if organization has exceeded limits
   */
  async checkPlanLimits(organizationId: string, metric: UsageMetricType): Promise<boolean> {
    const organization = await db.organization.findUnique({
      where: { id: organizationId }
    });

    if (!organization) {
      return false;
    }

    const plan = (organization.plan || 'starter') as PlanType;
    const limits = PLAN_LIMITS[plan];
    const limit = limits[metric as keyof PlanLimits] as number;

    if (limit === -1) {
      return true; // unlimited
    }

    const currentUsage = await this.getCurrentUsage(organizationId, metric, 'monthly');
    return currentUsage < limit;
  }

  /**
   * Get feature flags based on plan
   */
  getFeatureFlags(plan: PlanType): Record<string, boolean> {
    const features = PLAN_LIMITS[plan].features;
    
    return {
      ENABLE_AI_FEATURES: features.includes('ai_documents') || features.includes('all_features'),
      ENABLE_PROCESS_FLOWS: features.includes('process_flows') || features.includes('all_features'),
      ENABLE_TEMPLATES: features.includes('templates') || features.includes('all_features'),
      ENABLE_API_ACCESS: features.includes('api_access') || features.includes('all_features'),
      ENABLE_SSO: features.includes('sso') || features.includes('all_features'),
      ENABLE_SCIM: features.includes('scim') || features.includes('all_features'),
      ENABLE_ADVANCED_SECURITY: features.includes('advanced_security') || features.includes('all_features'),
      ENABLE_CUSTOM_BRANDING: features.includes('custom_branding') || features.includes('all_features')
    };
  }

  // Private helper methods
  private getPeriodDates(period: UsagePeriod): { startDate: Date; endDate: Date } {
    const now = new Date();
    const endDate = new Date(now);
    let startDate: Date;

    switch (period) {
      case 'daily':
        startDate = new Date(now.getFullYear(), now.getMonth(), now.getDate());
        break;
      case 'weekly':
        startDate = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
        break;
      case 'monthly':
        startDate = new Date(now.getFullYear(), now.getMonth(), 1);
        break;
    }

    return { startDate, endDate };
  }

  private async getUsageTrend(organizationId: string, metric: UsageMetricType): Promise<'up' | 'down' | 'stable'> {
    // Get last two periods to compare
    const currentPeriod = await this.getCurrentUsage(organizationId, metric, 'monthly');
    
    const lastMonth = new Date();
    lastMonth.setMonth(lastMonth.getMonth() - 1);
    const lastMonthStart = new Date(lastMonth.getFullYear(), lastMonth.getMonth(), 1);
    const lastMonthEnd = new Date(lastMonth.getFullYear(), lastMonth.getMonth() + 1, 0);

    const lastPeriodResult = await db.usageMetric.aggregate({
      where: {
        orgId: organizationId,
        metric,
        date: {
          gte: lastMonthStart,
          lte: lastMonthEnd
        }
      },
      _sum: {
        value: true
      }
    });

    const lastPeriod = lastPeriodResult._sum.value || 0;

    if (currentPeriod > lastPeriod * 1.1) return 'up';
    if (currentPeriod < lastPeriod * 0.9) return 'down';
    return 'stable';
  }

  private async checkThresholds(organizationId: string, metric: UsageMetricType): Promise<void> {
    const threshold = await db.usageThreshold.findUnique({
      where: {
        orgId_metric: {
          orgId: organizationId,
          metric
        }
      }
    });

    if (!threshold || !threshold.enabled) {
      return;
    }

    const currentUsage = await this.getCurrentUsage(organizationId, metric, threshold.period);
    const alertThreshold = threshold.threshold * threshold.alertPercentage;

    if (currentUsage >= alertThreshold) {
      await this.createUsageAlert(organizationId, metric, threshold.threshold, currentUsage);
    }

    if (threshold.autoThrottle && currentUsage >= threshold.threshold) {
      await this.throttleUsage(organizationId, metric);
    }
  }

  private async createUsageAlert(
    organizationId: string,
    metric: UsageMetricType,
    threshold: number,
    currentValue: number
  ): Promise<void> {
    const severity = currentValue >= threshold ? 'critical' : 'warning';
    const message = `${metric} usage is at ${currentValue} (${((currentValue / threshold) * 100).toFixed(1)}% of limit)`;

    await db.usageAlert.create({
      data: {
        orgId: organizationId,
        metric,
        threshold,
        currentValue,
        severity,
        message,
        acknowledged: false
      }
    });
  }

  private async getActiveAlerts(organizationId: string): Promise<UsageAlert[]> {
    return await db.usageAlert.findMany({
      where: {
        orgId: organizationId,
        acknowledged: false,
        createdAt: {
          gte: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000) // Last 7 days
        }
      },
      orderBy: {
        createdAt: 'desc'
      }
    });
  }

  private async throttleUsage(organizationId: string, metric: UsageMetricType): Promise<void> {
    // Implementation would depend on the specific metric
    // For example, disable AI features, limit API calls, etc.
    console.log(`Throttling ${metric} usage for organization ${organizationId}`);
  }

  private getPlanBaseCost(plan: PlanType): number {
    const costs = {
      starter: 0,
      pro: 29,
      enterprise: 99
    };
    return costs[plan];
  }

  private calculateOverageCost(plan: PlanType, usage: any): number {
    // Simplified overage calculation
    let overageCost = 0;
    const limits = PLAN_LIMITS[plan];

    // AI tokens overage
    if (usage.ai_tokens && limits.aiTokensPerMonth !== -1) {
      const overage = Math.max(0, usage.ai_tokens.current - limits.aiTokensPerMonth);
      overageCost += overage * 0.001; // $0.001 per token
    }

    // Storage overage
    if (usage.storage_mb && limits.storageMB !== -1) {
      const overage = Math.max(0, usage.storage_mb.current - limits.storageMB);
      overageCost += overage * 0.01; // $0.01 per MB
    }

    return overageCost;
  }

  private calculateMetricCost(plan: PlanType, metric: UsageMetricType, value: number): number {
    // Simplified cost calculation per metric
    const rates = {
      ai_tokens: 0.001,
      storage_mb: 0.01,
      api_calls: 0.001,
      seats: 5,
      projects: 0,
      documents: 0,
      exports: 0,
      imports: 0
    };

    return value * (rates[metric] || 0);
  }

  private projectMonthlyCost(baseCost: number, currentOverage: number, usage: any): number {
    // Simple projection based on current usage trend
    const daysInMonth = new Date().getDate();
    const totalDaysInMonth = new Date(new Date().getFullYear(), new Date().getMonth() + 1, 0).getDate();
    
    const projectedOverage = (currentOverage / daysInMonth) * totalDaysInMonth;
    return baseCost + projectedOverage;
  }
}