import { Router } from 'express';
import { JobManager } from './manager';
import { authMiddleware } from '../auth/middleware';
import { logger } from '../lib/logger';
import { IdempotentRequest } from '../middleware/idempotency';

export function createJobRoutes(jobManager: JobManager): Router {
  const router = Router();

  // Apply authentication to all job routes
  router.use(authMiddleware);

  // Get job status
  router.get('/jobs/:jobId', async (req, res) => {
    try {
      const { jobId } = req.params;
      const jobStatus = await jobManager.getJobStatus(jobId);

      if (!jobStatus) {
        return res.status(404).json({
          error: 'Job not found',
          jobId,
        });
      }

      res.json({
        job: jobStatus,
      });
    } catch (error) {
      logger.error('Failed to get job status', {
        jobId: req.params.jobId,
        error: error instanceof Error ? error.message : String(error),
      });

      res.status(500).json({
        error: 'Failed to get job status',
        message: error instanceof Error ? error.message : 'Unknown error',
      });
    }
  });

  // Retry failed job
  router.post('/jobs/:jobId/retry', async (req, res) => {
    try {
      const { jobId } = req.params;
      await jobManager.retryJob(jobId);

      res.json({
        message: 'Job retry initiated',
        jobId,
      });
    } catch (error) {
      logger.error('Failed to retry job', {
        jobId: req.params.jobId,
        error: error instanceof Error ? error.message : String(error),
      });

      if (error instanceof Error && error.message.includes('not found')) {
        return res.status(404).json({
          error: 'Job not found',
          jobId: req.params.jobId,
        });
      }

      res.status(500).json({
        error: 'Failed to retry job',
        message: error instanceof Error ? error.message : 'Unknown error',
      });
    }
  });

  // Remove job
  router.delete('/jobs/:jobId', async (req, res) => {
    try {
      const { jobId } = req.params;
      await jobManager.removeJob(jobId);

      res.json({
        message: 'Job removed',
        jobId,
      });
    } catch (error) {
      logger.error('Failed to remove job', {
        jobId: req.params.jobId,
        error: error instanceof Error ? error.message : String(error),
      });

      if (error instanceof Error && error.message.includes('not found')) {
        return res.status(404).json({
          error: 'Job not found',
          jobId: req.params.jobId,
        });
      }

      res.status(500).json({
        error: 'Failed to remove job',
        message: error instanceof Error ? error.message : 'Unknown error',
      });
    }
  });

  // Create document generation job
  router.post('/jobs/document-generation', async (req: IdempotentRequest, res) => {
    try {
      const { type, notes, templateId, projectId } = req.body;
      const userId = (req as any).user.id;
      const organizationId = (req as any).user.orgId;

      // Validation
      if (!type || !notes) {
        return res.status(400).json({
          error: 'Missing required fields',
          required: ['type', 'notes'],
        });
      }

      if (!['BRD', 'PDD', 'PRD'].includes(type)) {
        return res.status(400).json({
          error: 'Invalid document type',
          validTypes: ['BRD', 'PDD', 'PRD'],
        });
      }

      const jobId = await jobManager.addDocumentGenerationJob(
        {
          type,
          notes,
          templateId,
          projectId,
          userId,
          organizationId,
        },
        req.idempotencyKey
      );

      res.status(202).json({
        message: 'Document generation job created',
        jobId,
        status: 'queued',
      });
    } catch (error) {
      logger.error('Failed to create document generation job', {
        error: error instanceof Error ? error.message : String(error),
        userId: (req as any).user?.id,
        organizationId: (req as any).user?.orgId,
      });

      res.status(500).json({
        error: 'Failed to create document generation job',
        message: error instanceof Error ? error.message : 'Unknown error',
      });
    }
  });

  // Create flow generation job
  router.post('/jobs/flow-generation', async (req: IdempotentRequest, res) => {
    try {
      const { source, input, projectId } = req.body;
      const userId = (req as any).user.id;
      const organizationId = (req as any).user.orgId;

      // Validation
      if (!source || !input) {
        return res.status(400).json({
          error: 'Missing required fields',
          required: ['source', 'input'],
        });
      }

      if (!['notes', 'project'].includes(source)) {
        return res.status(400).json({
          error: 'Invalid source type',
          validSources: ['notes', 'project'],
        });
      }

      const jobId = await jobManager.addFlowGenerationJob(
        {
          source,
          input,
          projectId,
          userId,
          organizationId,
        },
        req.idempotencyKey
      );

      res.status(202).json({
        message: 'Flow generation job created',
        jobId,
        status: 'queued',
      });
    } catch (error) {
      logger.error('Failed to create flow generation job', {
        error: error instanceof Error ? error.message : String(error),
        userId: (req as any).user?.id,
        organizationId: (req as any).user?.orgId,
      });

      res.status(500).json({
        error: 'Failed to create flow generation job',
        message: error instanceof Error ? error.message : 'Unknown error',
      });
    }
  });

  // Create export job
  router.post('/jobs/export', async (req: IdempotentRequest, res) => {
    try {
      const { format, resourceType, resourceId } = req.body;
      const userId = (req as any).user.id;
      const organizationId = (req as any).user.orgId;

      // Validation
      if (!format || !resourceType || !resourceId) {
        return res.status(400).json({
          error: 'Missing required fields',
          required: ['format', 'resourceType', 'resourceId'],
        });
      }

      if (!['pdf', 'docx', 'csv', 'json'].includes(format)) {
        return res.status(400).json({
          error: 'Invalid format',
          validFormats: ['pdf', 'docx', 'csv', 'json'],
        });
      }

      if (!['document', 'project', 'tasks'].includes(resourceType)) {
        return res.status(400).json({
          error: 'Invalid resource type',
          validTypes: ['document', 'project', 'tasks'],
        });
      }

      const jobId = await jobManager.addExportJob(
        {
          format,
          resourceType,
          resourceId,
          userId,
          organizationId,
        },
        req.idempotencyKey
      );

      res.status(202).json({
        message: 'Export job created',
        jobId,
        status: 'queued',
      });
    } catch (error) {
      logger.error('Failed to create export job', {
        error: error instanceof Error ? error.message : String(error),
        userId: (req as any).user?.id,
        organizationId: (req as any).user?.orgId,
      });

      res.status(500).json({
        error: 'Failed to create export job',
        message: error instanceof Error ? error.message : 'Unknown error',
      });
    }
  });

  // Create import job
  router.post('/jobs/import', async (req: IdempotentRequest, res) => {
    try {
      const { format, sourceType, fileData, mapping, projectId } = req.body;
      const userId = (req as any).user.id;
      const organizationId = (req as any).user.orgId;

      // Validation
      if (!format || !sourceType || !fileData) {
        return res.status(400).json({
          error: 'Missing required fields',
          required: ['format', 'sourceType', 'fileData'],
        });
      }

      if (!['csv', 'json'].includes(format)) {
        return res.status(400).json({
          error: 'Invalid format',
          validFormats: ['csv', 'json'],
        });
      }

      if (!['jira', 'trello', 'csv'].includes(sourceType)) {
        return res.status(400).json({
          error: 'Invalid source type',
          validTypes: ['jira', 'trello', 'csv'],
        });
      }

      const jobId = await jobManager.addImportJob(
        {
          format,
          sourceType,
          fileData,
          mapping,
          projectId,
          userId,
          organizationId,
        },
        req.idempotencyKey
      );

      res.status(202).json({
        message: 'Import job created',
        jobId,
        status: 'queued',
      });
    } catch (error) {
      logger.error('Failed to create import job', {
        error: error instanceof Error ? error.message : String(error),
        userId: (req as any).user?.id,
        organizationId: (req as any).user?.orgId,
      });

      res.status(500).json({
        error: 'Failed to create import job',
        message: error instanceof Error ? error.message : 'Unknown error',
      });
    }
  });

  // Get queue health
  router.get('/health/queues', async (req, res) => {
    try {
      const health = await jobManager.getAllQueueHealth();
      
      res.json({
        queues: health,
        timestamp: new Date().toISOString(),
      });
    } catch (error) {
      logger.error('Failed to get queue health', {
        error: error instanceof Error ? error.message : String(error),
      });

      res.status(500).json({
        error: 'Failed to get queue health',
        message: error instanceof Error ? error.message : 'Unknown error',
      });
    }
  });

  // Get system health
  router.get('/health/system', async (req, res) => {
    try {
      const health = await jobManager.getSystemHealth();
      
      res.status(health.isHealthy ? 200 : 503).json(health);
    } catch (error) {
      logger.error('Failed to get system health', {
        error: error instanceof Error ? error.message : String(error),
      });

      res.status(500).json({
        error: 'Failed to get system health',
        message: error instanceof Error ? error.message : 'Unknown error',
        isHealthy: false,
        timestamp: new Date().toISOString(),
      });
    }
  });

  // Get queue metrics
  router.get('/metrics/queues/:queueName', async (req, res) => {
    try {
      const { queueName } = req.params;
      const timeWindow = req.query.timeWindow ? parseInt(req.query.timeWindow as string) : undefined;
      
      const metrics = await jobManager.getQueueMetrics(queueName, timeWindow);
      
      res.json({
        queueName,
        timeWindow: timeWindow || 3600000,
        metrics,
        timestamp: new Date().toISOString(),
      });
    } catch (error) {
      logger.error('Failed to get queue metrics', {
        queueName: req.params.queueName,
        error: error instanceof Error ? error.message : String(error),
      });

      res.status(500).json({
        error: 'Failed to get queue metrics',
        message: error instanceof Error ? error.message : 'Unknown error',
      });
    }
  });

  return router;
}