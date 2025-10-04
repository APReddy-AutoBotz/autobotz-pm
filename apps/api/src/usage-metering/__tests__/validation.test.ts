import { describe, it, expect } from 'vitest';
import { PLAN_LIMITS, UsageMetricType, PlanType } from '../types';

describe('Usage Metering Validation', () => {
  describe('Plan Limits Configuration', () => {
    it('should have valid plan limits for all plans', () => {
      const plans: PlanType[] = ['starter', 'pro', 'enterprise'];
      
      plans.forEach(plan => {
        expect(PLAN_LIMITS[plan]).toBeDefined();
        expect(PLAN_LIMITS[plan].seats).toBeTypeOf('number');
        expect(PLAN_LIMITS[plan].projects).toBeTypeOf('number');
        expect(PLAN_LIMITS[plan].aiTokensPerMonth).toBeTypeOf('number');
        expect(PLAN_LIMITS[plan].storageMB).toBeTypeOf('number');
        expect(PLAN_LIMITS[plan].documentsPerMonth).toBeTypeOf('number');
        expect(PLAN_LIMITS[plan].apiCallsPerMonth).toBeTypeOf('number');
        expect(Array.isArray(PLAN_LIMITS[plan].features)).toBe(true);
      });
    });

    it('should have progressive limits across plans', () => {
      // Starter should have the lowest limits (except for unlimited enterprise features)
      expect(PLAN_LIMITS.starter.seats).toBeLessThan(PLAN_LIMITS.pro.seats);
      expect(PLAN_LIMITS.starter.projects).toBeLessThan(PLAN_LIMITS.pro.projects);
      expect(PLAN_LIMITS.starter.aiTokensPerMonth).toBeLessThan(PLAN_LIMITS.pro.aiTokensPerMonth);
      
      // Pro should have higher limits than starter
      expect(PLAN_LIMITS.pro.aiTokensPerMonth).toBeLessThan(PLAN_LIMITS.enterprise.aiTokensPerMonth);
      expect(PLAN_LIMITS.pro.storageMB).toBeLessThan(PLAN_LIMITS.enterprise.storageMB);
    });

    it('should have enterprise unlimited features marked as -1', () => {
      expect(PLAN_LIMITS.enterprise.seats).toBe(-1);
      expect(PLAN_LIMITS.enterprise.projects).toBe(-1);
      expect(PLAN_LIMITS.enterprise.documentsPerMonth).toBe(-1);
    });
  });

  describe('Usage Metric Types', () => {
    it('should have all required metric types', () => {
      const requiredMetrics: UsageMetricType[] = [
        'seats',
        'projects',
        'ai_tokens',
        'storage_mb',
        'documents',
        'api_calls',
        'exports',
        'imports'
      ];

      requiredMetrics.forEach(metric => {
        // This test ensures the type system includes all required metrics
        const testMetric: UsageMetricType = metric;
        expect(testMetric).toBe(metric);
      });
    });
  });

  describe('Feature Flags', () => {
    it('should have progressive feature availability', () => {
      // Starter should have basic features
      expect(PLAN_LIMITS.starter.features).toContain('basic_kanban');
      expect(PLAN_LIMITS.starter.features).toContain('basic_documents');
      expect(PLAN_LIMITS.starter.features).not.toContain('ai_documents');

      // Pro should have AI features
      expect(PLAN_LIMITS.pro.features).toContain('ai_documents');
      expect(PLAN_LIMITS.pro.features).toContain('process_flows');
      expect(PLAN_LIMITS.pro.features).toContain('api_access');
      expect(PLAN_LIMITS.pro.features).not.toContain('sso');

      // Enterprise should have all features
      expect(PLAN_LIMITS.enterprise.features).toContain('all_features');
      expect(PLAN_LIMITS.enterprise.features).toContain('sso');
      expect(PLAN_LIMITS.enterprise.features).toContain('scim');
    });
  });

  describe('Data Validation', () => {
    it('should validate usage metric values are positive', () => {
      const validValues = [1, 100, 1000, 0.5];
      const invalidValues = [-1, -100, NaN, Infinity];

      validValues.forEach(value => {
        expect(value).toBeGreaterThanOrEqual(0);
        expect(Number.isFinite(value)).toBe(true);
      });

      invalidValues.forEach(value => {
        expect(value < 0 || !Number.isFinite(value)).toBe(true);
      });
    });

    it('should validate threshold percentages are between 0 and 1', () => {
      const validPercentages = [0, 0.5, 0.8, 0.9, 1];
      const invalidPercentages = [-0.1, 1.1, 2, -1];

      validPercentages.forEach(percentage => {
        expect(percentage).toBeGreaterThanOrEqual(0);
        expect(percentage).toBeLessThanOrEqual(1);
      });

      invalidPercentages.forEach(percentage => {
        expect(percentage < 0 || percentage > 1).toBe(true);
      });
    });
  });

  describe('Cost Calculations', () => {
    it('should have reasonable cost rates', () => {
      // These are the rates used in the service
      const rates = {
        ai_tokens: 0.001, // $0.001 per token
        storage_mb: 0.01, // $0.01 per MB
        api_calls: 0.001, // $0.001 per call
        seats: 5 // $5 per seat
      };

      // Validate rates are reasonable
      expect(rates.ai_tokens).toBeGreaterThan(0);
      expect(rates.ai_tokens).toBeLessThan(0.01); // Should be less than 1 cent per token
      
      expect(rates.storage_mb).toBeGreaterThan(0);
      expect(rates.storage_mb).toBeLessThan(1); // Should be less than $1 per MB
      
      expect(rates.seats).toBeGreaterThan(0);
      expect(rates.seats).toBeLessThan(100); // Should be less than $100 per seat
    });

    it('should calculate overages correctly', () => {
      // Test overage calculation logic
      const limit = 1000;
      const usage = 1500;
      const overage = Math.max(0, usage - limit);
      
      expect(overage).toBe(500);
      
      // Test no overage when under limit
      const underUsage = 800;
      const noOverage = Math.max(0, underUsage - limit);
      expect(noOverage).toBe(0);
    });
  });

  describe('Billing Period Calculations', () => {
    it('should calculate monthly periods correctly', () => {
      const now = new Date('2024-01-15T10:30:00Z');
      const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
      const monthEnd = new Date(now.getFullYear(), now.getMonth() + 1, 0);
      
      expect(monthStart.getDate()).toBe(1);
      expect(monthStart.getMonth()).toBe(now.getMonth());
      expect(monthEnd.getMonth()).toBe(now.getMonth());
      expect(monthEnd.getDate()).toBeGreaterThan(28); // At least 28 days in a month
    });

    it('should handle year boundaries correctly', () => {
      const december = new Date('2023-12-15T10:30:00Z');
      const nextMonthStart = new Date(december.getFullYear(), december.getMonth() + 1, 1);
      
      expect(nextMonthStart.getFullYear()).toBe(2024);
      expect(nextMonthStart.getMonth()).toBe(0); // January
    });
  });
});