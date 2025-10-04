import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import Redis from 'ioredis-mock';
import { CostManagementService } from '../cost-management';
import { db } from '../../lib/db';

// Mock the database
vi.mock('../../lib/db', () => ({
  db: {
    costThreshold: {
      create: vi.fn(),
      findMany: vi.fn()
    },
    aiUsage: {
      create: vi.fn(),
      findMany: vi.fn()
    },
    costAlert: {
      create: vi.fn()
    }
  }
}));

describe('CostManagementService', () => {
  let redis: Redis;
  let service: CostManagementService;

  beforeEach(() => {
    redis = new Redis();
    service = new CostManagementService(redis);
  });

  afterEach(async () => {
    await redis.flushall();
    vi.clearAllMocks();
  });

  describe('createThreshold', () => {
    it('should create a cost threshold', async () => {
      const mockThreshold = {
        id: 'threshold-123',
        orgId: 'org-123',
        type: 'warning',
        amount: 100,
        period: 'monthly',
        enabled: true,
        actions: { notify: true }
      };

      (db.costThreshold.create as vi.Mock).mockResolvedValue(mockThreshold);

      const result = await service.createThreshold({
        orgId: 'org-123',
        type: 'warning',
        amount: 100,
        period: 'monthly',
        enabled: true,
        actions: { notify: true }
      });

      expect(db.costThreshold.create).toHaveBeenCalledWith({
        data: {
          orgId: 'org-123',
          type: 'warning',
          amount: 100,
          period: 'monthly',
          enabled: true,
          actions: { notify: true }
        }
      });

      expect(result).toEqual(mockThreshold);
    });
  });

  describe('getThresholds', () => {
    it('should return enabled thresholds for organization', async () => {
      const mockThresholds = [
        {
          id: 'threshold-1',
          orgId: 'org-123',
          type: 'warning',
          amount: 50,
          period: 'monthly',
          enabled: true,
          actions: { notify: true }
        },
        {
          id: 'threshold-2',
          orgId: 'org-123',
          type: 'limit',
          amount: 100,
          period: 'monthly',
          enabled: true,
          actions: { disableAI: true }
        }
      ];

      (db.costThreshold.findMany as vi.Mock).mockResolvedValue(mockThresholds);

      const result = await service.getThresholds('org-123');

      expect(db.costThreshold.findMany).toHaveBeenCalledWith({
        where: { orgId: 'org-123', enabled: true }
      });

      expect(result).toEqual(mockThresholds);
    });
  });

  describe('checkThresholds', () => {
    beforeEach(() => {
      const mockThresholds = [
        {
          id: 'threshold-1',
          orgId: 'org-123',
          type: 'warning',
          amount: 50,
          period: 'monthly',
          enabled: true,
          actions: { notify: true }
        },
        {
          id: 'threshold-2',
          orgId: 'org-123',
          type: 'limit',
          amount: 100,
          period: 'monthly',
          enabled: true,
          actions: { disableAI: true }
        }
      ];

      (db.costThreshold.findMany as vi.Mock).mockResolvedValue(mockThresholds);
    });

    it('should detect threshold violations', async () => {
      // Set up usage that exceeds warning threshold
      const month = new Date().toISOString().substring(0, 7);
      await redis.hmset(`usage:org-123:${month}`, {
        tokens: '50000',
        cost: '75.00',
        requests: '100'
      });

      const result = await service.checkThresholds('org-123');

      expect(result.violations).toHaveLength(1);
      expect(result.violations[0].threshold.type).toBe('warning');
      expect(result.violations[0].currentUsage).toBe(75);
      expect(result.violations[0].percentage).toBe(150); // 75/50 * 100
      expect(result.shouldDisableAI).toBe(false);
    });

    it('should recommend disabling AI when limit threshold exceeded', async () => {
      // Set up usage that exceeds limit threshold
      const month = new Date().toISOString().substring(0, 7);
      await redis.hmset(`usage:org-123:${month}`, {
        tokens: '100000',
        cost: '150.00',
        requests: '200'
      });

      const result = await service.checkThresholds('org-123');

      expect(result.violations).toHaveLength(2); // Both warning and limit exceeded
      expect(result.shouldDisableAI).toBe(true);
    });

    it('should return no violations when under thresholds', async () => {
      // Set up usage under all thresholds
      const month = new Date().toISOString().substring(0, 7);
      await redis.hmset(`usage:org-123:${month}`, {
        tokens: '10000',
        cost: '25.00',
        requests: '50'
      });

      const result = await service.checkThresholds('org-123');

      expect(result.violations).toHaveLength(0);
      expect(result.shouldDisableAI).toBe(false);
    });

    it('should handle daily thresholds', async () => {
      const mockDailyThreshold = [
        {
          id: 'threshold-daily',
          orgId: 'org-123',
          type: 'warning',
          amount: 10,
          period: 'daily',
          enabled: true,
          actions: { notify: true }
        }
      ];

      (db.costThreshold.findMany as vi.Mock).mockResolvedValue(mockDailyThreshold);

      // Set up daily usage that exceeds threshold
      const today = new Date().toISOString().split('T')[0];
      await redis.hmset(`usage:org-123:${today}`, {
        tokens: '10000',
        cost: '15.00',
        requests: '20'
      });

      const result = await service.checkThresholds('org-123');

      expect(result.violations).toHaveLength(1);
      expect(result.violations[0].currentUsage).toBe(15);
    });
  });

  describe('generateUsageReport', () => {
    beforeEach(() => {
      const mockCurrentUsage = [
        {
          orgId: 'org-123',
          tokens: 1000,
          cost: 0.02,
          model: 'gpt-4',
          operation: 'document_generation',
          timestamp: new Date('2024-01-15T10:00:00Z')
        },
        {
          orgId: 'org-123',
          tokens: 500,
          cost: 0.01,
          model: 'gpt-3.5-turbo',
          operation: 'task_extraction',
          timestamp: new Date('2024-01-15T11:00:00Z')
        }
      ];

      const mockPreviousUsage = [
        {
          orgId: 'org-123',
          tokens: 800,
          cost: 0.016,
          model: 'gpt-4',
          operation: 'document_generation',
          timestamp: new Date('2024-01-14T10:00:00Z')
        }
      ];

      (db.aiUsage.findMany as vi.Mock)
        .mockResolvedValueOnce(mockCurrentUsage) // Current period
        .mockResolvedValueOnce(mockPreviousUsage); // Previous period
    });

    it('should generate daily usage report', async () => {
      const report = await service.generateUsageReport('org-123', 'daily', new Date('2024-01-15'));

      expect(report.orgId).toBe('org-123');
      expect(report.period.type).toBe('daily');
      expect(report.usage.totalTokens).toBe(1500); // 1000 + 500
      expect(report.usage.totalCost).toBe(0.03); // 0.02 + 0.01
      expect(report.usage.totalRequests).toBe(2);

      // Check breakdown by model
      expect(report.usage.breakdown).toHaveLength(2);
      expect(report.usage.breakdown.find(b => b.model === 'gpt-4')).toEqual({
        model: 'gpt-4',
        tokens: 1000,
        cost: 0.02,
        requests: 1
      });

      // Check trends
      expect(report.trends.previousPeriod.tokens).toBe(800);
      expect(report.trends.growth.tokens).toBeCloseTo(87.5); // (1500-800)/800 * 100
    });

    it('should generate monthly usage report', async () => {
      const report = await service.generateUsageReport('org-123', 'monthly', new Date('2024-01-15'));

      expect(report.period.type).toBe('monthly');
      expect(report.period.start.getDate()).toBe(1); // First day of month
      expect(report.period.end.getDate()).toBe(31); // Last day of month
    });

    it('should handle zero previous usage for trends', async () => {
      (db.aiUsage.findMany as vi.Mock)
        .mockResolvedValueOnce([
          {
            orgId: 'org-123',
            tokens: 1000,
            cost: 0.02,
            model: 'gpt-4',
            operation: 'test',
            timestamp: new Date()
          }
        ])
        .mockResolvedValueOnce([]); // No previous usage

      const report = await service.generateUsageReport('org-123', 'daily');

      expect(report.trends.previousPeriod.tokens).toBe(0);
      expect(report.trends.growth.tokens).toBe(0); // Should handle division by zero
    });
  });

  describe('getUsageAnalytics', () => {
    beforeEach(() => {
      const mockUsage = [
        {
          orgId: 'org-123',
          tokens: 1000,
          cost: 0.02,
          model: 'gpt-4',
          operation: 'document_generation',
          timestamp: new Date('2024-01-15T10:00:00Z')
        },
        {
          orgId: 'org-123',
          tokens: 500,
          cost: 0.01,
          model: 'gpt-3.5-turbo',
          operation: 'task_extraction',
          timestamp: new Date('2024-01-15T11:00:00Z')
        },
        {
          orgId: 'org-123',
          tokens: 800,
          cost: 0.016,
          model: 'gpt-4',
          operation: 'document_generation',
          timestamp: new Date('2024-01-16T10:00:00Z')
        }
      ];

      (db.aiUsage.findMany as vi.Mock).mockResolvedValue(mockUsage);
    });

    it('should return usage analytics', async () => {
      const analytics = await service.getUsageAnalytics('org-123', 30);

      // Check daily usage grouping
      expect(analytics.dailyUsage).toHaveLength(2);
      expect(analytics.dailyUsage.find(d => d.date === '2024-01-15')).toEqual({
        date: '2024-01-15',
        tokens: 1500, // 1000 + 500
        cost: 0.03, // 0.02 + 0.01
        requests: 2
      });

      // Check top models
      expect(analytics.topModels).toHaveLength(2);
      const gpt4Model = analytics.topModels.find(m => m.model === 'gpt-4');
      expect(gpt4Model).toEqual({
        model: 'gpt-4',
        tokens: 1800, // 1000 + 800
        cost: 0.036, // 0.02 + 0.016
        percentage: expect.any(Number)
      });

      // Check top operations
      expect(analytics.topOperations).toHaveLength(2);
      const docGenOp = analytics.topOperations.find(o => o.operation === 'document_generation');
      expect(docGenOp).toEqual({
        operation: 'document_generation',
        requests: 2,
        cost: 0.036,
        percentage: expect.any(Number)
      });
    });

    it('should limit results to top 10', async () => {
      // Mock data with many different models and operations
      const manyUsageRecords = Array.from({ length: 15 }, (_, i) => ({
        orgId: 'org-123',
        tokens: 100,
        cost: 0.002,
        model: `model-${i}`,
        operation: `operation-${i}`,
        timestamp: new Date()
      }));

      (db.aiUsage.findMany as vi.Mock).mockResolvedValue(manyUsageRecords);

      const analytics = await service.getUsageAnalytics('org-123', 30);

      expect(analytics.topModels.length).toBeLessThanOrEqual(10);
      expect(analytics.topOperations.length).toBeLessThanOrEqual(10);
    });
  });

  describe('recordTokenUsage', () => {
    it('should record usage and check thresholds', async () => {
      const mockThresholds = [
        {
          id: 'threshold-1',
          orgId: 'org-123',
          type: 'warning',
          amount: 0.01, // Very low threshold for testing
          period: 'monthly',
          enabled: true,
          actions: { notify: true }
        }
      ];

      (db.costThreshold.findMany as vi.Mock).mockResolvedValue(mockThresholds);

      await service.recordTokenUsage('org-123', 1000, 0.02, 'gpt-4', 'document_generation');

      // Verify usage was recorded
      expect(db.aiUsage.create).toHaveBeenCalledWith({
        data: {
          orgId: 'org-123',
          tokens: 1000,
          cost: 0.02,
          model: 'gpt-4',
          operation: 'document_generation',
          timestamp: expect.any(Date),
          metadata: {}
        }
      });

      // Verify threshold alert was created (since 0.02 > 0.01)
      expect(db.costAlert.create).toHaveBeenCalledWith({
        data: {
          orgId: 'org-123',
          thresholdId: 'threshold-1',
          type: 'warning',
          amount: 0.01,
          currentUsage: 0.02,
          percentage: 200, // 0.02/0.01 * 100
          timestamp: expect.any(Date)
        }
      });
    });
  });

  describe('isAIDisabled', () => {
    it('should return true when limit threshold exceeded', async () => {
      const mockThresholds = [
        {
          id: 'threshold-1',
          orgId: 'org-123',
          type: 'limit',
          amount: 50,
          period: 'monthly',
          enabled: true,
          actions: { disableAI: true }
        }
      ];

      (db.costThreshold.findMany as vi.Mock).mockResolvedValue(mockThresholds);

      // Set usage above threshold
      const month = new Date().toISOString().substring(0, 7);
      await redis.hmset(`usage:org-123:${month}`, {
        tokens: '50000',
        cost: '75.00',
        requests: '100'
      });

      const isDisabled = await service.isAIDisabled('org-123');

      expect(isDisabled).toBe(true);
    });

    it('should return false when no limit thresholds exceeded', async () => {
      const mockThresholds = [
        {
          id: 'threshold-1',
          orgId: 'org-123',
          type: 'warning',
          amount: 100,
          period: 'monthly',
          enabled: true,
          actions: { notify: true }
        }
      ];

      (db.costThreshold.findMany as vi.Mock).mockResolvedValue(mockThresholds);

      const isDisabled = await service.isAIDisabled('org-123');

      expect(isDisabled).toBe(false);
    });
  });
});