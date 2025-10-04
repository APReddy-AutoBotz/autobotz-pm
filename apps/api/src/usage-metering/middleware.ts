import { Request, Response, NextFunction } from 'express';
import { UsageMeteringService } from './service';
import { UsageMetricType, PlanType } from './types';

const usageMeteringService = new UsageMeteringService();

/**
 * Middleware to automatically record usage for API calls
 */
export const recordApiUsage = async (req: Request, res: Response, next: NextFunction) => {
  try {
    if (req.user?.orgId) {
      // Record API call usage
      await usageMeteringService.recordUsage(
        req.user.orgId,
        'api_calls',
        1,
        {
          endpoint: req.path,
          method: req.method,
          userId: req.user.id,
          timestamp: new Date().toISOString()
        }
      );
    }
    next();
  } catch (error) {
    // Don't fail the request if usage recording fails
    console.error('Failed to record API usage:', error);
    next();
  }
};

/**
 * Middleware to check plan limits before allowing access to features
 */
export const checkPlanLimits = (requiredFeature: string) => {
  return async (req: Request, res: Response, next: NextFunction) => {
    try {
      if (!req.user?.orgId) {
        return res.status(401).json({ error: 'Authentication required' });
      }

      const organization = await req.db.organization.findUnique({
        where: { id: req.user.orgId }
      });

      if (!organization) {
        return res.status(404).json({ error: 'Organization not found' });
      }

      const plan = (organization.plan || 'starter') as PlanType;
      const features = usageMeteringService.getFeatureFlags(plan);

      if (!features[requiredFeature]) {
        return res.status(403).json({
          error: 'Feature not available',
          message: `This feature requires a higher plan. Current plan: ${plan}`,
          requiredFeature,
          currentPlan: plan,
          upgradeRequired: true
        });
      }

      next();
    } catch (error) {
      console.error('Error checking plan limits:', error);
      res.status(500).json({
        error: 'Failed to check plan limits',
        message: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  };
};

/**
 * Middleware to check usage limits before allowing resource creation
 */
export const checkUsageLimits = (metric: UsageMetricType) => {
  return async (req: Request, res: Response, next: NextFunction) => {
    try {
      if (!req.user?.orgId) {
        return res.status(401).json({ error: 'Authentication required' });
      }

      const withinLimits = await usageMeteringService.checkPlanLimits(req.user.orgId, metric);

      if (!withinLimits) {
        const dashboardData = await usageMeteringService.getUsageDashboard(req.user.orgId);
        const usage = dashboardData.usage[metric];

        return res.status(429).json({
          error: 'Usage limit exceeded',
          message: `You have reached your ${metric} limit for your current plan`,
          metric,
          current: usage?.current || 0,
          limit: usage?.limit || 0,
          plan: dashboardData.currentPlan,
          upgradeRequired: true
        });
      }

      next();
    } catch (error) {
      console.error('Error checking usage limits:', error);
      res.status(500).json({
        error: 'Failed to check usage limits',
        message: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  };
};

/**
 * Middleware to record resource creation usage
 */
export const recordResourceUsage = (metric: UsageMetricType, getValue?: (req: Request) => number) => {
  return async (req: Request, res: Response, next: NextFunction) => {
    // Store original json method
    const originalJson = res.json;

    // Override json method to record usage after successful response
    res.json = function(body: any) {
      // Only record usage for successful responses (2xx status codes)
      if (res.statusCode >= 200 && res.statusCode < 300 && req.user?.orgId) {
        const value = getValue ? getValue(req) : 1;
        
        // Record usage asynchronously
        usageMeteringService.recordUsage(
          req.user.orgId,
          metric,
          value,
          {
            resourceId: body?.id || body?.data?.id,
            userId: req.user.id,
            timestamp: new Date().toISOString()
          }
        ).catch(error => {
          console.error('Failed to record resource usage:', error);
        });
      }

      // Call original json method
      return originalJson.call(this, body);
    };

    next();
  };
};

/**
 * Middleware to record AI token usage
 */
export const recordAITokenUsage = async (req: Request, res: Response, next: NextFunction) => {
  // Store original json method
  const originalJson = res.json;

  // Override json method to record token usage from response
  res.json = function(body: any) {
    // Record AI token usage if present in response
    if (res.statusCode >= 200 && res.statusCode < 300 && req.user?.orgId && body?.usage?.tokens) {
      usageMeteringService.recordUsage(
        req.user.orgId,
        'ai_tokens',
        body.usage.tokens,
        {
          provider: body.usage.provider,
          model: body.usage.model,
          userId: req.user.id,
          timestamp: new Date().toISOString()
        }
      ).catch(error => {
        console.error('Failed to record AI token usage:', error);
      });
    }

    // Call original json method
    return originalJson.call(this, body);
  };

  next();
};

/**
 * Middleware to record storage usage
 */
export const recordStorageUsage = (getSize: (req: Request) => number) => {
  return async (req: Request, res: Response, next: NextFunction) => {
    // Store original json method
    const originalJson = res.json;

    // Override json method to record storage usage after successful upload
    res.json = function(body: any) {
      // Only record usage for successful responses (2xx status codes)
      if (res.statusCode >= 200 && res.statusCode < 300 && req.user?.orgId) {
        const sizeInMB = getSize(req) / (1024 * 1024); // Convert bytes to MB
        
        // Record storage usage asynchronously
        usageMeteringService.recordUsage(
          req.user.orgId,
          'storage_mb',
          sizeInMB,
          {
            fileId: body?.id || body?.data?.id,
            fileName: body?.name || body?.data?.name,
            userId: req.user.id,
            timestamp: new Date().toISOString()
          }
        ).catch(error => {
          console.error('Failed to record storage usage:', error);
        });
      }

      // Call original json method
      return originalJson.call(this, body);
    };

    next();
  };
};

/**
 * Middleware to add usage context to request
 */
export const addUsageContext = async (req: Request, res: Response, next: NextFunction) => {
  try {
    if (req.user?.orgId) {
      const dashboardData = await usageMeteringService.getUsageDashboard(req.user.orgId);
      
      // Add usage context to request
      (req as any).usageContext = {
        plan: dashboardData.currentPlan,
        usage: dashboardData.usage,
        features: usageMeteringService.getFeatureFlags(dashboardData.currentPlan),
        alerts: dashboardData.alerts
      };
    }
    next();
  } catch (error) {
    // Don't fail the request if usage context fails
    console.error('Failed to add usage context:', error);
    next();
  }
};