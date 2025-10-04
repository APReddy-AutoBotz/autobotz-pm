/**
 * Performance monitoring API routes
 * Provides endpoints for performance metrics collection and alerting
 */

import { Router } from 'express';
import { body, query, validationResult } from 'express-validator';
import { performanceAlertManager } from './performance-alerts';

const router = Router();

/**
 * Record performance metric
 */
router.post('/metrics',
  [
    body('name').isString().notEmpty(),
    body('value').isNumeric(),
    body('timestamp').optional().isNumeric(),
    body('route').optional().isString(),
    body('userId').optional().isString(),
    body('metadata').optional().isObject(),
  ],
  async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    try {
      const { name, value, timestamp, route, userId, metadata } = req.body;

      performanceAlertManager.recordMetric({
        name,
        value: parseFloat(value),
        timestamp: timestamp || Date.now(),
        route,
        userId,
        metadata,
      });

      res.status(201).json({ success: true });
    } catch (error) {
      console.error('Failed to record performance metric:', error);
      res.status(500).json({ error: 'Failed to record metric' });
    }
  }
);

/**
 * Record performance alert from client
 */
router.post('/performance-alert',
  [
    body('metric').isString().notEmpty(),
    body('actual').isNumeric(),
    body('budget').isNumeric(),
    body('route').optional().isString(),
    body('timestamp').optional().isNumeric(),
    body('userAgent').optional().isString(),
  ],
  async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    try {
      const { metric, actual, budget, route, timestamp, userAgent } = req.body;

      // Record as a metric that will trigger alerts if rules match
      performanceAlertManager.recordMetric({
        name: metric,
        value: parseFloat(actual),
        timestamp: timestamp || Date.now(),
        route,
        metadata: {
          budget: parseFloat(budget),
          userAgent,
          source: 'client',
        },
      });

      res.status(201).json({ success: true });
    } catch (error) {
      console.error('Failed to record performance alert:', error);
      res.status(500).json({ error: 'Failed to record alert' });
    }
  }
);

/**
 * Record lazy loading performance
 */
router.post('/lazy-load-performance',
  [
    body('loadTime').isNumeric(),
    body('route').optional().isString(),
    body('timestamp').optional().isNumeric(),
  ],
  async (req, res) => {
    try {
      const { loadTime, route, timestamp } = req.body;

      performanceAlertManager.recordMetric({
        name: 'lazy_load_time',
        value: parseFloat(loadTime),
        timestamp: timestamp || Date.now(),
        route,
        metadata: {
          type: 'lazy_loading',
        },
      });

      res.status(201).json({ success: true });
    } catch (error) {
      console.error('Failed to record lazy load performance:', error);
      res.status(500).json({ error: 'Failed to record lazy load performance' });
    }
  }
);

/**
 * Get performance metrics
 */
router.get('/metrics',
  [
    query('metric').optional().isString(),
    query('route').optional().isString(),
    query('since').optional().isNumeric(),
    query('limit').optional().isInt({ min: 1, max: 10000 }),
  ],
  async (req, res) => {
    try {
      const { metric, route, since, limit } = req.query;

      const metrics = performanceAlertManager.getMetrics(
        metric as string,
        route as string,
        since ? parseInt(since as string) : undefined,
        limit ? parseInt(limit as string) : 1000
      );

      res.json({
        metrics,
        count: metrics.length,
      });
    } catch (error) {
      console.error('Failed to get performance metrics:', error);
      res.status(500).json({ error: 'Failed to get metrics' });
    }
  }
);

/**
 * Get performance alerts
 */
router.get('/alerts',
  [
    query('severity').optional().isIn(['low', 'medium', 'high', 'critical']),
    query('limit').optional().isInt({ min: 1, max: 1000 }),
  ],
  async (req, res) => {
    try {
      const { severity, limit } = req.query;

      const alerts = performanceAlertManager.getAlerts(
        limit ? parseInt(limit as string) : 100,
        severity as any
      );

      res.json({
        alerts,
        count: alerts.length,
      });
    } catch (error) {
      console.error('Failed to get performance alerts:', error);
      res.status(500).json({ error: 'Failed to get alerts' });
    }
  }
);

/**
 * Get performance summary
 */
router.get('/summary',
  [
    query('timeWindow').optional().isInt({ min: 60000 }), // Minimum 1 minute
  ],
  async (req, res) => {
    try {
      const { timeWindow } = req.query;

      const summary = performanceAlertManager.getPerformanceSummary(
        timeWindow ? parseInt(timeWindow as string) : 3600000 // Default 1 hour
      );

      res.json(summary);
    } catch (error) {
      console.error('Failed to get performance summary:', error);
      res.status(500).json({ error: 'Failed to get summary' });
    }
  }
);

/**
 * Get alert rules
 */
router.get('/alert-rules', async (req, res) => {
  try {
    const rules = performanceAlertManager.getAlertRules();
    res.json({ rules });
  } catch (error) {
    console.error('Failed to get alert rules:', error);
    res.status(500).json({ error: 'Failed to get alert rules' });
  }
});

/**
 * Create or update alert rule
 */
router.post('/alert-rules',
  [
    body('id').isString().notEmpty(),
    body('name').isString().notEmpty(),
    body('metric').isString().notEmpty(),
    body('condition').isIn(['greater_than', 'less_than', 'equals', 'not_equals']),
    body('threshold').isNumeric(),
    body('duration').isInt({ min: 0 }),
    body('severity').isIn(['low', 'medium', 'high', 'critical']),
    body('enabled').isBoolean(),
    body('routes').optional().isArray(),
    body('actions').isArray(),
  ],
  async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    try {
      const rule = req.body;
      performanceAlertManager.setAlertRule(rule);
      res.status(201).json({ success: true, rule });
    } catch (error) {
      console.error('Failed to create alert rule:', error);
      res.status(500).json({ error: 'Failed to create alert rule' });
    }
  }
);

/**
 * Delete alert rule
 */
router.delete('/alert-rules/:ruleId', async (req, res) => {
  try {
    const { ruleId } = req.params;
    performanceAlertManager.removeAlertRule(ruleId);
    res.json({ success: true });
  } catch (error) {
    console.error('Failed to delete alert rule:', error);
    res.status(500).json({ error: 'Failed to delete alert rule' });
  }
});

/**
 * Get performance budget status
 */
router.get('/budget-status', async (req, res) => {
  try {
    const budgets = {
      lcp: 1500,
      tti: 2000,
      cls: 0.02,
      jsSize: 1.2,
      fcp: 1000,
      fid: 100,
    };

    // Get recent metrics for each budget metric
    const since = Date.now() - 3600000; // Last hour
    const budgetStatus = {};

    for (const [metric, budget] of Object.entries(budgets)) {
      const metrics = performanceAlertManager.getMetrics(metric, undefined, since, 100);
      
      if (metrics.length > 0) {
        const values = metrics.map(m => m.value);
        const average = values.reduce((sum, val) => sum + val, 0) / values.length;
        const violations = values.filter(val => val > budget).length;
        const violationRate = (violations / values.length) * 100;

        budgetStatus[metric] = {
          budget,
          current: average,
          violations,
          violationRate,
          status: average <= budget ? 'passing' : 'failing',
          samples: values.length,
        };
      } else {
        budgetStatus[metric] = {
          budget,
          current: null,
          violations: 0,
          violationRate: 0,
          status: 'no_data',
          samples: 0,
        };
      }
    }

    res.json({ budgets: budgetStatus });
  } catch (error) {
    console.error('Failed to get budget status:', error);
    res.status(500).json({ error: 'Failed to get budget status' });
  }
});

/**
 * Health check endpoint
 */
router.get('/health', (req, res) => {
  res.json({
    status: 'healthy',
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
    memory: process.memoryUsage(),
  });
});

export default router;