import type { Request, Response, NextFunction } from 'express';
import { verifyToken, extractTokenFromHeader, type UserPayload } from './utils';
import { FLAGS } from '../config/flags.js';
import { generateFakeId } from '../middleware/demo.js';
import type { UserRole } from '@autobotz-pm/types';

// Extend Express Request type to include user
declare global {
  namespace Express {
    interface Request {
      user?: UserPayload;
    }
  }
}

/**
 * Create standardized error response
 */
function createErrorResponse(code: string, message: string, req: Request) {
  return {
    error: {
      code,
      message,
      timestamp: new Date().toISOString(),
      requestId: req.headers['x-request-id'] || 'unknown'
    }
  };
}

/**
 * Middleware to verify JWT token and attach user to request
 */
export function requireAuth(req: Request, res: Response, next: NextFunction): void {
  // Demo mode - bypass authentication with fake user
  if (FLAGS.DEMO_MODE) {
    req.user = {
      id: generateFakeId('user'),
      email: 'demo@example.com',
      name: 'Demo User',
      role: 'admin' as UserRole,
      orgId: generateFakeId('org'),
      iat: Math.floor(Date.now() / 1000),
      exp: Math.floor(Date.now() / 1000) + 24 * 60 * 60 // 24 hours
    };
    return next();
  }

  try {
    const token = extractTokenFromHeader(req.headers.authorization);
    
    if (!token) {
      res.status(401).json(createErrorResponse(
        'UNAUTHORIZED',
        'Authentication token required',
        req
      ));
      return;
    }

    const user = verifyToken(token);
    req.user = user;
    next();
  } catch (error) {
    res.status(401).json(createErrorResponse(
      'INVALID_TOKEN',
      'Invalid or expired authentication token',
      req
    ));
  }
}

/**
 * Middleware to ensure user has access to the specified organization
 * Checks orgId from params, body, or query parameters
 */
export function requireOrgAccess(req: Request, res: Response, next: NextFunction): void {
  // Demo mode - skip organization access checks
  if (FLAGS.DEMO_MODE) {
    return next();
  }

  if (!req.user) {
    res.status(401).json(createErrorResponse(
      'UNAUTHORIZED',
      'Authentication required',
      req
    ));
    return;
  }

  // Check if orgId is provided in params, body, or query
  const orgId = req.params.orgId || req.body.orgId || req.query.orgId;
  
  if (orgId && orgId !== req.user.orgId) {
    res.status(403).json(createErrorResponse(
      'FORBIDDEN',
      'Access denied to this organization',
      req
    ));
    return;
  }

  next();
}

/**
 * Middleware to require admin role
 */
export function requireAdmin(req: Request, res: Response, next: NextFunction): void {
  if (!req.user) {
    res.status(401).json(createErrorResponse(
      'UNAUTHORIZED',
      'Authentication required',
      req
    ));
    return;
  }

  if (req.user.role !== UserRole.ADMIN) {
    res.status(403).json(createErrorResponse(
      'FORBIDDEN',
      'Admin access required',
      req
    ));
    return;
  }

  next();
}

/**
 * Middleware to require member role or higher (ADMIN or MEMBER)
 */
export function requireMember(req: Request, res: Response, next: NextFunction): void {
  if (!req.user) {
    res.status(401).json(createErrorResponse(
      'UNAUTHORIZED',
      'Authentication required',
      req
    ));
    return;
  }

  if (req.user.role !== UserRole.ADMIN && req.user.role !== UserRole.MEMBER) {
    res.status(403).json(createErrorResponse(
      'FORBIDDEN',
      'Member access required',
      req
    ));
    return;
  }

  next();
}

/**
 * Middleware factory to require specific role(s)
 */
export function requireRole(...roles: UserRole[]) {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json(createErrorResponse(
        'UNAUTHORIZED',
        'Authentication required',
        req
      ));
      return;
    }

    if (!roles.includes(req.user.role as UserRole)) {
      res.status(403).json(createErrorResponse(
        'FORBIDDEN',
        `Access denied. Required roles: ${roles.join(', ')}`,
        req
      ));
      return;
    }

    next();
  };
}

/**
 * Middleware to ensure user can only access their own resources
 * Checks userId from params, body, or query parameters
 */
export function requireSelfAccess(req: Request, res: Response, next: NextFunction): void {
  if (!req.user) {
    res.status(401).json(createErrorResponse(
      'UNAUTHORIZED',
      'Authentication required',
      req
    ));
    return;
  }

  // Check if userId is provided in params, body, or query
  const userId = req.params.userId || req.body.userId || req.query.userId;
  
  if (userId && userId !== req.user.userId) {
    // Allow admins to access any user's resources
    if (req.user.role !== UserRole.ADMIN) {
      res.status(403).json(createErrorResponse(
        'FORBIDDEN',
        'Access denied to this user resource',
        req
      ));
      return;
    }
  }

  next();
}

/**
 * Combined middleware for authentication and organization scoping
 * This is a convenience middleware that combines requireAuth and requireOrgAccess
 */
export function requireAuthAndOrg(req: Request, res: Response, next: NextFunction): void {
  requireAuth(req, res, (err) => {
    if (err) return next(err);
    requireOrgAccess(req, res, next);
  });
}
