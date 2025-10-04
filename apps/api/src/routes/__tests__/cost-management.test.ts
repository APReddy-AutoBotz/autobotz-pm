import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import request from 'supertest';
import express from 'express';
import Redis from 'ioredis-mock';
import { createCostManagementRoutes } from '../cost-management';
import { CostManagementService } from '../../services/cost-management';

// Mock the auth middleware
vi.mock('../../auth/middleware', () => ({
  authMiddleware: (req: any, res: any, next: any) => {
    req.user = { id: 'user-123', orgId: 'org-123' };
    next();
  }
}));

// Mock the validation middleware
vi.mock('../../middleware/validation', () => ({
  validateRequest: (schema: any) => (req: any, res: any, next: any) => next()
}));

// Mock the cost management service
vi.mock('../../services/cost-management');

describe('Cost Management Routes', () => {
  let app: express.Application;
  let redis: Redis;
  let mockService: any;

  beforeEach(() => {
    redis = new Redis();
    app = express();
    app.use(express.json());
    app.use('/api/cost', createCostManagementRoutes(redis));

    // Create mock service instance
    mockService = {
      generateUsageReport: vi.fn(),
      getUsageAnalytics: vi.fn(),
      getThresholds: vi.fn(),
      createThreshold: vi.fn(),
      checkThresholds: vi.fn()
    };

    // Mock the constructor to return our mock
    (CostManagementService as any).mockImplementation(() => mockService);
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  describe('GET /usage/current', () => {
    it('should return current usage data', async () => {
      // Mock Redis data
      const today = new Date().toISOString().split('T')[0];
      const month = today.substring(0, 7);
      
      await redis.hmset(`usage:org-123:${today}`, {
        tokens: '1000',
        cost: '0.02',
        requests: '5'
      });
      
      await redis.hmset(`usage:org-123:${month}`, {
        tokens: '15000',
        cost: '0.30',
        requests: '50'
      });

      const response = await request(app)
        .get('/api/cost/usage/current')
        .expect(200);

      expect(response.body).toEqual({
        daily: {
          tokens: 1000,
          cost: 0.02,
          requests: 5
        },
        monthly: {
          tokens: 15000,
          cost: 0.30,
          requests: 50
        }
      });
    });

    it('should handle Redis errors gracefully', async () => {
      // Mock Redis to throw error
      vi.spyOn(redis, 'hmget').mockRejectedValue(new Error('Redis error'));

      const response = await request(app)
        .get('/api/cost/usage/current')
        .expect(500);

      expect(response.body.error.code).toBe('USAGE_FETCH_ERROR');
    });
  });

  describe('GET /usage/report', () => {
    it('should return usage report', async () => {
      const mockReport = {
        orgId: 'org-123',
        period: {
          start: new Date('2024-01-01'),
          end: new Date('2024-01-31'),
          type: 'monthly'
        },
        usage: {
          totalTokens: 10000,
          totalCost: 0.20,
          totalRequests: 25,
          breakdown: [
            {
              model: 'gpt-4',
              tokens: 6000,
              cost: 0.12,
              requests: 15
            },
            {
              model: 'gpt-3.5-turbo',
              tokens: 4000,
              cost: 0.08,
              requests: 10
            }
          ]
        },
        trends: {
          previousPeriod: {
            tokens: 8000,
            cost: 0.16,
            requests: 20
          },
          growth: {
            tokens: 25,
            cost: 25,
            requests: 25
          }
        }
      };

      mockService.generateUsageReport.mockResolvedValue(mockReport);

      const response = await request(app)
        .get('/api/cost/usage/report?period=monthly')
        .expect(200);

      expect(response.body).toEqual(mockReport);
      expect(mockService.generateUsageReport).toHaveBeenCalledWith('org-123', 'monthly', undefined);
    });

    it('should handle specific date parameter', async () => {
      const mockReport = { orgId: 'org-123' };
      mockService.generateUsageReport.mockResolvedValue(mockReport);

      await request(app)
        .get('/api/cost/usage/report?period=daily&date=2024-01-15')
        .expect(200);

      expect(mockService.generateUsageReport).toHaveBeenCalledWith(
        'org-123', 
        'daily', 
        expect.any(Date)
      );
    });

    it('should handle service errors', async () => {
      mockService.generateUsageReport.mockRejectedValue(new Error('Service error'));

      const response = await request(app)
        .get('/api/cost/usage/report')
        .expect(500);

      expect(response.body.error.code).toBe('REPORT_GENERATION_ERROR');
    });
  });

  describe('GET /usage/analytics', () => {
    it('should return usage analytics', async () => {
      const mockAnalytics = {
        dailyUsage: [
          {
            date: '2024-01-15',
            tokens: 1000,
            cost: 0.02,
            requests: 5
          }
        ],
        topModels: [
          {
            model: 'gpt-4',
            tokens: 5000,
            cost: 0.10,
            percentage: 60
          }
        ],
        topOperations: [
          {
            operation: 'document_generation',
            requests: 20,
            cost: 0.15,
            percentage: 80
          }
        ]
      };

      mockService.getUsageAnalytics.mockResolvedValue(mockAnalytics);

      const response = await request(app)
        .get('/api/cost/usage/analytics?days=30')
        .expect(200);

      expect(response.body).toEqual(mockAnalytics);
      expect(mockService.getUsageAnalytics).toHaveBeenCalledWith('org-123', 30);
    });

    it('should use default days parameter', async () => {
      mockService.getUsageAnalytics.mockResolvedValue({});

      await request(app)
        .get('/api/cost/usage/analytics')
        .expect(200);

      expect(mockService.getUsageAnalytics).toHaveBeenCalledWith('org-123', 30);
    });
  });

  describe('GET /thresholds', () => {
    it('should return cost thresholds', async () => {
      const mockThresholds = [
        {
          id: 'threshold-1',
          orgId: 'org-123',
          type: 'warning',
          amount: 50,
          period: 'monthly',
          enabled: true,
          actions: { notify: true }
        }
      ];

      mockService.getThresholds.mockResolvedValue(mockThresholds);

      const response = await request(app)
        .get('/api/cost/thresholds')
        .expect(200);

      expect(response.body).toEqual(mockThresholds);
      expect(mockService.getThresholds).toHaveBeenCalledWith('org-123');
    });
  });

  describe('POST /thresholds', () => {
    it('should create a cost threshold', async () => {
      const thresholdData = {
        type: 'warning',
        amount: 100,
        period: 'monthly',
        enabled: true,
        actions: { notify: true }
      };

      const mockCreatedThreshold = {
        id: 'threshold-123',
        orgId: 'org-123',
        ...thresholdData
      };

      mockService.createThreshold.mockResolvedValue(mockCreatedThreshold);

      const response = await request(app)
        .post('/api/cost/thresholds')
        .send(thresholdData)
        .expect(201);

      expect(response.body).toEqual(mockCreatedThreshold);
      expect(mockService.createThreshold).toHaveBeenCalledWith({
        ...thresholdData,
        orgId: 'org-123'
      });
    });

    it('should handle creation errors', async () => {
      mockService.createThreshold.mockRejectedValue(new Error('Creation failed'));

      const response = await request(app)
        .post('/api/cost/thresholds')
        .send({
          type: 'warning',
          amount: 100,
          period: 'monthly',
          enabled: true,
          actions: { notify: true }
        })
        .expect(500);

      expect(response.body.error.code).toBe('THRESHOLD_CREATION_ERROR');
    });
  });

  describe('GET /thresholds/status', () => {
    it('should return threshold status', async () => {
      const mockStatus = {
        violations: [
          {
            threshold: {
              id: 'threshold-1',
              type: 'warning',
              amount: 50
            },
            currentUsage: 75,
            percentage: 150
          }
        ],
        shouldDisableAI: false
      };

      mockService.checkThresholds.mockResolvedValue(mockStatus);

      const response = await request(app)
        .get('/api/cost/thresholds/status')
        .expect(200);

      expect(response.body).toEqual({
        violations: [
          {
            threshold: mockStatus.violations[0].threshold,
            currentUsage: 75,
            percentage: 150,
            exceeded: true
          }
        ],
        aiDisabled: false
      });
    });

    it('should indicate when AI should be disabled', async () => {
      const mockStatus = {
        violations: [],
        shouldDisableAI: true
      };

      mockService.checkThresholds.mockResolvedValue(mockStatus);

      const response = await request(app)
        .get('/api/cost/thresholds/status')
        .expect(200);

      expect(response.body.aiDisabled).toBe(true);
    });
  });

  describe('GET /usage/export', () => {
    it('should export usage data as CSV', async () => {
      const mockReport = {
        period: {
          start: new Date('2024-01-01'),
          end: new Date('2024-01-31')
        },
        usage: {
          totalTokens: 10000,
          totalCost: 0.20,
          totalRequests: 25
        }
      };

      mockService.generateUsageReport.mockResolvedValue(mockReport);

      const response = await request(app)
        .get('/api/cost/usage/export?period=monthly')
        .expect(200);

      expect(response.headers['content-type']).toBe('text/csv; charset=utf-8');
      expect(response.headers['content-disposition']).toMatch(/attachment; filename="usage-org-123-\d+\.csv"/);
      expect(response.text).toContain('Period Start,Period End,Total Tokens,Total Cost,Total Requests');
    });

    it('should export analytics data as CSV', async () => {
      const mockAnalytics = {
        dailyUsage: [
          {
            date: '2024-01-15',
            tokens: 1000,
            cost: 0.02,
            requests: 5
          },
          {
            date: '2024-01-16',
            tokens: 1500,
            cost: 0.03,
            requests: 7
          }
        ]
      };

      mockService.getUsageAnalytics.mockResolvedValue(mockAnalytics);

      const response = await request(app)
        .get('/api/cost/usage/export?period=analytics&days=30')
        .expect(200);

      expect(response.text).toContain('Date,Tokens,Cost,Requests');
      expect(response.text).toContain('2024-01-15,1000,0.0200,5');
      expect(response.text).toContain('2024-01-16,1500,0.0300,7');
    });

    it('should handle export errors', async () => {
      mockService.generateUsageReport.mockRejectedValue(new Error('Export failed'));

      const response = await request(app)
        .get('/api/cost/usage/export')
        .expect(500);

      expect(response.body.error.code).toBe('EXPORT_ERROR');
    });
  });

  describe('Error handling', () => {
    it('should handle missing user context', async () => {
      // Create app without auth middleware
      const noAuthApp = express();
      noAuthApp.use(express.json());
      noAuthApp.use('/api/cost', createCostManagementRoutes(redis));

      const response = await request(noAuthApp)
        .get('/api/cost/usage/current')
        .expect(500);

      // Should fail because req.user is undefined
      expect(response.body.error).toBeDefined();
    });

    it('should handle Redis connection errors', async () => {
      // Mock Redis to be unavailable
      const brokenRedis = {
        hmget: vi.fn().mockRejectedValue(new Error('Connection failed')),
        hmset: vi.fn().mockRejectedValue(new Error('Connection failed')),
        pipeline: vi.fn().mockReturnValue({
          hincrby: vi.fn().mockReturnThis(),
          hincrbyfloat: vi.fn().mockReturnThis(),
          expire: vi.fn().mockReturnThis(),
          exec: vi.fn().mockRejectedValue(new Error('Connection failed'))
        })
      };

      const brokenApp = express();
      brokenApp.use(express.json());
      brokenApp.use('/api/cost', createCostManagementRoutes(brokenRedis as any));

      // Mock auth middleware for broken app
      brokenApp.use((req: any, res, next) => {
        req.user = { id: 'user-123', orgId: 'org-123' };
        next();
      });

      const response = await request(brokenApp)
        .get('/api/cost/usage/current')
        .expect(500);

      expect(response.body.error.code).toBe('USAGE_FETCH_ERROR');
    });
  });
});