import { Request, Response, NextFunction } from 'express';
import { Redis } from 'ioredis';
import { db } from '../lib/db';

export interface RateLimitConfig {
  windowMs: number; // Time window in milliseconds
  maxRequests: number; // Max requests per window
  keyGenerator?: (req: Request) => string;
  skipSuccessfulRequests?: boolean;
  skipFailedRequests?: boolean;
}

export interface TokenUsage {
  orgId: string;
  tokens: number;
  cost: number;
  model: string;
  operation: string;
  timestamp: Date;
}

export class RateLimiter {
  private redis: Redis;
  private config: RateLimitConfig;

  constructor(redis: Redis, config: RateLimitConfig) {
    this.redis = redis;
    this.config = config;
  }

  async checkLimit(key: string): Promise<{ allowed: boolean; remaining: number; resetTime: number }> {
    const now = Date.now();
    const window = Math.floor(now / this.config.windowMs);
    const redisKey = `rate_limit:${key}:${window}`;

    const current = await this.redis.incr(redisKey);
    
    if (current === 1) {
      // Set expiry for the key
      await this.redis.expire(redisKey, Math.ceil(this.config.windowMs / 1000));
    }

    const remaining = Math.max(0, this.config.maxRequests - current);
    const resetTime = (window + 1) * this.config.windowMs;

    return {
      allowed: current <= this.config.maxRequests,
      remaining,
      resetTime
    };
  }

  middleware() {
    return async (req: Request, res: Response, next: NextFunction) => {
      try {
        const key = this.config.keyGenerator ? this.config.keyGenerator(req) : this.getDefaultKey(req);
        const result = await this.checkLimit(key);

        // Set rate limit headers
        res.set({
          'X-RateLimit-Limit': this.config.maxRequests.toString(),
          'X-RateLimit-Remaining': result.remaining.toString(),
          'X-RateLimit-Reset': new Date(result.resetTime).toISOString()
        });

        if (!result.allowed) {
          const retryAfter = Math.ceil((result.resetTime - Date.now()) / 1000);
          res.set('Retry-After', retryAfter.toString());
          
          return res.status(429).json({
            error: {
              code: 'RATE_LIMIT_EXCEEDED',
              message: 'Too many requests. Please try again later.',
              details: {
                limit: this.config.maxRequests,
                windowMs: this.config.windowMs,
                retryAfter: retryAfter,
                retryAfterHuman: this.formatRetryTime(retryAfter)
              },
              timestamp: new Date().toISOString()
            }
          });
        }

        next();
      } catch (error) {
        console.error('Rate limiter error:', error);
        // Fail open - allow request if rate limiter fails
        next();
      }
    };
  }

  private getDefaultKey(req: Request): string {
    // Use organization ID if available, otherwise fall back to IP
    const orgId = req.user?.orgId;
    if (orgId) {
      return `org:${orgId}`;
    }
    return `ip:${req.ip}`;
  }

  private formatRetryTime(seconds: number): string {
    if (seconds < 60) {
      return `${seconds} seconds`;
    }
    const minutes = Math.ceil(seconds / 60);
    return `${minutes} minute${minutes > 1 ? 's' : ''}`;
  }
}

export class TokenUsageTracker {
  private redis: Redis;

  constructor(redis: Redis) {
    this.redis = redis;
  }

  async recordUsage(usage: TokenUsage): Promise<void> {
    const { orgId, tokens, cost, model, operation, timestamp } = usage;
    
    // Store in database for persistent tracking
    await db.aiUsage.create({
      data: {
        orgId,
        tokens,
        cost,
        model,
        operation,
        timestamp,
        metadata: {}
      }
    });

    // Update Redis counters for real-time tracking
    const today = new Date().toISOString().split('T')[0];
    const month = today.substring(0, 7);
    
    const pipeline = this.redis.pipeline();
    
    // Daily counters
    pipeline.hincrby(`usage:${orgId}:${today}`, 'tokens', tokens);
    pipeline.hincrbyfloat(`usage:${orgId}:${today}`, 'cost', cost);
    pipeline.hincrby(`usage:${orgId}:${today}`, 'requests', 1);
    pipeline.expire(`usage:${orgId}:${today}`, 86400 * 32); // 32 days TTL
    
    // Monthly counters
    pipeline.hincrby(`usage:${orgId}:${month}`, 'tokens', tokens);
    pipeline.hincrbyfloat(`usage:${orgId}:${month}`, 'cost', cost);
    pipeline.hincrby(`usage:${orgId}:${month}`, 'requests', 1);
    pipeline.expire(`usage:${orgId}:${month}`, 86400 * 400); // ~13 months TTL
    
    await pipeline.exec();
  }

  async getUsage(orgId: string, period: 'day' | 'month', date?: string): Promise<{
    tokens: number;
    cost: number;
    requests: number;
  }> {
    const key = date || (period === 'day' 
      ? new Date().toISOString().split('T')[0]
      : new Date().toISOString().substring(0, 7));
    
    const usageKey = `usage:${orgId}:${key}`;
    const result = await this.redis.hmget(usageKey, 'tokens', 'cost', 'requests');
    
    return {
      tokens: parseInt(result[0] || '0'),
      cost: parseFloat(result[1] || '0'),
      requests: parseInt(result[2] || '0')
    };
  }

  async getCostEstimate(orgId: string, period: 'day' | 'month'): Promise<number> {
    const usage = await this.getUsage(orgId, period);
    return usage.cost;
  }

  async checkThreshold(orgId: string, threshold: number): Promise<{
    exceeded: boolean;
    currentCost: number;
    threshold: number;
    percentage: number;
  }> {
    const monthlyUsage = await this.getUsage(orgId, 'month');
    const percentage = (monthlyUsage.cost / threshold) * 100;
    
    return {
      exceeded: monthlyUsage.cost >= threshold,
      currentCost: monthlyUsage.cost,
      threshold,
      percentage: Math.round(percentage * 100) / 100
    };
  }
}

// Factory function to create rate limiter for AI endpoints
export function createAIRateLimiter(redis: Redis): RateLimiter {
  return new RateLimiter(redis, {
    windowMs: 60 * 1000, // 1 minute
    maxRequests: 20, // 20 requests per minute per organization
    keyGenerator: (req: Request) => {
      const orgId = req.user?.orgId;
      return orgId ? `ai:org:${orgId}` : `ai:ip:${req.ip}`;
    }
  });
}

// Factory function to create general API rate limiter
export function createGeneralRateLimiter(redis: Redis): RateLimiter {
  return new RateLimiter(redis, {
    windowMs: 60 * 1000, // 1 minute
    maxRequests: 100, // 100 requests per minute per organization
    keyGenerator: (req: Request) => {
      const orgId = req.user?.orgId;
      return orgId ? `api:org:${orgId}` : `api:ip:${req.ip}`;
    }
  });
}