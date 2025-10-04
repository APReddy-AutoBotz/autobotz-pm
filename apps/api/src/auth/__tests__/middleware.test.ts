import { describe, it, expect, vi, beforeEach } from 'vitest';
import type { Request, Response, NextFunction } from 'express';
import { 
  requireAuth, 
  requireOrgAccess, 
  requireAdmin, 
  requireMember,
  requireRole,
  requireSelfAccess,
  requireAuthAndOrg
} from '../middleware.js';
import type { UserRole } from '@autobotz-pm/types';

// Mock the utils module
vi.mock('../utils.js', async () => {
  const actual = await vi.importActual('../utils.js') as any;
  return {
    ...actual,
    verifyToken: vi.fn(),
    extractTokenFromHeader: vi.fn()
  };
});

// Import mocked functions
import { verifyToken, extractTokenFromHeader } from '../utils.js';

describe('Authentication Middleware', () => {
  let mockReq: Partial<Request>;
  let mockRes: Partial<Response>;
  let mockNext: NextFunction;
  let jsonSpy: any;
  let statusSpy: any;

  beforeEach(() => {
    jsonSpy = vi.fn();
    statusSpy = vi.fn().mockReturnValue({ json: jsonSpy });
    
    mockReq = {
      headers: {},
      params: {},
      body: {},
      query: {}
    };
    
    mockRes = {
      status: statusSpy,
      json: jsonSpy
    } as Partial<Response>;
    
    mockNext = vi.fn() as unknown as NextFunction;
    
    // Reset mocks
    vi.clearAllMocks();
  });

  describe('requireAuth', () => {
    it('should authenticate valid token and attach user to request', () => {
      const mockUser = {
        userId: 'user123',
        email: 'test@example.com',
        orgId: 'org123',
        role: UserRole.MEMBER
      };

      (extractTokenFromHeader as any).mockReturnValue('valid-token');
      (verifyToken as any).mockReturnValue(mockUser);

      mockReq.headers = { authorization: 'Bearer valid-token' };

      requireAuth(mockReq as Request, mockRes as Response, mockNext);

      expect(extractTokenFromHeader).toHaveBeenCalledWith('Bearer valid-token');
      expect(verifyToken).toHaveBeenCalledWith('valid-token');
      expect(mockReq.user).toEqual(mockUser);
      expect(mockNext).toHaveBeenCalled();
      expect(statusSpy).not.toHaveBeenCalled();
    });

    it('should return 401 when no token is provided', () => {
      (extractTokenFromHeader as any).mockReturnValue(null);

      requireAuth(mockReq as Request, mockRes as Response, mockNext);

      expect(statusSpy).toHaveBeenCalledWith(401);
      expect(jsonSpy).toHaveBeenCalledWith({
        error: {
          code: 'UNAUTHORIZED',
          message: 'Authentication token required',
          timestamp: expect.any(String),
          requestId: 'unknown'
        }
      });
      expect(mockNext).not.toHaveBeenCalled();
    });

    it('should return 401 when token is invalid', () => {
      (extractTokenFromHeader as any).mockReturnValue('invalid-token');
      (verifyToken as any).mockImplementation(() => {
        throw new Error('Invalid token');
      });

      requireAuth(mockReq as Request, mockRes as Response, mockNext);

      expect(statusSpy).toHaveBeenCalledWith(401);
      expect(jsonSpy).toHaveBeenCalledWith({
        error: {
          code: 'INVALID_TOKEN',
          message: 'Invalid or expired authentication token',
          timestamp: expect.any(String),
          requestId: 'unknown'
        }
      });
      expect(mockNext).not.toHaveBeenCalled();
    });

    it('should use request ID from headers when available', () => {
      (extractTokenFromHeader as any).mockReturnValue(null);
      mockReq.headers = { 'x-request-id': 'req-123' };

      requireAuth(mockReq as Request, mockRes as Response, mockNext);

      expect(jsonSpy).toHaveBeenCalledWith({
        error: {
          code: 'UNAUTHORIZED',
          message: 'Authentication token required',
          timestamp: expect.any(String),
          requestId: 'req-123'
        }
      });
    });
  });

  describe('requireOrgAccess', () => {
    beforeEach(() => {
      mockReq.user = {
        userId: 'user123',
        email: 'test@example.com',
        orgId: 'org123',
        role: UserRole.MEMBER
      };
    });

    it('should allow access when no orgId is specified', () => {
      requireOrgAccess(mockReq as Request, mockRes as Response, mockNext);

      expect(mockNext).toHaveBeenCalled();
      expect(statusSpy).not.toHaveBeenCalled();
    });

    it('should allow access when orgId matches user orgId in params', () => {
      mockReq.params = { orgId: 'org123' };

      requireOrgAccess(mockReq as Request, mockRes as Response, mockNext);

      expect(mockNext).toHaveBeenCalled();
      expect(statusSpy).not.toHaveBeenCalled();
    });

    it('should allow access when orgId matches user orgId in body', () => {
      mockReq.body = { orgId: 'org123' };

      requireOrgAccess(mockReq as Request, mockRes as Response, mockNext);

      expect(mockNext).toHaveBeenCalled();
      expect(statusSpy).not.toHaveBeenCalled();
    });

    it('should allow access when orgId matches user orgId in query', () => {
      mockReq.query = { orgId: 'org123' };

      requireOrgAccess(mockReq as Request, mockRes as Response, mockNext);

      expect(mockNext).toHaveBeenCalled();
      expect(statusSpy).not.toHaveBeenCalled();
    });

    it('should deny access when orgId does not match user orgId', () => {
      mockReq.params = { orgId: 'different-org' };

      requireOrgAccess(mockReq as Request, mockRes as Response, mockNext);

      expect(statusSpy).toHaveBeenCalledWith(403);
      expect(jsonSpy).toHaveBeenCalledWith({
        error: {
          code: 'FORBIDDEN',
          message: 'Access denied to this organization',
          timestamp: expect.any(String),
          requestId: 'unknown'
        }
      });
      expect(mockNext).not.toHaveBeenCalled();
    });

    it('should return 401 when user is not authenticated', () => {
      mockReq.user = undefined;

      requireOrgAccess(mockReq as Request, mockRes as Response, mockNext);

      expect(statusSpy).toHaveBeenCalledWith(401);
      expect(jsonSpy).toHaveBeenCalledWith({
        error: {
          code: 'UNAUTHORIZED',
          message: 'Authentication required',
          timestamp: expect.any(String),
          requestId: 'unknown'
        }
      });
      expect(mockNext).not.toHaveBeenCalled();
    });
  });

  describe('requireAdmin', () => {
    it('should allow access for admin users', () => {
      mockReq.user = {
        userId: 'user123',
        email: 'admin@example.com',
        orgId: 'org123',
        role: UserRole.ADMIN
      };

      requireAdmin(mockReq as Request, mockRes as Response, mockNext);

      expect(mockNext).toHaveBeenCalled();
      expect(statusSpy).not.toHaveBeenCalled();
    });

    it('should deny access for member users', () => {
      mockReq.user = {
        userId: 'user123',
        email: 'member@example.com',
        orgId: 'org123',
        role: UserRole.MEMBER
      };

      requireAdmin(mockReq as Request, mockRes as Response, mockNext);

      expect(statusSpy).toHaveBeenCalledWith(403);
      expect(jsonSpy).toHaveBeenCalledWith({
        error: {
          code: 'FORBIDDEN',
          message: 'Admin access required',
          timestamp: expect.any(String),
          requestId: 'unknown'
        }
      });
      expect(mockNext).not.toHaveBeenCalled();
    });

    it('should deny access for viewer users', () => {
      mockReq.user = {
        userId: 'user123',
        email: 'viewer@example.com',
        orgId: 'org123',
        role: UserRole.VIEWER
      };

      requireAdmin(mockReq as Request, mockRes as Response, mockNext);

      expect(statusSpy).toHaveBeenCalledWith(403);
      expect(mockNext).not.toHaveBeenCalled();
    });

    it('should return 401 when user is not authenticated', () => {
      mockReq.user = undefined;

      requireAdmin(mockReq as Request, mockRes as Response, mockNext);

      expect(statusSpy).toHaveBeenCalledWith(401);
      expect(jsonSpy).toHaveBeenCalledWith({
        error: {
          code: 'UNAUTHORIZED',
          message: 'Authentication required',
          timestamp: expect.any(String),
          requestId: 'unknown'
        }
      });
      expect(mockNext).not.toHaveBeenCalled();
    });
  });

  describe('requireMember', () => {
    it('should allow access for admin users', () => {
      mockReq.user = {
        userId: 'user123',
        email: 'admin@example.com',
        orgId: 'org123',
        role: UserRole.ADMIN
      };

      requireMember(mockReq as Request, mockRes as Response, mockNext);

      expect(mockNext).toHaveBeenCalled();
      expect(statusSpy).not.toHaveBeenCalled();
    });

    it('should allow access for member users', () => {
      mockReq.user = {
        userId: 'user123',
        email: 'member@example.com',
        orgId: 'org123',
        role: UserRole.MEMBER
      };

      requireMember(mockReq as Request, mockRes as Response, mockNext);

      expect(mockNext).toHaveBeenCalled();
      expect(statusSpy).not.toHaveBeenCalled();
    });

    it('should deny access for viewer users', () => {
      mockReq.user = {
        userId: 'user123',
        email: 'viewer@example.com',
        orgId: 'org123',
        role: UserRole.VIEWER
      };

      requireMember(mockReq as Request, mockRes as Response, mockNext);

      expect(statusSpy).toHaveBeenCalledWith(403);
      expect(jsonSpy).toHaveBeenCalledWith({
        error: {
          code: 'FORBIDDEN',
          message: 'Member access required',
          timestamp: expect.any(String),
          requestId: 'unknown'
        }
      });
      expect(mockNext).not.toHaveBeenCalled();
    });

    it('should return 401 when user is not authenticated', () => {
      mockReq.user = undefined;

      requireMember(mockReq as Request, mockRes as Response, mockNext);

      expect(statusSpy).toHaveBeenCalledWith(401);
      expect(mockNext).not.toHaveBeenCalled();
    });
  });

  describe('requireRole', () => {
    it('should allow access when user has one of the required roles', () => {
      mockReq.user = {
        userId: 'user123',
        email: 'member@example.com',
        orgId: 'org123',
        role: UserRole.MEMBER
      };

      const middleware = requireRole(UserRole.ADMIN, UserRole.MEMBER);
      middleware(mockReq as Request, mockRes as Response, mockNext);

      expect(mockNext).toHaveBeenCalled();
      expect(statusSpy).not.toHaveBeenCalled();
    });

    it('should deny access when user does not have required role', () => {
      mockReq.user = {
        userId: 'user123',
        email: 'viewer@example.com',
        orgId: 'org123',
        role: UserRole.VIEWER
      };

      const middleware = requireRole(UserRole.ADMIN, UserRole.MEMBER);
      middleware(mockReq as Request, mockRes as Response, mockNext);

      expect(statusSpy).toHaveBeenCalledWith(403);
      expect(jsonSpy).toHaveBeenCalledWith({
        error: {
          code: 'FORBIDDEN',
          message: 'Access denied. Required roles: ADMIN, MEMBER',
          timestamp: expect.any(String),
          requestId: 'unknown'
        }
      });
      expect(mockNext).not.toHaveBeenCalled();
    });

    it('should work with single role', () => {
      mockReq.user = {
        userId: 'user123',
        email: 'admin@example.com',
        orgId: 'org123',
        role: UserRole.ADMIN
      };

      const middleware = requireRole(UserRole.ADMIN);
      middleware(mockReq as Request, mockRes as Response, mockNext);

      expect(mockNext).toHaveBeenCalled();
      expect(statusSpy).not.toHaveBeenCalled();
    });

    it('should return 401 when user is not authenticated', () => {
      mockReq.user = undefined;

      const middleware = requireRole(UserRole.ADMIN);
      middleware(mockReq as Request, mockRes as Response, mockNext);

      expect(statusSpy).toHaveBeenCalledWith(401);
      expect(mockNext).not.toHaveBeenCalled();
    });
  });

  describe('requireSelfAccess', () => {
    beforeEach(() => {
      mockReq.user = {
        userId: 'user123',
        email: 'user@example.com',
        orgId: 'org123',
        role: UserRole.MEMBER
      };
    });

    it('should allow access when no userId is specified', () => {
      requireSelfAccess(mockReq as Request, mockRes as Response, mockNext);

      expect(mockNext).toHaveBeenCalled();
      expect(statusSpy).not.toHaveBeenCalled();
    });

    it('should allow access when userId matches user userId in params', () => {
      mockReq.params = { userId: 'user123' };

      requireSelfAccess(mockReq as Request, mockRes as Response, mockNext);

      expect(mockNext).toHaveBeenCalled();
      expect(statusSpy).not.toHaveBeenCalled();
    });

    it('should allow access when userId matches user userId in body', () => {
      mockReq.body = { userId: 'user123' };

      requireSelfAccess(mockReq as Request, mockRes as Response, mockNext);

      expect(mockNext).toHaveBeenCalled();
      expect(statusSpy).not.toHaveBeenCalled();
    });

    it('should allow access when userId matches user userId in query', () => {
      mockReq.query = { userId: 'user123' };

      requireSelfAccess(mockReq as Request, mockRes as Response, mockNext);

      expect(mockNext).toHaveBeenCalled();
      expect(statusSpy).not.toHaveBeenCalled();
    });

    it('should deny access when userId does not match and user is not admin', () => {
      mockReq.params = { userId: 'different-user' };

      requireSelfAccess(mockReq as Request, mockRes as Response, mockNext);

      expect(statusSpy).toHaveBeenCalledWith(403);
      expect(jsonSpy).toHaveBeenCalledWith({
        error: {
          code: 'FORBIDDEN',
          message: 'Access denied to this user resource',
          timestamp: expect.any(String),
          requestId: 'unknown'
        }
      });
      expect(mockNext).not.toHaveBeenCalled();
    });

    it('should allow admin access to any user resource', () => {
      mockReq.user!.role = UserRole.ADMIN;
      mockReq.params = { userId: 'different-user' };

      requireSelfAccess(mockReq as Request, mockRes as Response, mockNext);

      expect(mockNext).toHaveBeenCalled();
      expect(statusSpy).not.toHaveBeenCalled();
    });

    it('should return 401 when user is not authenticated', () => {
      mockReq.user = undefined;

      requireSelfAccess(mockReq as Request, mockRes as Response, mockNext);

      expect(statusSpy).toHaveBeenCalledWith(401);
      expect(mockNext).not.toHaveBeenCalled();
    });
  });

  describe('requireAuthAndOrg', () => {
    it('should call both requireAuth and requireOrgAccess', () => {
      const mockUser = {
        userId: 'user123',
        email: 'test@example.com',
        orgId: 'org123',
        role: UserRole.MEMBER
      };

      (extractTokenFromHeader as any).mockReturnValue('valid-token');
      (verifyToken as any).mockReturnValue(mockUser);

      mockReq.headers = { authorization: 'Bearer valid-token' };
      mockReq.params = { orgId: 'org123' };

      requireAuthAndOrg(mockReq as Request, mockRes as Response, mockNext);

      expect(mockReq.user).toEqual(mockUser);
      expect(mockNext).toHaveBeenCalled();
      expect(statusSpy).not.toHaveBeenCalled();
    });

    it('should fail if authentication fails', () => {
      (extractTokenFromHeader as any).mockReturnValue(null);

      requireAuthAndOrg(mockReq as Request, mockRes as Response, mockNext);

      expect(statusSpy).toHaveBeenCalledWith(401);
      expect(jsonSpy).toHaveBeenCalledWith({
        error: {
          code: 'UNAUTHORIZED',
          message: 'Authentication token required',
          timestamp: expect.any(String),
          requestId: 'unknown'
        }
      });
      expect(mockNext).not.toHaveBeenCalled();
    });

    it('should fail if organization access is denied', () => {
      const mockUser = {
        userId: 'user123',
        email: 'test@example.com',
        orgId: 'org123',
        role: UserRole.MEMBER
      };

      (extractTokenFromHeader as any).mockReturnValue('valid-token');
      (verifyToken as any).mockReturnValue(mockUser);

      mockReq.headers = { authorization: 'Bearer valid-token' };
      mockReq.params = { orgId: 'different-org' };

      requireAuthAndOrg(mockReq as Request, mockRes as Response, mockNext);

      expect(statusSpy).toHaveBeenCalledWith(403);
      expect(jsonSpy).toHaveBeenCalledWith({
        error: {
          code: 'FORBIDDEN',
          message: 'Access denied to this organization',
          timestamp: expect.any(String),
          requestId: 'unknown'
        }
      });
      expect(mockNext).not.toHaveBeenCalled();
    });
  });
});
