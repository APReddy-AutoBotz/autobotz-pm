// Rate Limiter for AI Provider Requests
// Implements token bucket algorithm with per-organization tracking

import type { RateLimitConfig } from './types.js';
import { logger } from '../../lib/logger.js';

export interface RateLimitState {
  requestsPerMinute: number;
  tokensPerMinute: number;
  requestsPerDay: number;
  tokensPerDay: number;
  lastResetMinute: number;
  lastResetDay: number;
}

export class RateLimiter {
  private state: RateLimitState;
  private readonly organizationId: string;
  private readonly config: RateLimitConfig;

  constructor(config: RateLimitConfig, organizationId: string) {
    this.config = config;
    this.organizationId = organizationId;
    
    const now = Date.now();
    this.state = {
      requestsPerMinute: 0,
      tokensPerMinute: 0,
      requestsPerDay: 0,
      tokensPerDay: 0,
      lastResetMinute: Math.floor(now / 60000),
      lastResetDay: Math.floor(now / 86400000)
    };
  }

  /**
   * Check if request is allowed and consume quota
   */
  async checkAndConsume(estimatedTokens: number = 1000): Promise<RateLimitResult> {
    this.resetCountersIfNeeded();

    // Check minute limits
    if (this.state.requestsPerMinute >= this.config.requestsPerMinute) {
      return {
        allowed: false,
        reason: 'REQUESTS_PER_MINUTE_EXCEEDED',
        retryAfter: this.getRetryAfterMinute(),
        currentUsage: this.getCurrentUsage()
      };
    }

    if (this.state.tokensPerMinute + estimatedTokens > this.config.tokensPerMinute) {
      return {
        allowed: false,
        reason: 'TOKENS_PER_MINUTE_EXCEEDED',
        retryAfter: this.getRetryAfterMinute(),
        currentUsage: this.getCurrentUsage()
      };
    }

    // Check daily limits
    if (this.state.requestsPerDay >= this.config.requestsPerDay) {
      return {
        allowed: false,
        reason: 'REQUESTS_PER_DAY_EXCEEDED',
        retryAfter: this.getRetryAfterDay(),
        currentUsage: this.getCurrentUsage()
      };
    }

    if (this.state.tokensPerDay + estimatedTokens > this.config.tokensPerDay) {
      return {
        allowed: false,
        reason: 'TOKENS_PER_DAY_EXCEEDED',
        retryAfter: this.getRetryAfterDay(),
        currentUsage: this.getCurrentUsage()
      };
    }

    // Consume quota
    this.state.requestsPerMinute++;
    this.state.requestsPerDay++;
    this.state.tokensPerMinute += estimatedTokens;
    this.state.tokensPerDay += estimatedTokens;

    logger.debug(`Rate limit consumed for org ${this.organizationId}:`, {
      requestsPerMinute: this.state.requestsPerMinute,
      tokensPerMinute: this.state.tokensPerMinute,
      estimatedTokens
    });

    return {
      allowed: true,
      currentUsage: this.getCurrentUsage()
    };
  }

  /**
   * Update actual token usage after request completion
   */
  updateActualUsage(actualTokens: number, estimatedTokens: number): void {
    const difference = actualTokens - estimatedTokens;
    
    this.state.tokensPerMinute += difference;
    this.state.tokensPerDay += difference;

    logger.debug(`Updated actual token usage for org ${this.organizationId}:`, {
      actualTokens,
      estimatedTokens,
      difference,
      newTokensPerMinute: this.state.tokensPerMinute
    });
  }

  /**
   * Get current usage statistics
   */
  getCurrentUsage(): RateLimitUsage {
    return {
      requestsPerMinute: {
        used: this.state.requestsPerMinute,
        limit: this.config.requestsPerMinute,
        remaining: Math.max(0, this.config.requestsPerMinute - this.state.requestsPerMinute)
      },
      tokensPerMinute: {
        used: this.state.tokensPerMinute,
        limit: this.config.tokensPerMinute,
        remaining: Math.max(0, this.config.tokensPerMinute - this.state.tokensPerMinute)
      },
      requestsPerDay: {
        used: this.state.requestsPerDay,
        limit: this.config.requestsPerDay,
        remaining: Math.max(0, this.config.requestsPerDay - this.state.requestsPerDay)
      },
      tokensPerDay: {
        used: this.state.tokensPerDay,
        limit: this.config.tokensPerDay,
        remaining: Math.max(0, this.config.tokensPerDay - this.state.tokensPerDay)
      }
    };
  }

  /**
   * Reset counters if time windows have passed
   */
  private resetCountersIfNeeded(): void {
    const now = Date.now();
    const currentMinute = Math.floor(now / 60000);
    const currentDay = Math.floor(now / 86400000);

    // Reset minute counters
    if (currentMinute > this.state.lastResetMinute) {
      this.state.requestsPerMinute = 0;
      this.state.tokensPerMinute = 0;
      this.state.lastResetMinute = currentMinute;
      
      logger.debug(`Reset minute counters for org ${this.organizationId}`);
    }

    // Reset daily counters
    if (currentDay > this.state.lastResetDay) {
      this.state.requestsPerDay = 0;
      this.state.tokensPerDay = 0;
      this.state.lastResetDay = currentDay;
      
      logger.debug(`Reset daily counters for org ${this.organizationId}`);
    }
  }

  /**
   * Calculate retry after time for minute limits
   */
  private getRetryAfterMinute(): number {
    const now = Date.now();
    const currentMinute = Math.floor(now / 60000);
    const nextMinute = (currentMinute + 1) * 60000;
    return Math.ceil((nextMinute - now) / 1000);
  }

  /**
   * Calculate retry after time for daily limits
   */
  private getRetryAfterDay(): number {
    const now = Date.now();
    const currentDay = Math.floor(now / 86400000);
    const nextDay = (currentDay + 1) * 86400000;
    return Math.ceil((nextDay - now) / 1000);
  }

  /**
   * Get rate limit configuration
   */
  getConfig(): RateLimitConfig {
    return { ...this.config };
  }

  /**
   * Get organization ID
   */
  getOrganizationId(): string {
    return this.organizationId;
  }
}

// ============================================================================
// Supporting Types
// ============================================================================

export interface RateLimitResult {
  allowed: boolean;
  reason?: RateLimitReason;
  retryAfter?: number;
  currentUsage: RateLimitUsage;
}

export interface RateLimitUsage {
  requestsPerMinute: UsageQuota;
  tokensPerMinute: UsageQuota;
  requestsPerDay: UsageQuota;
  tokensPerDay: UsageQuota;
}

export interface UsageQuota {
  used: number;
  limit: number;
  remaining: number;
}

export type RateLimitReason = 
  | 'REQUESTS_PER_MINUTE_EXCEEDED'
  | 'TOKENS_PER_MINUTE_EXCEEDED'
  | 'REQUESTS_PER_DAY_EXCEEDED'
  | 'TOKENS_PER_DAY_EXCEEDED';

// ============================================================================
// Rate Limit Error
// ============================================================================

export class RateLimitError extends Error {
  constructor(
    public readonly reason: RateLimitReason,
    public readonly retryAfter: number,
    public readonly currentUsage: RateLimitUsage,
    public readonly organizationId: string
  ) {
    super(`Rate limit exceeded: ${reason}. Retry after ${retryAfter} seconds.`);
    this.name = 'RateLimitError';
  }
}

// ============================================================================
// Global Rate Limiter Manager
// ============================================================================

export class RateLimiterManager {
  private static limiters = new Map<string, RateLimiter>();

  /**
   * Get or create rate limiter for organization
   */
  static getLimiter(config: RateLimitConfig, organizationId: string): RateLimiter {
    const key = `${organizationId}-${JSON.stringify(config)}`;
    
    if (!this.limiters.has(key)) {
      this.limiters.set(key, new RateLimiter(config, organizationId));
    }
    
    return this.limiters.get(key)!;
  }

  /**
   * Remove rate limiter for organization
   */
  static removeLimiter(organizationId: string): void {
    for (const [key, limiter] of this.limiters.entries()) {
      if (limiter.getOrganizationId() === organizationId) {
        this.limiters.delete(key);
      }
    }
  }

  /**
   * Get usage statistics for all organizations
   */
  static getAllUsage(): Map<string, RateLimitUsage> {
    const usage = new Map<string, RateLimitUsage>();
    
    for (const [key, limiter] of this.limiters.entries()) {
      usage.set(limiter.getOrganizationId(), limiter.getCurrentUsage());
    }
    
    return usage;
  }

  /**
   * Clear all rate limiters (useful for testing)
   */
  static clearAll(): void {
    this.limiters.clear();
  }
}