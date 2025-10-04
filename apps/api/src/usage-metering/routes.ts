import { Router } from 'express';
import { z } from 'zod';
import { UsageMeteringService } from './service';
import { authMiddleware } from '../auth/middleware';
import { validateRequest } from '../middleware/validation';
import { UsageMetricType, UsagePeriod, PlanType } from './types';

const router = Router();
const usageMeteringService = new UsageMeteringService();

// Validation schemas
const recordUsageSchema = z.object({
  body: z.object({
    metric: z.enum(['seats', 'projects', 'ai_tokens', 'storage_mb', 'documents', 'api_calls', 'exports', 'imports']),
    value: z.number().positive(),
    metadata: z.record(z.any()).optional().default({})
  })
});

const getUsageSchema = z.object({
  query: z.object({
    metric: z.enum(['seats', 'projects', 'ai_tokens', 'storage_mb', 'documents', 'api_calls', 'exports', 'imports']),
    period: z.enum(['daily', 'weekly', 'monthly']).optional().default('monthly')
  })
});

const setThresholdSchema = z.object({
  body: z.object({
    metric: z.enum(['seats', 'projects', 'ai_tokens', 'storage_mb', 'documents', 'api_calls', 'exports', 'imports']),
    threshold: z.number().positive(),
    alertPercentage: z.number().min(0).max(1).optional().default(0.8),
    autoThrottle: z.boolean().optional().default(false)
  })
});

const exportBillingSchema = z.object({
  query: z.object({
    startDate: z.string().datetime(),
    endDate: z.string().datetime()
  })
});

/**
 * POST /api/usage/record
 * Record usage for the authenticated organization
 */
router.post('/record', 
  authMiddleware,
  validateRequest(recordUsageSchema),
  async (req, res) => {
    try {
      const { metric, value, metadata } = req.body;
      const organizationId = req.user!.orgId;

      await usageMeteringService.recordUsage(organizationId, metric, value, metadata);

      res.json({
        success: true,
        message: 'Usage recorded successfully'
      });
    } catch (error) {
      console.error('Error recording usage:', error);
      res.status(500).json({
        error: 'Failed to record usage',
        message: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  }
);

/**
 * GET /api/usage/current
 * Get current usage for a specific metric
 */
router.get('/current',
  authMiddleware,
  validateRequest(getUsageSchema),
  async (req, res) => {
    try {
      const { metric, period } = req.query;
      const organizationId = req.user!.orgId;

      const usage = await usageMeteringService.getCurrentUsage(
        organizationId, 
        metric as UsageMetricType, 
        period as UsagePeriod
      );

      res.json({
        organizationId,
        metric,
        period,
        usage,
        timestamp: new Date().toISOString()
      });
    } catch (error) {
      console.error('Error getting current usage:', error);
      res.status(500).json({
        error: 'Failed to get usage data',
        message: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  }
);

/**
 * GET /api/usage/dashboard
 * Get comprehensive usage dashboard data
 */
router.get('/dashboard',
  authMiddleware,
  async (req, res) => {
    try {
      const organizationId = req.user!.orgId;
      const dashboardData = await usageMeteringService.getUsageDashboard(organizationId);

      res.json(dashboardData);
    } catch (error) {
      console.error('Error getting usage dashboard:', error);
      res.status(500).json({
        error: 'Failed to get dashboard data',
        message: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  }
);

/**
 * GET /api/usage/dashboard/csv
 * Export usage dashboard data as CSV
 */
router.get('/dashboard/csv',
  authMiddleware,
  async (req, res) => {
    try {
      const organizationId = req.user!.orgId;
      const dashboardData = await usageMeteringService.getUsageDashboard(organizationId);

      // Convert to CSV format
      const csvHeaders = ['Metric', 'Current Usage', 'Limit', 'Percentage', 'Trend'];
      const csvRows = Object.entries(dashboardData.usage).map(([metric, data]) => [
        metric,
        data.current.toString(),
        data.limit === Infinity ? 'Unlimited' : data.limit.toString(),
        `${data.percentage.toFixed(1)}%`,
        data.trend
      ]);

      const csvContent = [
        csvHeaders.join(','),
        ...csvRows.map(row => row.join(','))
      ].join('\n');

      res.setHeader('Content-Type', 'text/csv');
      res.setHeader('Content-Disposition', `attachment; filename="usage-dashboard-${organizationId}-${new Date().toISOString().split('T')[0]}.csv"`);
      res.send(csvContent);
    } catch (error) {
      console.error('Error exporting dashboard CSV:', error);
      res.status(500).json({
        error: 'Failed to export CSV',
        message: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  }
);

/**
 * POST /api/usage/thresholds
 * Set usage threshold and alerts
 */
router.post('/thresholds',
  authMiddleware,
  validateRequest(setThresholdSchema),
  async (req, res) => {
    try {
      const { metric, threshold, alertPercentage, autoThrottle } = req.body;
      const organizationId = req.user!.orgId;

      const usageThreshold = await usageMeteringService.setUsageThreshold(
        organizationId,
        metric,
        threshold,
        alertPercentage,
        autoThrottle
      );

      res.json({
        success: true,
        threshold: usageThreshold
      });
    } catch (error) {
      console.error('Error setting usage threshold:', error);
      res.status(500).json({
        error: 'Failed to set threshold',
        message: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  }
);

/**
 * GET /api/usage/limits/check/:metric
 * Check if organization has exceeded limits for a metric
 */
router.get('/limits/check/:metric',
  authMiddleware,
  async (req, res) => {
    try {
      const metric = req.params.metric as UsageMetricType;
      const organizationId = req.user!.orgId;

      const withinLimits = await usageMeteringService.checkPlanLimits(organizationId, metric);

      res.json({
        organizationId,
        metric,
        withinLimits,
        timestamp: new Date().toISOString()
      });
    } catch (error) {
      console.error('Error checking plan limits:', error);
      res.status(500).json({
        error: 'Failed to check limits',
        message: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  }
);

/**
 * GET /api/usage/features
 * Get feature flags based on current plan
 */
router.get('/features',
  authMiddleware,
  async (req, res) => {
    try {
      const organizationId = req.user!.orgId;
      
      // Get organization plan
      const organization = await req.db.organization.findUnique({
        where: { id: organizationId }
      });

      if (!organization) {
        return res.status(404).json({ error: 'Organization not found' });
      }

      const plan = (organization.plan || 'starter') as PlanType;
      const features = usageMeteringService.getFeatureFlags(plan);

      res.json({
        organizationId,
        plan,
        features
      });
    } catch (error) {
      console.error('Error getting feature flags:', error);
      res.status(500).json({
        error: 'Failed to get features',
        message: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  }
);

/**
 * GET /api/usage/billing/export
 * Export billing data for external billing systems
 */
router.get('/billing/export',
  authMiddleware,
  validateRequest(exportBillingSchema),
  async (req, res) => {
    try {
      const { startDate, endDate } = req.query;
      const organizationId = req.user!.orgId;

      // Check if user has admin permissions
      if (req.user!.role !== 'OWNER' && req.user!.role !== 'ADMIN') {
        return res.status(403).json({
          error: 'Insufficient permissions',
          message: 'Only organization owners and admins can export billing data'
        });
      }

      const billingData = await usageMeteringService.exportBillingData(
        organizationId,
        new Date(startDate),
        new Date(endDate)
      );

      res.json(billingData);
    } catch (error) {
      console.error('Error exporting billing data:', error);
      res.status(500).json({
        error: 'Failed to export billing data',
        message: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  }
);

/**
 * GET /api/usage/alerts
 * Get active usage alerts for the organization
 */
router.get('/alerts',
  authMiddleware,
  async (req, res) => {
    try {
      const organizationId = req.user!.orgId;
      
      const alerts = await req.db.usageAlert.findMany({
        where: {
          orgId: organizationId,
          acknowledged: false
        },
        orderBy: {
          createdAt: 'desc'
        }
      });

      res.json({
        organizationId,
        alerts,
        count: alerts.length
      });
    } catch (error) {
      console.error('Error getting usage alerts:', error);
      res.status(500).json({
        error: 'Failed to get alerts',
        message: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  }
);

/**
 * POST /api/usage/alerts/:alertId/acknowledge
 * Acknowledge a usage alert
 */
router.post('/alerts/:alertId/acknowledge',
  authMiddleware,
  async (req, res) => {
    try {
      const { alertId } = req.params;
      const organizationId = req.user!.orgId;

      const alert = await req.db.usageAlert.update({
        where: {
          id: alertId,
          orgId: organizationId
        },
        data: {
          acknowledged: true,
          acknowledgedAt: new Date(),
          acknowledgedBy: req.user!.id
        }
      });

      res.json({
        success: true,
        alert
      });
    } catch (error) {
      console.error('Error acknowledging alert:', error);
      res.status(500).json({
        error: 'Failed to acknowledge alert',
        message: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  }
);

export default router;