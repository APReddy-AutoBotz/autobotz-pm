import { Router } from 'express';
import { PrismaClient } from '@prisma/client';
import { requireAuth, requireOrgAccess } from '../auth/middleware.js';
import { ImportService } from './service.js';
import { importDataSchema, importJobSchema } from './validation.js';

export function createImportRoutes(prisma: PrismaClient): Router {
  const router = Router();
  const importService = new ImportService(prisma);

  // Apply authentication to all import routes
  router.use(requireAuth);

  // POST /import - Import data directly
  router.post('/', requireOrgAccess, async (req, res, next) => {
    try {
      const { data, options } = importDataSchema.parse(req.body);
      const orgId = req.user!.orgId;
      const userId = req.user!.userId;

      const result = await importService.importData(orgId, userId, data, options);

      // Enhanced audit logging
      await prisma.auditLog.create({
        data: {
          action: 'IMPORT_DATA',
          entityType: 'Organization',
          entityId: orgId,
          changes: JSON.stringify({
            format: options.format,
            preview: options.preview,
            imported: result.imported,
            errorCount: result.errors.filter(e => e.severity === 'error').length,
            warningCount: result.errors.filter(e => e.severity === 'warning').length + (result.warnings?.length || 0),
            validationSummary: result.validationSummary,
            processingTime: result.processingTime,
            options: {
              skipInvalidRows: options.skipInvalidRows,
              batchSize: options.batchSize,
              createMissingProjects: options.createMissingProjects,
              createMissingBoards: options.createMissingBoards,
              createMissingLists: options.createMissingLists
            }
          }),
          userId,
          orgId
        }
      });

      // Return appropriate status based on result
      if (result.success) {
        const hasWarnings = result.errors.some(e => e.severity === 'warning') || (result.warnings && result.warnings.length > 0);
        res.status(200).json({
          success: true,
          message: hasWarnings ? 'Data imported successfully with warnings' : 'Data imported successfully',
          result
        });
      } else {
        const hasErrors = result.errors.some(e => e.severity === 'error');
        res.status(hasErrors ? 400 : 200).json({
          success: false,
          message: hasErrors ? 'Import failed with errors' : 'Import completed with warnings',
          result
        });
      }
    } catch (error) {
      next(error);
    }
  });

  // POST /import/preview - Preview import data
  router.post('/preview', requireOrgAccess, async (req, res, next) => {
    try {
      const { data, options } = importDataSchema.parse(req.body);
      const orgId = req.user!.orgId;
      const userId = req.user!.userId;

      // Force preview mode
      const previewOptions = { ...options, preview: true };
      const result = await importService.importData(orgId, userId, data, previewOptions);

      res.json({
        success: true,
        message: 'Preview generated successfully',
        preview: result.preview,
        errors: result.errors
      });
    } catch (error) {
      next(error);
    }
  });

  // POST /import/job - Create import job (for large datasets)
  router.post('/job', requireOrgAccess, async (req, res, next) => {
    try {
      const { data, options } = importJobSchema.parse(req.body);
      const orgId = req.user!.orgId;
      const userId = req.user!.userId;

      const jobId = await importService.createImportJob(orgId, userId, data, options);

      res.status(202).json({
        jobId,
        status: 'created',
        message: 'Import job created successfully',
        statusUrl: `/import/job/${jobId}/status`
      });
    } catch (error) {
      next(error);
    }
  });

  // GET /import/job/:jobId/status - Get import job status
  router.get('/job/:jobId/status', requireOrgAccess, async (req, res, next) => {
    try {
      const { jobId } = req.params;
      
      // Validate jobId format
      if (!jobId.match(/^import_\d+_[a-z0-9]+$/)) {
        return res.status(400).json({
          error: {
            code: 'INVALID_JOB_ID',
            message: 'Invalid job ID format',
            timestamp: new Date().toISOString(),
            requestId: req.headers['x-request-id'] || 'unknown'
          }
        });
      }

      const status = await importService.getImportJobStatus(jobId);

      res.json({
        jobId,
        ...status
      });
    } catch (error) {
      next(error);
    }
  });

  // POST /import/validate - Validate import data without importing
  router.post('/validate', requireOrgAccess, async (req, res, next) => {
    try {
      const { data, options } = importDataSchema.parse(req.body);
      const orgId = req.user!.orgId;
      const userId = req.user!.userId;

      // Force validation-only mode
      const validationOptions = { ...options, validateOnly: true };
      const result = await importService.importData(orgId, userId, data, validationOptions);

      res.json({
        success: true,
        message: 'Validation completed',
        validation: {
          isValid: result.success,
          summary: result.validationSummary,
          errors: result.errors.filter(e => e.severity === 'error'),
          warnings: result.errors.filter(e => e.severity === 'warning').concat(result.warnings || []),
          estimatedTime: result.estimatedTime
        }
      });
    } catch (error) {
      next(error);
    }
  });

  // GET /import/field-mapping - Get suggested field mapping for CSV headers
  router.post('/field-mapping', requireOrgAccess, async (req, res, next) => {
    try {
      const { headers } = req.body;
      
      if (!Array.isArray(headers)) {
        return res.status(400).json({
          error: {
            code: 'INVALID_HEADERS',
            message: 'Headers must be an array of strings',
            timestamp: new Date().toISOString(),
            requestId: req.headers['x-request-id'] || 'unknown'
          }
        });
      }

      // Create a temporary import service instance to access the mapping logic
      const tempService = new ImportService(prisma);
      const mapping = (tempService as any).getDefaultFieldMapping(headers);

      res.json({
        suggestedMapping: mapping,
        availableFields: [
          'title',
          'description', 
          'status',
          'priority',
          'dueDate',
          'assigneeEmail',
          'projectName',
          'boardName',
          'listName'
        ]
      });
    } catch (error) {
      next(error);
    }
  });

  return router;
}
