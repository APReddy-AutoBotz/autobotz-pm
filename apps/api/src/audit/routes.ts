import { Router } from 'express';
import { PrismaClient } from '@prisma/client';
import { requireAuth, requireOrgAccess } from '../auth/middleware.js';
import { createAuditService } from './service.js';
import { validateRequest } from '../middleware/validation.js';
import {
  auditLogQuerySchema,
  entityAuditLogSchema,
  auditStatsSchema,
  userActivitySchema,
  archiveLogsSchema
} from './validation.js';

export function createAuditRoutes(prisma: PrismaClient) {
  const router = Router();
  const auditService = createAuditService(prisma);

  // Apply authentication and organization access to all routes
  router.use(requireAuth);
  router.use(requireOrgAccess);

  /**
   * GET /audit/logs - Query audit logs with filtering and pagination
   */
  router.get('/logs', validateRequest(auditLogQuerySchema, 'query'), async (req, res) => {
    try {
      const orgId = req.user!.orgId;
      const query = req.validatedQuery;

      const result = await auditService.queryAuditLogs(orgId, query);

      res.json({
        success: true,
        data: result.logs,
        pagination: result.pagination
      });
    } catch (error) {
      console.error('Failed to query audit logs:', error);
      res.status(500).json({
        error: {
          code: 'AUDIT_QUERY_FAILED',
          message: 'Failed to query audit logs',
          timestamp: new Date().toISOString(),
          requestId: req.headers['x-request-id']
        }
      });
    }
  });

  /**
   * GET /audit/entity/:entityType/:entityId - Get audit logs for a specific entity
   */
  router.get('/entity/:entityType/:entityId', 
    validateRequest(entityAuditLogSchema, 'params'), 
    async (req, res) => {
      try {
        const orgId = req.user!.orgId;
        const { entityType, entityId } = req.validatedParams;
        const { limit } = req.query;

        const logs = await auditService.getEntityAuditLogs(
          orgId,
          entityType,
          entityId,
          limit ? parseInt(limit as string) : undefined
        );

        res.json({
          success: true,
          data: logs
        });
      } catch (error) {
        console.error('Failed to get entity audit logs:', error);
        res.status(500).json({
          error: {
            code: 'ENTITY_AUDIT_FAILED',
            message: 'Failed to get entity audit logs',
            timestamp: new Date().toISOString(),
            requestId: req.headers['x-request-id']
          }
        });
      }
    }
  );

  /**
   * GET /audit/stats - Get audit log statistics
   */
  router.get('/stats', validateRequest(auditStatsSchema, 'query'), async (req, res) => {
    try {
      const orgId = req.user!.orgId;
      const { days } = req.validatedQuery;

      const stats = await auditService.getAuditStats(orgId, days);

      res.json({
        success: true,
        data: stats
      });
    } catch (error) {
      console.error('Failed to get audit stats:', error);
      res.status(500).json({
        error: {
          code: 'AUDIT_STATS_FAILED',
          message: 'Failed to get audit statistics',
          timestamp: new Date().toISOString(),
          requestId: req.headers['x-request-id']
        }
      });
    }
  });

  /**
   * GET /audit/user/:userId - Get activity for a specific user
   */
  router.get('/user/:userId', validateRequest(userActivitySchema, 'params'), async (req, res) => {
    try {
      const orgId = req.user!.orgId;
      const { userId } = req.validatedParams;
      const { limit } = req.query;

      const activity = await auditService.getUserActivity(
        orgId,
        userId,
        limit ? parseInt(limit as string) : undefined
      );

      res.json({
        success: true,
        data: activity
      });
    } catch (error) {
      console.error('Failed to get user activity:', error);
      res.status(500).json({
        error: {
          code: 'USER_ACTIVITY_FAILED',
          message: 'Failed to get user activity',
          timestamp: new Date().toISOString(),
          requestId: req.headers['x-request-id']
        }
      });
    }
  });

  /**
   * POST /audit/archive - Archive old audit logs (Admin only)
   */
  router.post('/archive', validateRequest(archiveLogsSchema, 'body'), async (req, res) => {
    try {
      // Check if user is admin
      if (req.user!.role !== 'ADMIN') {
        return res.status(403).json({
          error: {
            code: 'INSUFFICIENT_PERMISSIONS',
            message: 'Only administrators can archive audit logs',
            timestamp: new Date().toISOString(),
            requestId: req.headers['x-request-id']
          }
        });
      }

      const orgId = req.user!.orgId;
      const { retentionDays } = req.validatedBody;

      const archivedCount = await auditService.archiveOldLogs(orgId, retentionDays);

      res.json({
        success: true,
        data: {
          archivedCount,
          retentionDays,
          message: `Archived ${archivedCount} audit log entries older than ${retentionDays} days`
        }
      });
    } catch (error) {
      console.error('Failed to archive audit logs:', error);
      res.status(500).json({
        error: {
          code: 'ARCHIVE_FAILED',
          message: 'Failed to archive audit logs',
          timestamp: new Date().toISOString(),
          requestId: req.headers['x-request-id']
        }
      });
    }
  });

  return router;
}

export default createAuditRoutes;
