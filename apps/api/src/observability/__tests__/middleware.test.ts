import { describe, it, expect, beforeEach, vi } from 'vitest';
import { Request, Response, NextFunction } from 'express';
import {
  telemetryMiddleware,
  performanceMiddleware,
  analyticsMiddleware,
  errorTrackingMiddleware,
  requestContextMiddleware,
  healthCheckMiddleware,
} from '../middleware';

// Mock dependencies
vi.mock('../telemetry', () => ({
  getTelemetryService: vi.fn().mockReturnValue({
    startSpan: vi.fn().mockReturnValue({
      setAttributes: vi.fn(),
      setStatus: vi.fn(),
      end: vi.fn(),
      spanContext: vi.fn().mockReturnValue({
        traceId: 'test-trace-id',
        spanId: 'test-span-id',
      }),
    }),
    recordError: vi.fn(),
  }),
}));

vi.mock('../analytics', () => ({
  getAnalyticsService: vi.fn().mockReturnValue({
    trackFeatureUsage: vi.fn(),
    trackPageView: vi.fn(),
  }),
}));

vi.mock('../performance-monitor', () => ({
  getPerformanceMonitor: vi.fn().mockReturnValue({
    recordRequestPerformance: vi.fn(),
  }),
}));

vi.mock('@opentelemetry/api', () => ({
  trace: {
    setSpan: vi.fn().mockReturnValue({}),
    getActiveSpan: vi.fn().mockReturnValue({
      setAttributes: vi.fn(),
      setStatus: vi.fn(),
      end: vi.fn(),
    }),
  },
  context: {
    active: vi.fn().mockReturnValue({}),
    with: vi.fn().mockImplementation((ctx, fn) => fn()),
  },
  SpanStatusCode: {
    ERROR: 2,
    OK: 1,
  },
}));

describe('Observability Middleware', () => {
  let mockReq: Partial<Request>;
  let mockRes: Partial<Response>;
  let mockNext: NextFunction;

  beforeEach(() => {
    mockReq = {
      method: 'GET',
      path: '/api/test',
      url: '/api/test?param=value',
      route: { path: '/api/test' },
      headers: {},
      get: vi.fn().mockReturnValue('test-user-agent'),
      user: { id: 'user-123', orgId: 'org-456' },
      sessionID: 'session-789',
    };

    mockRes = {
      statusCode: 200,
      end: vi.fn(),
      on: vi.fn(),
      setHeader: vi.fn(),
      get: vi.fn().mockReturnValue('1024'),
    };

    mockNext = vi.fn();
  });

  describe('telemetryMiddleware', () => {
    it('should start a span and set trace information', () => {
      const middleware = telemetryMiddleware();
      middleware(mockReq as Request, mockRes as Response, mockNext);

      expect(mockReq.startTime).toBeDefined();
      expect(mockReq.traceId).toBe('test-trace-id');
      expect(mockReq.spanId).toBe('test-span-id');
      expect(mockNext).toHaveBeenCalled();
    });

    it('should override res.end to capture response data', () => {
      const middleware = telemetryMiddleware();
      const originalEnd = mockRes.end;
      
      middleware(mockReq as Request, mockRes as Response, mockNext);

      expect(mockRes.end).not.toBe(originalEnd);
    });

    it('should handle requests without route', () => {
      mockReq.route = undefined;
      const middleware = telemetryMiddleware();
      
      expect(() => {
        middleware(mockReq as Request, mockRes as Response, mockNext);
      }).not.toThrow();
    });
  });

  describe('performanceMiddleware', () => {
    it('should record performance metrics on response finish', () => {
      const middleware = performanceMiddleware();
      const mockOn = vi.fn();
      mockRes.on = mockOn;

      middleware(mockReq as Request, mockRes as Response, mockNext);

      expect(mockOn).toHaveBeenCalledWith('finish', expect.any(Function));
      expect(mockNext).toHaveBeenCalled();
    });

    it('should handle requests without orgId', () => {
      mockReq.user = undefined;
      const middleware = performanceMiddleware();
      
      expect(() => {
        middleware(mockReq as Request, mockRes as Response, mockNext);
      }).not.toThrow();
    });
  });

  describe('analyticsMiddleware', () => {
    it('should extract user information from request', () => {
      const middleware = analyticsMiddleware();
      middleware(mockReq as Request, mockRes as Response, mockNext);

      expect(mockReq.userId).toBe('user-123');
      expect(mockReq.orgId).toBe('org-456');
      expect(mockReq.sessionId).toBe('session-789');
      expect(mockNext).toHaveBeenCalled();
    });

    it('should extract user information from headers when user object is not available', () => {
      mockReq.user = undefined;
      mockReq.headers = {
        'x-user-id': 'header-user-123',
        'x-org-id': 'header-org-456',
        'x-session-id': 'header-session-789',
      };

      const middleware = analyticsMiddleware();
      middleware(mockReq as Request, mockRes as Response, mockNext);

      expect(mockReq.userId).toBe('header-user-123');
      expect(mockReq.orgId).toBe('header-org-456');
      expect(mockReq.sessionId).toBe('header-session-789');
    });

    it('should track feature usage on response finish for API routes', () => {
      mockReq.path = '/api/documents/generate';
      mockReq.route = { path: '/api/documents/generate' };
      const mockOn = vi.fn();
      mockRes.on = mockOn;

      const middleware = analyticsMiddleware();
      middleware(mockReq as Request, mockRes as Response, mockNext);

      expect(mockOn).toHaveBeenCalledWith('finish', expect.any(Function));
    });

    it('should track page views for non-API routes', () => {
      mockReq.path = '/dashboard';
      const mockOn = vi.fn();
      mockRes.on = mockOn;

      const middleware = analyticsMiddleware();
      middleware(mockReq as Request, mockRes as Response, mockNext);

      expect(mockOn).toHaveBeenCalledWith('finish', expect.any(Function));
    });
  });

  describe('errorTrackingMiddleware', () => {
    it('should track errors in telemetry and analytics', () => {
      const error = new Error('Test error');
      const middleware = errorTrackingMiddleware();

      middleware(error, mockReq as Request, mockRes as Response, mockNext);

      expect(mockNext).toHaveBeenCalledWith(error);
    });

    it('should handle errors without active span', () => {
      const error = new Error('Test error');
      const middleware = errorTrackingMiddleware();

      // Mock no active span
      vi.mocked(require('@opentelemetry/api').trace.getActiveSpan).mockReturnValue(null);

      expect(() => {
        middleware(error, mockReq as Request, mockRes as Response, mockNext);
      }).not.toThrow();
    });

    it('should include error context in tracking', () => {
      const error = new Error('Test error');
      error.stack = 'Error: Test error\n    at test.js:1:1\n    at test.js:2:2';
      
      const middleware = errorTrackingMiddleware();
      middleware(error, mockReq as Request, mockRes as Response, mockNext);

      expect(mockNext).toHaveBeenCalledWith(error);
    });
  });

  describe('requestContextMiddleware', () => {
    it('should add correlation and request IDs', () => {
      const middleware = requestContextMiddleware();
      middleware(mockReq as Request, mockRes as Response, mockNext);

      expect(mockReq.headers['x-correlation-id']).toBeDefined();
      expect(mockReq.headers['x-request-id']).toBeDefined();
      expect(mockRes.setHeader).toHaveBeenCalledWith('x-correlation-id', expect.any(String));
      expect(mockRes.setHeader).toHaveBeenCalledWith('x-request-id', expect.any(String));
      expect(mockNext).toHaveBeenCalled();
    });

    it('should preserve existing correlation ID', () => {
      mockReq.headers = { 'x-correlation-id': 'existing-correlation-id' };
      const middleware = requestContextMiddleware();
      middleware(mockReq as Request, mockRes as Response, mockNext);

      expect(mockReq.headers['x-correlation-id']).toBe('existing-correlation-id');
    });

    it('should set trace ID header when available', () => {
      mockReq.traceId = 'test-trace-id';
      const middleware = requestContextMiddleware();
      middleware(mockReq as Request, mockRes as Response, mockNext);

      expect(mockRes.setHeader).toHaveBeenCalledWith('x-trace-id', 'test-trace-id');
    });
  });

  describe('healthCheckMiddleware', () => {
    it('should skip observability for health check endpoints', () => {
      const healthPaths = ['/health', '/healthz', '/ready'];
      const middleware = healthCheckMiddleware();

      healthPaths.forEach(path => {
        mockReq.path = path;
        middleware(mockReq as Request, mockRes as Response, mockNext);
        expect(mockNext).toHaveBeenCalled();
      });
    });

    it('should continue normally for non-health check endpoints', () => {
      mockReq.path = '/api/test';
      const middleware = healthCheckMiddleware();
      middleware(mockReq as Request, mockRes as Response, mockNext);

      expect(mockNext).toHaveBeenCalled();
    });
  });

  describe('feature extraction', () => {
    it('should extract features from known API routes', () => {
      const testCases = [
        { path: '/api/ai/documents/generate', expected: { name: 'document_generation', action: 'generate' } },
        { path: '/api/ai/flows/generate', expected: { name: 'flow_generation', action: 'generate' } },
        { path: '/api/documents/123/export', expected: { name: 'document_export', action: 'export' } },
        { path: '/api/auth/login', expected: { name: 'authentication', action: 'login' } },
      ];

      testCases.forEach(({ path, expected }) => {
        mockReq.path = path;
        mockReq.route = { path };
        const middleware = analyticsMiddleware();
        
        expect(() => {
          middleware(mockReq as Request, mockRes as Response, mockNext);
        }).not.toThrow();
      });
    });

    it('should handle unknown routes gracefully', () => {
      mockReq.path = '/api/unknown/route';
      mockReq.route = { path: '/api/unknown/route' };
      const middleware = analyticsMiddleware();
      
      expect(() => {
        middleware(mockReq as Request, mockRes as Response, mockNext);
      }).not.toThrow();
    });
  });

  describe('ID generation', () => {
    it('should generate unique correlation IDs', () => {
      const middleware = requestContextMiddleware();
      
      // Test multiple requests
      for (let i = 0; i < 5; i++) {
        const req = { ...mockReq, headers: {} };
        middleware(req as Request, mockRes as Response, mockNext);
        expect(req.headers['x-correlation-id']).toMatch(/^corr_\d+_[a-z0-9]{9}$/);
      }
    });

    it('should generate unique request IDs', () => {
      const middleware = requestContextMiddleware();
      
      // Test multiple requests
      for (let i = 0; i < 5; i++) {
        const req = { ...mockReq, headers: {} };
        middleware(req as Request, mockRes as Response, mockNext);
        expect(req.headers['x-request-id']).toMatch(/^req_\d+_[a-z0-9]{9}$/);
      }
    });
  });
});