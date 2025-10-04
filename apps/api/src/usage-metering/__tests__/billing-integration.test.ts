import { describe, it, expect, beforeEach, vi, afterEach } from 'vitest';
import { UsageMeteringService } from '../service';
import { db } from '../../lib/db';

// Mock the database
vi.mock('../../lib/db', () => ({
  db: {
    organization: {
      findUnique: vi.fn(),
      update: vi.fn()
    },
    usageMetric: {
      upsert: vi.fn(),
      aggregate: vi.fn(),
      findMany: vi.fn()
    },
    usageThreshold: {
      upsert: vi.fn(),
      findUnique: vi.fn()
    },
    usageAlert: {
      create: vi.fn(),
      findMany: vi.fn(),
      update: vi.fn()
    }
  }
}));

describe('Billing Integration Tests', () => {
  let service: UsageMeteringService;
  const mockOrgId = 'org-billing-test';

  beforeEach(() => {
    service = new UsageMeteringService();
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.resetAllMocks();
  });

  describe('Complete Billing Workflow', () => {
    it('should handle complete monthly billing cycle', async () => {
      // Setup organization
      const mockOrganization = {
        id: mockOrgId,
        name: 'Billing Test Org',
        plan: 'pro'
      };

      vi.mocked(db.organization.findUnique).mockResolvedValue(mockOrganization as any);

      // Mock usage data for the month
      const mockUsageMetrics = [
        {
          metric: 'ai_tokens',
          value: 50000,
          date: new Date('2024-01-15'),
          metadata: { provider: 'openai' }
        },
        {
          metric: 'storage_mb',
          value: 5000,
          date: new Date('2024-01-15'),
          metadata: { fileType: 'documents' }
        },
        {
          metric: 'seats',
          value: 15,
          date: new Date('2024-01-15'),
          metadata: { activeUsers: 15 }
        }
      ];

      vi.mocked(db.usageMetric.findMany).mockResolvedValue(mockUsageMetrics as any);

      // Test billing export
      const startDate = new Date('2024-01-01');
      const endDate = new Date('2024-01-31');

      const billingData = await service.exportBillingData(mockOrgId, startDate, endDate);

      expect(billingData).toMatchObject({
        organizationId: mockOrgId,
        organizationName: 'Billing Test Org',
        plan: 'pro',
        billingPeriod: {
          start: startDate.toISOString(),
          end: endDate.toISOString()
        },
        usage: {
          ai_tokens: 50000,
          storage_mb: 5000,
          seats: 15
        },
        costs: {
          base: 29, // Pro plan base cost
          overages: expect.any(Number),
          total: expect.any(Number),
          currency: 'USD'
        },
        details: expect.arrayContaining([
          expect.objectContaining({
            date: '2024-01-15',
            metric: 'ai_tokens',
            value: 50000,
            cost: expect.any(Number)
          })
        ])
      });

      // Verify overage calculation for pro plan (100k token limit)
      expect(billingData.costs.overages).toBe(0); // Under limit
      expect(billingData.costs.total).toBe(29); // Base cost only
    });

    it('should calculate overages correctly for starter plan', async () => {
      const mockOrganization = {
        id: mockOrgId,
        name: 'Starter Org',
        plan: 'starter'
      };

      vi.mocked(db.organization.findUnique).mockResolvedValue(mockOrganization as any);

      // Mock usage that exceeds starter limits
      const mockUsageMetrics = [
        {
          metric: 'ai_tokens',
          value: 15000, // Over starter limit of 10k
          date: new Date('2024-01-15'),
          metadata: {}
        },
        {
          metric: 'storage_mb',
          value: 1500, // Over starter limit of 1k MB
          date: new Date('2024-01-15'),
          metadata: {}
        }
      ];

      vi.mocked(db.usageMetric.findMany).mockResolvedValue(mockUsageMetrics as any);

      const billingData = await service.exportBillingData(
        mockOrgId,
        new Date('2024-01-01'),
        new Date('2024-01-31')
      );

      // Verify overage calculations
      expect(billingData.costs.base).toBe(0); // Starter plan is free
      expect(billingData.costs.overages).toBeGreaterThan(0);
      
      // AI tokens overage: 5000 tokens * $0.001 = $5
      // Storage overage: 500 MB * $0.01 = $5
      // Total overage should be $10
      expect(billingData.costs.overages).toBe(10);
      expect(billingData.costs.total).toBe(10);
    });

    it('should handle enterprise unlimited features', async () => {
      const mockOrganization = {
        id: mockOrgId,
        name: 'Enterprise Org',
        plan: 'enterprise'
      };

      vi.mocked(db.organization.findUnique).mockResolvedValue(mockOrganization as any);

      // Mock high usage that would exceed other plans
      const mockUsageMetrics = [
        {
          metric: 'seats',
          value: 100, // Would exceed pro limit
          date: new Date('2024-01-15'),
          metadata: {}
        },
        {
          metric: 'projects',
          value: 50, // Would exceed pro limit
          date: new Date('2024-01-15'),
          metadata: {}
        }
      ];

      vi.mocked(db.usageMetric.findMany).mockResolvedValue(mockUsageMetrics as any);

      const billingData = await service.exportBillingData(
        mockOrgId,
        new Date('2024-01-01'),
        new Date('2024-01-31')
      );

      // Enterprise should have no overages for unlimited features
      expect(billingData.costs.base).toBe(99); // Enterprise base cost
      expect(billingData.costs.overages).toBe(0); // No overages for unlimited features
      expect(billingData.costs.total).toBe(99);
    });
  });

  describe('Usage Threshold and Alert Integration', () => {
    it('should create alerts when thresholds are exceeded', async () => {
      // Setup threshold
      const mockThreshold = {
        id: 'threshold-123',
        orgId: mockOrgId,
        metric: 'ai_tokens',
        threshold: 8000,
        period: 'monthly',
        alertPercentage: 0.8,
        enabled: true
      };

      vi.mocked(db.usageThreshold.findUnique).mockResolvedValue(mockThreshold as any);
      vi.mocked(db.usageMetric.aggregate).mockResolvedValue({
        _sum: { value: 7000 } // 87.5% of threshold
      } as any);
      vi.mocked(db.usageAlert.create).mockResolvedValue({} as any);

      // Record usage that should trigger alert
      await service.recordUsage(mockOrgId, 'ai_tokens', 1000);

      // Verify alert was created
      expect(db.usageAlert.create).toHaveBeenCalledWith({
        data: {
          orgId: mockOrgId,
          metric: 'ai_tokens',
          threshold: 8000,
          currentValue: 7000,
          severity: 'warning',
          message: expect.stringContaining('ai_tokens usage is at 7000'),
          acknowledged: false
        }
      });
    });

    it('should create critical alerts when threshold is exceeded', async () => {
      const mockThreshold = {
        id: 'threshold-123',
        orgId: mockOrgId,
        metric: 'ai_tokens',
        threshold: 8000,
        period: 'monthly',
        alertPercentage: 0.8,
        enabled: true
      };

      vi.mocked(db.usageThreshold.findUnique).mockResolvedValue(mockThreshold as any);
      vi.mocked(db.usageMetric.aggregate).mockResolvedValue({
        _sum: { value: 8500 } // Over threshold
      } as any);
      vi.mocked(db.usageAlert.create).mockResolvedValue({} as any);

      await service.recordUsage(mockOrgId, 'ai_tokens', 1000);

      expect(db.usageAlert.create).toHaveBeenCalledWith({
        data: {
          orgId: mockOrgId,
          metric: 'ai_tokens',
          threshold: 8000,
          currentValue: 8500,
          severity: 'critical',
          message: expect.stringContaining('ai_tokens usage is at 8500'),
          acknowledged: false
        }
      });
    });

    it('should handle auto-throttle when enabled', async () => {
      const mockThreshold = {
        id: 'threshold-123',
        orgId: mockOrgId,
        metric: 'ai_tokens',
        threshold: 8000,
        period: 'monthly',
        alertPercentage: 0.8,
        autoThrottle: true,
        enabled: true
      };

      vi.mocked(db.usageThreshold.findUnique).mockResolvedValue(mockThreshold as any);
      vi.mocked(db.usageMetric.aggregate).mockResolvedValue({
        _sum: { value: 8500 } // Over threshold
      } as any);

      const consoleSpy = vi.spyOn(console, 'log').mockImplementation(() => {});

      await service.recordUsage(mockOrgId, 'ai_tokens', 1000);

      // Verify throttling was triggered
      expect(consoleSpy).toHaveBeenCalledWith(
        `Throttling ai_tokens usage for organization ${mockOrgId}`
      );
    });
  });

  describe('Plan Upgrade Scenarios', () => {
    it('should handle plan upgrade mid-billing cycle', async () => {
      // Simulate organization starting with starter plan
      let mockOrganization = {
        id: mockOrgId,
        name: 'Upgrade Test Org',
        plan: 'starter'
      };

      vi.mocked(db.organization.findUnique).mockResolvedValue(mockOrganization as any);

      // Check limits before upgrade
      const withinLimitsBefore = await service.checkPlanLimits(mockOrgId, 'ai_tokens');
      
      // Mock current usage at starter limit
      vi.mocked(db.usageMetric.aggregate).mockResolvedValue({
        _sum: { value: 10000 } // At starter limit
      } as any);

      const withinLimitsAtLimit = await service.checkPlanLimits(mockOrgId, 'ai_tokens');
      expect(withinLimitsAtLimit).toBe(false);

      // Simulate plan upgrade
      mockOrganization.plan = 'pro';
      vi.mocked(db.organization.findUnique).mockResolvedValue(mockOrganization as any);

      // Check limits after upgrade
      const withinLimitsAfter = await service.checkPlanLimits(mockOrgId, 'ai_tokens');
      expect(withinLimitsAfter).toBe(true); // Now within pro limits (100k)

      // Verify feature flags updated
      const features = service.getFeatureFlags('pro');
      expect(features.ENABLE_AI_FEATURES).toBe(true);
      expect(features.ENABLE_PROCESS_FLOWS).toBe(true);
    });
  });

  describe('Multi-Organization Billing', () => {
    it('should handle billing for multiple organizations independently', async () => {
      const org1Id = 'org-1';
      const org2Id = 'org-2';

      // Setup two different organizations
      const mockOrg1 = { id: org1Id, name: 'Org 1', plan: 'starter' };
      const mockOrg2 = { id: org2Id, name: 'Org 2', plan: 'enterprise' };

      vi.mocked(db.organization.findUnique)
        .mockResolvedValueOnce(mockOrg1 as any)
        .mockResolvedValueOnce(mockOrg2 as any);

      // Mock different usage patterns
      vi.mocked(db.usageMetric.findMany)
        .mockResolvedValueOnce([
          { metric: 'ai_tokens', value: 5000, date: new Date('2024-01-15') }
        ] as any)
        .mockResolvedValueOnce([
          { metric: 'ai_tokens', value: 500000, date: new Date('2024-01-15') }
        ] as any);

      const startDate = new Date('2024-01-01');
      const endDate = new Date('2024-01-31');

      // Get billing data for both orgs
      const billing1 = await service.exportBillingData(org1Id, startDate, endDate);
      const billing2 = await service.exportBillingData(org2Id, startDate, endDate);

      // Verify independent billing
      expect(billing1.organizationId).toBe(org1Id);
      expect(billing1.plan).toBe('starter');
      expect(billing1.costs.base).toBe(0);

      expect(billing2.organizationId).toBe(org2Id);
      expect(billing2.plan).toBe('enterprise');
      expect(billing2.costs.base).toBe(99);

      // Verify usage isolation
      expect(billing1.usage.ai_tokens).toBe(5000);
      expect(billing2.usage.ai_tokens).toBe(500000);
    });
  });

  describe('Error Handling and Edge Cases', () => {
    it('should handle missing organization gracefully', async () => {
      vi.mocked(db.organization.findUnique).mockResolvedValue(null);

      await expect(
        service.exportBillingData(mockOrgId, new Date(), new Date())
      ).rejects.toThrow('Organization not found');
    });

    it('should handle database errors during usage recording', async () => {
      vi.mocked(db.usageMetric.upsert).mockRejectedValue(new Error('Database connection failed'));

      await expect(
        service.recordUsage(mockOrgId, 'ai_tokens', 100)
      ).rejects.toThrow('Database connection failed');
    });

    it('should handle zero usage gracefully', async () => {
      const mockOrganization = {
        id: mockOrgId,
        name: 'Zero Usage Org',
        plan: 'pro'
      };

      vi.mocked(db.organization.findUnique).mockResolvedValue(mockOrganization as any);
      vi.mocked(db.usageMetric.findMany).mockResolvedValue([]);

      const billingData = await service.exportBillingData(
        mockOrgId,
        new Date('2024-01-01'),
        new Date('2024-01-31')
      );

      expect(billingData.costs.base).toBe(29); // Pro plan base cost
      expect(billingData.costs.overages).toBe(0);
      expect(billingData.costs.total).toBe(29);
      expect(billingData.details).toEqual([]);
    });
  });
});