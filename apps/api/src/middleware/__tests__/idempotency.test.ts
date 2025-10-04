import { Request, Response, NextFunction } from 'express';
import { Redis } from 'ioredis';
import { IdempotencyMiddleware, IdempotentRequest } from '../idempotency';

// Mock Redis
const mockRedis = {
  get: jest.fn(),
  setex: jest.fn(),
  del: jest.fn(),
  ping: jest.fn(),
} as unknown as Redis;

// Mock logger
jest.mock('../lib/logger', () => ({
  logger: {
    info: jest.fn(),
    error: jest.fn(),
    debug: jest.fn(),
  },
}));

describe('IdempotencyMiddleware', () => {
  let middleware: IdempotencyMiddleware;
  let req: Partial<IdempotentRequest>;
  let res: Partial<Response>;
  let next: NextFunction;

  beforeEach(() => {
    jest.clearAllMocks();
    
    middleware = new IdempotencyMiddleware({
      redis: mockRedis,
      keyPrefix: 'test:idempotency:',
      ttl: 3600,
      methods: ['POST', 'PUT', 'PATCH'],
    });

    req = {
      method: 'POST',
      path: '/api/documents',
      headers: {},
      body: { title: 'Test Document', content: 'Test content' },
      query: {},
    };

    res = {
      status: jest.fn().mockReturnThis(),
      json: jest.fn().mockReturnThis(),
    };

    next = jest.fn();
  });

  describe('middleware', () => {
    it('should skip middleware for GET requests', async () => {
      req.method = 'GET';
      
      const middlewareFn = middleware.middleware();
      await middlewareFn(req as IdempotentRequest, res as Response, next);

      expect(next).toHaveBeenCalled();
      expect(mockRedis.get).not.toHaveBeenCalled();
    });

    it('should skip middleware for paths in skip list', async () => {
      const middlewareWithSkip = new IdempotencyMiddleware({
        redis: mockRedis,
        skipPaths: ['/api/documents'],
      });

      const middlewareFn = middlewareWithSkip.middleware();
      await middlewareFn(req as IdempotentRequest, res as Response, next);

      expect(next).toHaveBeenCalled();
      expect(mockRedis.get).not.toHaveBeenCalled();
    });

    it('should generate idempotency key when not provided for idempotent paths', async () => {
      mockRedis.get = jest.fn().mockResolvedValue(null);

      const middlewareFn = middleware.middleware();
      await middlewareFn(req as IdempotentRequest, res as Response, next);

      expect(req.idempotencyKey).toBeDefined();
      expect(mockRedis.get).toHaveBeenCalledWith(expect.stringContaining('test:idempotency:'));
      expect(next).toHaveBeenCalled();
    });

    it('should use provided idempotency key from header', async () => {
      const idempotencyKey = 'custom-key-123';
      req.headers!['idempotency-key'] = idempotencyKey;
      mockRedis.get = jest.fn().mockResolvedValue(null);

      const middlewareFn = middleware.middleware();
      await middlewareFn(req as IdempotentRequest, res as Response, next);

      expect(req.idempotencyKey).toBe(idempotencyKey);
      expect(mockRedis.get).toHaveBeenCalledWith('test:idempotency:custom-key-123');
      expect(next).toHaveBeenCalled();
    });

    it('should return cached response when idempotent request exists', async () => {
      const idempotencyKey = 'cached-key-123';
      req.headers!['idempotency-key'] = idempotencyKey;
      
      const cachedResponse = {
        statusCode: 201,
        body: { id: 'doc-123', title: 'Cached Document' },
        timestamp: new Date().toISOString(),
      };

      mockRedis.get = jest.fn().mockResolvedValue(JSON.stringify(cachedResponse));

      const middlewareFn = middleware.middleware();
      await middlewareFn(req as IdempotentRequest, res as Response, next);

      expect(req.isIdempotentRetry).toBe(true);
      expect(res.status).toHaveBeenCalledWith(201);
      expect(res.json).toHaveBeenCalledWith(cachedResponse.body);
      expect(next).not.toHaveBeenCalled();
    });

    it('should cache successful response', async () => {
      const idempotencyKey = 'new-key-123';
      req.headers!['idempotency-key'] = idempotencyKey;
      mockRedis.get = jest.fn().mockResolvedValue(null);
      mockRedis.setex = jest.fn().mockResolvedValue('OK');

      let statusCode = 200;
      let responseBody: any;

      res.status = jest.fn().mockImplementation((code: number) => {
        statusCode = code;
        return res;
      });

      res.json = jest.fn().mockImplementation((body: any) => {
        responseBody = body;
        
        // Simulate async caching
        setImmediate(() => {
          expect(mockRedis.setex).toHaveBeenCalledWith(
            'test:idempotency:new-key-123',
            3600,
            JSON.stringify({
              statusCode,
              body,
              timestamp: expect.any(String),
            })
          );
        });

        return res;
      });

      const middlewareFn = middleware.middleware();
      await middlewareFn(req as IdempotentRequest, res as Response, next);

      expect(next).toHaveBeenCalled();

      // Simulate successful response
      (res.status as jest.Mock)(201);
      (res.json as jest.Mock)({ id: 'doc-123', title: 'New Document' });
    });

    it('should not cache error responses', async () => {
      const idempotencyKey = 'error-key-123';
      req.headers!['idempotency-key'] = idempotencyKey;
      mockRedis.get = jest.fn().mockResolvedValue(null);

      res.status = jest.fn().mockImplementation((code: number) => {
        return res;
      });

      res.json = jest.fn().mockImplementation((body: any) => {
        return res;
      });

      const middlewareFn = middleware.middleware();
      await middlewareFn(req as IdempotentRequest, res as Response, next);

      expect(next).toHaveBeenCalled();

      // Simulate error response
      (res.status as jest.Mock)(400);
      (res.json as jest.Mock)({ error: 'Bad Request' });

      // Wait for async operations
      await new Promise(resolve => setImmediate(resolve));

      expect(mockRedis.setex).not.toHaveBeenCalled();
    });

    it('should continue without idempotency on Redis errors', async () => {
      const idempotencyKey = 'redis-error-key';
      req.headers!['idempotency-key'] = idempotencyKey;
      mockRedis.get = jest.fn().mockRejectedValue(new Error('Redis connection failed'));

      const middlewareFn = middleware.middleware();
      await middlewareFn(req as IdempotentRequest, res as Response, next);

      expect(next).toHaveBeenCalled();
    });
  });

  describe('generateIdempotencyKey', () => {
    it('should generate consistent keys for same request', () => {
      const req1 = {
        method: 'POST',
        path: '/api/documents',
        body: { title: 'Test', content: 'Content' },
        query: {},
        user: { id: 'user-123' },
      };

      const req2 = {
        method: 'POST',
        path: '/api/documents',
        body: { title: 'Test', content: 'Content' },
        query: {},
        user: { id: 'user-123' },
      };

      const key1 = (middleware as any).generateIdempotencyKey(req1);
      const key2 = (middleware as any).generateIdempotencyKey(req2);

      expect(key1).toBe(key2);
      expect(key1).toHaveLength(32);
    });

    it('should generate different keys for different requests', () => {
      const req1 = {
        method: 'POST',
        path: '/api/documents',
        body: { title: 'Test 1' },
        query: {},
        user: { id: 'user-123' },
      };

      const req2 = {
        method: 'POST',
        path: '/api/documents',
        body: { title: 'Test 2' },
        query: {},
        user: { id: 'user-123' },
      };

      const key1 = (middleware as any).generateIdempotencyKey(req1);
      const key2 = (middleware as any).generateIdempotencyKey(req2);

      expect(key1).not.toBe(key2);
    });

    it('should include query parameters in key generation', () => {
      const req1 = {
        method: 'POST',
        path: '/api/documents',
        body: { title: 'Test' },
        query: { projectId: 'project-1' },
        user: { id: 'user-123' },
      };

      const req2 = {
        method: 'POST',
        path: '/api/documents',
        body: { title: 'Test' },
        query: { projectId: 'project-2' },
        user: { id: 'user-123' },
      };

      const key1 = (middleware as any).generateIdempotencyKey(req1);
      const key2 = (middleware as any).generateIdempotencyKey(req2);

      expect(key1).not.toBe(key2);
    });
  });

  describe('utility methods', () => {
    it('should set idempotency key on request', () => {
      const testReq = {} as IdempotentRequest;
      IdempotencyMiddleware.setIdempotencyKey(testReq, 'test-key');
      
      expect(testReq.idempotencyKey).toBe('test-key');
    });

    it('should check if request is idempotent retry', () => {
      const testReq1 = { isIdempotentRetry: true } as IdempotentRequest;
      const testReq2 = { isIdempotentRetry: false } as IdempotentRequest;
      const testReq3 = {} as IdempotentRequest;

      expect(IdempotencyMiddleware.isIdempotentRetry(testReq1)).toBe(true);
      expect(IdempotencyMiddleware.isIdempotentRetry(testReq2)).toBe(false);
      expect(IdempotencyMiddleware.isIdempotentRetry(testReq3)).toBe(false);
    });

    it('should clear idempotency key', async () => {
      mockRedis.del = jest.fn().mockResolvedValue(1);

      await middleware.clearIdempotencyKey('test-key');

      expect(mockRedis.del).toHaveBeenCalledWith('test:idempotency:test-key');
    });

    it('should get cached response', async () => {
      const cachedData = {
        statusCode: 200,
        body: { id: 'test' },
        timestamp: new Date().toISOString(),
      };

      mockRedis.get = jest.fn().mockResolvedValue(JSON.stringify(cachedData));

      const result = await middleware.getCachedResponse('test-key');

      expect(mockRedis.get).toHaveBeenCalledWith('test:idempotency:test-key');
      expect(result).toEqual(cachedData);
    });

    it('should return null for non-existent cached response', async () => {
      mockRedis.get = jest.fn().mockResolvedValue(null);

      const result = await middleware.getCachedResponse('non-existent-key');

      expect(result).toBeNull();
    });

    it('should perform health check', async () => {
      mockRedis.ping = jest.fn().mockResolvedValue('PONG');

      const isHealthy = await middleware.healthCheck();

      expect(mockRedis.ping).toHaveBeenCalled();
      expect(isHealthy).toBe(true);
    });

    it('should return false on health check failure', async () => {
      mockRedis.ping = jest.fn().mockRejectedValue(new Error('Redis down'));

      const isHealthy = await middleware.healthCheck();

      expect(isHealthy).toBe(false);
    });
  });
});