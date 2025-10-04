import { describe, it, expect, beforeEach, vi, afterEach } from 'vitest';
import request from 'supertest';
import express from 'express';
import usageMeteringRoutes from '../routes';
import { UsageMeteringService } from '../service';
import { 
  recordApiUsage, 
  checkPlanLimits, 
  checkUsageLimits, 
  recordResourceUsage 
} from '../middleware';

// Mock dependencies
vi.mock('../service');
vi.mock('../../lib/db', () => ({
  db: {
    organization: {
      findUnique: vi.fn()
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

// Mock auth middleware
const mockAuthMiddleware = (req: any, res: any, next: any) => {
  req.user = { id: 'user-123', orgId: 'org-integration-test', role: 'ADMIN' };
  req.db = {
    organization: {
      findUnique: vi.fn().mockResolvedValue({
        id: 'org-integration-test',
        name: 'Integration Test Org',
        plan: 'pro'
      })
    },
    usageAlert: {
      findMany: vi.fn().mockResolvedValue([]),
      update: vi.fn()
    }
  };
  next();
};

describe('Usage Metering Integration Tests', () => {
  let app: express.Application;
  let mockService: any;

  beforeEach(() => {
    app = express();
    app.use(express.json());
    
    // Apply auth middleware
    app.use(mockAuthMiddleware);
    
    // Apply usage metering routes
    app.use('/api/usage', usageMeteringRoutes);
    
    // Create a test API endpoint with usage tracking
    app.post('/api/documents', 
      checkPlanLimits('ENABLE_AI_FEATURES'),
      checkUsageLimits('documents'),
      recordResourceUsage('documents'),
      (req, res) => {
        res.json({ id: 'doc-123', title: 'Test Document' });
      }
    );

    // Create a test API endpoint with AI usage tracking
    app.post('/api/ai/generate',
      checkPlanLimits('ENABLE_AI_FEATURES'),
      checkUsageLimits('ai_tokens'),
      (req, res) => {
        res.json({ 
          result: 'Generated content',
          usage: {
            tokens: 150,
            provider: 'openai',
            model: 'gpt-4'
          }
        });
      }
    );

    mockService = vi.mocked(UsageMeteringService).prototype;
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.resetAllMocks();
  });

  describe('End-to-End Usage Tracking', () => {
    it('should track complete document creation workflow', async () => {
      // Mock service methods
      mockService.getFeatureFlags = vi.fn().mockReturnValue({
        ENABLE_AI_FEATURES: true
      });
      mockService.checkPlanLimits = vi.fn().mockResolvedValue(true);
      mockService.recordUsage = vi.fn().mockResolvedValue(undefined);

      // Create a document (should trigger usage recording)
      const response = await request(app)
        .post('/api/documents')
        .send({ title: 'Test Document', content: 'Document content' });

      expect(response.status).toBe(200);
      expect(response.body).toMatchObject({
        id: 'doc-123',
        title: 'Test Document'
      });

      // Verify usage was recorded
      await new Promise(resolve => setTimeout(resolve, 10)); // Wait for async recording
      
      expect(mockService.recordUsage).toHaveBeenCalledWith(
        'org-integration-test',
        'documents',
        1,
        expect.objectContaining({
          resourceId: 'doc-123',
          userId: 'user-123'
        })
      );
    });

    it('should prevent resource creation when limits exceeded', async () => {
      // Mock service to return over limits
      mockService.getFeatureFlags = vi.fn().mockReturnValue({
        ENABLE_AI_FEATURES: true
      });
      mockService.checkPlanLimits = vi.fn().mockResolvedValue(false);
      mockService.getUsageDashboard = vi.fn().mockResolvedValue({
        currentPlan: 'starter',
        usage: {
          documents: {
            current: 50,
            limit: 50
          }
        }
      });

      const response = await request(app)
        .post('/api/documents')
        .send({ title: 'Test Document' });

      expect(response.status).toBe(429);
      expect(response.body).toMatchObject({
        error: 'Usage limit exceeded',
        message: 'You have reached your documents limit for your current plan',
        upgradeRequired: true
      });

      // Verify no usage was recorded
      expect(mockService.recordUsage).not.toHaveBeenCalled();
    });

    it('should prevent access to features not in plan', async () => {
      // Mock service to return feature not available
      mockService.getFeatureFlags = vi.fn().mockReturnValue({
        ENABLE_AI_FEATURES: false
      });

      const response = await request(app)
        .post('/api/ai/generate')
        .send({ prompt: 'Generate something' });

      expect(response.status).toBe(403);
      expect(response.body).toMatchObject({
        error: 'Feature not available',
        message: 'This feature requires a higher plan. Current plan: pro',
        upgradeRequired: true
      });
    });
  });

  describe('Dashboard and Reporting Integration', () => {
    it('should provide comprehensive usage dashboard', async () => {
      const mockDashboardData = {
        organizationId: 'org-integration-test',
        currentPlan: 'pro',
        billingPeriod: {
          start: new Date('2024-01-01'),
          end: new Date('2024-01-31')
        },
        usage: {
          ai_tokens: {
            current: 25000,
            limit: 100000,
            percentage: 25,
            trend: 'up'
          },
          documents: {
            current: 150,
            limit: 500,
            percentage: 30,
            trend: 'stable'
          },
          seats: {
            current: 12,
            limit: 25,
            percentage: 48,
            trend: 'up'
          }
        },
        alerts: [
          {
            id: 'alert-1',
            metric: 'seats',
            threshold: 20,
            currentValue: 12,
            severity: 'warning',
            message: 'Approaching seat limit',
            createdAt: new Date().toISOString(),
            acknowledged: false
          }
        ],
        costs: {
          current: 29,
          projected: 32,
          currency: 'USD'
        }
      };

      mockService.getUsageDashboard = vi.fn().mockResolvedValue(mockDashboardData);

      const response = await request(app)
        .get('/api/usage/dashboard');

      expect(response.status).toBe(200);
      expect(response.body).toEqual(mockDashboardData);
    });

    it('should export dashboard data as CSV', async () => {
      const mockDashboardData = {
        usage: {
          ai_tokens: {
            current: 25000,
            limit: 100000,
            percentage: 25,
            trend: 'up'
          },
          documents: {
            current: 150,
            limit: 500,
            percentage: 30,
            trend: 'stable'
          }
        }
      };

      mockService.getUsageDashboard = vi.fn().mockResolvedValue(mockDashboardData);

      const response = await request(app)
        .get('/api/usage/dashboard/csv');

      expect(response.status).toBe(200);
      expect(response.headers['content-type']).toBe('text/csv; charset=utf-8');
      expect(response.text).toContain('Metric,Current Usage,Limit,Percentage,Trend');
      expect(response.text).toContain('ai_tokens,25000,100000,25.0%,up');
      expect(response.text).toContain('documents,150,500,30.0%,stable');
    });
  });

  describe('Threshold and Alert Management', () => {
    it('should create and manage usage thresholds', async () => {
      const mockThreshold = {
        id: 'threshold-123',
        orgId: 'org-integration-test',
        metric: 'ai_tokens',
        threshold: 80000,
        alertPercentage: 0.8,
        autoThrottle: false,
        enabled: true
      };

      mockService.setUsageThreshold = vi.fn().mockResolvedValue(mockThreshold);

      // Create threshold
      const createResponse = await request(app)
        .post('/api/usage/thresholds')
        .send({
          metric: 'ai_tokens',
          threshold: 80000,
          alertPercentage: 0.8,
          autoThrottle: false
        });

      expect(createResponse.status).toBe(200);
      expect(createResponse.body).toMatchObject({
        success: true,
        threshold: mockThreshold
      });

      expect(mockService.setUsageThreshold).toHaveBeenCalledWith(
        'org-integration-test',
        'ai_tokens',
        80000,
        0.8,
        false
      );
    });

    it('should retrieve and acknowledge alerts', async () => {
      const mockAlerts = [
        {
          id: 'alert-1',
          orgId: 'org-integration-test',
          metric: 'ai_tokens',
          threshold: 80000,
          currentValue: 75000,
          severity: 'warning',
          message: 'AI tokens usage is at 93.8% of limit',
          acknowledged: false,
          createdAt: new Date()
        }
      ];

      // Mock the database call for alerts
      const mockFindMany = vi.fn().mockResolvedValue(mockAlerts);
      const mockUpdate = vi.fn().mockResolvedValue({
        ...mockAlerts[0],
        acknowledged: true,
        acknowledgedAt: new Date(),
        acknowledgedBy: 'user-123'
      });

      app.use((req: any, res, next) => {
        req.db = {
          ...req.db,
          usageAlert: {
            findMany: mockFindMany,
            update: mockUpdate
          }
        };
        next();
      });

      // Get alerts
      const alertsResponse = await request(app)
        .get('/api/usage/alerts');

      expect(alertsResponse.status).toBe(200);
      expect(alertsResponse.body).toMatchObject({
        organizationId: 'org-integration-test',
        alerts: mockAlerts,
        count: 1
      });

      // Acknowledge alert
      const ackResponse = await request(app)
        .post('/api/usage/alerts/alert-1/acknowledge');

      expect(ackResponse.status).toBe(200);
      expect(ackResponse.body.success).toBe(true);

      expect(mockUpdate).toHaveBeenCalledWith({
        where: {
          id: 'alert-1',
          orgId: 'org-integration-test'
        },
        data: {
          acknowledged: true,
          acknowledgedAt: expect.any(Date),
          acknowledgedBy: 'user-123'
        }
      });
    });
  });

  describe('Billing Export Integration', () => {
    it('should export billing data for external systems', async () => {
      const mockBillingData = {
        organizationId: 'org-integration-test',
        organizationName: 'Integration Test Org',
        plan: 'pro',
        billingPeriod: {
          start: '2024-01-01T00:00:00.000Z',
          end: '2024-01-31T23:59:59.999Z'
        },
        usage: {
          ai_tokens: 75000,
          documents: 200,
          seats: 15,
          storage_mb: 5000
        },
        costs: {
          base: 29,
          overages: 0,
          total: 29,
          currency: 'USD'
        },
        details: [
          {
            date: '2024-01-15',
            metric: 'ai_tokens',
            value: 25000,
            cost: 0
          },
          {
            date: '2024-01-20',
            metric: 'documents',
            value: 50,
            cost: 0
          }
        ]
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

      expect(mockService.exportBillingData).toHaveBeenCalledWith(
        'org-integration-test',
        new Date('2024-01-01T00:00:00.000Z'),
        new Date('2024-01-31T23:59:59.999Z')
      );
    });

    it('should deny billing export for non-admin users', async () => {
      // Override auth middleware for this test
      app.use('/api/usage', (req: any, res, next) => {
        req.user = { id: 'user-123', orgId: 'org-integration-test', role: 'MEMBER' };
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
        error: 'Insufficient permissions',
        message: 'Only organization owners and admins can export billing data'
      });
    });
  });

  describe('Feature Flag Integration', () => {
    it('should return correct feature flags based on plan', async () => {
      const mockFeatures = {
        ENABLE_AI_FEATURES: true,
        ENABLE_PROCESS_FLOWS: true,
        ENABLE_TEMPLATES: true,
        ENABLE_API_ACCESS: true,
        ENABLE_SSO: false,
        ENABLE_SCIM: false,
        ENABLE_ADVANCED_SECURITY: false,
        ENABLE_CUSTOM_BRANDING: false
      };

      mockService.getFeatureFlags = vi.fn().mockReturnValue(mockFeatures);

      const response = await request(app)
        .get('/api/usage/features');

      expect(response.status).toBe(200);
      expect(response.body).toMatchObject({
        organizationId: 'org-integration-test',
        plan: 'pro',
        features: mockFeatures
      });
    });
  });

  describe('Error Handling Integration', () => {
    it('should handle service errors gracefully', async () => {
      mockService.getUsageDashboard = vi.fn().mockRejectedValue(new Error('Service unavailable'));

      const response = await request(app)
        .get('/api/usage/dashboard');

      expect(response.status).toBe(500);
      expect(response.body).toMatchObject({
        error: 'Failed to get dashboard data',
        message: 'Service unavailable'
      });
    });

    it('should handle invalid request data', async () => {
      const response = await request(app)
        .post('/api/usage/record')
        .send({
          metric: 'invalid_metric',
          value: -100
        });

      expect(response.status).toBe(400);
    });
  });

  describe('Performance and Scalability', () => {
    it('should handle concurrent usage recording', async () => {
      mockService.recordUsage = vi.fn().mockResolvedValue(undefined);

      // Simulate concurrent requests
      const requests = Array.from({ length: 10 }, (_, i) =>
        request(app)
          .post('/api/usage/record')
          .send({
            metric: 'api_calls',
            value: 1,
            metadata: { requestId: i }
          })
      );

      const responses = await Promise.all(requests);

      // All requests should succeed
      responses.forEach(response => {
        expect(response.status).toBe(200);
      });

      // All usage should be recorded
      expect(mockService.recordUsage).toHaveBeenCalledTimes(10);
    });
  });
});