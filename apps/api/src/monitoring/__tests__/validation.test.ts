import { describe, it, expect } from 'vitest';
import { 
  metricsQuerySchema,
  backupRequestSchema,
  backupCleanupSchema,
  alertConfigSchema,
  systemMetricsSchema,
  backupStatusSchema,
  healthCheckResponseSchema,
  dashboardResponseSchema
} from '../validation.js';

describe('Monitoring Validation Schemas', () => {
  describe('metricsQuerySchema', () => {
    it('should validate valid metrics query', () => {
      const validQuery = {
        limit: '100',
        from: '2024-01-01T00:00:00.000Z',
        to: '2024-01-02T00:00:00.000Z',
        interval: '5m'
      };

      const result = metricsQuerySchema.parse(validQuery);
      expect(result).toEqual({
        limit: 100,
        from: '2024-01-01T00:00:00.000Z',
        to: '2024-01-02T00:00:00.000Z',
        interval: '5m'
      });
    });

    it('should use default values', () => {
      const result = metricsQuerySchema.parse({});
      expect(result.interval).toBe('5m');
      expect(result.limit).toBeUndefined();
    });

    it('should reject invalid datetime', () => {
      expect(() => {
        metricsQuerySchema.parse({ from: 'invalid-date' });
      }).toThrow();
    });

    it('should reject invalid interval', () => {
      expect(() => {
        metricsQuerySchema.parse({ interval: 'invalid' });
      }).toThrow();
    });
  });

  describe('backupRequestSchema', () => {
    it('should validate backup request', () => {
      const validRequest = {
        type: 'manual',
        description: 'Manual backup before update'
      };

      const result = backupRequestSchema.parse(validRequest);
      expect(result).toEqual(validRequest);
    });

    it('should use default type', () => {
      const result = backupRequestSchema.parse({});
      expect(result.type).toBe('manual');
    });

    it('should reject invalid type', () => {
      expect(() => {
        backupRequestSchema.parse({ type: 'invalid' });
      }).toThrow();
    });
  });

  describe('backupCleanupSchema', () => {
    it('should validate cleanup request', () => {
      const result = backupCleanupSchema.parse({ days: '30' });
      expect(result.days).toBe(30);
    });

    it('should use default days', () => {
      const result = backupCleanupSchema.parse({});
      expect(result.days).toBe(30);
    });

    it('should reject invalid days', () => {
      expect(() => {
        backupCleanupSchema.parse({ days: '0' });
      }).toThrow();

      expect(() => {
        backupCleanupSchema.parse({ days: '400' });
      }).toThrow();
    });
  });

  describe('alertConfigSchema', () => {
    it('should validate alert configuration', () => {
      const validConfig = {
        memory: { warning: 80, critical: 90 },
        disk: { warning: 85, critical: 95 },
        cpu: { warning: 80, critical: 95 },
        database: { responseTimeWarning: 1000, responseTimeCritical: 5000 }
      };

      const result = alertConfigSchema.parse(validConfig);
      expect(result).toEqual(validConfig);
    });

    it('should use default values', () => {
      const result = alertConfigSchema.parse({
        memory: {},
        disk: {},
        cpu: {},
        database: {}
      });

      expect(result.memory?.warning).toBe(80);
      expect(result.memory?.critical).toBe(90);
      expect(result.disk?.warning).toBe(85);
      expect(result.disk?.critical).toBe(95);
    });

    it('should reject invalid percentages', () => {
      expect(() => {
        alertConfigSchema.parse({
          memory: { warning: 150 }
        });
      }).toThrow();

      expect(() => {
        alertConfigSchema.parse({
          memory: { warning: -10 }
        });
      }).toThrow();
    });
  });

  describe('systemMetricsSchema', () => {
    it('should validate complete system metrics', () => {
      const validMetrics = {
        timestamp: '2024-01-01T00:00:00.000Z',
        cpu: {
          usage: 50.5,
          loadAverage: [0.5, 0.7, 0.9]
        },
        memory: {
          total: 8589934592,
          used: 4294967296,
          free: 4294967296,
          percentage: 50.0,
          heap: {
            total: 52428800,
            used: 31457280,
            percentage: 60.0
          }
        },
        disk: {
          total: 1000000000,
          used: 500000000,
          free: 500000000,
          percentage: 50.0
        },
        database: {
          connections: 5,
          responseTime: 150,
          status: 'healthy'
        },
        storage: {
          status: 'healthy',
          filesCount: 100,
          totalSize: 1024000
        },
        uptime: 3600
      };

      const result = systemMetricsSchema.parse(validMetrics);
      expect(result).toEqual(validMetrics);
    });

    it('should reject invalid status values', () => {
      const invalidMetrics = {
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
        database: { connections: 5, responseTime: 150, status: 'invalid' },
        storage: { status: 'healthy', filesCount: 100, totalSize: 1024000 },
        uptime: 3600
      };

      expect(() => {
        systemMetricsSchema.parse(invalidMetrics);
      }).toThrow();
    });

    it('should reject negative values', () => {
      const invalidMetrics = {
        timestamp: '2024-01-01T00:00:00.000Z',
        cpu: { usage: -10, loadAverage: [0.5, 0.7, 0.9] },
        memory: {
          total: 8589934592,
          used: 4294967296,
          free: 4294967296,
          percentage: 50,
          heap: { total: 52428800, used: 31457280, percentage: 60 }
        },
        disk: { total: 1000000000, used: 500000000, free: 500000000, percentage: 50 },
        database: { connections: 5, responseTime: 150, status: 'healthy' },
        storage: { status: 'healthy', filesCount: 100, totalSize: 1024000 },
        uptime: 3600
      };

      expect(() => {
        systemMetricsSchema.parse(invalidMetrics);
      }).toThrow();
    });
  });

  describe('backupStatusSchema', () => {
    it('should validate backup status', () => {
      const validStatus = {
        id: 'backup_123',
        type: 'sqlite',
        status: 'completed',
        startTime: '2024-01-01T00:00:00.000Z',
        endTime: '2024-01-01T00:01:00.000Z',
        size: 1024000,
        location: './data/backups/backup_123.db'
      };

      const result = backupStatusSchema.parse(validStatus);
      expect(result).toEqual(validStatus);
    });

    it('should validate backup with error', () => {
      const validStatus = {
        id: 'backup_456',
        type: 'postgresql',
        status: 'failed',
        startTime: '2024-01-01T00:00:00.000Z',
        endTime: '2024-01-01T00:00:30.000Z',
        error: 'Backup failed due to permission error',
        location: './data/backups'
      };

      const result = backupStatusSchema.parse(validStatus);
      expect(result).toEqual(validStatus);
    });

    it('should reject invalid backup type', () => {
      expect(() => {
        backupStatusSchema.parse({
          id: 'backup_123',
          type: 'invalid',
          status: 'completed',
          startTime: '2024-01-01T00:00:00.000Z',
          location: './data/backups'
        });
      }).toThrow();
    });
  });

  describe('healthCheckResponseSchema', () => {
    it('should validate health check response', () => {
      const validResponse = {
        status: 'healthy',
        timestamp: '2024-01-01T00:00:00.000Z',
        service: 'AutoBotZ PM API',
        version: '1.0.0',
        uptime: 3600,
        metrics: {
          cpu: { usage: 50, loadAverage: [0.5, 0.7, 0.9] },
          memory: {
            total: 8589934592,
            used: 4294967296,
            free: 4294967296,
            percentage: 50,
            heap: { total: 52428800, used: 31457280, percentage: 60 }
          },
          disk: { total: 1000000000, used: 500000000, free: 500000000, percentage: 50 },
          database: { connections: 5, responseTime: 150, status: 'healthy' },
          storage: { status: 'healthy', filesCount: 100, totalSize: 1024000 }
        },
        alerts: [
          { level: 'warning', message: 'High memory usage' }
        ],
        checks: {
          database: true,
          storage: true,
          memory: true,
          disk: true
        }
      };

      const result = healthCheckResponseSchema.parse(validResponse);
      expect(result).toEqual(validResponse);
    });

    it('should reject invalid status', () => {
      expect(() => {
        healthCheckResponseSchema.parse({
          status: 'invalid',
          timestamp: '2024-01-01T00:00:00.000Z',
          service: 'AutoBotZ PM API',
          version: '1.0.0',
          uptime: 3600,
          metrics: {},
          alerts: [],
          checks: { database: true, storage: true, memory: true, disk: true }
        });
      }).toThrow();
    });
  });

  describe('dashboardResponseSchema', () => {
    it('should validate dashboard response', () => {
      const validResponse = {
        overview: {
          status: 'healthy',
          uptime: 3600,
          alerts: 1,
          criticalAlerts: 0
        },
        metrics: {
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
          database: { connections: 5, responseTime: 150, status: 'healthy' },
          storage: { status: 'healthy', filesCount: 100, totalSize: 1024000 },
          uptime: 3600
        },
        trends: {
          memory: 2.5,
          cpu: -1.2,
          disk: 0.1
        },
        alerts: [
          { level: 'warning', message: 'Memory usage increasing' }
        ],
        backup: {
          last: {
            id: 'backup_123',
            type: 'sqlite',
            status: 'completed',
            startTime: '2024-01-01T00:00:00.000Z',
            location: './data/backups'
          },
          total: 10,
          successful: 9
        },
        charts: {
          memory: [
            { timestamp: '2024-01-01T00:00:00.000Z', value: 50 },
            { timestamp: '2024-01-01T00:01:00.000Z', value: 52 }
          ],
          cpu: [
            { timestamp: '2024-01-01T00:00:00.000Z', value: 45 },
            { timestamp: '2024-01-01T00:01:00.000Z', value: 48 }
          ],
          disk: [
            { timestamp: '2024-01-01T00:00:00.000Z', value: 60 },
            { timestamp: '2024-01-01T00:01:00.000Z', value: 61 }
          ],
          database: [
            { timestamp: '2024-01-01T00:00:00.000Z', value: 100 },
            { timestamp: '2024-01-01T00:01:00.000Z', value: 120 }
          ]
        }
      };

      const result = dashboardResponseSchema.parse(validResponse);
      expect(result).toEqual(validResponse);
    });

    it('should reject invalid chart data', () => {
      expect(() => {
        dashboardResponseSchema.parse({
          overview: { status: 'healthy', uptime: 3600, alerts: 0, criticalAlerts: 0 },
          metrics: {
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
            database: { connections: 5, responseTime: 150, status: 'healthy' },
            storage: { status: 'healthy', filesCount: 100, totalSize: 1024000 },
            uptime: 3600
          },
          trends: { memory: 0, cpu: 0, disk: 0 },
          alerts: [],
          backup: { total: 0, successful: 0 },
          charts: {
            memory: [{ timestamp: 'invalid-date', value: 50 }],
            cpu: [],
            disk: [],
            database: []
          }
        });
      }).toThrow();
    });
  });
});
