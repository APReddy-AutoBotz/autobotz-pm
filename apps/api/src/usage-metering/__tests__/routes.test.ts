import { describe, it, expect, beforeEach, vi, afterEach } from 'vitest';
import request from 'supertest';
import express from 'express';
import usageMeteringRoutes from '../routes';
import { UsageMeteringService } from '../service';

// Mock the service
vi.mock('../service');
vi.mock('../middleware', () => ({
  authMiddleware: (req: any, res: any, next: any) => {
    req.user = { id: 'user-123', orgId: 'org-123', role: 'ADMIN' };
    req.db = {
      organization: {
        findUnique: vi.fn()
      },
      usageAlert: {
        findMany: vi.fn(),
        update: vi.fn()
      }
    };
    next();
  }
}));
vi.mock('../../middleware/validation', () => ({
  validateRequest: () => (req: any, res: any, next: any) => next()
}));

describe('Usage Metering Routes', () => {
  let app: express.Application;
  let mockService: any;

  beforeEach(() => {
    app = express();
    app.use(express.json());
    app.use('/api/usage', usageMeteringRoutes);

    mockService = vi.mocked(UsageMeteringService).prototype;
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.resetAllMocks();
  });

  describe('POST /api/usage/record', () => {
    it('should record usage successfully', async () => {
      mockService.recordUsage = vi.fn().mockResolvedValue(undefined);

      const response = await request(app)
        .post('/api/usage/record')
        .send({
          metric: 'ai_tokens',
          value: 100,
          metadata: { test: 'data' }
        });

      expect(response.status).toBe(200);
      expect(response.body).toMatchObject({
        success: true,
        message: 'Usage recorded successfully'
      });
      expect(mockService.recordUsage).toHaveBeenCalledWith(
        'org-123',
        'ai_tokens',
        100,
        { test: 'data' }
      );
    });

    it('should handle service errors', async () => {
      mockService.recordUsage = vi.fn().mockRejectedValue(new Error('Service error'));

      const response = await request(app)
        .post('/api/usage/record')
        .send({
          metric: 'ai_tokens',
          value: 100
        });

      expect(response.status).toBe(500);
      expect(response.body).toMatchObject({
        error: 'Failed to record usage',
        message: 'Service error'
      });
    });
  });

  describe('GET /api/usage/current', () => {
    it('should return current usage', async () => {
      mockService.getCurrentUsage = vi.fn().mockResolvedValue(1500);

      const response = await request(app)
        .get('/api/usage/current')
        .query({
          metric: 'ai_tokens',
          period: 'monthly'
        });

      expect(response.status).toBe(200);
      expect(response.body).toMatchObject({
        organizationId: 'org-123',
        metric: 'ai_tokens',
        period: 'monthly',
        usage: 1500,
        timestamp: expect.any(String)
      });
    });
  });

  describe('GET /api/usage/dashboard', () => {
    it('should return dashboard data', async () => {
      const mockDashboardData = {
        organizationId: 'org-123',
        currentPlan: 'pro',
        billingPeriod: {
          start: new Date('2024-01-01'),
          end: new Date('2024-01-31')
        },
        usage: {
          ai_tokens: {
            current: 5000,
            limit: 100000,
            percentage: 5,
            trend: 'up'
          }
        },
        alerts: [],
        costs: {
          current: 29,
          projected: 35,
          currency: 'USD'
        }
      };

      mockService.getUsageDashboard = vi.fn().mockResolvedValue(mockDashboardData);

      const response = await request(app)
        .get('/api/usage/dashboard');

      expect(response.status).toBe(200);
      expect(response.body).toEqual(mockDashboardData);
    });
  });

  describe('GET /api/usage/dashboard/csv', () => {
    it('should export dashboard data as CSV', async () => {
      const mockDashboardData = {
        organizationId: 'org-123',
        currentPlan: 'pro',
        usage: {
          ai_tokens: {
            current: 5000,
            limit: 100000,
            percentage: 5,
            trend: 'up'
          },
          seats: {
            current: 10,
            limit: 25,
            percentage: 40,
            trend: 'stable'
          }
        }
      };

      mockService.getUsageDashboard = vi.fn().mockResolvedValue(mockDashboardData);

      const response = await request(app)
        .get('/api/usage/dashboard/csv');

      expect(response.status).toBe(200);
      expect(response.headers['content-type']).toBe('text/csv; charset=utf-8');
      expect(response.headers['content-disposition']).toMatch(/attachment; filename="usage-dashboard-org-123-/);
      expect(response.text).toContain('Metric,Current Usage,Limit,Percentage,Trend');
      expect(response.text).toContain('ai_tokens,5000,100000,5.0%,up');
      expect(response.text).toContain('seats,10,25,40.0%,stable');
    });
  });

  describe('POST /api/usage/thresholds', () => {
    it('should set usage threshold', async () => {
      const mockThreshold = {
        id: 'threshold-123',
        orgId: 'org-123',
        metric: 'ai_tokens',
        threshold: 8000,
        alertPercentage: 0.8,
        autoThrottle: false
      };

      mockService.setUsageThreshold = vi.fn().mockResolvedValue(mockThreshold);

      const response = await request(app)
        .post('/api/usage/thresholds')
        .send({
          metric: 'ai_tokens',
          threshold: 8000,
          alertPercentage: 0.8,
          autoThrottle: false
        });

      expect(response.status).toBe(200);
      expect(response.body).toMatchObject({
        success: true,
        threshold: mockThreshold
      });
    });
  });

  describe('GET /api/usage/limits/check/:metric', () => {
    it('should check plan limits', async () => {
      mockService.checkPlanLimits = vi.fn().mockResolvedValue(true);

      const response = await request(app)
        .get('/api/usage/limits/check/ai_tokens');

      expect(response.status).toBe(200);
      expect(response.body).toMatchObject({
        organizationId: 'org-123',
        metric: 'ai_tokens',
        withinLimits: true,
        timestamp: expect.any(String)
      });
    });
  });

  describe('GET /api/usage/features', () => {
    it('should return feature flags', async () => {
      const mockOrganization = {
        id: 'org-123',
        plan: 'pro'
      };

      const mockFeatures = {
        ENABLE_AI_FEATURES: true,
        ENABLE_PROCESS_FLOWS: true,
        ENABLE_TEMPLATES: true,
        ENABLE_API_ACCESS: true,
        ENABLE_SSO: false
      };

      // Mock the database call
      const mockFindUnique = vi.fn().mockResolvedValue(mockOrganization);
      app.use((req: any, res, next) => {
        req.db = { organization: { findUnique: mockFindUnique } };
        next();
      });

      mockService.getFeatureFlags = vi.fn().mockReturnValue(mockFeatures);

      const response = await request(app)
        .get('/api/usage/features');

      expect(response.status).toBe(200);
      expect(response.body).toMatchObject({
        organizationId: 'org-123',
        plan: 'pro',
        features: mockFeatures
      });
    });

    it('should handle organization not found', async () => {
      const mockFindUnique = vi.fn().mockResolvedValue(null);
      app.use((req: any, res, next) => {
        req.db = { organization: { findUnique: mockFindUnique } };
        next();
      });

      const response = await request(app)
        .get('/api/usage/features');

      expect(response.status).toBe(404);
      expect(response.body).toMatchObject({
        error: 'Organization not found'
      });
    });
  });

  describe('GET /api/usage/billing/export', () => {
    it('should export billing data for admins', async () => {
      const mockBillingData = {
        organizationId: 'org-123',
        organizationName: 'Test Org',
        plan: 'pro',
        billingPeriod: {
          start: '2024-01-01T00:00:00.000Z',
          end: '2024-01-31T23:59:59.999Z'
        },
        usage: {
          ai_tokens: 5000,
          seats: 10
        },
        costs: {
          base: 29,
          overages: 5,
          total: 34,
          currency: 'USD'
        },
        details: []
      };

      mockService.exportBillingData = vi.fn().mockResolvedValue(mockBillingData);

      const response = await request(app)
        .get('/api/usage/billing/export')
        .query({
          startDate: '2024-01-01T00:00:00.000Z',
          endDate: '2024-01-31T23:59:59.999Z'
        });

      expect(response.status).toBe(200);
      expect(response.body).toEqual(mockBillingData);
    });

    it('should deny access for non-admin users', async () => {
      // Override the auth middleware for this test
      app.use('/api/usage', (req: any, res, next) => {
        req.user = { id: 'user-123', orgId: 'org-123', role: 'MEMBER' };
        next();
      }, usageMeteringRoutes);

      const response = await request(app)
        .get('/api/usage/billing/export')
        .query({
          startDate: '2024-01-01T00:00:00.000Z',
          endDate: '2024-01-31T23:59:59.999Z'
        });

      expect(response.status).toBe(403);
      expect(response.body).toMatchObject({
        error: 'Insufficient permissions'
      });
    });
  });

  describe('GET /api/usage/alerts', () => {
    it('should return active alerts', async () => {
      const mockAlerts = [
        {
          id: 'alert-1',
          orgId: 'org-123',
          metric: 'ai_tokens',
          threshold: 8000,
          currentValue: 7500,
          severity: 'warning',
          message: 'AI tokens usage is at 93.8% of limit',
          acknowledged: false,
          createdAt: new Date()
        }
      ];

      const mockFindMany = vi.fn().mockResolvedValue(mockAlerts);
      app.use((req: any, res, next) => {
        req.db = { usageAlert: { findMany: mockFindMany } };
        next();
      });

      const response = await request(app)
        .get('/api/usage/alerts');

      expect(response.status).toBe(200);
      expect(response.body).toMatchObject({
        organizationId: 'org-123',
        alerts: mockAlerts,
        count: 1
      });
    });
  });

  describe('POST /api/usage/alerts/:alertId/acknowledge', () => {
    it('should acknowledge an alert', async () => {
      const mockAlert = {
        id: 'alert-1',
        acknowledged: true,
        acknowledgedAt: new Date(),
        acknowledgedBy: 'user-123'
      };

      const mockUpdate = vi.fn().mockResolvedValue(mockAlert);
      app.use((req: any, res, next) => {
        req.db = { usageAlert: { update: mockUpdate } };
        next();
      });

      const response = await request(app)
        .post('/api/usage/alerts/alert-1/acknowledge');

      expect(response.status).toBe(200);
      expect(response.body).toMatchObject({
        success: true,
        alert: mockAlert
      });

      expect(mockUpdate).toHaveBeenCalledWith({
        where: {
          id: 'alert-1',
          orgId: 'org-123'
        },
        data: {
          acknowledged: true,
          acknowledgedAt: expect.any(Date),
          acknowledgedBy: 'user-123'
        }
      });
    });
  });
});