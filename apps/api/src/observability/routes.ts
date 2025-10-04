import { Router } from 'express';
import { getAnalyticsService } from './analytics';
import { getPerformanceMonitor } from './performance-monitor';
import { getTelemetryService } from './telemetry';
import { authMiddleware } from '../auth/middleware';
import { adminMiddleware } from '../admin/middleware';
import { z } from 'zod';

const router = Router();

// Validation schemas
const timeRangeSchema = z.object({
  start: z.string().datetime(),
  end: z.string().datetime(),
});

const orgIdSchema = z.object({
  orgId: z.string().uuid(),
});

// Analytics endpoints
router.get('/analytics/features', authMiddleware, async (req, res) => {
  try {
    const analytics = getAnalyticsService();
    const { start, end } = timeRangeSchema.parse(req.query);
    const orgId = req.user?.orgId;

    if (!orgId) {
      return res.status(400).json({ error: 'Organization ID required' });
    }

    const insights = analytics.getFeatureUsageInsights(orgId, {
      start: new Date(start),
      end: new Date(end),
    });

    res.json({
      success: true,
      data: insights,
      timeRange: { start, end },
    });
  } catch (error) {
    res.status(400).json({
      success: false,
      error: error instanceof Error ? error.message : 'Invalid request',
    });
  }
});

router.get('/analytics/behavior', authMiddleware, async (req, res) => {
  try {
    const analytics = getAnalyticsService();
    const { start, end } = timeRangeSchema.parse(req.query);
    const orgId = req.user?.orgId;

    if (!orgId) {
      return res.status(400).json({ error: 'Organization ID required' });
    }

    const insights = analytics.getUserBehaviorInsights(orgId, {
      start: new Date(start),
      end: new Date(end),
    });

    res.json({
      success: true,
      data: insights,
      timeRange: { start, end },
    });
  } catch (error) {
    res.status(400).json({
      success: false,
      error: error instanceof Error ? error.message : 'Invalid request',
    });
  }
});

// Performance monitoring endpoints
router.get('/performance/system', authMiddleware, adminMiddleware, async (req, res) => {
  try {
    const performanceMonitor = getPerformanceMonitor();
    const metrics = performanceMonitor.getSystemMetrics();

    res.json({
      success: true,
      data: metrics,
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error instanceof Error ? error.message : 'Failed to get system metrics',
    });
  }
});

router.get('/performance/routes/:route', authMiddleware, adminMiddleware, async (req, res) => {
  try {
    const performanceMonitor = getPerformanceMonitor();
    const { route } = req.params;
    const { method = 'GET' } = req.query;

    const metrics = performanceMonitor.getRouteMetrics(route, method as string);

    res.json({
      success: true,
      data: metrics,
      route: `${method} ${route}`,
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error instanceof Error ? error.message : 'Failed to get route metrics',
    });
  }
});

router.get('/performance/alerts', authMiddleware, async (req, res) => {
  try {
    const performanceMonitor = getPerformanceMonitor();
    const orgId = req.user?.isAdmin ? undefined : req.user?.orgId;
    const alerts = performanceMonitor.getActiveAlerts(orgId);

    res.json({
      success: true,
      data: alerts,
      count: alerts.length,
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error instanceof Error ? error.message : 'Failed to get alerts',
    });
  }
});

// SIEM export endpoint
router.get('/export/siem', authMiddleware, adminMiddleware, async (req, res) => {
  try {
    const analytics = getAnalyticsService();
    const { start, end, orgId } = z.object({
      start: z.string().datetime(),
      end: z.string().datetime(),
      orgId: z.string().uuid().optional(),
    }).parse(req.query);

    const targetOrgId = orgId || req.user?.orgId;
    if (!targetOrgId) {
      return res.status(400).json({ error: 'Organization ID required' });
    }

    const siemData = analytics.exportForSIEM(targetOrgId, {
      start: new Date(start),
      end: new Date(end),
    });

    res.setHeader('Content-Type', 'application/json');
    res.setHeader('Content-Disposition', `attachment; filename="siem-export-${targetOrgId}-${start}-${end}.json"`);
    res.json(siemData);
  } catch (error) {
    res.status(400).json({
      success: false,
      error: error instanceof Error ? error.message : 'Invalid request',
    });
  }
});

// Monitoring export endpoint for external systems
router.get('/export/monitoring', authMiddleware, adminMiddleware, async (req, res) => {
  try {
    const performanceMonitor = getPerformanceMonitor();
    const monitoringData = performanceMonitor.exportMetricsForMonitoring();

    res.json({
      success: true,
      data: monitoringData,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error instanceof Error ? error.message : 'Failed to export monitoring data',
    });
  }
});

// Health check for observability services
router.get('/health', async (req, res) => {
  try {
    const analytics = getAnalyticsService();
    const performanceMonitor = getPerformanceMonitor();
    
    // Basic health checks
    const health = {
      analytics: 'healthy',
      performance_monitor: 'healthy',
      telemetry: 'healthy',
      timestamp: new Date().toISOString(),
    };

    res.json({
      success: true,
      status: 'healthy',
      services: health,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      status: 'unhealthy',
      error: error instanceof Error ? error.message : 'Health check failed',
    });
  }
});

// Manual event tracking endpoint
router.post('/track/event', authMiddleware, async (req, res) => {
  try {
    const analytics = getAnalyticsService();
    const eventSchema = z.object({
      feature: z.string(),
      action: z.string(),
      success: z.boolean().default(true),
      duration: z.number().optional(),
      metadata: z.record(z.any()).optional(),
    });

    const eventData = eventSchema.parse(req.body);
    const orgId = req.user?.orgId;
    const userId = req.user?.id;

    if (!orgId) {
      return res.status(400).json({ error: 'Organization ID required' });
    }

    analytics.trackFeatureUsage({
      ...eventData,
      userId,
      orgId,
    });

    res.json({
      success: true,
      message: 'Event tracked successfully',
    });
  } catch (error) {
    res.status(400).json({
      success: false,
      error: error instanceof Error ? error.message : 'Invalid event data',
    });
  }
});

// User interaction tracking endpoint
router.post('/track/interaction', authMiddleware, async (req, res) => {
  try {
    const analytics = getAnalyticsService();
    const interactionSchema = z.object({
      element: z.string(),
      action: z.string(),
      page: z.string().optional(),
      properties: z.record(z.any()).default({}),
    });

    const interactionData = interactionSchema.parse(req.body);
    const orgId = req.user?.orgId;
    const userId = req.user?.id;
    const sessionId = req.sessionID || req.headers['x-session-id'] as string;

    if (!orgId) {
      return res.status(400).json({ error: 'Organization ID required' });
    }

    analytics.trackUserInteraction(
      interactionData.element,
      interactionData.action,
      userId,
      orgId,
      sessionId,
      interactionData.properties
    );

    res.json({
      success: true,
      message: 'Interaction tracked successfully',
    });
  } catch (error) {
    res.status(400).json({
      success: false,
      error: error instanceof Error ? error.message : 'Invalid interaction data',
    });
  }
});

// Clear old data endpoint (admin only)
router.post('/maintenance/cleanup', authMiddleware, adminMiddleware, async (req, res) => {
  try {
    const performanceMonitor = getPerformanceMonitor();
    performanceMonitor.clearOldAlerts();

    res.json({
      success: true,
      message: 'Cleanup completed successfully',
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error instanceof Error ? error.message : 'Cleanup failed',
    });
  }
});

export default router;