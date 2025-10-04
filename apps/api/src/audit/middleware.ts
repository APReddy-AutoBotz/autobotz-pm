import type { Request, Response, NextFunction } from 'express';
import { PrismaClient } from '@prisma/client';

export interface AuditableRequest extends Request {
  user?: {
    id: string;
    orgId: string;
  };
  auditLog?: {
    action: string;
    entityType: string;
    entityId: string;
    changes?: Record<string, any>;
  };
}

export interface AuditLogEntry {
  action: string;
  entityType: string;
  entityId: string;
  changes?: Record<string, any>;
  userId: string;
  orgId: string;
}

/**
 * Creates audit logging middleware that captures data modifications
 */
export function createAuditMiddleware(prisma: PrismaClient) {
  return async (req: AuditableRequest, res: Response, next: NextFunction) => {
    // Skip audit logging for non-modifying operations
    if (!['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method)) {
      return next();
    }

    // Skip if no user context (unauthenticated requests)
    if (!req.user) {
      return next();
    }

    // Store original res.json to intercept response
    const originalJson = res.json;
    
    res.json = function(body: any) {
      // Only log successful operations (2xx status codes)
      if (res.statusCode >= 200 && res.statusCode < 300) {
        // Extract audit information from request or response
        const auditInfo = extractAuditInfo(req, body);
        
        if (auditInfo) {
          // Log audit entry asynchronously to avoid blocking response
          logAuditEntry(prisma, {
            ...auditInfo,
            userId: req.user!.id,
            orgId: req.user!.orgId
          }).catch(error => {
            console.error('Failed to log audit entry:', error);
          });
        }
      }
      
      return originalJson.call(this, body);
    };

    next();
  };
}

/**
 * Extract audit information from request and response
 */
function extractAuditInfo(req: AuditableRequest, responseBody: any): Omit<AuditLogEntry, 'userId' | 'orgId'> | null {
  const method = req.method;
  const path = req.route?.path || req.path;
  
  // If audit info was explicitly set on the request, use it
  if (req.auditLog) {
    return req.auditLog;
  }

  // Extract entity information from URL patterns
  const entityInfo = extractEntityFromPath(path, req.params);
  if (!entityInfo) {
    return null;
  }

  const { entityType, entityId } = entityInfo;

  // Determine action based on HTTP method
  let action: string;
  switch (method) {
    case 'POST':
      action = 'CREATE';
      break;
    case 'PUT':
    case 'PATCH':
      action = 'UPDATE';
      break;
    case 'DELETE':
      action = 'DELETE';
      break;
    default:
      return null;
  }

  // Extract changes from request body for updates
  let changes: Record<string, any> | undefined;
  if (method === 'PUT' || method === 'PATCH') {
    changes = sanitizeChanges(req.body);
  } else if (method === 'POST' && responseBody) {
    // For creates, log the created data
    changes = sanitizeChanges(responseBody);
  }

  return {
    action,
    entityType,
    entityId: entityId || (responseBody?.id || 'unknown'),
    changes
  };
}

/**
 * Extract entity type and ID from URL path
 */
function extractEntityFromPath(path: string, params: any): { entityType: string; entityId?: string } | null {
  // Map URL patterns to entity types
  const patterns = [
    { regex: /^\/organizations/, entityType: 'Organization' },
    { regex: /^\/projects/, entityType: 'Project' },
    { regex: /^\/tasks/, entityType: 'Task' },
    { regex: /^\/comments/, entityType: 'Comment' },
    { regex: /^\/files/, entityType: 'Attachment' },
    { regex: /^\/admin\/tokens/, entityType: 'ApiToken' },
    { regex: /^\/filters/, entityType: 'SavedView' },
  ];

  for (const pattern of patterns) {
    if (pattern.regex.test(path)) {
      return {
        entityType: pattern.entityType,
        entityId: params.id || params.taskId || params.projectId || params.orgId
      };
    }
  }

  return null;
}

/**
 * Sanitize changes object to remove sensitive data
 */
function sanitizeChanges(data: any): Record<string, any> {
  if (!data || typeof data !== 'object') {
    return {};
  }

  const sanitized = { ...data };
  
  // Remove sensitive fields
  const sensitiveFields = ['password', 'passwordHash', 'token', 'secret'];
  sensitiveFields.forEach(field => {
    if (field in sanitized) {
      sanitized[field] = '[REDACTED]';
    }
  });

  // Limit size of changes object
  const maxSize = 1000;
  const serialized = JSON.stringify(sanitized);
  if (serialized.length > maxSize) {
    return { _truncated: true, _size: serialized.length };
  }

  return sanitized;
}

/**
 * Log audit entry to database
 */
async function logAuditEntry(prisma: PrismaClient, entry: AuditLogEntry): Promise<void> {
  try {
    await prisma.auditLog.create({
      data: {
        action: entry.action,
        entityType: entry.entityType,
        entityId: entry.entityId,
        changes: entry.changes ? JSON.stringify(entry.changes) : null,
        userId: entry.userId,
        orgId: entry.orgId
      }
    });
  } catch (error) {
    console.error('Failed to create audit log entry:', error);
    throw error;
  }
}

/**
 * Helper function to manually log audit entries
 */
export async function logAudit(
  prisma: PrismaClient,
  entry: AuditLogEntry
): Promise<void> {
  return logAuditEntry(prisma, entry);
}

/**
 * Helper function to set audit info on request for custom logging
 */
export function setAuditInfo(
  req: AuditableRequest,
  action: string,
  entityType: string,
  entityId: string,
  changes?: Record<string, any>
): void {
  req.auditLog = {
    action,
    entityType,
    entityId,
    changes: changes ? sanitizeChanges(changes) : undefined
  };
}
