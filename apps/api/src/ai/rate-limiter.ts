import { RateLimiter, RateLimitInfo, RateLimitError } from './providers/llm.js';

interface UsageRecord {
  orgId: string;
  timestamp: Date;
  tokens: number;
  cost: number;
  requestId: string;
}

interface OrgUsageStats {
  requestsToday: number;
  tokensToday: number;
  costToday: number;
  requestsThisMonth: number;
  tokensThisMonth: number;
  costThisMonth: number;
  lastRequest: Date;
}

export class MemoryRateLimiter implements RateLimiter {
  private usage: Map<string, UsageRecord[]> = new Map();
  private readonly maxRequestsPerMinute: number;
  private readonly maxRequestsPerDay: number;
  private readonly maxCostPerDay: number;

  constructor(options: {
    maxRequestsPerMinute?: number;
    maxRequestsPerDay?: number;
    maxCostPerDay?: number;
  } = {}) {
    this.maxRequestsPerMinute = options.maxRequestsPerMinute || 20;
    this.maxRequestsPerDay = options.maxRequestsPerDay || 1000;
    this.maxCostPerDay = options.maxCostPerDay || 100; // $100 per day
  }

  async checkLimit(orgId: string): Promise<RateLimitInfo> {
    const now = new Date();
    const records = this.getOrgRecords(orgId);
    
    // Clean up old records (older than 24 hours)
    this.cleanupOldRecords(orgId, now);
    
    // Check minute-based rate limit
    const oneMinuteAgo = new Date(now.getTime() - 60 * 1000);
    const recentRequests = records.filter(r => r.timestamp >= oneMinuteAgo);
    
    if (recentRequests.length >= this.maxRequestsPerMinute) {
      const oldestRecentRequest = recentRequests.sort((a, b) => a.timestamp.getTime() - b.timestamp.getTime())[0];
      const resetTime = new Date(oldestRecentRequest.timestamp.getTime() + 60 * 1000);
      
      return {
        allowed: false,
        remaining: 0,
        resetTime,
        cost: 0
      };
    }

    // Check daily limits
    const oneDayAgo = new Date(now.getTime() - 24 * 60 * 60 * 1000);
    const todayRequests = records.filter(r => r.timestamp >= oneDayAgo);
    const todayCost = todayRequests.reduce((sum, r) => sum + r.cost, 0);

    if (todayRequests.length >= this.maxRequestsPerDay) {
      const oldestTodayRequest = todayRequests.sort((a, b) => a.timestamp.getTime() - b.timestamp.getTime())[0];
      const resetTime = new Date(oldestTodayRequest.timestamp.getTime() + 24 * 60 * 60 * 1000);
      
      return {
        allowed: false,
        remaining: 0,
        resetTime,
        cost: todayCost
      };
    }

    if (todayCost >= this.maxCostPerDay) {
      const oldestTodayRequest = todayRequests.sort((a, b) => a.timestamp.getTime() - b.timestamp.getTime())[0];
      const resetTime = new Date(oldestTodayRequest.timestamp.getTime() + 24 * 60 * 60 * 1000);
      
      return {
        allowed: false,
        remaining: 0,
        resetTime,
        cost: todayCost
      };
    }

    // Calculate next reset time (next minute boundary)
    const nextMinute = new Date(Math.ceil(now.getTime() / 60000) * 60000);
    
    return {
      allowed: true,
      remaining: this.maxRequestsPerMinute - recentRequests.length,
      resetTime: nextMinute,
      cost: todayCost
    };
  }

  async recordUsage(orgId: string, tokens: number, cost: number): Promise<void> {
    const records = this.getOrgRecords(orgId);
    
    records.push({
      orgId,
      timestamp: new Date(),
      tokens,
      cost,
      requestId: this.generateRequestId()
    });

    // Keep only recent records to prevent memory bloat
    this.cleanupOldRecords(orgId, new Date());
  }

  async getCostEstimate(orgId: string, period: 'day' | 'month'): Promise<number> {
    const records = this.getOrgRecords(orgId);
    const now = new Date();
    
    let cutoffTime: Date;
    if (period === 'day') {
      cutoffTime = new Date(now.getTime() - 24 * 60 * 60 * 1000);
    } else {
      cutoffTime = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
    }

    const relevantRecords = records.filter(r => r.timestamp >= cutoffTime);
    return relevantRecords.reduce((sum, r) => sum + r.cost, 0);
  }

  async getUsageStats(orgId: string): Promise<OrgUsageStats> {
    const records = this.getOrgRecords(orgId);
    const now = new Date();
    
    const oneDayAgo = new Date(now.getTime() - 24 * 60 * 60 * 1000);
    const oneMonthAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
    
    const todayRecords = records.filter(r => r.timestamp >= oneDayAgo);
    const monthRecords = records.filter(r => r.timestamp >= oneMonthAgo);
    
    const lastRequest = records.length > 0 
      ? records.sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime())[0].timestamp
      : new Date(0);

    return {
      requestsToday: todayRecords.length,
      tokensToday: todayRecords.reduce((sum, r) => sum + r.tokens, 0),
      costToday: todayRecords.reduce((sum, r) => sum + r.cost, 0),
      requestsThisMonth: monthRecords.length,
      tokensThisMonth: monthRecords.reduce((sum, r) => sum + r.tokens, 0),
      costThisMonth: monthRecords.reduce((sum, r) => sum + r.cost, 0),
      lastRequest
    };
  }

  // Helper method to check if rate limit would be exceeded
  async wouldExceedLimit(orgId: string, estimatedCost: number = 0): Promise<boolean> {
    const limitInfo = await this.checkLimit(orgId);
    
    if (!limitInfo.allowed) {
      return true;
    }

    // Check if adding this request would exceed daily cost limit
    if (limitInfo.cost + estimatedCost > this.maxCostPerDay) {
      return true;
    }

    return false;
  }

  // Method to enforce rate limits with proper error throwing
  async enforceLimit(orgId: string, estimatedCost: number = 0): Promise<void> {
    const limitInfo = await this.checkLimit(orgId);
    
    if (!limitInfo.allowed) {
      const retryAfter = Math.ceil((limitInfo.resetTime.getTime() - Date.now()) / 1000);
      throw new RateLimitError(
        `Rate limit exceeded for organization ${orgId}. Try again in ${retryAfter} seconds.`,
        retryAfter,
        orgId
      );
    }

    if (limitInfo.cost + estimatedCost > this.maxCostPerDay) {
      const retryAfter = Math.ceil((limitInfo.resetTime.getTime() - Date.now()) / 1000);
      throw new RateLimitError(
        `Daily cost limit exceeded for organization ${orgId}. Current: $${limitInfo.cost.toFixed(2)}, Limit: $${this.maxCostPerDay}`,
        retryAfter,
        orgId
      );
    }
  }

  private getOrgRecords(orgId: string): UsageRecord[] {
    if (!this.usage.has(orgId)) {
      this.usage.set(orgId, []);
    }
    return this.usage.get(orgId)!;
  }

  private cleanupOldRecords(orgId: string, now: Date): void {
    const records = this.getOrgRecords(orgId);
    const cutoffTime = new Date(now.getTime() - 24 * 60 * 60 * 1000); // Keep 24 hours
    
    const filteredRecords = records.filter(r => r.timestamp >= cutoffTime);
    this.usage.set(orgId, filteredRecords);
  }

  private generateRequestId(): string {
    return `req_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }
}

// Token cost estimation utilities
export class TokenCostCalculator {
  private static readonly MODEL_COSTS = {
    'gpt-3.5-turbo': { input: 0.0015, output: 0.002 }, // per 1K tokens
    'gpt-4': { input: 0.03, output: 0.06 },
    'gpt-4-turbo': { input: 0.01, output: 0.03 },
    'gpt-4o': { input: 0.005, output: 0.015 },
    'gpt-4o-mini': { input: 0.00015, output: 0.0006 }
  };

  static calculateCost(model: string, promptTokens: number, completionTokens: number): number {
    const costs = this.MODEL_COSTS[model] || this.MODEL_COSTS['gpt-3.5-turbo'];
    
    const inputCost = (promptTokens / 1000) * costs.input;
    const outputCost = (completionTokens / 1000) * costs.output;
    
    return inputCost + outputCost;
  }

  static estimateCost(model: string, estimatedTokens: number): number {
    const costs = this.MODEL_COSTS[model] || this.MODEL_COSTS['gpt-3.5-turbo'];
    
    // Assume 70% input, 30% output for estimation
    const inputTokens = Math.floor(estimatedTokens * 0.7);
    const outputTokens = Math.floor(estimatedTokens * 0.3);
    
    return this.calculateCost(model, inputTokens, outputTokens);
  }
}

// Export singleton instance
export const rateLimiter = new MemoryRateLimiter();