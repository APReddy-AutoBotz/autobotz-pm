import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import request from 'supertest';
import express from 'express';
import Redis from 'ioredis-mock';
import { RateLimiter, TokenUsageTracker, createAIRateLimiter } from '../middleware/rate-limiter';
import { CostManagementService } from '../services/cost-management';
import { createCostManagementRoutes } from '../routes/cost-management';

// Mock the database
const mockDb = {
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
};

vi.mock('../lib/db', () => ({
  db: mockDb
}));

// Mock auth middleware
vi.mock('../auth/middleware', () => ({
  authMiddleware: (req: any, res: any, next: any) => {
    req.user = { id: 'user-123', orgId: 'org-123' };
    next();
  }
}));

// Mock validation middleware
vi.mock('../middleware/validation', () => ({
  validateRequest: (schema: any) => (req: any, res: any, next: any) => next()
}));

describe('Cost Management Integration Tests', () => {
  let redis: Redis;
  let app: express.Application;
  let rateLimiter: RateLimiter;
  let tokenTracker: TokenUsageTracker;
  let costService: CostManagementService;

  beforeEach(() => {
    redis = new Redis();
    
    // Create services
    rateLimiter = createAIRateLimiter(redis);
    tokenTracker = new TokenUsageTracker(redis);
    costService = new CostManagementService(redis);

    // Create Express app
    app = express();
    app.use(express.json());
    app.use('/api/cost', createCostManagementRoutes(redis));

    // Clear all mocks
    vi.clearAllMocks();
  });

  afterEach(async () => {
    await redis.flushall();
    vi.clearAllMocks();
  });

  describe('Rate Limiting Integration', () => {
    it('should enforce rate limits on AI endpoints', async () => {
      const middleware = rateLimiter.middleware();
      const req = {
        ip: '127.0.0.1',
        user: { orgId: 'org-123', id: 'user-123' },
        headers: {}
      } as any;
      const res = {
        set: vi.fn(),
        status: vi.fn().mockReturnThis(),
        json: vi.fn()
      } as any;
      const next = vi.fn();

      // Make 20 requests (the limit)
      for (let i = 0; i < 20; i++) {
        await middleware(req, res, next);
      }

      // 21st request should be blocked
      vi.clearAllMocks();
      await middleware(req, res, next);

      expect(res.status).toHaveBeenCalledWith(429);
      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({
          error: expect.objectContaining({
            code: 'RATE_LIMIT_EXCEEDED'
          })
        })
      );
      expect(next).not.toHaveBeenCalled();
    });

    it('should track different organizations separately', async () => {
      const middleware = rateLimiter.middleware();
      
      const req1 = {
        ip: '127.0.0.1',
        user: { orgId: 'org-123', id: 'user-123' },
        headers: {}
      } as any;
      
      const req2 = {
        ip: '127.0.0.1',
        user: { orgId: 'org-456', id: 'user-456' },
        headers: {}
      } as any;

      const res = {
        set: vi.fn(),
        status: vi.fn().mockReturnThis(),
        json: vi.fn()
      } as any;
      const next = vi.fn();

      // Make 10 requests for each org
      for (let i = 0; i < 10; i++) {
        await middleware(req1, res, next);
        await middleware(req2, res, next);
      }

      // Both should still be allowed (under the 20 request limit)
      expect(next).toHaveBeenCalledTimes(20);
      expect(res.status).not.toHaveBeenCalled();
    });
  });

  describe('Token Usage Tracking', () => {
    it('should record and retrieve usage data', async () => {
      const usage = {
        orgId: 'org-123',
        tokens: 1000,
        cost: 0.02,
        model: 'gpt-4',
        operation: 'document_generation',
        timestamp: new Date()
      };

      mockDb.aiUsage.create.mockResolvedValue(usage);

      await tokenTracker.recordUsage(usage);

      // Verify database call
      expect(mockDb.aiUsage.create).toHaveBeenCalledWith({
        data: {
          orgId: 'org-123',
          tokens: 1000,
          cost: 0.02,
          model: 'gpt-4',
          operation: 'document_generation',
          timestamp: usage.timestamp,
          metadata: {}
        }
      });

      // Verify Redis counters
      const today = new Date().toISOString().split('T')[0];
      const dailyUsage = await tokenTracker.getUsage('org-123', 'day');
      
      expect(dailyUsage.tokens).toBe(1000);
      expect(dailyUsage.cost).toBe(0.02);
      expect(dailyUsage.requests).toBe(1);
    });

    it('should accumulate usage across multiple calls', async () => {
      const usage1 = {
        orgId: 'org-123',
        tokens: 500,
        cost: 0.01,
        model: 'gpt-4',
        operation: 'document_generation',
        timestamp: new Date()
      };

      const usage2 = {
        orgId: 'org-123',
        tokens: 300,
        cost: 0.006,
        model: 'gpt-3.5-turbo',
        operation: 'task_extraction',
        timestamp: new Date()
      };

      await tokenTracker.recordUsage(usage1);
      await tokenTracker.recordUsage(usage2);

      const dailyUsage = await tokenTracker.getUsage('org-123', 'day');
      
      expect(dailyUsage.tokens).toBe(800);
      expect(dailyUsage.cost).toBeCloseTo(0.016);
      expect(dailyUsage.requests).toBe(2);
    });
  });

  describe('Cost Management Service', () => {
    it('should create and retrieve cost thresholds', async () => {
      const thresholdData = {
        orgId: 'org-123',
        type: 'warning' as const,
        amount: 100,
        period: 'monthly' as const,
        enabled: true,
        actions: { notify: true }
      };

      const mockThreshold = {
        id: 'threshold-123',
        ...thresholdData
      };

      mockDb.costThreshold.create.mockResolvedValue(mockThreshold);
      mockDb.costThreshold.findMany.mockResolvedValue([mockThreshold]);

      const created = await costService.createThreshold(thresholdData);
      expect(created).toEqual(mockThreshold);

      const thresholds = await costService.getThresholds('org-123');
      expect(thresholds).toEqual([mockThreshold]);
    });

    it('should detect threshold violations', async () => {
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

      mockDb.costThreshold.findMany.mockResolvedValue(mockThresholds);

      // Set usage above threshold
      const month = new Date().toISOString().substring(0, 7);
      await redis.hmset(`usage:org-123:${month}`, {
        tokens: '50000',
        cost: '75.00',
        requests: '100'
      });

      const result = await costService.checkThresholds('org-123');

      expect(result.violations).toHaveLength(1);
      expect(result.violations[0].currentUsage).toBe(75);
      expect(result.violations[0].percentage).toBe(150);
      expect(result.shouldDisableAI).toBe(false);
    });

    it('should recommend disabling AI when limit exceeded', async () => {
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

      mockDb.costThreshold.findMany.mockResolvedValue(mockThresholds);

      // Set usage above threshold
      const month = new Date().toISOString().substring(0, 7);
      await redis.hmset(`usage:org-123:${month}`, {
        tokens: '50000',
        cost: '75.00',
        requests: '100'
      });

      const result = await costService.checkThresholds('org-123');

      expect(result.violations).toHaveLength(1);
      expect(result.shouldDisableAI).toBe(true);
    });
  });

  describe('API Endpoints', () => {
    it('should return current usage', async () => {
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

    it('should create cost thresholds', async () => {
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

      mockDb.costThreshold.create.mockResolvedValue(mockCreatedThreshold);

      const response = await request(app)
        .post('/api/cost/thresholds')
        .send(thresholdData)
        .expect(201);

      expect(response.body).toEqual(mockCreatedThreshold);
      expect(mockDb.costThreshold.create).toHaveBeenCalledWith({
        data: {
          ...thresholdData,
          orgId: 'org-123'
        }
      });
    });

    it('should return threshold status', async () => {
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

      mockDb.costThreshold.findMany.mockResolvedValue(mockThresholds);

      // Set usage above threshold
      const month = new Date().toISOString().substring(0, 7);
      await redis.hmset(`usage:org-123:${month}`, {
        tokens: '50000',
        cost: '75.00',
        requests: '100'
      });

      const response = await request(app)
        .get('/api/cost/thresholds/status')
        .expect(200);

      expect(response.body.violations).toHaveLength(1);
      expect(response.body.violations[0].exceeded).toBe(true);
      expect(response.body.aiDisabled).toBe(false);
    });
  });

  describe('End-to-End Workflow', () => {
    it('should handle complete cost management workflow', async () => {
      // 1. Create a cost threshold
      const thresholdData = {
        type: 'limit' as const,
        amount: 0.05, // Very low threshold for testing
        period: 'monthly' as const,
        enabled: true,
        actions: { disableAI: true, notify: true }
      };

      const mockThreshold = {
        id: 'threshold-123',
        orgId: 'org-123',
        ...thresholdData
      };

      mockDb.costThreshold.create.mockResolvedValue(mockThreshold);
      mockDb.costThreshold.findMany.mockResolvedValue([mockThreshold]);

      await costService.createThreshold(thresholdData);

      // 2. Record usage that exceeds the threshold
      await costService.recordTokenUsage('org-123', 1000, 0.10, 'gpt-4', 'document_generation');

      // 3. Check if AI should be disabled
      const isDisabled = await costService.isAIDisabled('org-123');
      expect(isDisabled).toBe(true);

      // 4. Verify alert was created
      expect(mockDb.costAlert.create).toHaveBeenCalledWith({
        data: {
          orgId: 'org-123',
          thresholdId: 'threshold-123',
          type: 'limit',
          amount: 0.05,
          currentUsage: 0.10,
          percentage: 200,
          timestamp: expect.any(Date)
        }
      });

      // 5. Verify usage was recorded
      expect(mockDb.aiUsage.create).toHaveBeenCalledWith({
        data: {
          orgId: 'org-123',
          tokens: 1000,
          cost: 0.10,
          model: 'gpt-4',
          operation: 'document_generation',
          timestamp: expect.any(Date),
          metadata: {}
        }
      });
    });
  });
});