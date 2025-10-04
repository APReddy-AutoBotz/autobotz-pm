import type { Request, Response, NextFunction } from 'express';
import { db } from '../lib/db.js';
import { ApiTokenService } from './service.js';
import type { ApiPermission } from './validation.js';
import { PrismaClient } from '@prisma/client';
import { PrismaClient } from '@prisma/client';
import { PrismaClient } from '@prisma/client';

// Extend Express Request type to include API token info
declare global {
  namespace Express {
    interface Request {
      apiToken?: {
        id: string;
        name: string;
        permissions: ApiPermission[];
        orgId: string;
        organization: {
          id: string;
          name: string;
        };
      };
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
 * Extract API token from Authorization header
 */
function extractApiTokenFromHeader(authHeader?: string): string | null {
  if (!authHeader) return null;
  
  // Support both "Bearer token" and "Token token" formats
  const match = authHeader.match(/^(?:Bearer|Token)\s+(.+)$/i);
  return match ? match[1] : null;
}

/**
 * Middleware to validate API token authentication
 */
export function requireApiToken(prisma: PrismaClient) {
  const tokenService = new ApiTokenService(prisma);
  
  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const token = extractApiTokenFromHeader(req.headers.authorization);
      
      if (!token) {
        res.status(401).json(createErrorResponse(
          'UNAUTHORIZED',
          'API token required',
          req
        ));
        return;
      }

      // Check if it's an API token (starts with apm_)
      if (!token.startsWith('apm_')) {
        res.status(401).json(createErrorResponse(
          'INVALID_TOKEN',
          'Invalid API token format',
          req
        ));
        return;
      }

      const tokenData = await tokenService.validateToken(token);
      
      if (!tokenData) {
        res.status(401).json(createErrorResponse(
          'INVALID_TOKEN',
          'Invalid or expired API token',
          req
        ));
        return;
      }

      req.apiToken = tokenData;
      next();
    } catch (error) {
      console.error('API token validation error:', error);
      res.status(500).json(createErrorResponse(
        'INTERNAL_ERROR',
        'Token validation failed',
        req
      ));
    }
  };
}

/**
 * Middleware to require specific API token permissions
 */
export function requireApiPermission(...permissions: ApiPermission[]) {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (!req.apiToken) {
      res.status(401).json(createErrorResponse(
        'UNAUTHORIZED',
        'API token authentication required',
        req
      ));
      return;
    }

    const tokenService = new ApiTokenService(db);
    const hasPermission = permissions.some(permission => 
      tokenService.hasPermission(req.apiToken!.permissions, permission)
    );

    if (!hasPermission) {
      res.status(403).json(createErrorResponse(
        'FORBIDDEN',
        `Insufficient permissions. Required: ${permissions.join(' or ')}`,
        req
      ));
      return;
    }

    next();
  };
}

/**
 * Middleware to ensure API token has access to the specified organization
 */
export function requireApiOrgAccess(req: Request, res: Response, next: NextFunction): void {
  if (!req.apiToken) {
    res.status(401).json(createErrorResponse(
      'UNAUTHORIZED',
      'API token authentication required',
      req
    ));
    return;
  }

  // Check if orgId is provided in params, body, or query
  const orgId = req.params.orgId || req.body.orgId || req.query.orgId;
  
  if (orgId && orgId !== req.apiToken.orgId) {
    res.status(403).json(createErrorResponse(
      'FORBIDDEN',
      'API token does not have access to this organization',
      req
    ));
    return;
  }

  next();
}

/**
 * Combined middleware for API token authentication and organization scoping
 */
export function requireApiTokenAndOrg(prisma: PrismaClient) {
  const tokenMiddleware = requireApiToken(prisma);
  
  return (req: Request, res: Response, next: NextFunction): void => {
    tokenMiddleware(req, res, (err) => {
      if (err) return next(err);
      requireApiOrgAccess(req, res, next);
    });
  };
}

/**
 * Middleware that accepts either JWT or API token authentication
 */
export function requireAuthOrApiToken(prisma: PrismaClient) {
  const tokenMiddleware = requireApiToken(prisma);
  
  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    const authHeader = req.headers.authorization;
    
    if (!authHeader) {
      res.status(401).json(createErrorResponse(
        'UNAUTHORIZED',
        'Authentication required (JWT or API token)',
        req
      ));
      return;
    }

    // Check if it's an API token
    const token = extractApiTokenFromHeader(authHeader);
    if (token && token.startsWith('apm_')) {
      return tokenMiddleware(req, res, next);
    }

    // Fall back to JWT authentication
    const { requireAuth } = await import('../auth/middleware.js');
    return requireAuth(req, res, next);
  };
}
