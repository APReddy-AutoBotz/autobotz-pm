import { Router } from 'express';
import { z } from 'zod';
import { CostManagementService } from '../services/cost-management';
import { TokenUsageTracker } from '../middleware/rate-limiter';
import { authMiddleware } from '../auth/middleware';
import { validateRequest } from '../middleware/validation';
import { Redis } from 'ioredis';

const router = Router();

// Validation schemas
const createThresholdSchema = z.object({
  body: z.object({
    type: z.enum(['warning', 'limit']),
    amount: z.number().positive(),
    period: z.enum(['daily', 'monthly']),
    enabled: z.boolean().default(true),
    actions: z.object({
      notify: z.boolean().optional(),
      disableAI: z.boolean().optional(),
      webhook: z.string().url().optional()
    })
  })
});

const usageReportSchema = z.object({
  query: z.object({
    period: z.enum(['daily', 'monthly']).default('monthly'),
    date: z.string().optional().transform(val => val ? new Date(val) : undefined)
  })
});

const analyticsSchema = z.object({
  query: z.object({
    days: z.string().optional().transform(val => val ? parseInt(val) : 30)
  })
});

export function createCostManagementRoutes(redis: Redis): Router {
  const costService = new CostManagementService(redis);
  const tokenTracker = new TokenUsageTracker(redis);

  // Get current usage for organization
  router.get('/usage/current', authMiddleware, async (req, res) => {
    try {
      const orgId = req.user!.orgId;
      
      const dailyUsage = await tokenTracker.getUsage(orgId, 'day');
      const monthlyUsage = await tokenTracker.getUsage(orgId, 'month');
      
      res.json({
        daily: dailyUsage,
        monthly: monthlyUsage
      });
    } catch (error) {
      console.error('Error getting current usage:', error);
      res.status(500).json({
        error: {
          code: 'USAGE_FETCH_ERROR',
          message: 'Failed to fetch usage data'
        }
      });
    }
  });

  // Get usage report
  router.get('/usage/report', 
    authMiddleware, 
    validateRequest(usageReportSchema),
    async (req, res) => {
      try {
        const orgId = req.user!.orgId;
        const { period, date } = req.query as any;
        
        const report = await costService.generateUsageReport(orgId, period, date);
        
        res.json(report);
      } catch (error) {
        console.error('Error generating usage report:', error);
        res.status(500).json({
          error: {
            code: 'REPORT_GENERATION_ERROR',
            message: 'Failed to generate usage report'
          }
        });
      }
    }
  );

  // Get usage analytics
  router.get('/usage/analytics',
    authMiddleware,
    validateRequest(analyticsSchema),
    async (req, res) => {
      try {
        const orgId = req.user!.orgId;
        const { days } = req.query as any;
        
        const analytics = await costService.getUsageAnalytics(orgId, days);
        
        res.json(analytics);
      } catch (error) {
        console.error('Error getting usage analytics:', error);
        res.status(500).json({
          error: {
            code: 'ANALYTICS_ERROR',
            message: 'Failed to fetch usage analytics'
          }
        });
      }
    }
  );

  // Get cost thresholds
  router.get('/thresholds', authMiddleware, async (req, res) => {
    try {
      const orgId = req.user!.orgId;
      const thresholds = await costService.getThresholds(orgId);
      
      res.json(thresholds);
    } catch (error) {
      console.error('Error getting thresholds:', error);
      res.status(500).json({
        error: {
          code: 'THRESHOLDS_FETCH_ERROR',
          message: 'Failed to fetch cost thresholds'
        }
      });
    }
  });

  // Create cost threshold
  router.post('/thresholds',
    authMiddleware,
    validateRequest(createThresholdSchema),
    async (req, res) => {
      try {
        const orgId = req.user!.orgId;
        const thresholdData = {
          ...req.body,
          orgId
        };
        
        const threshold = await costService.createThreshold(thresholdData);
        
        res.status(201).json(threshold);
      } catch (error) {
        console.error('Error creating threshold:', error);
        res.status(500).json({
          error: {
            code: 'THRESHOLD_CREATION_ERROR',
            message: 'Failed to create cost threshold'
          }
        });
      }
    }
  );

  // Check threshold status
  router.get('/thresholds/status', authMiddleware, async (req, res) => {
    try {
      const orgId = req.user!.orgId;
      const { violations, shouldDisableAI } = await costService.checkThresholds(orgId);
      
      res.json({
        violations: violations.map(v => ({
          threshold: v.threshold,
          currentUsage: v.currentUsage,
          percentage: v.percentage,
          exceeded: true
        })),
        aiDisabled: shouldDisableAI
      });
    } catch (error) {
      console.error('Error checking threshold status:', error);
      res.status(500).json({
        error: {
          code: 'THRESHOLD_CHECK_ERROR',
          message: 'Failed to check threshold status'
        }
      });
    }
  });

  // Export usage data (CSV)
  router.get('/usage/export', authMiddleware, async (req, res) => {
    try {
      const orgId = req.user!.orgId;
      const { period = 'monthly', days = 30 } = req.query;
      
      let data;
      if (period === 'analytics') {
        data = await costService.getUsageAnalytics(orgId, parseInt(days as string));
      } else {
        data = await costService.generateUsageReport(orgId, period as 'daily' | 'monthly');
      }
      
      // Convert to CSV format
      const csv = convertToCSV(data);
      
      res.setHeader('Content-Type', 'text/csv');
      res.setHeader('Content-Disposition', `attachment; filename="usage-${orgId}-${Date.now()}.csv"`);
      res.send(csv);
    } catch (error) {
      console.error('Error exporting usage data:', error);
      res.status(500).json({
        error: {
          code: 'EXPORT_ERROR',
          message: 'Failed to export usage data'
        }
      });
    }
  });

  return router;
}

function convertToCSV(data: any): string {
  if (data.dailyUsage) {
    // Analytics data
    const headers = ['Date', 'Tokens', 'Cost', 'Requests'];
    const rows = data.dailyUsage.map((day: any) => [
      day.date,
      day.tokens,
      day.cost.toFixed(4),
      day.requests
    ]);
    
    return [headers, ...rows].map(row => row.join(',')).join('\n');
  } else if (data.usage) {
    // Usage report data
    const headers = ['Period Start', 'Period End', 'Total Tokens', 'Total Cost', 'Total Requests'];
    const row = [
      data.period.start.toISOString(),
      data.period.end.toISOString(),
      data.usage.totalTokens,
      data.usage.totalCost.toFixed(4),
      data.usage.totalRequests
    ];
    
    return [headers, row].map(row => row.join(',')).join('\n');
  }
  
  return 'No data available';
}