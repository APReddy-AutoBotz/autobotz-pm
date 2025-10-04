import { Request, Response, NextFunction } from 'express';
import { db } from '@autobotz-pm/db';
import { TenantContext, TenantIsolationError } from './types';
import { logger } from '../lib/logger';

// Extend Express Request to include tenant context
declare global {
  namespace Express {
    interface Request {
      tenant?: TenantContext;
    }
  }
}

/**
 * Middleware to enforce tenant isolation and data scoping
 */
export function tenantIsolationMiddleware() {
  return async (req: Request, res: Response, next: NextFunction) => {
    try {
      // Skip tenant isolation for public routes
      if (isPublicRoute(req.path)) {
        return next();
      }

      // Extract orgId from authenticated user or API token
      const orgId = extractOrgId(req);
      if (!orgId) {
        return res.status(401).json({
          error: 'TENANT_CONTEXT_REQUIRED',
          message: 'Organization context is required for this operation'
        });
      }

      // Load organization context
      const organization = await db.organization.findUnique({
        where: { id: orgId, isDeleted: false },
        select: {
          id: true,
          region: true,
          dataRegion: true,
          encryptionKeyId: true,
          retentionPolicy: true,
          settings: true
        }
      });

      if (!organization) {
        return res.status(404).json({
          error: 'ORGANIZATION_NOT_FOUND',
          message: 'Organization not found or has been deleted'
        });
      }

      // Set tenant context
      req.tenant = {
        orgId: organization.id,
        region: organization.dataRegion,
        encryptionKeyId: organization.encryptionKeyId || undefined,
        retentionPolicy: organization.retentionPolicy as Record<string, any>
      };

      // Log tenant access for audit
      await logTenantAccess(req, organization.id);

      next();
    } catch (error) {
      logger.error('Tenant isolation middleware error', {
        error: error instanceof Error ? error.message : 'Unknown error',
        path: req.path,
        method: req.method,
        orgId: req.tenant?.orgId
      });

      res.status(500).json({
        error: 'TENANT_ISOLATION_ERROR',
        message: 'Failed to establish tenant context'
      });
    }
  };
}

/**
 * Middleware to validate cross-org access attempts
 */
export function crossOrgAccessValidator() {
  return (req: Request, res: Response, next: NextFunction) => {
    // Extract any orgId parameters from the request
    const paramOrgIds = extractOrgIdsFromParams(req);
    const bodyOrgIds = extractOrgIdsFromBody(req);
    const queryOrgIds = extractOrgIdsFromQuery(req);

    const allOrgIds = [...paramOrgIds, ...bodyOrgIds, ...queryOrgIds];
    const currentOrgId = req.tenant?.orgId;

    if (!currentOrgId) {
      return next();
    }

    // Check for cross-org access attempts
    const crossOrgAttempts = allOrgIds.filter(id => id !== currentOrgId);
    
    if (crossOrgAttempts.length > 0) {
      logger.warn('Cross-org access attempt detected', {
        currentOrgId,
        attemptedOrgIds: crossOrgAttempts,
        path: req.path,
        method: req.method,
        userId: req.user?.id,
        ip: req.ip
      });

      // Block the request
      throw new TenantIsolationError(
        'Cross-organization access is not permitted',
        currentOrgId,
        crossOrgAttempts[0],
        `${req.method} ${req.path}`
      );
    }

    next();
  };
}

/**
 * Middleware to enforce region-based data access
 */
export function regionComplianceMiddleware() {
  return async (req: Request, res: Response, next: NextFunction) => {
    if (!req.tenant) {
      return next();
    }

    const { region } = req.tenant;
    const requestRegion = req.headers['x-region'] as string;

    // If region is specified in request, validate it matches org region
    if (requestRegion && requestRegion !== region) {
      logger.warn('Region compliance violation', {
        orgId: req.tenant.orgId,
        requiredRegion: region,
        requestedRegion: requestRegion,
        path: req.path
      });

      return res.status(403).json({
        error: 'REGION_COMPLIANCE_VIOLATION',
        message: `Data access must be from region: ${region}`,
        requiredRegion: region
      });
    }

    next();
  };
}

// Helper functions
function isPublicRoute(path: string): boolean {
  const publicRoutes = [
    '/health',
    '/api/health',
    '/api/auth/login',
    '/api/auth/register',
    '/api/auth/forgot-password',
    '/api/auth/reset-password'
  ];
  
  return publicRoutes.some(route => path.startsWith(route));
}

function extractOrgId(req: Request): string | null {
  // Try to get orgId from authenticated user
  if (req.user?.orgId) {
    return req.user.orgId;
  }

  // Try to get from API token context
  if (req.apiToken?.orgId) {
    return req.apiToken.orgId;
  }

  // Try to get from request headers (for service-to-service calls)
  const headerOrgId = req.headers['x-org-id'] as string;
  if (headerOrgId) {
    return headerOrgId;
  }

  return null;
}

function extractOrgIdsFromParams(req: Request): string[] {
  const orgIds: string[] = [];
  
  // Check common parameter names
  if (req.params.orgId) orgIds.push(req.params.orgId);
  if (req.params.organizationId) orgIds.push(req.params.organizationId);
  
  return orgIds;
}

function extractOrgIdsFromBody(req: Request): string[] {
  const orgIds: string[] = [];
  
  if (req.body && typeof req.body === 'object') {
    if (req.body.orgId) orgIds.push(req.body.orgId);
    if (req.body.organizationId) orgIds.push(req.body.organizationId);
  }
  
  return orgIds;
}

function extractOrgIdsFromQuery(req: Request): string[] {
  const orgIds: string[] = [];
  
  if (req.query.orgId) orgIds.push(req.query.orgId as string);
  if (req.query.organizationId) orgIds.push(req.query.organizationId as string);
  
  return orgIds;
}

async function logTenantAccess(req: Request, orgId: string): Promise<void> {
  try {
    await db.auditLog.create({
      data: {
        action: 'TENANT_ACCESS',
        entityType: 'Organization',
        entityId: orgId,
        changes: JSON.stringify({
          path: req.path,
          method: req.method,
          userAgent: req.headers['user-agent'],
          ip: req.ip
        }),
        userId: req.user?.id || 'system',
        orgId
      }
    });
  } catch (error) {
    // Don't fail the request if audit logging fails
    logger.error('Failed to log tenant access', { error, orgId });
  }
}