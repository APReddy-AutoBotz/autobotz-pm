import { describe, it, expect, beforeEach, vi, afterEach } from 'vitest';
import { Request, Response, NextFunction } from 'express';
import { 
  recordApiUsage, 
  checkPlanLimits, 
  checkUsageLimits, 
  recordResourceUsage,
  recordAITokenUsage,
  recordStorageUsage,
  addUsageContext
} from '../middleware';
import { UsageMeteringService } from '../service';

// Mock the service
vi.mock('../service');

describe('Usage Metering Middleware', () => {
  let mockReq: Partial<Request>;
  let mockRes: Partial<Response>;
  let mockNext: NextFunction;
  let mockService: any;

  beforeEach(() => {
    mockReq = {
      user: { id: 'user-123', orgId: 'org-123', role: 'ADMIN' },
      path: '/api/test',
      method: 'GET',
      db: {
        organization: {
          findUnique: vi.fn()
        }
      }
    };
    
    mockRes = {
      status: vi.fn().mockReturnThis(),
      json: vi.fn().mockReturnThis(),
      statusCode: 200
    };
    
    mockNext = vi.fn();
    mockService = vi.mocked(UsageMeteringService).prototype;
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.resetAllMocks();
  });

  describe('recordApiUsage', () => {
    it('should record API usage for authenticated users', async () => {
      mockService.recordUsage = vi.fn().mockResolvedValue(undefined);

      await recordApiUsage(mockReq as Request, mockRes as Response, mockNext);

      expect(mockService.recordUsage).toHaveBeenCalledWith(
        'org-123',
        'api_calls',
        1,
        {
          endpoint: '/api/test',
          method: 'GET',
          userId: 'user-123',
          timestamp: expect.any(String)
        }
      );
      expect(mockNext).toHaveBeenCalled();
    });

    it('should skip recording for unauthenticated users', async () => {
      mockReq.user = undefined;
      mockService.recordUsage = vi.fn();

      await recordApiUsage(mockReq as Request, mockRes as Response, mockNext);

      expect(mockService.recordUsage).not.toHaveBeenCalled();
      expect(mockNext).toHaveBeenCalled();
    });

    it('should continue on recording error', async () => {
      mockService.recordUsage = vi.fn().mockRejectedValue(new Error('Recording failed'));
      const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

      await recordApiUsage(mockReq as Request, mockRes as Response, mockNext);

      expect(consoleSpy).toHaveBeenCalledWith('Failed to record API usage:', expect.any(Error));
      expect(mockNext).toHaveBeenCalled();
    });
  });

  describe('checkPlanLimits', () => {
    it('should allow access when feature is available', async () => {
      const mockOrganization = { id: 'org-123', plan: 'pro' };
      const mockFeatures = { ENABLE_AI_FEATURES: true };

      vi.mocked(mockReq.db!.organization.findUnique).mockResolvedValue(mockOrganization);
      mockService.getFeatureFlags = vi.fn().mockReturnValue(mockFeatures);

      const middleware = checkPlanLimits('ENABLE_AI_FEATURES');
      await middleware(mockReq as Request, mockRes as Response, mockNext);

      expect(mockNext).toHaveBeenCalled();
      expect(mockRes.status).not.toHaveBeenCalled();
    });

    it('should deny access when feature is not available', async () => {
      const mockOrganization = { id: 'org-123', plan: 'starter' };
      const mockFeatures = { ENABLE_AI_FEATURES: false };

      vi.mocked(mockReq.db!.organization.findUnique).mockResolvedValue(mockOrganization);
      mockService.getFeatureFlags = vi.fn().mockReturnValue(mockFeatures);

      const middleware = checkPlanLimits('ENABLE_AI_FEATURES');
      await middleware(mockReq as Request, mockRes as Response, mockNext);

      expect(mockRes.status).toHaveBeenCalledWith(403);
      expect(mockRes.json).toHaveBeenCalledWith({
        error: 'Feature not available',
        message: 'This feature requires a higher plan. Current plan: starter',
        requiredFeature: 'ENABLE_AI_FEATURES',
        currentPlan: 'starter',
        upgradeRequired: true
      });
      expect(mockNext).not.toHaveBeenCalled();
    });

    it('should handle organization not found', async () => {
      vi.mocked(mockReq.db!.organization.findUnique).mockResolvedValue(null);

      const middleware = checkPlanLimits('ENABLE_AI_FEATURES');
      await middleware(mockReq as Request, mockRes as Response, mockNext);

      expect(mockRes.status).toHaveBeenCalledWith(404);
      expect(mockRes.json).toHaveBeenCalledWith({
        error: 'Organization not found'
      });
    });
  });

  describe('checkUsageLimits', () => {
    it('should allow access when within limits', async () => {
      mockService.checkPlanLimits = vi.fn().mockResolvedValue(true);

      const middleware = checkUsageLimits('ai_tokens');
      await middleware(mockReq as Request, mockRes as Response, mockNext);

      expect(mockNext).toHaveBeenCalled();
      expect(mockRes.status).not.toHaveBeenCalled();
    });

    it('should deny access when over limits', async () => {
      const mockDashboardData = {
        currentPlan: 'starter',
        usage: {
          ai_tokens: {
            current: 10000,
            limit: 10000
          }
        }
      };

      mockService.checkPlanLimits = vi.fn().mockResolvedValue(false);
      mockService.getUsageDashboard = vi.fn().mockResolvedValue(mockDashboardData);

      const middleware = checkUsageLimits('ai_tokens');
      await middleware(mockReq as Request, mockRes as Response, mockNext);

      expect(mockRes.status).toHaveBeenCalledWith(429);
      expect(mockRes.json).toHaveBeenCalledWith({
        error: 'Usage limit exceeded',
        message: 'You have reached your ai_tokens limit for your current plan',
        metric: 'ai_tokens',
        current: 10000,
        limit: 10000,
        plan: 'starter',
        upgradeRequired: true
      });
      expect(mockNext).not.toHaveBeenCalled();
    });
  });

  describe('recordResourceUsage', () => {
    it('should record usage after successful response', async () => {
      mockService.recordUsage = vi.fn().mockResolvedValue(undefined);
      
      const originalJson = mockRes.json;
      const middleware = recordResourceUsage('documents');
      
      await middleware(mockReq as Request, mockRes as Response, mockNext);

      // Simulate successful response
      const responseBody = { id: 'doc-123', title: 'Test Document' };
      mockRes.json!(responseBody);

      expect(mockNext).toHaveBeenCalled();
      
      // Wait for async recording
      await new Promise(resolve => setTimeout(resolve, 0));
      
      expect(mockService.recordUsage).toHaveBeenCalledWith(
        'org-123',
        'documents',
        1,
        {
          resourceId: 'doc-123',
          userId: 'user-123',
          timestamp: expect.any(String)
        }
      );
    });

    it('should not record usage for error responses', async () => {
      mockService.recordUsage = vi.fn();
      mockRes.statusCode = 400;
      
      const middleware = recordResourceUsage('documents');
      await middleware(mockReq as Request, mockRes as Response, mockNext);

      const responseBody = { error: 'Bad request' };
      mockRes.json!(responseBody);

      expect(mockNext).toHaveBeenCalled();
      
      // Wait for potential async recording
      await new Promise(resolve => setTimeout(resolve, 0));
      
      expect(mockService.recordUsage).not.toHaveBeenCalled();
    });

    it('should use custom getValue function', async () => {
      mockService.recordUsage = vi.fn().mockResolvedValue(undefined);
      
      const getValue = (req: Request) => 5;
      const middleware = recordResourceUsage('documents', getValue);
      
      await middleware(mockReq as Request, mockRes as Response, mockNext);

      const responseBody = { id: 'doc-123' };
      mockRes.json!(responseBody);

      await new Promise(resolve => setTimeout(resolve, 0));
      
      expect(mockService.recordUsage).toHaveBeenCalledWith(
        'org-123',
        'documents',
        5,
        expect.any(Object)
      );
    });
  });

  describe('recordAITokenUsage', () => {
    it('should record AI token usage from response', async () => {
      mockService.recordUsage = vi.fn().mockResolvedValue(undefined);
      
      await recordAITokenUsage(mockReq as Request, mockRes as Response, mockNext);

      const responseBody = {
        result: 'Generated content',
        usage: {
          tokens: 150,
          provider: 'openai',
          model: 'gpt-4'
        }
      };
      mockRes.json!(responseBody);

      await new Promise(resolve => setTimeout(resolve, 0));
      
      expect(mockService.recordUsage).toHaveBeenCalledWith(
        'org-123',
        'ai_tokens',
        150,
        {
          provider: 'openai',
          model: 'gpt-4',
          userId: 'user-123',
          timestamp: expect.any(String)
        }
      );
    });

    it('should not record when no token usage in response', async () => {
      mockService.recordUsage = vi.fn();
      
      await recordAITokenUsage(mockReq as Request, mockRes as Response, mockNext);

      const responseBody = { result: 'Generated content' };
      mockRes.json!(responseBody);

      await new Promise(resolve => setTimeout(resolve, 0));
      
      expect(mockService.recordUsage).not.toHaveBeenCalled();
    });
  });

  describe('recordStorageUsage', () => {
    it('should record storage usage in MB', async () => {
      mockService.recordUsage = vi.fn().mockResolvedValue(undefined);
      
      const getSize = (req: Request) => 2048000; // 2MB in bytes
      const middleware = recordStorageUsage(getSize);
      
      await middleware(mockReq as Request, mockRes as Response, mockNext);

      const responseBody = { id: 'file-123', name: 'document.pdf' };
      mockRes.json!(responseBody);

      await new Promise(resolve => setTimeout(resolve, 0));
      
      expect(mockService.recordUsage).toHaveBeenCalledWith(
        'org-123',
        'storage_mb',
        2, // 2MB
        {
          fileId: 'file-123',
          fileName: 'document.pdf',
          userId: 'user-123',
          timestamp: expect.any(String)
        }
      );
    });
  });

  describe('addUsageContext', () => {
    it('should add usage context to request', async () => {
      const mockDashboardData = {
        currentPlan: 'pro',
        usage: { ai_tokens: { current: 5000, limit: 100000 } },
        alerts: []
      };
      const mockFeatures = { ENABLE_AI_FEATURES: true };

      mockService.getUsageDashboard = vi.fn().mockResolvedValue(mockDashboardData);
      mockService.getFeatureFlags = vi.fn().mockReturnValue(mockFeatures);

      await addUsageContext(mockReq as Request, mockRes as Response, mockNext);

      expect((mockReq as any).usageContext).toEqual({
        plan: 'pro',
        usage: mockDashboardData.usage,
        features: mockFeatures,
        alerts: []
      });
      expect(mockNext).toHaveBeenCalled();
    });

    it('should continue on error', async () => {
      mockService.getUsageDashboard = vi.fn().mockRejectedValue(new Error('Dashboard error'));
      const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

      await addUsageContext(mockReq as Request, mockRes as Response, mockNext);

      expect(consoleSpy).toHaveBeenCalledWith('Failed to add usage context:', expect.any(Error));
      expect(mockNext).toHaveBeenCalled();
    });
  });
});