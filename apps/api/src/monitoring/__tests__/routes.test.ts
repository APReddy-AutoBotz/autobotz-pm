import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import request from 'supertest';
import express from 'express';
import { PrismaClient } from '@prisma/client';
import { createMonitoringRoutes } from '../routes.js';
import { MonitoringService } from '../service.js';

// Mock dependencies
vi.mock('@autobotz-pm/db');
vi.mock('../service.js');
vi.mock('../../auth/middleware.js', () => ({
  requireAuth: (req: any, res: any, next: any) => next(),
  requireAdmin: (req: any, res: any, next: any) => next()
}));

const mockPrisma = {
  $queryRaw: vi.fn(),
  $disconnect: vi.fn()
} as any;

const mockMonitoringService = {
  collectMetrics: vi.fn(),
  getMetricsHistory: vi.fn(),
  getSystemAlerts: vi.fn(),
  performBackup: vi.fn(),
  getBackupHistory: vi.fn(),
  cleanOldBackups: vi.fn()
};

// Mock the MonitoringService constructor
vi.mocked(MonitoringService).mockImplementation(() => mockMonitoringService as any);

describe('Monitoring Routes', () => {
  let app: express.Application;

  beforeEach(() => {
    app = express();
    app.use(express.json());
    app.use('/monitoring', createMonitoringRoutes(mockPrisma));
    
    // Reset mocks
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('GET /monitoring/metrics', () => {
    it('should return current metrics and history', async () => {
      const mockMetrics = {
        timestamp: '2024-01-01T00:00:00.000Z',
        cpu: { usage: 50, loadAverage: [0.5, 0.7, 0.9] },
        memory: { 
          total: 8589934592, 
          used: 4294967296, 
          free: 4294967296, 
          percentage: 50,
          heap: { total: 52428800, used: 31457280, percentage: 60 }
        },
        disk: { total: 1000000000, used: 500000000, free: 500000000, percentage: 50 },
        database: { connections: 1, responseTime: 100, status: 'healthy' as const },
        storage: { status: 'healthy' as const, filesCount: 10, totalSize: 1024000 },
        uptime: 3600
      };

      const mockHistory = [mockMetrics];
      const mockAlerts = [{ level: 'warning' as const, message: 'Test alert' }];

      mockMonitoringService.collectMetrics.mockResolvedValue(mockMetrics);
      mockMonitoringService.getMetricsHistory.mockReturnValue(mockHistory);
      mockMonitoringService.getSystemAlerts.mockReturnValue(mockAlerts);

      const response = await request(app)
        .get('/monitoring/metrics')
        .expect(200);

      expect(response.body).toMatchObject({
        current: mockMetrics,
        history: mockHistory,
        alerts: mockAlerts,
        summary: {
          totalMetrics: 1,
          timeRange: {
            from: mockMetrics.timestamp,
            to: mockMetrics.timestamp
          }
        }
      });
    });

    it('should handle metrics collection errors', async () => {
      mockMonitoringService.collectMetrics.mockRejectedValue(new Error('Metrics failed'));

      const response = await request(app)
        .get('/monitoring/metrics')
        .expect(500);

      expect(response.body.error.code).toBe('METRICS_ERROR');
    });

    it('should filter metrics by date range', async () => {
      const mockMetrics = {
        timestamp: '2024-01-01T00:00:00.000Z',
        cpu: { usage: 50, loadAverage: [0.5, 0.7, 0.9] },
        memory: { 
          total: 8589934592, 
          used: 4294967296, 
          free: 4294967296, 
          percentage: 50,
          heap: { total: 52428800, used: 31457280, percentage: 60 }
        },
        disk: { total: 1000000000, used: 500000000, free: 500000000, percentage: 50 },
        database: { connections: 1, responseTime: 100, status: 'healthy' as const },
        storage: { status: 'healthy' as const, filesCount: 10, totalSize: 1024000 },
        uptime: 3600
      };

      const mockHistory = [
        { ...mockMetrics, timestamp: '2024-01-01T00:00:00.000Z' },
        { ...mockMetrics, timestamp: '2024-01-02T00:00:00.000Z' },
        { ...mockMetrics, timestamp: '2024-01-03T00:00:00.000Z' }
      ];

      mockMonitoringService.collectMetrics.mockResolvedValue(mockMetrics);
      mockMonitoringService.getMetricsHistory.mockReturnValue(mockHistory);
      mockMonitoringService.getSystemAlerts.mockReturnValue([]);

      const response = await request(app)
        .get('/monitoring/metrics')
        .query({
          from: '2024-01-02T00:00:00.000Z',
          to: '2024-01-02T23:59:59.999Z'
        })
        .expect(200);

      expect(response.body.history).toHaveLength(1);
      expect(response.body.history[0].timestamp).toBe('2024-01-02T00:00:00.000Z');
    });
  });

  describe('GET /monitoring/health', () => {
    it('should return healthy status', async () => {
      const mockMetrics = {
        timestamp: '2024-01-01T00:00:00.000Z',
        cpu: { usage: 50, loadAverage: [0.5, 0.7, 0.9] },
        memory: { 
          total: 8589934592, 
          used: 4294967296, 
          free: 4294967296, 
          percentage: 50,
          heap: { total: 52428800, used: 31457280, percentage: 60 }
        },
        disk: { total: 1000000000, used: 500000000, free: 500000000, percentage: 50 },
        database: { connections: 1, responseTime: 100, status: 'healthy' as const },
        storage: { status: 'healthy' as const, filesCount: 10, totalSize: 1024000 },
        uptime: 3600
      };

      mockMonitoringService.collectMetrics.mockResolvedValue(mockMetrics);
      mockMonitoringService.getSystemAlerts.mockReturnValue([]);

      const response = await request(app)
        .get('/monitoring/health')
        .expect(200);

      expect(response.body).toMatchObject({
        status: 'healthy',
        service: 'AutoBotZ PM API',
        uptime: 3600,
        checks: {
          database: true,
          storage: true,
          memory: true,
          disk: true
        }
      });
    });

    it('should return unhealthy status when database is down', async () => {
      const mockMetrics = {
        timestamp: '2024-01-01T00:00:00.000Z',
        cpu: { usage: 50, loadAverage: [0.5, 0.7, 0.9] },
        memory: { 
          total: 8589934592, 
          used: 4294967296, 
          free: 4294967296, 
          percentage: 50,
          heap: { total: 52428800, used: 31457280, percentage: 60 }
        },
        disk: { total: 1000000000, used: 500000000, free: 500000000, percentage: 50 },
        database: { connections: 0, responseTime: 5000, status: 'unhealthy' as const, error: 'Connection failed' },
        storage: { status: 'healthy' as const, filesCount: 10, totalSize: 1024000 },
        uptime: 3600
      };

      mockMonitoringService.collectMetrics.mockResolvedValue(mockMetrics);
      mockMonitoringService.getSystemAlerts.mockReturnValue([
        { level: 'critical' as const, message: 'Database unhealthy' }
      ]);

      const response = await request(app)
        .get('/monitoring/health')
        .expect(503);

      expect(response.body.status).toBe('unhealthy');
      expect(response.body.checks.database).toBe(false);
    });

    it('should handle health check errors', async () => {
      mockMonitoringService.collectMetrics.mockRejectedValue(new Error('Health check failed'));

      const response = await request(app)
        .get('/monitoring/health')
        .expect(503);

      expect(response.body.status).toBe('unhealthy');
      expect(response.body.error).toBe('Health check failed');
    });
  });

  describe('POST /monitoring/backup', () => {
    it('should initiate backup successfully', async () => {
      const mockBackup = {
        id: 'backup_123',
        type: 'sqlite' as const,
        status: 'running' as const,
        startTime: '2024-01-01T00:00:00.000Z',
        location: './data/backups'
      };

      mockMonitoringService.performBackup.mockResolvedValue(mockBackup);

      const response = await request(app)
        .post('/monitoring/backup')
        .send({ type: 'manual' })
        .expect(200);

      expect(response.body).toMatchObject({
        message: 'Backup initiated successfully',
        backup: {
          id: 'backup_123',
          type: 'sqlite',
          status: 'running',
          startTime: '2024-01-01T00:00:00.000Z',
          location: './data/backups'
        }
      });
    });

    it('should handle backup errors', async () => {
      mockMonitoringService.performBackup.mockRejectedValue(new Error('Backup failed'));

      const response = await request(app)
        .post('/monitoring/backup')
        .send({ type: 'manual' })
        .expect(500);

      expect(response.body.error.code).toBe('BACKUP_ERROR');
    });
  });

  describe('GET /monitoring/backups', () => {
    it('should return backup history', async () => {
      const mockBackups = [
        {
          id: 'backup_1',
          type: 'sqlite' as const,
          status: 'completed' as const,
          startTime: '2024-01-01T00:00:00.000Z',
          endTime: '2024-01-01T00:01:00.000Z',
          location: './data/backups/backup_1.db'
        },
        {
          id: 'backup_2',
          type: 'sqlite' as const,
          status: 'failed' as const,
          startTime: '2024-01-01T01:00:00.000Z',
          endTime: '2024-01-01T01:00:30.000Z',
          location: './data/backups',
          error: 'Backup failed'
        }
      ];

      mockMonitoringService.getBackupHistory.mockReturnValue(mockBackups);

      const response = await request(app)
        .get('/monitoring/backups')
        .expect(200);

      expect(response.body).toMatchObject({
        backups: mockBackups,
        summary: {
          total: 2,
          completed: 1,
          failed: 1,
          running: 0
        }
      });
    });
  });

  describe('DELETE /monitoring/backups/cleanup', () => {
    it('should clean old backups', async () => {
      mockMonitoringService.cleanOldBackups.mockResolvedValue(undefined);

      const response = await request(app)
        .delete('/monitoring/backups/cleanup')
        .query({ days: '30' })
        .expect(200);

      expect(response.body).toMatchObject({
        message: 'Cleaned backups older than 30 days',
        retentionDays: 30
      });

      expect(mockMonitoringService.cleanOldBackups).toHaveBeenCalledWith(30);
    });

    it('should use default retention days', async () => {
      mockMonitoringService.cleanOldBackups.mockResolvedValue(undefined);

      await request(app)
        .delete('/monitoring/backups/cleanup')
        .expect(200);

      expect(mockMonitoringService.cleanOldBackups).toHaveBeenCalledWith(30);
    });
  });

  describe('GET /monitoring/dashboard', () => {
    it('should return dashboard data', async () => {
      const mockMetrics = {
        timestamp: '2024-01-01T00:00:00.000Z',
        cpu: { usage: 50, loadAverage: [0.5, 0.7, 0.9] },
        memory: { 
          total: 8589934592, 
          used: 4294967296, 
          free: 4294967296, 
          percentage: 50,
          heap: { total: 52428800, used: 31457280, percentage: 60 }
        },
        disk: { total: 1000000000, used: 500000000, free: 500000000, percentage: 50 },
        database: { connections: 1, responseTime: 100, status: 'healthy' as const },
        storage: { status: 'healthy' as const, filesCount: 10, totalSize: 1024000 },
        uptime: 3600
      };

      const mockHistory = [mockMetrics];
      const mockBackups = [{
        id: 'backup_1',
        type: 'sqlite' as const,
        status: 'completed' as const,
        startTime: '2024-01-01T00:00:00.000Z',
        location: './data/backups'
      }];

      mockMonitoringService.collectMetrics.mockResolvedValue(mockMetrics);
      mockMonitoringService.getMetricsHistory.mockReturnValue(mockHistory);
      mockMonitoringService.getBackupHistory.mockReturnValue(mockBackups);
      mockMonitoringService.getSystemAlerts.mockReturnValue([]);

      const response = await request(app)
        .get('/monitoring/dashboard')
        .expect(200);

      expect(response.body).toMatchObject({
        overview: {
          status: 'healthy',
          uptime: 3600,
          alerts: 0,
          criticalAlerts: 0
        },
        metrics: mockMetrics,
        trends: {
          memory: 0,
          cpu: 0,
          disk: 0
        },
        backup: {
          last: mockBackups[0],
          total: 1,
          successful: 1
        },
        charts: {
          memory: [{ timestamp: mockMetrics.timestamp, value: 50 }],
          cpu: [{ timestamp: mockMetrics.timestamp, value: 50 }],
          disk: [{ timestamp: mockMetrics.timestamp, value: 50 }],
          database: [{ timestamp: mockMetrics.timestamp, value: 100 }]
        }
      });
    });

    it('should handle dashboard errors', async () => {
      mockMonitoringService.collectMetrics.mockRejectedValue(new Error('Dashboard failed'));

      const response = await request(app)
        .get('/monitoring/dashboard')
        .expect(500);

      expect(response.body.error.code).toBe('DASHBOARD_ERROR');
    });
  });
});
