import { Router } from 'express';
import { PrismaClient } from '@prisma/client';
import { requireAuth, requireOrgAccess } from '../auth/middleware.js';
import { ExportService } from './service.js';
import { exportJobSchema } from './validation.js';

export function createExportRoutes(prisma: PrismaClient): Router {
  const router = Router();
  const exportService = new ExportService(prisma);

  // Apply authentication to all export routes
  router.use(requireAuth);

  // POST /export - Create and execute export
  router.post('/', requireOrgAccess, async (req, res, next) => {
    try {
      const { options } = exportJobSchema.parse(req.body);
      const orgId = req.user!.orgId;
      const userId = req.user!.userId;

      // Validate project/board access if specific IDs are provided
      if (options.projectIds?.length) {
        const accessibleProjects = await prisma.project.findMany({
          where: { 
            id: { in: options.projectIds },
            orgId 
          },
          select: { id: true }
        });

        if (accessibleProjects.length !== options.projectIds.length) {
          return res.status(403).json({
            error: {
              code: 'FORBIDDEN',
              message: 'Access denied to one or more specified projects',
              timestamp: new Date().toISOString(),
              requestId: req.headers['x-request-id'] || 'unknown'
            }
          });
        }
      }

      if (options.boardIds?.length) {
        const accessibleBoards = await prisma.board.findMany({
          where: { 
            id: { in: options.boardIds },
            project: { orgId }
          },
          select: { id: true }
        });

        if (accessibleBoards.length !== options.boardIds.length) {
          return res.status(403).json({
            error: {
              code: 'FORBIDDEN',
              message: 'Access denied to one or more specified boards',
              timestamp: new Date().toISOString(),
              requestId: req.headers['x-request-id'] || 'unknown'
            }
          });
        }
      }

      // For now, process export synchronously
      // In production, this would create a background job and return job ID
      const result = await exportService.exportOrganizationData(orgId, options);

      // Set appropriate headers for file download
      res.setHeader('Content-Type', result.contentType);
      res.setHeader('Content-Disposition', `attachment; filename="${result.filename}"`);
      res.setHeader('Content-Length', Buffer.byteLength(result.data, 'utf8'));

      // Log export activity
      await prisma.auditLog.create({
        data: {
          action: 'EXPORT_DATA',
          entityType: 'Organization',
          entityId: orgId,
          changes: JSON.stringify({
            format: options.format,
            includeProjects: options.includeProjects,
            includeBoards: options.includeBoards,
            includeTasks: options.includeTasks,
            projectIds: options.projectIds,
            boardIds: options.boardIds
          }),
          userId,
          orgId
        }
      });

      res.send(result.data);
    } catch (error) {
      next(error);
    }
  });

  // POST /export/job - Create export job (for large datasets)
  router.post('/job', requireOrgAccess, async (req, res, next) => {
    try {
      const { options } = exportJobSchema.parse(req.body);
      const orgId = req.user!.orgId;
      const userId = req.user!.userId;

      const jobId = await exportService.createExportJob(orgId, userId, options);

      res.status(202).json({
        jobId,
        status: 'created',
        message: 'Export job created successfully',
        statusUrl: `/export/job/${jobId}/status`
      });
    } catch (error) {
      next(error);
    }
  });

  // GET /export/job/:jobId/status - Get export job status
  router.get('/job/:jobId/status', requireOrgAccess, async (req, res, next) => {
    try {
      const { jobId } = req.params;
      
      // Validate jobId format
      if (!jobId.match(/^export_\d+_[a-z0-9]+$/)) {
        return res.status(400).json({
          error: {
            code: 'INVALID_JOB_ID',
            message: 'Invalid job ID format',
            timestamp: new Date().toISOString(),
            requestId: req.headers['x-request-id'] || 'unknown'
          }
        });
      }

      const status = await exportService.getExportJobStatus(jobId);

      res.json({
        jobId,
        ...status,
        downloadUrl: status.status === 'completed' ? `/export/job/${jobId}/download` : undefined
      });
    } catch (error) {
      next(error);
    }
  });

  // GET /export/job/:jobId/download - Download completed export
  router.get('/job/:jobId/download', requireOrgAccess, async (req, res, next) => {
    try {
      const { jobId } = req.params;
      
      // Validate jobId format
      if (!jobId.match(/^export_\d+_[a-z0-9]+$/)) {
        return res.status(400).json({
          error: {
            code: 'INVALID_JOB_ID',
            message: 'Invalid job ID format',
            timestamp: new Date().toISOString(),
            requestId: req.headers['x-request-id'] || 'unknown'
          }
        });
      }

      const status = await exportService.getExportJobStatus(jobId);
      
      if (status.status !== 'completed') {
        return res.status(404).json({
          error: {
            code: 'EXPORT_NOT_READY',
            message: 'Export is not ready for download',
            details: { status: status.status },
            timestamp: new Date().toISOString(),
            requestId: req.headers['x-request-id'] || 'unknown'
          }
        });
      }

      // In a real implementation, this would retrieve the file from storage
      // For now, we'll return a placeholder response
      res.status(501).json({
        error: {
          code: 'NOT_IMPLEMENTED',
          message: 'Job-based export download not yet implemented',
          timestamp: new Date().toISOString(),
          requestId: req.headers['x-request-id'] || 'unknown'
        }
      });
    } catch (error) {
      next(error);
    }
  });

  return router;
}
