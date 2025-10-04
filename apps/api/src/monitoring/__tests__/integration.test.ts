import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import request from 'supertest';
import express from 'express';
import { PrismaClient } from '@prisma/client';
import { createMonitoringRoutes } from '../routes.js';
import fs from 'fs/promises';

// Mock file system operations
vi.mock('fs/promises');
const mockFs = fs as any;

// Mock Prisma
vi.mock('@autobotz-pm/db');
const mockPrisma = {
  $queryRaw: vi.fn(),
  $disconnect: vi.fn()
} as any;

// Mock auth middleware
vi.mock('../../auth/middleware.js', () => ({
  requireAuth: (req: any, res: any, next: any) => {
    req.user = { id: 'user_1', orgId: 'org_1', role: 'ADMIN' };
    next();
  },
  requireAdmin: (req: any, res: any, next: any) => next()
}));

describe('Monitoring Integration Tests', () => {
  let app: express.Application;

  beforeEach(() => {
    app = express();
    app.use(express.json());
    app.use('/monitoring', createMonitoringRoutes(mockPrisma));
    
    // Reset mocks
    vi.clearAllMocks();
    
    // Mock successful file system operations
    mockFs.mkdir.mockResolvedValue(undefined);
    mockFs.readdir.mockResolvedValue([]);
    mockFs.stat.mockResolvedValue({ size: 1024, mtime: new Date() });
    mockFs.writeFile.mockResolvedValue(undefined);
    mockFs.unlink.mockResolvedValue(undefined);
    mockFs.copyFile.mockResolvedValue(undefined);
    
    // Mock successful database operations
    mockPrisma.$queryRaw.mockResolvedValue([{ result: 1 }]);
    
    // Mock process methods
    vi.spyOn(process, 'uptime').mockReturnValue(3600);
    vi.spyOn(process, 'memoryUsage').mockReturnValue({
      rss: 100 * 1024 * 1024,
      heapTotal: 50 * 1024 * 1024,
      heapUsed: 30 * 1024 * 1024,
      external: 10 * 1024 * 1024,
      arrayBuffers: 5 * 1024 * 1024
    });
    vi.spyOn(process, 'cpuUsage').mockReturnValue({ user: 50000, system: 25000 });

    // Mock os module
    vi.doMock('os', () => ({
      totalmem: () => 8 * 1024 * 1024 * 1024, // 8GB
      freemem: () => 4 * 1024 * 1024 * 1024,  // 4GB
      loadavg: () => [0.5, 0.7, 0.9]
    }));
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('Complete monitoring workflow', () => {
    it('should collect metrics, perform backup, and generate dashboard', async () => {
      // Step 1: Check health
      const healthResponse = await request(app)
        .get('/monitoring/health')
        .expect(200);

      expect(healthResponse.body.status).toBe('healthy');
      expect(healthResponse.body.checks.database).toBe(true);
      expect(healthResponse.body.checks.storage).toBe(true);

      // Step 2: Get current metrics
      const metricsResponse = await request(app)
        .get('/monitoring/metrics')
        .expect(200);

      expect(metricsResponse.body.current).toBeDefined();
      expect(metricsResponse.body.current.cpu).toBeDefined();
      expect(metricsResponse.body.current.memory).toBeDefined();
      expect(metricsResponse.body.current.database.status).toBe('healthy');

      // Step 3: Perform backup
      const backupResponse = await request(app)
        .post('/monitoring/backup')
        .send({ type: 'manual' })
        .expect(200);

      expect(backupResponse.body.message).toContain('Backup initiated successfully');
      expect(backupResponse.body.backup.id).toBeDefined();

      // Step 4: Check backup history
      const backupHistoryResponse = await request(app)
        .get('/monitoring/backups')
        .expect(200);

      expect(backupHistoryResponse.body.backups).toBeDefined();
      expect(backupHistoryResponse.body.summary.total).toBeGreaterThan(0);

      // Step 5: Get dashboard data
      const dashboardResponse = await request(app)
        .get('/monitoring/dashboard')
        .expect(200);

      expect(dashboardResponse.body.overview.status).toBe('healthy');
      expect(dashboardResponse.body.metrics).toBeDefined();
      expect(dashboardResponse.body.charts.memory).toBeDefined();
      expect(dashboardResponse.body.backup.total).toBeGreaterThan(0);
    });

    it('should handle system degradation gracefully', async () => {
      // Simulate high memory usage
      vi.spyOn(process, 'memoryUsage').mockReturnValue({
        rss: 900 * 1024 * 1024,
        heapTotal: 800 * 1024 * 1024,
        heapUsed: 750 * 1024 * 1024,
        external: 50 * 1024 * 1024,
        arrayBuffers: 25 * 1024 * 1024
      });

      // Mock high memory system
      vi.doMock('os', () => ({
        totalmem: () => 1024 * 1024 * 1024, // 1GB
        freemem: () => 100 * 1024 * 1024,   // 100MB
        loadavg: () => [2.5, 2.7, 2.9]
      }));

      const healthResponse = await request(app)
        .get('/monitoring/health')
        .expect(200); // Should still return 200 for degraded

      expect(healthResponse.body.status).toBe('degraded');
      expect(healthResponse.body.alerts.length).toBeGreaterThan(0);
      expect(healthResponse.body.alerts.some((alert: any) => 
        alert.level === 'critical' && alert.message.includes('memory')
      )).toBe(true);
    });

    it('should handle database failures', async () => {
      // Simulate database failure
      mockPrisma.$queryRaw.mockRejectedValue(new Error('Connection refused'));

      const healthResponse = await request(app)
        .get('/monitoring/health')
        .expect(503);

      expect(healthResponse.body.status).toBe('unhealthy');
      expect(healthResponse.body.checks.database).toBe(false);
      expect(healthResponse.body.alerts.some((alert: any) => 
        alert.level === 'critical' && alert.message.includes('Database')
      )).toBe(true);
    });

    it('should handle storage failures', async () => {
      // Simulate storage failure
      mockFs.mkdir.mockRejectedValue(new Error('Permission denied'));

      const healthResponse = await request(app)
        .get('/monitoring/health')
        .expect(503);

      expect(healthResponse.body.status).toBe('unhealthy');
      expect(healthResponse.body.checks.storage).toBe(false);
    });

    it('should perform backup cleanup', async () => {
      // Create some mock backup files
      const oldDate = new Date();
      oldDate.setDate(oldDate.getDate() - 40);

      mockFs.readdir.mockResolvedValue(['old_backup.db', 'recent_backup.db']);
      mockFs.stat
        .mockResolvedValueOnce({ mtime: oldDate })
        .mockResolvedValueOnce({ mtime: new Date() });

      const cleanupResponse = await request(app)
        .delete('/monitoring/backups/cleanup')
        .query({ days: '30' })
        .expect(200);

      expect(cleanupResponse.body.message).toContain('Cleaned backups older than 30 days');
      expect(mockFs.unlink).toHaveBeenCalledWith(expect.stringContaining('old_backup.db'));
    });

    it('should filter metrics by date range', async () => {
      // First, collect some metrics to have history
      await request(app).get('/monitoring/metrics').expect(200);
      
      // Wait a bit and collect more
      await new Promise(resolve => setTimeout(resolve, 100));
      await request(app).get('/monitoring/metrics').expect(200);

      // Now filter by date range
      const fromDate = new Date();
      fromDate.setHours(fromDate.getHours() - 1);
      const toDate = new Date();

      const response = await request(app)
        .get('/monitoring/metrics')
        .query({
          from: fromDate.toISOString(),
          to: toDate.toISOString(),
          limit: '10'
        })
        .expect(200);

      expect(response.body.history).toBeDefined();
      expect(response.body.summary.timeRange).toBeDefined();
    });

    it('should handle PostgreSQL backup', async () => {
      // Set PostgreSQL environment
      process.env.DATABASE_URL = 'postgresql://user:pass@localhost/testdb';

      // Mock successful pg_dump
      const mockExecAsync = vi.fn().mockResolvedValue({ stdout: '', stderr: '' });
      vi.doMock('util', () => ({
        promisify: () => mockExecAsync
      }));

      const backupResponse = await request(app)
        .post('/monitoring/backup')
        .send({ type: 'manual' })
        .expect(200);

      expect(backupResponse.body.backup.type).toBe('postgresql');
      expect(backupResponse.body.backup.status).toBe('completed');

      // Clean up
      delete process.env.DATABASE_URL;
    });

    it('should handle backup failures gracefully', async () => {
      // Simulate backup failure
      mockFs.copyFile.mockRejectedValue(new Error('Disk full'));

      const backupResponse = await request(app)
        .post('/monitoring/backup')
        .send({ type: 'manual' })
        .expect(200); // Should still return 200 but with failed status

      // Check backup history to see the failed backup
      const historyResponse = await request(app)
        .get('/monitoring/backups')
        .expect(200);

      const failedBackup = historyResponse.body.backups.find(
        (backup: any) => backup.status === 'failed'
      );
      expect(failedBackup).toBeDefined();
      expect(failedBackup.error).toBe('Disk full');
    });
  });

  describe('Performance and stress testing', () => {
    it('should handle multiple concurrent requests', async () => {
      const requests = Array.from({ length: 10 }, () => 
        request(app).get('/monitoring/health')
      );

      const responses = await Promise.all(requests);
      
      responses.forEach(response => {
        expect(response.status).toBe(200);
        expect(response.body.status).toBeDefined();
      });
    });

    it('should maintain performance under load', async () => {
      const startTime = Date.now();
      
      const requests = Array.from({ length: 5 }, () => 
        request(app).get('/monitoring/dashboard')
      );

      await Promise.all(requests);
      
      const duration = Date.now() - startTime;
      expect(duration).toBeLessThan(5000); // Should complete within 5 seconds
    });
  });
});
