import { describe, it, expect, beforeEach, vi, afterEach } from 'vitest';
import { UsageMeteringService } from '../service';
import { db } from '../../lib/db';

// Mock the database
vi.mock('../../lib/db', () => ({
  db: {
    usageMetric: {
      upsert: vi.fn(),
      aggregate: vi.fn(),
      findMany: vi.fn()
    },
    organization: {
      findUnique: vi.fn()
    },
    usageThreshold: {
      upsert: vi.fn(),
      findUnique: vi.fn()
    },
    usageAlert: {
      create: vi.fn(),
      findMany: vi.fn()
    }
  }
}));

describe('UsageMeteringService', () => {
  let service: UsageMeteringService;
  const mockOrgId = 'org-123';

  beforeEach(() => {
    service = new UsageMeteringService();
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.resetAllMocks();
  });

  describe('recordUsage', () => {
    it('should record usage for an organization', async () => {
      const mockUpsert = vi.mocked(db.usageMetric.upsert);
      mockUpsert.mockResolvedValue({} as any);

      await service.recordUsage(mockOrgId, 'ai_tokens', 100, { test: 'metadata' });

      expect(mockUpsert).toHaveBeenCalledWith({
        where: {
          orgId_metric_period_date: {
            orgId: mockOrgId,
            metric: 'ai_tokens',
            period: 'daily',
            date: expect.any(Date)
          }
        },
        update: {
          value: { increment: 100 },
          metadata: { test: 'metadata' },
          updatedAt: expect.any(Date)
        },
        create: {
          orgId: mockOrgId,
          metric: 'ai_tokens',
          value: 100,
          period: 'daily',
          date: expect.any(Date),
          metadata: { test: 'metadata' }
        }
      });
    });

    it('should handle errors gracefully', async () => {
      const mockUpsert = vi.mocked(db.usageMetric.upsert);
      mockUpsert.mockRejectedValue(new Error('Database error'));

      await expect(
        service.recordUsage(mockOrgId, 'ai_tokens', 100)
      ).rejects.toThrow('Database error');
    });
  });

  describe('getCurrentUsage', () => {
    it('should return current usage for a metric', async () => {
      const mockAggregate = vi.mocked(db.usageMetric.aggregate);
      mockAggregate.mockResolvedValue({
        _sum: { value: 500 }
      } as any);

      const usage = await service.getCurrentUsage(mockOrgId, 'ai_tokens', 'monthly');

      expect(usage).toBe(500);
      expect(mockAggregate).toHaveBeenCalledWith({
        where: {
          orgId: mockOrgId,
          metric: 'ai_tokens',
          date: {
            gte: expect.any(Date),
            lte: expect.any(Date)
          }
        },
        _sum: {
          value: true
        }
      });
    });

    it('should return 0 when no usage found', async () => {
      const mockAggregate = vi.mocked(db.usageMetric.aggregate);
      mockAggregate.mockResolvedValue({
        _sum: { value: null }
      } as any);

      const usage = await service.getCurrentUsage(mockOrgId, 'ai_tokens', 'monthly');

      expect(usage).toBe(0);
    });
  });

  describe('getUsageDashboard', () => {
    it('should return comprehensive dashboard data', async () => {
      const mockOrganization = {
        id: mockOrgId,
        name: 'Test Org',
        plan: 'pro'
      };

      vi.mocked(db.organization.findUnique).mockResolvedValue(mockOrganization as any);
      vi.mocked(db.usageMetric.aggregate).mockResolvedValue({
        _sum: { value: 1000 }
      } as any);
      vi.mocked(db.usageAlert.findMany).mockResolvedValue([]);

      const dashboard = await service.getUsageDashboard(mockOrgId);

      expect(dashboard).toMatchObject({
        organizationId: mockOrgId,
        currentPlan: 'pro',
        billingPeriod: {
          start: expect.any(Date),
          end: expect.any(Date)
        },
        usage: expect.any(Object),
        alerts: [],
        costs: {
          current: expect.any(Number),
          projected: expect.any(Number),
          currency: 'USD'
        }
      });
    });

    it('should throw error for non-existent organization', async () => {
      vi.mocked(db.organization.findUnique).mockResolvedValue(null);

      await expect(
        service.getUsageDashboard(mockOrgId)
      ).rejects.toThrow('Organization not found');
    });
  });

  describe('checkPlanLimits', () => {
    it('should return true when within limits', async () => {
      const mockOrganization = {
        id: mockOrgId,
        plan: 'starter'
      };

      vi.mocked(db.organization.findUnique).mockResolvedValue(mockOrganization as any);
      vi.mocked(db.usageMetric.aggregate).mockResolvedValue({
        _sum: { value: 5000 } // Under starter limit of 10000
      } as any);

      const withinLimits = await service.checkPlanLimits(mockOrgId, 'ai_tokens');

      expect(withinLimits).toBe(true);
    });

    it('should return false when over limits', async () => {
      const mockOrganization = {
        id: mockOrgId,
        plan: 'starter'
      };

      vi.mocked(db.organization.findUnique).mockResolvedValue(mockOrganization as any);
      vi.mocked(db.usageMetric.aggregate).mockResolvedValue({
        _sum: { value: 15000 } // Over starter limit of 10000
      } as any);

      const withinLimits = await service.checkPlanLimits(mockOrgId, 'ai_tokens');

      expect(withinLimits).toBe(false);
    });

    it('should return true for unlimited enterprise features', async () => {
      const mockOrganization = {
        id: mockOrgId,
        plan: 'enterprise'
      };

      vi.mocked(db.organization.findUnique).mockResolvedValue(mockOrganization as any);

      const withinLimits = await service.checkPlanLimits(mockOrgId, 'seats');

      expect(withinLimits).toBe(true);
    });
  });

  describe('getFeatureFlags', () => {
    it('should return correct flags for starter plan', () => {
      const flags = service.getFeatureFlags('starter');

      expect(flags).toMatchObject({
        ENABLE_AI_FEATURES: false,
        ENABLE_PROCESS_FLOWS: false,
        ENABLE_TEMPLATES: false,
        ENABLE_API_ACCESS: false,
        ENABLE_SSO: false,
        ENABLE_SCIM: false,
        ENABLE_ADVANCED_SECURITY: false,
        ENABLE_CUSTOM_BRANDING: false
      });
    });

    it('should return correct flags for pro plan', () => {
      const flags = service.getFeatureFlags('pro');

      expect(flags).toMatchObject({
        ENABLE_AI_FEATURES: true,
        ENABLE_PROCESS_FLOWS: true,
        ENABLE_TEMPLATES: true,
        ENABLE_API_ACCESS: true,
        ENABLE_SSO: false,
        ENABLE_SCIM: false,
        ENABLE_ADVANCED_SECURITY: false,
        ENABLE_CUSTOM_BRANDING: false
      });
    });

    it('should return correct flags for enterprise plan', () => {
      const flags = service.getFeatureFlags('enterprise');

      expect(flags).toMatchObject({
        ENABLE_AI_FEATURES: true,
        ENABLE_PROCESS_FLOWS: true,
        ENABLE_TEMPLATES: true,
        ENABLE_API_ACCESS: true,
        ENABLE_SSO: true,
        ENABLE_SCIM: true,
        ENABLE_ADVANCED_SECURITY: true,
        ENABLE_CUSTOM_BRANDING: true
      });
    });
  });

  describe('setUsageThreshold', () => {
    it('should create or update usage threshold', async () => {
      const mockThreshold = {
        id: 'threshold-123',
        orgId: mockOrgId,
        metric: 'ai_tokens',
        threshold: 8000,
        alertPercentage: 0.8,
        autoThrottle: false
      };

      vi.mocked(db.usageThreshold.upsert).mockResolvedValue(mockThreshold as any);

      const result = await service.setUsageThreshold(mockOrgId, 'ai_tokens', 8000, 0.8, false);

      expect(result).toEqual(mockThreshold);
      expect(db.usageThreshold.upsert).toHaveBeenCalledWith({
        where: {
          orgId_metric: {
            orgId: mockOrgId,
            metric: 'ai_tokens'
          }
        },
        update: {
          threshold: 8000,
          alertPercentage: 0.8,
          autoThrottle: false,
          updatedAt: expect.any(Date)
        },
        create: {
          orgId: mockOrgId,
          metric: 'ai_tokens',
          threshold: 8000,
          period: 'monthly',
          alertPercentage: 0.8,
          autoThrottle: false,
          enabled: true
        }
      });
    });
  });

  describe('exportBillingData', () => {
    it('should export billing data for a period', async () => {
      const mockOrganization = {
        id: mockOrgId,
        name: 'Test Org',
        plan: 'pro'
      };

      const mockUsageMetrics = [
        {
          metric: 'ai_tokens',
          value: 1000,
          date: new Date('2024-01-01')
        },
        {
          metric: 'storage_mb',
          value: 500,
          date: new Date('2024-01-02')
        }
      ];

      vi.mocked(db.organization.findUnique).mockResolvedValue(mockOrganization as any);
      vi.mocked(db.usageMetric.findMany).mockResolvedValue(mockUsageMetrics as any);

      const startDate = new Date('2024-01-01');
      const endDate = new Date('2024-01-31');

      const billingData = await service.exportBillingData(mockOrgId, startDate, endDate);

      expect(billingData).toMatchObject({
        organizationId: mockOrgId,
        organizationName: 'Test Org',
        plan: 'pro',
        billingPeriod: {
          start: startDate.toISOString(),
          end: endDate.toISOString()
        },
        usage: expect.any(Object),
        costs: {
          base: expect.any(Number),
          overages: expect.any(Number),
          total: expect.any(Number),
          currency: 'USD'
        },
        details: expect.any(Array)
      });
    });
  });
});