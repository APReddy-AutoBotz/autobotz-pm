import { describe, it, expect, beforeEach, afterEach, vi, Mock } from 'vitest';
import { PrismaClient } from '@prisma/client';
import { MonitoringService } from '../service.js';
import * as fs from 'fs/promises';
import { exec } from 'child_process';

// Mock dependencies
vi.mock('fs/promises');
vi.mock('child_process');
vi.mock('@autobotz-pm/db');

const mockFs = fs as any;
const mockExec = exec as any;

describe('MonitoringService', () => {
  let service: MonitoringService;
  let mockPrisma: any;

  beforeEach(() => {
    mockPrisma = {
      $queryRaw: vi.fn(),
      $disconnect: vi.fn()
    };
    service = new MonitoringService(mockPrisma);

    // Reset mocks
    vi.clearAllMocks();
    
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

  describe('collectMetrics', () => {
    it('should collect comprehensive system metrics', async () => {
      // Mock database query
      mockPrisma.$queryRaw.mockResolvedValue([{ result: 1 }]);
      
      // Mock file system operations
      mockFs.mkdir.mockResolvedValue(undefined);
      mockFs.readdir.mockResolvedValue([
        { name: 'file1.txt', isDirectory: () => false },
        { name: 'file2.txt', isDirectory: () => false }
      ]);
      mockFs.stat.mockResolvedValue({ size: 1024 });

      const metrics = await service.collectMetrics();

      expect(metrics).toMatchObject({
        timestamp: expect.any(String),
        cpu: {
          usage: expect.any(Number),
          loadAverage: expect.any(Array)
        },
        memory: {
          total: expect.any(Number),
          used: expect.any(Number),
          free: expect.any(Number),
          percentage: expect.any(Number),
          heap: {
            total: expect.any(Number),
            used: expect.any(Number),
            percentage: expect.any(Number)
          }
        },
        disk: expect.any(Object),
        database: {
          connections: expect.any(Number),
          responseTime: expect.any(Number),
          status: 'healthy'
        },
        storage: {
          status: 'healthy',
          filesCount: 2,
          totalSize: 2048
        },
        uptime: 3600
      });
    });

    it('should handle database connection errors', async () => {
      mockPrisma.$queryRaw.mockRejectedValue(new Error('Connection failed'));

      const metrics = await service.collectMetrics();

      expect(metrics.database.status).toBe('unhealthy');
      expect(metrics.database.error).toBe('Connection failed');
    });

    it('should handle storage errors', async () => {
      mockFs.mkdir.mockRejectedValue(new Error('Permission denied'));

      const metrics = await service.collectMetrics();

      expect(metrics.storage.status).toBe('unhealthy');
      expect(metrics.storage.error).toBe('Permission denied');
    });
  });

  describe('getMetricsHistory', () => {
    it('should return metrics history with limit', async () => {
      // Collect some metrics first
      mockPrisma.$queryRaw.mockResolvedValue([{ result: 1 }]);
      mockFs.mkdir.mockResolvedValue(undefined);
      mockFs.readdir.mockResolvedValue([]);
      mockFs.stat.mockResolvedValue({ size: 0 });

      await service.collectMetrics();
      await service.collectMetrics();
      await service.collectMetrics();

      const history = service.getMetricsHistory(2);
      expect(history).toHaveLength(2);
    });

    it('should return all metrics when no limit specified', async () => {
      // Collect some metrics first
      mockPrisma.$queryRaw.mockResolvedValue([{ result: 1 }]);
      mockFs.mkdir.mockResolvedValue(undefined);
      mockFs.readdir.mockResolvedValue([]);
      mockFs.stat.mockResolvedValue({ size: 0 });

      await service.collectMetrics();
      await service.collectMetrics();

      const history = service.getMetricsHistory();
      expect(history).toHaveLength(2);
    });
  });

  describe('performBackup', () => {
    beforeEach(() => {
      mockFs.mkdir.mockResolvedValue(undefined);
      mockFs.copyFile.mockResolvedValue(undefined);
      mockFs.stat.mockResolvedValue({ size: 1024 * 1024 });
    });

    it('should perform SQLite backup successfully', async () => {
      process.env.DATABASE_URL = 'file:./data/dev.db';

      const backup = await service.performBackup();

      expect(backup.type).toBe('sqlite');
      expect(backup.status).toBe('completed');
      expect(backup.size).toBe(1024 * 1024);
      expect(mockFs.copyFile).toHaveBeenCalled();
    });

    it('should perform PostgreSQL backup successfully', async () => {
      process.env.DATABASE_URL = 'postgresql://user:pass@localhost/db';
      
      // Mock exec for pg_dump
      const mockExecAsync = vi.fn().mockResolvedValue({ stdout: '', stderr: '' });
      vi.doMock('util', () => ({
        promisify: () => mockExecAsync
      }));

      const backup = await service.performBackup();

      expect(backup.type).toBe('postgresql');
      expect(backup.status).toBe('completed');
    });

    it('should handle backup failures', async () => {
      mockFs.copyFile.mockRejectedValue(new Error('Backup failed'));

      const backup = await service.performBackup();

      expect(backup.status).toBe('failed');
      expect(backup.error).toBe('Backup failed');
    });
  });

  describe('getSystemAlerts', () => {
    it('should generate memory alerts', () => {
      const metrics = {
        memory: { percentage: 95 },
        disk: { percentage: 50 },
        database: { status: 'healthy' as const, responseTime: 100 },
        storage: { status: 'healthy' as const }
      } as any;

      const alerts = service.getSystemAlerts(metrics);

      expect(alerts).toHaveLength(1);
      expect(alerts[0].level).toBe('critical');
      expect(alerts[0].message).toContain('High memory usage');
    });

    it('should generate disk alerts', () => {
      const metrics = {
        memory: { percentage: 50 },
        disk: { percentage: 90 },
        database: { status: 'healthy' as const, responseTime: 100 },
        storage: { status: 'healthy' as const }
      } as any;

      const alerts = service.getSystemAlerts(metrics);

      expect(alerts).toHaveLength(1);
      expect(alerts[0].level).toBe('warning');
      expect(alerts[0].message).toContain('High disk usage');
    });

    it('should generate database alerts', () => {
      const metrics = {
        memory: { percentage: 50 },
        disk: { percentage: 50 },
        database: { status: 'unhealthy' as const, responseTime: 100, error: 'Connection failed' },
        storage: { status: 'healthy' as const }
      } as any;

      const alerts = service.getSystemAlerts(metrics);

      expect(alerts).toHaveLength(1);
      expect(alerts[0].level).toBe('critical');
      expect(alerts[0].message).toContain('Database unhealthy');
    });

    it('should generate multiple alerts', () => {
      const metrics = {
        memory: { percentage: 85 },
        disk: { percentage: 90 },
        database: { status: 'healthy' as const, responseTime: 1500 },
        storage: { status: 'healthy' as const }
      } as any;

      const alerts = service.getSystemAlerts(metrics);

      expect(alerts).toHaveLength(3);
      expect(alerts.some(a => a.message.includes('Memory usage warning'))).toBe(true);
      expect(alerts.some(a => a.message.includes('High disk usage'))).toBe(true);
      expect(alerts.some(a => a.message.includes('Slow database response'))).toBe(true);
    });
  });

  describe('cleanOldBackups', () => {
    it('should clean old backup files', async () => {
      const oldDate = new Date();
      oldDate.setDate(oldDate.getDate() - 40);

      mockFs.readdir.mockResolvedValue(['old_backup.db', 'recent_backup.db']);
      mockFs.stat
        .mockResolvedValueOnce({ mtime: oldDate })
        .mockResolvedValueOnce({ mtime: new Date() });
      mockFs.unlink.mockResolvedValue(undefined);

      await service.cleanOldBackups(30);

      expect(mockFs.unlink).toHaveBeenCalledWith(expect.stringContaining('old_backup.db'));
      expect(mockFs.unlink).toHaveBeenCalledTimes(1);
    });

    it('should handle cleanup errors gracefully', async () => {
      mockFs.readdir.mockRejectedValue(new Error('Permission denied'));

      // Should not throw
      await expect(service.cleanOldBackups(30)).resolves.toBeUndefined();
    });
  });
});
