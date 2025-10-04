import { Router, Request, Response } from 'express';
import { FLAGS } from '../config/flags.js';
import { getProviderConfigFromEnv } from './providers/llm.js';
import { rateLimiter } from './rate-limiter.js';

const router = Router();

// Middleware to check if AI is enabled
const requireAIEnabled = (req: Request, res: Response, next: Function) => {
  if (!FLAGS.ENABLE_AI) {
    return res.status(501).json({
      error: {
        code: 'AI_NOT_ENABLED',
        message: 'AI features are not enabled. Set ENABLE_AI=1 to enable AI functionality.',
        timestamp: new Date().toISOString()
      }
    });
  }
  next();
};

// Get AI configuration status
router.get('/config', requireAIEnabled, async (req: Request, res: Response) => {
  try {
    const config = getProviderConfigFromEnv();
    
    if (!config) {
      return res.status(200).json({
        enabled: false,
        provider: null,
        model: null,
        configured: false,
        message: 'No AI provider configured. Set AI_PROVIDER environment variable.'
      });
    }

    // Don't expose sensitive information like API keys
    const safeConfig = {
      enabled: true,
      provider: config.provider,
      model: config.model,
      configured: !!config.apiKey,
      baseUrl: config.baseUrl ? '[CONFIGURED]' : null,
      orgId: config.orgId ? '[CONFIGURED]' : null,
      azureDeployment: config.azureDeployment || null,
      temperature: config.temperature,
      maxTokens: config.maxTokens
    };

    res.json(safeConfig);
  } catch (error) {
    res.status(500).json({
      error: {
        code: 'CONFIG_ERROR',
        message: 'Failed to retrieve AI configuration',
        timestamp: new Date().toISOString()
      }
    });
  }
});

// Get rate limiting status for organization
router.get('/limits/:orgId', requireAIEnabled, async (req: Request, res: Response) => {
  try {
    const { orgId } = req.params;
    
    if (!orgId) {
      return res.status(400).json({
        error: {
          code: 'MISSING_ORG_ID',
          message: 'Organization ID is required',
          timestamp: new Date().toISOString()
        }
      });
    }

    const [limitInfo, usageStats] = await Promise.all([
      rateLimiter.checkLimit(orgId),
      rateLimiter.getUsageStats(orgId)
    ]);

    res.json({
      limits: {
        allowed: limitInfo.allowed,
        remaining: limitInfo.remaining,
        resetTime: limitInfo.resetTime,
        currentCost: limitInfo.cost
      },
      usage: usageStats,
      thresholds: {
        maxRequestsPerMinute: 20,
        maxRequestsPerDay: 1000,
        maxCostPerDay: 100
      }
    });
  } catch (error) {
    res.status(500).json({
      error: {
        code: 'LIMITS_ERROR',
        message: 'Failed to retrieve rate limit information',
        timestamp: new Date().toISOString()
      }
    });
  }
});

// Get cost estimates
router.get('/costs/:orgId', requireAIEnabled, async (req: Request, res: Response) => {
  try {
    const { orgId } = req.params;
    const { period = 'day' } = req.query;
    
    if (!orgId) {
      return res.status(400).json({
        error: {
          code: 'MISSING_ORG_ID',
          message: 'Organization ID is required',
          timestamp: new Date().toISOString()
        }
      });
    }

    if (period !== 'day' && period !== 'month') {
      return res.status(400).json({
        error: {
          code: 'INVALID_PERIOD',
          message: 'Period must be "day" or "month"',
          timestamp: new Date().toISOString()
        }
      });
    }

    const costEstimate = await rateLimiter.getCostEstimate(orgId, period as 'day' | 'month');

    res.json({
      period,
      estimatedCost: costEstimate,
      currency: 'USD',
      timestamp: new Date().toISOString()
    });
  } catch (error) {
    res.status(500).json({
      error: {
        code: 'COST_ERROR',
        message: 'Failed to retrieve cost estimate',
        timestamp: new Date().toISOString()
      }
    });
  }
});

// Health check endpoint for AI services
router.get('/health', requireAIEnabled, async (req: Request, res: Response) => {
  try {
    const config = getProviderConfigFromEnv();
    
    if (!config) {
      return res.status(503).json({
        status: 'unhealthy',
        message: 'No AI provider configured',
        timestamp: new Date().toISOString()
      });
    }

    // For mock provider, always return healthy
    if (config.provider === 'mock') {
      return res.json({
        status: 'healthy',
        provider: 'mock',
        message: 'Mock AI provider is ready',
        timestamp: new Date().toISOString()
      });
    }

    // For real providers, we could add actual health checks here
    // For now, just check if configuration is present
    const isHealthy = !!config.apiKey && !!config.model;

    res.status(isHealthy ? 200 : 503).json({
      status: isHealthy ? 'healthy' : 'unhealthy',
      provider: config.provider,
      message: isHealthy ? 'AI provider is configured and ready' : 'AI provider configuration incomplete',
      timestamp: new Date().toISOString()
    });
  } catch (error) {
    res.status(503).json({
      status: 'unhealthy',
      message: 'Health check failed',
      error: error.message,
      timestamp: new Date().toISOString()
    });
  }
});

// Test endpoint for AI functionality (development only)
router.post('/test', requireAIEnabled, async (req: Request, res: Response) => {
  // Only allow in development
  if (process.env.NODE_ENV === 'production') {
    return res.status(404).json({
      error: {
        code: 'NOT_FOUND',
        message: 'Endpoint not available in production',
        timestamp: new Date().toISOString()
      }
    });
  }

  try {
    const { prompt = 'Hello, this is a test prompt.' } = req.body;
    const orgId = req.body.orgId || 'test-org';

    // Check rate limits
    await rateLimiter.enforceLimit(orgId, 0.01); // Small estimated cost

    const config = getProviderConfigFromEnv();
    if (!config) {
      return res.status(503).json({
        error: {
          code: 'NO_PROVIDER',
          message: 'No AI provider configured',
          timestamp: new Date().toISOString()
        }
      });
    }

    const { makeLLM } = await import('./providers/llm.js');
    const llm = makeLLM(config);
    
    const response = await llm.complete(prompt, { maxTokens: 100 });
    
    // Record usage
    await rateLimiter.recordUsage(orgId, response.usage.totalTokens, 0.01);

    res.json({
      success: true,
      provider: config.provider,
      model: response.model,
      response: response.content,
      usage: response.usage,
      timestamp: new Date().toISOString()
    });
  } catch (error) {
    if (error.name === 'RateLimitError') {
      return res.status(429).json({
        error: {
          code: 'RATE_LIMIT_EXCEEDED',
          message: error.message,
          retryAfter: error.retryAfter,
          timestamp: new Date().toISOString()
        }
      });
    }

    res.status(500).json({
      error: {
        code: 'TEST_ERROR',
        message: 'AI test failed',
        details: error.message,
        timestamp: new Date().toISOString()
      }
    });
  }
});

export default router;