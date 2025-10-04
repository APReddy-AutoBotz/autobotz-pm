import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import type { Request, Response, NextFunction } from 'express';
import { PrismaClient } from '@prisma/client';
import { requireApiToken, requireApiPermission, requireApiOrgAccess } from '../middleware.js';
import { ApiTokenService } from '../service.js';

// Mock the service
vi.mock('../service.js');

describe('API Token Middleware', () => {
  let mockReq: Partial<Request>;
  let mockRes: Partial<Response>;
  let mockNext: NextFunction;
  let mockPrisma: PrismaClient;
  let mockTokenService: any;

  beforeEach(() => {
    mockReq = {
      headers: {},
    };
    mockRes = {
      status: vi.fn().mockReturnThis(),
      json: vi.fn(),
    };
    mockNext = vi.fn();
    mockPrisma = {} as PrismaClient;

    // Mock the token service
    mockTokenService = {
      validateToken: vi.fn(),
      hasPermission: vi.fn(),
    };
    vi.mocked(ApiTokenService).mockImplementation(() => mockTokenService);
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  describe('requireApiToken', () => {
    it('should authenticate valid API token', async () => {
      const middleware = requireApiToken(mockPrisma);
      mockReq.headers!.authorization = 'Bearer apm_validtoken123';
      
      const mockTokenData = {
        id: 'token-id',
        name: 'Test Token',
        permissions: ['read:tasks'],
        orgId: 'org-id',
        organization: { id: 'org-id', name: 'Test Org' },
      };
      
      mockTokenService.validateToken.mockResolvedValue(mockTokenData);

      await middleware(mockReq as Request, mockRes as Response, mockNext);

      expect(mockTokenService.validateToken).toHaveBeenCalledWith('apm_validtoken123');
      expect(mockReq.apiToken).toEqual(mockTokenData);
      expect(mockNext).toHaveBeenCalled();
    });

    it('should reject request without authorization header', async () => {
      const middleware = requireApiToken(mockPrisma);

      await middleware(mockReq as Request, mockRes as Response, mockNext);

      expect(mockRes.status).toHaveBeenCalledWith(401);
      expect(mockRes.json).toHaveBeenCalledWith(
        expect.objectContaining({
          error: expect.objectContaining({
            code: 'UNAUTHORIZED',
            message: 'API token required',
          }),
        })
      );
      expect(mockNext).not.toHaveBeenCalled();
    });

    it('should reject invalid token format', async () => {
      const middleware = requireApiToken(mockPrisma);
      mockReq.headers!.authorization = 'Bearer invalid-token';

      await middleware(mockReq as Request, mockRes as Response, mockNext);

      expect(mockRes.status).toHaveBeenCalledWith(401);
      expect(mockRes.json).toHaveBeenCalledWith(
        expect.objectContaining({
          error: expect.objectContaining({
            code: 'INVALID_TOKEN',
            message: 'Invalid API token format',
          }),
        })
      );
      expect(mockNext).not.toHaveBeenCalled();
    });

    it('should reject expired/invalid token', async () => {
      const middleware = requireApiToken(mockPrisma);
      mockReq.headers!.authorization = 'Bearer apm_expiredtoken123';
      
      mockTokenService.validateToken.mockResolvedValue(null);

      await middleware(mockReq as Request, mockRes as Response, mockNext);

      expect(mockRes.status).toHaveBeenCalledWith(401);
      expect(mockRes.json).toHaveBeenCalledWith(
        expect.objectContaining({
          error: expect.objectContaining({
            code: 'INVALID_TOKEN',
            message: 'Invalid or expired API token',
          }),
        })
      );
      expect(mockNext).not.toHaveBeenCalled();
    });

    it('should handle Token prefix in authorization header', async () => {
      const middleware = requireApiToken(mockPrisma);
      mockReq.headers!.authorization = 'Token apm_validtoken123';
      
      const mockTokenData = {
        id: 'token-id',
        name: 'Test Token',
        permissions: ['read:tasks'],
        orgId: 'org-id',
        organization: { id: 'org-id', name: 'Test Org' },
      };
      
      mockTokenService.validateToken.mockResolvedValue(mockTokenData);

      await middleware(mockReq as Request, mockRes as Response, mockNext);

      expect(mockTokenService.validateToken).toHaveBeenCalledWith('apm_validtoken123');
      expect(mockNext).toHaveBeenCalled();
    });

    it('should handle service errors gracefully', async () => {
      const middleware = requireApiToken(mockPrisma);
      mockReq.headers!.authorization = 'Bearer apm_validtoken123';
      
      mockTokenService.validateToken.mockRejectedValue(new Error('Database error'));

      await middleware(mockReq as Request, mockRes as Response, mockNext);

      expect(mockRes.status).toHaveBeenCalledWith(500);
      expect(mockRes.json).toHaveBeenCalledWith(
        expect.objectContaining({
          error: expect.objectContaining({
            code: 'INTERNAL_ERROR',
            message: 'Token validation failed',
          }),
        })
      );
      expect(mockNext).not.toHaveBeenCalled();
    });
  });

  describe('requireApiPermission', () => {
    beforeEach(() => {
      mockReq.apiToken = {
        id: 'token-id',
        name: 'Test Token',
        permissions: ['read:tasks', 'write:tasks'],
        orgId: 'org-id',
        organization: { id: 'org-id', name: 'Test Org' },
      };
    });

    it('should allow access with required permission', () => {
      const middleware = requireApiPermission('read:tasks');
      mockTokenService.hasPermission.mockReturnValue(true);

      middleware(mockReq as Request, mockRes as Response, mockNext);

      expect(mockTokenService.hasPermission).toHaveBeenCalledWith(
        ['read:tasks', 'write:tasks'],
        'read:tasks'
      );
      expect(mockNext).toHaveBeenCalled();
    });

    it('should allow access with any of multiple required permissions', () => {
      const middleware = requireApiPermission('read:tasks', 'admin:tokens');
      mockTokenService.hasPermission
        .mockReturnValueOnce(true)  // read:tasks
        .mockReturnValueOnce(false); // admin:tokens

      middleware(mockReq as Request, mockRes as Response, mockNext);

      expect(mockNext).toHaveBeenCalled();
    });

    it('should deny access without required permission', () => {
      const middleware = requireApiPermission('admin:tokens');
      mockTokenService.hasPermission.mockReturnValue(false);

      middleware(mockReq as Request, mockRes as Response, mockNext);

      expect(mockRes.status).toHaveBeenCalledWith(403);
      expect(mockRes.json).toHaveBeenCalledWith(
        expect.objectContaining({
          error: expect.objectContaining({
            code: 'FORBIDDEN',
            message: 'Insufficient permissions. Required: admin:tokens',
          }),
        })
      );
      expect(mockNext).not.toHaveBeenCalled();
    });

    it('should deny access without API token', () => {
      const middleware = requireApiPermission('read:tasks');
      mockReq.apiToken = undefined;

      middleware(mockReq as Request, mockRes as Response, mockNext);

      expect(mockRes.status).toHaveBeenCalledWith(401);
      expect(mockRes.json).toHaveBeenCalledWith(
        expect.objectContaining({
          error: expect.objectContaining({
            code: 'UNAUTHORIZED',
            message: 'API token authentication required',
          }),
        })
      );
      expect(mockNext).not.toHaveBeenCalled();
    });
  });

  describe('requireApiOrgAccess', () => {
    beforeEach(() => {
      mockReq.apiToken = {
        id: 'token-id',
        name: 'Test Token',
        permissions: ['read:tasks'],
        orgId: 'org-123',
        organization: { id: 'org-123', name: 'Test Org' },
      };
    });

    it('should allow access to same organization', () => {
      mockReq.params = { orgId: 'org-123' };

      requireApiOrgAccess(mockReq as Request, mockRes as Response, mockNext);

      expect(mockNext).toHaveBeenCalled();
    });

    it('should allow access when no orgId specified', () => {
      requireApiOrgAccess(mockReq as Request, mockRes as Response, mockNext);

      expect(mockNext).toHaveBeenCalled();
    });

    it('should deny access to different organization', () => {
      mockReq.params = { orgId: 'different-org' };

      requireApiOrgAccess(mockReq as Request, mockRes as Response, mockNext);

      expect(mockRes.status).toHaveBeenCalledWith(403);
      expect(mockRes.json).toHaveBeenCalledWith(
        expect.objectContaining({
          error: expect.objectContaining({
            code: 'FORBIDDEN',
            message: 'API token does not have access to this organization',
          }),
        })
      );
      expect(mockNext).not.toHaveBeenCalled();
    });

    it('should check orgId from body', () => {
      mockReq.body = { orgId: 'org-123' };

      requireApiOrgAccess(mockReq as Request, mockRes as Response, mockNext);

      expect(mockNext).toHaveBeenCalled();
    });

    it('should check orgId from query', () => {
      mockReq.query = { orgId: 'org-123' };

      requireApiOrgAccess(mockReq as Request, mockRes as Response, mockNext);

      expect(mockNext).toHaveBeenCalled();
    });

    it('should deny access without API token', () => {
      mockReq.apiToken = undefined;

      requireApiOrgAccess(mockReq as Request, mockRes as Response, mockNext);

      expect(mockRes.status).toHaveBeenCalledWith(401);
      expect(mockRes.json).toHaveBeenCalledWith(
        expect.objectContaining({
          error: expect.objectContaining({
            code: 'UNAUTHORIZED',
            message: 'API token authentication required',
          }),
        })
      );
      expect(mockNext).not.toHaveBeenCalled();
    });
  });
});
