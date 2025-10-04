// Performance Monitoring API Routes
// Provides endpoints for performance metrics and optimization controls

import { Router, Request, Response } from 'express';
import { performanceOptimizer } from './performance-optimization-service.js';
import { performanceMonitor } from './performance-monitoring-service.js';
import { authenticate } from '../auth/middleware.js';
import { logger } from '../lib/logger.js';

const router = Router();

/**
 * Get performance statistics
 * GET /api/meeting-document-generator/performance/statistics
 */
router.get('/statistics', authenticate, async (req: Request, res: Response) => {
  try {
    const stats = performanceMonitor.getStatistics();
    const optimizationSummary = performanceOptimizer.getPerformanceSummary();
    const cacheStats = performanceOptimizer.getCacheStatistics();

    res.json({
      monitoring: stats,
      optimization: optimizationSummary,
      cache: cacheStats
    });
  } catch (error) {
    logger.error('Error getting performance statistics:', error);
    res.status(500).json({ error: 'Failed to retrieve performance statistics' });
  }
});

/**
 * Get performance report
 * GET /api/meeting-document-generator/performance/report
 */
router.get('/report', authenticate, async (req: Request, res: Response) => {
  try {
    const { startDate, endDate } = req.query;
    
    const start = startDate ? new Date(startDate as string) : new Date(Date.now() - 24 * 60 * 60 * 1000);
    const end = endDate ? new Date(endDate as string) : new Date();

    const report = performanceMonitor.generateReport(start, end);

    res.json(report);
  } catch (error) {
    logger.error('Error generating performance report:', error);
    res.status(500).json({ error: 'Failed to generate performance report' });
  }
});

/**
 * Get active performance alerts
 * GET /api/meeting-document-generator/performance/alerts
 */
router.get('/alerts', authenticate, async (req: Request, res: Response) => {
  try {
    const alerts = performanceMonitor.getActiveAlerts();

    res.json({ alerts });
  } catch (error) {
    logger.error('Error getting performance alerts:', error);
    res.status(500).json({ error: 'Failed to retrieve performance alerts' });
  }
});

/**
 * Resolve performance alert
 * POST /api/meeting-document-generator/performance/alerts/:alertId/resolve
 */
router.post('/alerts/:alertId/resolve', authenticate, async (req: Request, res: Response) => {
  try {
    const { alertId } = req.params;
    
    const resolved = performanceMonitor.resolveAlert(alertId);

    if (!resolved) {
      return res.status(404).json({ error: 'Alert not found' });
    }

    res.json({ success: true, message: 'Alert resolved successfully' });
  } catch (error) {
    logger.error('Error resolving performance alert:', error);
    res.status(500).json({ error: 'Failed to resolve performance alert' });
  }
});

/**
 * Get cache statistics
 * GET /api/meeting-document-generator/performance/cache
 */
router.get('/cache', authenticate, async (req: Request, res: Response) => {
  try {
    const stats = performanceOptimizer.getCacheStatistics();

    res.json(stats);
  } catch (error) {
    logger.error('Error getting cache statistics:', error);
    res.status(500).json({ error: 'Failed to retrieve cache statistics' });
  }
});

/**
 * Invalidate cache
 * POST /api/meeting-document-generator/performance/cache/invalidate
 */
router.post('/cache/invalidate', authenticate, async (req: Request, res: Response) => {
  try {
    const { key, tag, isTag } = req.body;

    if (!key && !tag) {
      return res.status(400).json({ error: 'Either key or tag must be provided' });
    }

    await performanceOptimizer.invalidateCache(key || tag, isTag || !!tag);

    res.json({ success: true, message: 'Cache invalidated successfully' });
  } catch (error) {
    logger.error('Error invalidating cache:', error);
    res.status(500).json({ error: 'Failed to invalidate cache' });
  }
});

/**
 * Warm up cache
 * POST /api/meeting-document-generator/performance/cache/warmup
 */
router.post('/cache/warmup', authenticate, async (req: Request, res: Response) => {
  try {
    const { operations } = req.body;

    if (!Array.isArray(operations)) {
      return res.status(400).json({ error: 'Operations must be an array' });
    }

    // This would need to be implemented with actual operations
    // For now, return success
    res.json({ success: true, message: 'Cache warmup initiated' });
  } catch (error) {
    logger.error('Error warming up cache:', error);
    res.status(500).json({ error: 'Failed to warm up cache' });
  }
});

/**
 * Get performance metrics
 * GET /api/meeting-document-generator/performance/metrics
 */
router.get('/metrics', authenticate, async (req: Request, res: Response) => {
  try {
    const { operationName, since, limit } = req.query;
    
    const options: any = {};
    if (operationName) options.operationName = operationName as string;
    if (since) options.since = new Date(since as string);
    if (limit) options.limit = parseInt(limit as string);

    const metrics = performanceOptimizer.getMetrics(options);

    res.json({ metrics });
  } catch (error) {
    logger.error('Error getting performance metrics:', error);
    res.status(500).json({ error: 'Failed to retrieve performance metrics' });
  }
});

/**
 * Get target achievement rate
 * GET /api/meeting-document-generator/performance/target-achievement
 */
router.get('/target-achievement', authenticate, async (req: Request, res: Response) => {
  try {
    const rate = performanceMonitor.getTargetAchievementRate();
    const stats = performanceMonitor.getStatistics();

    res.json({
      targetAchievementRate: rate,
      target: 180, // 3 minutes in seconds
      averageProcessingTime: stats.averageProcessingTime,
      p95ProcessingTime: stats.p95ProcessingTime
    });
  } catch (error) {
    logger.error('Error getting target achievement rate:', error);
    res.status(500).json({ error: 'Failed to retrieve target achievement rate' });
  }
});

/**
 * Start performance monitoring
 * POST /api/meeting-document-generator/performance/monitoring/start
 */
router.post('/monitoring/start', authenticate, async (req: Request, res: Response) => {
  try {
    performanceMonitor.startMonitoring();

    res.json({ success: true, message: 'Performance monitoring started' });
  } catch (error) {
    logger.error('Error starting performance monitoring:', error);
    res.status(500).json({ error: 'Failed to start performance monitoring' });
  }
});

/**
 * Stop performance monitoring
 * POST /api/meeting-document-generator/performance/monitoring/stop
 */
router.post('/monitoring/stop', authenticate, async (req: Request, res: Response) => {
  try {
    performanceMonitor.stopMonitoring();

    res.json({ success: true, message: 'Performance monitoring stopped' });
  } catch (error) {
    logger.error('Error stopping performance monitoring:', error);
    res.status(500).json({ error: 'Failed to stop performance monitoring' });
  }
});

export default router;
