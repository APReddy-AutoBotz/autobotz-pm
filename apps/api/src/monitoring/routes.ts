import { Router } from 'express';
import { PrismaClient } from '@prisma/client';
import { MonitoringService } from './service';
import { requireAuth, requireAdmin } from '../auth/middleware';
import { focusMonitoringHandlers } from './focus-monitoring';
import { z } from 'zod';

const metricsQuerySchema = z.object({
  limit: z.string().optional().transform(val => val ? parseInt(val) : undefined),
  from: z.string().optional(),
  to: z.string().optional()
});

const backupRequestSchema = z.object({
  type: z.enum(['manual', 'scheduled']).optional().default('manual')
});

export function createMonitoringRoutes(prisma: PrismaClient) {
  const router = Router();
  const monitoringService = new MonitoringService(prisma);

  // Start metrics collection interval
  let metricsInterval: NodeJS.Timeout;
  const startMetricsCollection = () => {
    // Collect metrics every 30 seconds
    metricsInterval = setInterval(async () => {
      try {
        await monitoringService.collectMetrics();
      } catch (error) {
        console.error('Failed to collect metrics:', error);
      }
    }, 30000);
  };

  // Start collection immediately
  startMetricsCollection();

  // Cleanup on process exit
  process.on('SIGTERM', () => {
    if (metricsInterval) {
      clearInterval(metricsInterval);
    }
  });

  /**
   * GET /monitoring/metrics
   * Get current system metrics
   */
  router.get('/metrics', requireAuth, requireAdmin, async (req, res) => {
    try {
      const query = metricsQuerySchema.parse(req.query);
      
      // Get current metrics
      const currentMetrics = await monitoringService.collectMetrics();
      
      // Get historical metrics if requested
      const history = query.limit ? 
        monitoringService.getMetricsHistory(query.limit) : 
        monitoringService.getMetricsHistory();

      // Filter by date range if provided
      let filteredHistory = history;
      if (query.from || query.to) {
        filteredHistory = history.filter(metric => {
          const timestamp = new Date(metric.timestamp);
          if (query.from && timestamp < new Date(query.from)) return false;
          if (query.to && timestamp > new Date(query.to)) return false;
          return true;
        });
      }

      // Get system alerts
      const alerts = monitoringService.getSystemAlerts(currentMetrics);

      res.json({
        current: currentMetrics,
        history: filteredHistory,
        alerts,
        summary: {
          totalMetrics: filteredHistory.length,
          timeRange: {
            from: filteredHistory[0]?.timestamp,
            to: filteredHistory[filteredHistory.length - 1]?.timestamp
          }
        }
      });
    } catch (error) {
      console.error('Failed to get metrics:', error);
      res.status(500).json({
        error: {
          code: 'METRICS_ERROR',
          message: 'Failed to retrieve system metrics',
          timestamp: new Date().toISOString(),
          requestId: req.headers['x-request-id']
        }
      });
    }
  });

  /**
   * GET /monitoring/health
   * Enhanced health check with detailed system status
   */
  router.get('/health', async (req, res) => {
    try {
      const metrics = await monitoringService.collectMetrics();
      const alerts = monitoringService.getSystemAlerts(metrics);
      
      // Determine overall health status
      let status: 'healthy' | 'degraded' | 'unhealthy' = 'healthy';
      
      if (metrics.database.status === 'unhealthy' || metrics.storage.status === 'unhealthy') {
        status = 'unhealthy';
      } else if (alerts.some(alert => alert.level === 'critical')) {
        status = 'unhealthy';
      } else if (alerts.some(alert => alert.level === 'warning')) {
        status = 'degraded';
      }

      const healthResponse = {
        status,
        timestamp: new Date().toISOString(),
        service: 'AutoBotZ PM API',
        version: process.env.npm_package_version || '1.0.0',
        uptime: metrics.uptime,
        metrics: {
          cpu: metrics.cpu,
          memory: metrics.memory,
          disk: metrics.disk,
          database: metrics.database,
          storage: metrics.storage
        },
        alerts,
        checks: {
          database: metrics.database.status === 'healthy',
          storage: metrics.storage.status === 'healthy',
          memory: metrics.memory.percentage < 90,
          disk: metrics.disk.percentage < 95
        }
      };

      const statusCode = status === 'healthy' ? 200 : 
                        status === 'degraded' ? 200 : 503;

      res.status(statusCode).json(healthResponse);
    } catch (error) {
      console.error('Health check failed:', error);
      res.status(503).json({
        status: 'unhealthy',
        timestamp: new Date().toISOString(),
        service: 'AutoBotZ PM API',
        version: process.env.npm_package_version || '1.0.0',
        error: 'Health check failed',
        checks: {
          database: false,
          storage: false,
          memory: false,
          disk: false
        }
      });
    }
  });

  /**
   * POST /monitoring/backup
   * Trigger database backup
   */
  router.post('/backup', requireAuth, requireAdmin, async (req, res) => {
    try {
      const body = backupRequestSchema.parse(req.body);
      
      const backup = await monitoringService.performBackup();
      
      res.json({
        message: 'Backup initiated successfully',
        backup: {
          id: backup.id,
          type: backup.type,
          status: backup.status,
          startTime: backup.startTime,
          location: backup.location
        }
      });
    } catch (error) {
      console.error('Failed to initiate backup:', error);
      res.status(500).json({
        error: {
          code: 'BACKUP_ERROR',
          message: 'Failed to initiate backup',
          details: error instanceof Error ? error.message : 'Unknown error',
          timestamp: new Date().toISOString(),
          requestId: req.headers['x-request-id']
        }
      });
    }
  });

  /**
   * GET /monitoring/backups
   * Get backup history
   */
  router.get('/backups', requireAuth, requireAdmin, async (req, res) => {
    try {
      const backups = monitoringService.getBackupHistory();
      
      res.json({
        backups,
        summary: {
          total: backups.length,
          completed: backups.filter(b => b.status === 'completed').length,
          failed: backups.filter(b => b.status === 'failed').length,
          running: backups.filter(b => b.status === 'running').length
        }
      });
    } catch (error) {
      console.error('Failed to get backup history:', error);
      res.status(500).json({
        error: {
          code: 'BACKUP_HISTORY_ERROR',
          message: 'Failed to retrieve backup history',
          timestamp: new Date().toISOString(),
          requestId: req.headers['x-request-id']
        }
      });
    }
  });

  /**
   * DELETE /monitoring/backups/cleanup
   * Clean old backups
   */
  router.delete('/backups/cleanup', requireAuth, requireAdmin, async (req, res) => {
    try {
      const retentionDays = parseInt(req.query.days as string) || 30;
      
      await monitoringService.cleanOldBackups(retentionDays);
      
      res.json({
        message: `Cleaned backups older than ${retentionDays} days`,
        retentionDays
      });
    } catch (error) {
      console.error('Failed to clean backups:', error);
      res.status(500).json({
        error: {
          code: 'BACKUP_CLEANUP_ERROR',
          message: 'Failed to clean old backups',
          details: error instanceof Error ? error.message : 'Unknown error',
          timestamp: new Date().toISOString(),
          requestId: req.headers['x-request-id']
        }
      });
    }
  });

  /**
   * GET /monitoring/dashboard
   * Get monitoring dashboard data
   */
  router.get('/dashboard', requireAuth, requireAdmin, async (req, res) => {
    try {
      const currentMetrics = await monitoringService.collectMetrics();
      const history = monitoringService.getMetricsHistory(100); // Last 100 metrics
      const backups = monitoringService.getBackupHistory();
      const alerts = monitoringService.getSystemAlerts(currentMetrics);

      // Calculate trends
      const trends = {
        memory: history.length > 1 ? 
          history[history.length - 1].memory.percentage - history[history.length - 2].memory.percentage : 0,
        cpu: history.length > 1 ? 
          history[history.length - 1].cpu.usage - history[history.length - 2].cpu.usage : 0,
        disk: history.length > 1 ? 
          history[history.length - 1].disk.percentage - history[history.length - 2].disk.percentage : 0
      };

      // Recent backup status
      const recentBackup = backups[backups.length - 1];

      res.json({
        overview: {
          status: currentMetrics.database.status === 'healthy' && 
                  currentMetrics.storage.status === 'healthy' ? 'healthy' : 'unhealthy',
          uptime: currentMetrics.uptime,
          alerts: alerts.length,
          criticalAlerts: alerts.filter(a => a.level === 'critical').length
        },
        metrics: currentMetrics,
        trends,
        alerts,
        backup: {
          last: recentBackup,
          total: backups.length,
          successful: backups.filter(b => b.status === 'completed').length
        },
        charts: {
          memory: history.map(h => ({ timestamp: h.timestamp, value: h.memory.percentage })),
          cpu: history.map(h => ({ timestamp: h.timestamp, value: h.cpu.usage })),
          disk: history.map(h => ({ timestamp: h.timestamp, value: h.disk.percentage })),
          database: history.map(h => ({ timestamp: h.timestamp, value: h.database.responseTime }))
        }
      });
    } catch (error) {
      console.error('Failed to get dashboard data:', error);
      res.status(500).json({
        error: {
          code: 'DASHBOARD_ERROR',
          message: 'Failed to retrieve dashboard data',
          timestamp: new Date().toISOString(),
          requestId: req.headers['x-request-id']
        }
      });
    }
  });

  /**
   * Focus monitoring endpoints
   */
  router.post('/focus-events', focusMonitoringHandlers.recordEvents);
  router.get('/focus-health', focusMonitoringHandlers.getHealth);
  router.get('/focus-metrics', focusMonitoringHandlers.getMetrics);

  return router;
}
