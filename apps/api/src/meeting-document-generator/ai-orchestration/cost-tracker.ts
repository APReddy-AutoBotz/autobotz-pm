// Cost Tracker for AI Provider Usage
// Tracks costs per organization with budget limits and alerts

import type { CostTrackingConfig, UsageMetrics, TokenUsage, CostBreakdown, AIProviderType } from './types.js';
import { logger } from '../../lib/logger.js';

export interface CostState {
  totalCost: number;
  dailyCost: number;
  monthlyCost: number;
  requestCount: number;
  tokenUsage: TokenUsage;
  lastResetDay: number;
  lastResetMonth: number;
  alertsSent: AlertType[];
}

export type AlertType = 'BUDGET_WARNING' | 'BUDGET_EXCEEDED' | 'DAILY_LIMIT';

export class CostTracker {
  private state: CostState;
  private readonly organizationId: string;
  private readonly config: CostTrackingConfig;
  private readonly pricingModel: PricingModel;

  constructor(config: CostTrackingConfig, organizationId: string) {
    this.config = config;
    this.organizationId = organizationId;
    this.pricingModel = new PricingModel();
    
    const now = Date.now();
    this.state = {
      totalCost: 0,
      dailyCost: 0,
      monthlyCost: 0,
      requestCount: 0,
      tokenUsage: {
        promptTokens: 0,
        completionTokens: 0,
        totalTokens: 0
      },
      lastResetDay: Math.floor(now / 86400000),
      lastResetMonth: new Date().getMonth(),
      alertsSent: []
    };
  }

  /**
   * Track usage and calculate costs
   */
  async trackUsage(
    provider: AIProviderType,
    model: string,
    tokenUsage: TokenUsage,
    processingTime: number
  ): Promise<CostTrackingResult> {
    this.resetCountersIfNeeded();

    // Calculate costs
    const costBreakdown = this.pricingModel.calculateCost(provider, model, tokenUsage);
    
    // Update state
    this.state.totalCost += costBreakdown.totalCost;
    this.state.dailyCost += costBreakdown.totalCost;
    this.state.monthlyCost += costBreakdown.totalCost;
    this.state.requestCount++;
    this.state.tokenUsage.promptTokens += tokenUsage.promptTokens;
    this.state.tokenUsage.completionTokens += tokenUsage.completionTokens;
    this.state.tokenUsage.totalTokens += tokenUsage.totalTokens;

    // Check budget limits and send alerts
    const alerts = await this.checkBudgetLimits();

    logger.info(`Cost tracked for org ${this.organizationId}:`, {
      provider,
      model,
      cost: costBreakdown.totalCost,
      totalCost: this.state.totalCost,
      dailyCost: this.state.dailyCost,
      monthlyCost: this.state.monthlyCost
    });

    return {
      costBreakdown,
      totalCost: this.state.totalCost,
      dailyCost: this.state.dailyCost,
      monthlyCost: this.state.monthlyCost,
      budgetRemaining: this.getBudgetRemaining(),
      alerts,
      withinBudget: this.isWithinBudget()
    };
  }

  /**
   * Get current usage metrics
   */
  async getUsageMetrics(): Promise<UsageMetrics> {
    return {
      organizationId: this.organizationId,
      provider: 'mixed' as AIProviderType, // Will be overridden by specific calls
      model: 'mixed',
      requestCount: this.state.requestCount,
      tokenUsage: { ...this.state.tokenUsage },
      cost: {
        promptCost: 0, // Will be calculated from total
        completionCost: 0,
        totalCost: this.state.totalCost,
        currency: 'USD'
      },
      processingTime: 0, // Aggregate processing time would need separate tracking
      timestamp: new Date()
    };
  }

  /**
   * Check if within budget limits
   */
  isWithinBudget(): boolean {
    if (!this.config.budgetLimit) return true;
    return this.state.monthlyCost <= this.config.budgetLimit;
  }

  /**
   * Get remaining budget
   */
  getBudgetRemaining(): number {
    if (!this.config.budgetLimit) return Infinity;
    return Math.max(0, this.config.budgetLimit - this.state.monthlyCost);
  }

  /**
   * Get cost breakdown by time period
   */
  getCostBreakdown(): CostBreakdownByPeriod {
    return {
      daily: this.state.dailyCost,
      monthly: this.state.monthlyCost,
      total: this.state.totalCost,
      budgetLimit: this.config.budgetLimit,
      budgetRemaining: this.getBudgetRemaining(),
      utilizationPercentage: this.config.budgetLimit 
        ? (this.state.monthlyCost / this.config.budgetLimit) * 100 
        : 0
    };
  }

  /**
   * Reset daily/monthly counters if needed
   */
  private resetCountersIfNeeded(): void {
    const now = Date.now();
    const currentDay = Math.floor(now / 86400000);
    const currentMonth = new Date().getMonth();

    // Reset daily counters
    if (currentDay > this.state.lastResetDay) {
      this.state.dailyCost = 0;
      this.state.lastResetDay = currentDay;
      this.state.alertsSent = this.state.alertsSent.filter(alert => alert !== 'DAILY_LIMIT');
      
      logger.debug(`Reset daily cost counters for org ${this.organizationId}`);
    }

    // Reset monthly counters
    if (currentMonth !== this.state.lastResetMonth) {
      this.state.monthlyCost = 0;
      this.state.lastResetMonth = currentMonth;
      this.state.alertsSent = [];
      
      logger.debug(`Reset monthly cost counters for org ${this.organizationId}`);
    }
  }

  /**
   * Check budget limits and generate alerts
   */
  private async checkBudgetLimits(): Promise<BudgetAlert[]> {
    const alerts: BudgetAlert[] = [];

    if (!this.config.budgetLimit) return alerts;

    const utilizationPercentage = (this.state.monthlyCost / this.config.budgetLimit) * 100;
    const alertThreshold = (this.config.alertThreshold || 0.8) * 100;

    // Budget warning alert
    if (utilizationPercentage >= alertThreshold && !this.state.alertsSent.includes('BUDGET_WARNING')) {
      alerts.push({
        type: 'BUDGET_WARNING',
        message: `Budget utilization at ${utilizationPercentage.toFixed(1)}% (${this.state.monthlyCost}/${this.config.budgetLimit})`,
        severity: 'WARNING',
        currentCost: this.state.monthlyCost,
        budgetLimit: this.config.budgetLimit,
        utilizationPercentage
      });
      this.state.alertsSent.push('BUDGET_WARNING');
    }

    // Budget exceeded alert
    if (utilizationPercentage >= 100 && !this.state.alertsSent.includes('BUDGET_EXCEEDED')) {
      alerts.push({
        type: 'BUDGET_EXCEEDED',
        message: `Monthly budget exceeded: ${this.state.monthlyCost}/${this.config.budgetLimit}`,
        severity: 'CRITICAL',
        currentCost: this.state.monthlyCost,
        budgetLimit: this.config.budgetLimit,
        utilizationPercentage
      });
      this.state.alertsSent.push('BUDGET_EXCEEDED');
    }

    return alerts;
  }
}

// ============================================================================
// Pricing Model
// ============================================================================

export class PricingModel {
  private readonly pricing: Record<string, ModelPricing> = {
    // OpenAI Pricing (per 1K tokens)
    'gpt-4': {
      promptPrice: 0.03,
      completionPrice: 0.06,
      currency: 'USD'
    },
    'gpt-4-turbo': {
      promptPrice: 0.01,
      completionPrice: 0.03,
      currency: 'USD'
    },
    'gpt-3.5-turbo': {
      promptPrice: 0.0015,
      completionPrice: 0.002,
      currency: 'USD'
    },
    
    // Gemini Pricing (per 1K tokens)
    'gemini-2.0-flash-exp': {
      promptPrice: 0.000075,
      completionPrice: 0.0003,
      currency: 'USD'
    },
    'gemini-1.5-pro': {
      promptPrice: 0.00125,
      completionPrice: 0.005,
      currency: 'USD'
    },
    
    // Claude Pricing (per 1K tokens)
    'claude-3-sonnet-20240229': {
      promptPrice: 0.003,
      completionPrice: 0.015,
      currency: 'USD'
    },
    'claude-3-haiku-20240307': {
      promptPrice: 0.00025,
      completionPrice: 0.00125,
      currency: 'USD'
    },
    
    // Default/Mock pricing
    'default': {
      promptPrice: 0.001,
      completionPrice: 0.002,
      currency: 'USD'
    }
  };

  calculateCost(provider: AIProviderType, model: string, tokenUsage: TokenUsage): CostBreakdown {
    const modelPricing = this.pricing[model] || this.pricing['default'];
    
    // Convert tokens to thousands for pricing calculation
    const promptTokensK = tokenUsage.promptTokens / 1000;
    const completionTokensK = tokenUsage.completionTokens / 1000;
    
    const promptCost = promptTokensK * modelPricing.promptPrice;
    const completionCost = completionTokensK * modelPricing.completionPrice;
    const totalCost = promptCost + completionCost;

    return {
      promptCost,
      completionCost,
      totalCost,
      currency: modelPricing.currency
    };
  }

  getModelPricing(model: string): ModelPricing | undefined {
    return this.pricing[model];
  }

  addCustomPricing(model: string, pricing: ModelPricing): void {
    this.pricing[model] = pricing;
  }
}

// ============================================================================
// Supporting Types
// ============================================================================

export interface CostTrackingResult {
  costBreakdown: CostBreakdown;
  totalCost: number;
  dailyCost: number;
  monthlyCost: number;
  budgetRemaining: number;
  alerts: BudgetAlert[];
  withinBudget: boolean;
}

export interface BudgetAlert {
  type: AlertType;
  message: string;
  severity: 'INFO' | 'WARNING' | 'CRITICAL';
  currentCost: number;
  budgetLimit?: number;
  utilizationPercentage: number;
}

export interface CostBreakdownByPeriod {
  daily: number;
  monthly: number;
  total: number;
  budgetLimit?: number;
  budgetRemaining: number;
  utilizationPercentage: number;
}

export interface ModelPricing {
  promptPrice: number;
  completionPrice: number;
  currency: string;
}

// ============================================================================
// Cost Tracking Error
// ============================================================================

export class BudgetExceededError extends Error {
  constructor(
    public readonly currentCost: number,
    public readonly budgetLimit: number,
    public readonly organizationId: string
  ) {
    super(`Budget exceeded: ${currentCost} > ${budgetLimit} for organization ${organizationId}`);
    this.name = 'BudgetExceededError';
  }
}

// ============================================================================
// Global Cost Tracker Manager
// ============================================================================

export class CostTrackerManager {
  private static trackers = new Map<string, CostTracker>();

  /**
   * Get or create cost tracker for organization
   */
  static getTracker(config: CostTrackingConfig, organizationId: string): CostTracker {
    const key = organizationId;
    
    if (!this.trackers.has(key)) {
      this.trackers.set(key, new CostTracker(config, organizationId));
    }
    
    return this.trackers.get(key)!;
  }

  /**
   * Get cost breakdown for organization
   */
  static async getCostBreakdown(organizationId: string): Promise<CostBreakdownByPeriod | null> {
    const tracker = this.trackers.get(organizationId);
    return tracker ? tracker.getCostBreakdown() : null;
  }

  /**
   * Get usage metrics for all organizations
   */
  static async getAllUsageMetrics(): Promise<UsageMetrics[]> {
    const metrics: UsageMetrics[] = [];
    
    for (const tracker of this.trackers.values()) {
      metrics.push(await tracker.getUsageMetrics());
    }
    
    return metrics;
  }

  /**
   * Clear all cost trackers (useful for testing)
   */
  static clearAll(): void {
    this.trackers.clear();
  }
}