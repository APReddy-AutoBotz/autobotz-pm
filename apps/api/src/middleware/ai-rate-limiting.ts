import { Request, Response, NextFunction } from 'express';
import { Redis } from 'ioredis';
import { createAIRateLimiter } from './rate-limiter';
import { CostManagementService } from '../services/cost-management';

export interface AIRateLimitingConfig {
  redis: Redis;
  enableCostTracking?: boolean;
  enableThresholdChecking?: boolean;
}

export class AIRateLimitingMiddleware {
  private rateLimiter: ReturnType<typeof createAIRateLimiter>;
  private costService: CostManagementService;
  private enableCostTracking: boolean;
  private enableThresholdChecking: boolean;

  constructor(config: AIRateLimitingConfig) {
    this.rateLimiter = createAIRateLimiter(config.redis);
    this.costService = new CostManagementService(config.redis);
    this.enableCostTracking = config.enableCostTracking ?? true;
    this.enableThresholdChecking = config.enableThresholdChecking ?? true;
  }

  /**
   * Rate limiting middleware for AI endpoints
   */
  rateLimit() {
    return this.rateLimiter.middleware();
  }

  /**
   * Middleware to check if AI is disabled due to cost thresholds
   */
  checkAIEnabled() {
    return async (req: Request, res: Response, next: NextFunction) => {
      if (!this.enableThresholdChecking) {
        return next();
      }

      try {
        const orgId = req.user?.orgId;
        if (!orgId) {
          return next(); // Let auth middleware handle missing orgId
        }

        const isDisabled = await this.costService.isAIDisabled(orgId);
        
        if (isDisabled) {
          return res.status(403).json({
            error: {
              code: 'AI_DISABLED_COST_LIMIT',
              message: 'AI features have been disabled due to cost threshold limits. Please contact your administrator.',
              details: {
                reason: 'Cost threshold exceeded',
                action: 'Contact administrator to review cost thresholds'
              },
              timestamp: new Date().toISOString(),
              requestId: req.headers['x-request-id'] || 'unknown'
            }
          });
        }

        next();
      } catch (error) {
        console.error('Error checking AI enabled status:', error);
        // Fail open - allow request if check fails
        next();
      }
    };
  }

  /**
   * Middleware to track token usage after successful AI operations
   * Should be used after the AI operation completes
   */
  trackUsage() {
    return (req: Request, res: Response, next: NextFunction) => {
      if (!this.enableCostTracking) {
        return next();
      }

      // Store original json method
      const originalJson = res.json.bind(res);

      // Override json method to capture response and track usage
      res.json = (body: any) => {
        // Track usage if response is successful and contains AI usage data
        if (res.statusCode < 400 && body.success && body.aiUsage) {
          const orgId = req.user?.orgId;
          if (orgId) {
            this.recordUsageAsync(orgId, body.aiUsage, req.path);
          }
        }

        return originalJson(body);
      };

      next();
    };
  }

  /**
   * Async method to record usage without blocking the response
   */
  private async recordUsageAsync(
    orgId: string, 
    aiUsage: { tokens: number; cost: number; model: string }, 
    operation: string
  ): Promise<void> {
    try {
      await this.costService.recordTokenUsage(
        orgId,
        aiUsage.tokens,
        aiUsage.cost,
        aiUsage.model,
        this.normalizeOperation(operation)
      );
    } catch (error) {
      console.error('Failed to record AI usage:', error);
      // Don't throw - this shouldn't affect the user's request
    }
  }

  /**
   * Normalize operation names from API paths
   */
  private normalizeOperation(path: string): string {
    const operationMap: Record<string, string> = {
      '/ai/spec-to-tasks': 'spec_to_tasks',
      '/ai/email-to-task': 'email_to_task',
      '/ai/standup-synth': 'standup_synthesis',
      '/ai/documents/generate': 'document_generation',
      '/ai/document-generate': 'document_generation',
      '/ai/transcript-analyze': 'transcript_analysis',
      '/ai/extract-tasks': 'task_extraction',
      '/ai/categorize-document': 'document_categorization',
      '/ai/predict-timeline': 'timeline_prediction',
      '/ai/analyze-bottlenecks': 'bottleneck_analysis',
      '/ai/assess-risks': 'risk_assessment',
      '/ai/prioritize-tasks': 'task_prioritization'
    };

    return operationMap[path] || 'unknown_operation';
  }

  /**
   * Combined middleware that applies rate limiting, cost checking, and usage tracking
   */
  fullMiddleware() {
    return [
      this.rateLimit(),
      this.checkAIEnabled(),
      this.trackUsage()
    ];
  }
}

/**
 * Factory function to create AI rate limiting middleware
 */
export function createAIRateLimitingMiddleware(config: AIRateLimitingConfig): AIRateLimitingMiddleware {
  return new AIRateLimitingMiddleware(config);
}