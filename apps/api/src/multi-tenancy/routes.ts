import { Router } from 'express';
import { z } from 'zod';
import { MultiTenancyService } from './service';
import { DataExportService } from './data-export';
import { authMiddleware } from '../auth/middleware';
import { validateRequest } from '../middleware/validation';
import { logger } from '../lib/logger';

const router = Router();

// Apply authentication to all routes
router.use(authMiddleware);

// Validation schemas
const softDeleteSchema = z.object({
  retentionDays: z.number().min(1).max(365).default(30),
  enableRestore: z.boolean().default(true),
  purgeAfterDays: z.number().min(1).max(2555).default(90) // 7 years max
});

const restoreSchema = z.object({
  restorePoint: z.string().datetime().optional()
});

const exportSchema = z.object({
  format: z.enum(['json', 'csv', 'xml']).default('json'),
  includeDeleted: z.boolean().default(false),
  dateRange: z.object({
    start: z.string().datetime(),
    end: z.string().datetime()
  }).optional(),
  entities: z.array(z.string()).optional()
});

/**
 * GET /api/multi-tenancy/isolation/validate
 * Validate tenant isolation for current organization
 */
router.get('/isolation/validate', async (req, res) => {
  try {
    const orgId = req.user!.orgId;
    
    const result = await MultiTenancyService.validateTenantIsolation(orgId);
    
    res.json({
      success: true,
      data: result
    });
  } catch (error) {
    logger.error('Tenant isolation validation failed', { 
      error: error instanceof Error ? error.message : 'Unknown error',
      orgId: req.user?.orgId 
    });
    
    res.status(500).json({
      error: 'VALIDATION_FAILED',
      message: 'Failed to validate tenant isolation'
    });
  }
});

/**
 * POST /api/multi-tenancy/soft-delete
 * Soft delete current organization (admin only)
 */
router.post('/soft-delete', 
  validateRequest({ body: softDeleteSchema }),
  async (req, res) => {
    try {
      const orgId = req.user!.orgId;
      const userId = req.user!.id;
      
      // Check if user is admin
      if (req.user!.role !== 'ADMIN' && req.user!.role !== 'OWNER') {
        return res.status(403).json({
          error: 'INSUFFICIENT_PERMISSIONS',
          message: 'Only organization admins can delete organizations'
        });
      }

      const options = req.body;
      
      await MultiTenancyService.softDeleteOrganization(orgId, userId, options);
      
      res.json({
        success: true,
        message: 'Organization soft deleted successfully',
        data: {
          orgId,
          deletedBy: userId,
          retentionDays: options.retentionDays
        }
      });
    } catch (error) {
      logger.error('Soft delete failed', { 
        error: error instanceof Error ? error.message : 'Unknown error',
        orgId: req.user?.orgId 
      });
      
      res.status(500).json({
        error: 'SOFT_DELETE_FAILED',
        message: 'Failed to soft delete organization'
      });
    }
  }
);

/**
 * POST /api/multi-tenancy/restore
 * Restore soft-deleted organization (admin only)
 */
router.post('/restore',
  validateRequest({ body: restoreSchema }),
  async (req, res) => {
    try {
      const orgId = req.user!.orgId;
      
      // Check if user is admin
      if (req.user!.role !== 'ADMIN' && req.user!.role !== 'OWNER') {
        return res.status(403).json({
          error: 'INSUFFICIENT_PERMISSIONS',
          message: 'Only organization admins can restore organizations'
        });
      }

      const restorePoint = req.body.restorePoint ? new Date(req.body.restorePoint) : undefined;
      
      await MultiTenancyService.restoreOrganization({
        orgId,
        entityType: 'Organization',
        entityId: orgId,
        restorePoint
      });
      
      res.json({
        success: true,
        message: 'Organization restored successfully',
        data: {
          orgId,
          restoredAt: new Date().toISOString(),
          restorePoint: restorePoint?.toISOString()
        }
      });
    } catch (error) {
      logger.error('Restore failed', { 
        error: error instanceof Error ? error.message : 'Unknown error',
        orgId: req.user?.orgId 
      });
      
      res.status(500).json({
        error: 'RESTORE_FAILED',
        message: error instanceof Error ? error.message : 'Failed to restore organization'
      });
    }
  }
);

/**
 * POST /api/multi-tenancy/export
 * Export all organization data
 */
router.post('/export',
  validateRequest({ body: exportSchema }),
  async (req, res) => {
    try {
      const orgId = req.user!.orgId;
      
      // Check if user has export permissions
      if (req.user!.role !== 'ADMIN' && req.user!.role !== 'OWNER') {
        return res.status(403).json({
          error: 'INSUFFICIENT_PERMISSIONS',
          message: 'Only organization admins can export data'
        });
      }

      const exportRequest = {
        orgId,
        ...req.body,
        dateRange: req.body.dateRange ? {
          start: new Date(req.body.dateRange.start),
          end: new Date(req.body.dateRange.end)
        } : undefined
      };
      
      const exportData = await DataExportService.exportCompleteOrganizationData(exportRequest);
      
      // Format the data based on requested format
      const formattedData = DataExportService.formatExportData(exportData, req.body.format);
      
      // Set appropriate headers for download
      const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
      const filename = `org-${orgId}-export-${timestamp}.${req.body.format}`;
      
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
      res.setHeader('Content-Type', this.getContentType(req.body.format));
      
      res.send(formattedData);
    } catch (error) {
      logger.error('Data export failed', { 
        error: error instanceof Error ? error.message : 'Unknown error',
        orgId: req.user?.orgId 
      });
      
      res.status(500).json({
        error: 'EXPORT_FAILED',
        message: 'Failed to export organization data'
      });
    }
  }
);

/**
 * GET /api/multi-tenancy/organization/context
 * Get current organization context and region information
 */
router.get('/organization/context', async (req, res) => {
  try {
    const orgId = req.user!.orgId;
    
    const context = await MultiTenancyService.getOrganizationContext(orgId);
    
    if (!context) {
      return res.status(404).json({
        error: 'ORGANIZATION_NOT_FOUND',
        message: 'Organization not found or has been deleted'
      });
    }
    
    res.json({
      success: true,
      data: {
        orgId: context.id,
        name: context.name,
        region: context.region,
        dataRegion: context.dataRegion,
        settings: context.settings,
        retentionPolicy: context.retentionPolicy
      }
    });
  } catch (error) {
    logger.error('Failed to get organization context', { 
      error: error instanceof Error ? error.message : 'Unknown error',
      orgId: req.user?.orgId 
    });
    
    res.status(500).json({
      error: 'CONTEXT_FETCH_FAILED',
      message: 'Failed to get organization context'
    });
  }
});

/**
 * GET /api/multi-tenancy/audit/cross-org-attempts
 * Get recent cross-organization access attempts (admin only)
 */
router.get('/audit/cross-org-attempts', async (req, res) => {
  try {
    const orgId = req.user!.orgId;
    
    // Check if user is admin
    if (req.user!.role !== 'ADMIN' && req.user!.role !== 'OWNER') {
      return res.status(403).json({
        error: 'INSUFFICIENT_PERMISSIONS',
        message: 'Only organization admins can view audit logs'
      });
    }

    // This would query for suspicious cross-org access attempts
    // Implementation would depend on how violations are tracked
    const attempts = []; // Placeholder
    
    res.json({
      success: true,
      data: attempts
    });
  } catch (error) {
    logger.error('Failed to get cross-org attempts', { 
      error: error instanceof Error ? error.message : 'Unknown error',
      orgId: req.user?.orgId 
    });
    
    res.status(500).json({
      error: 'AUDIT_FETCH_FAILED',
      message: 'Failed to get cross-org access attempts'
    });
  }
});

// Helper function to get content type for export format
function getContentType(format: string): string {
  switch (format) {
    case 'json':
      return 'application/json';
    case 'csv':
      return 'text/csv';
    case 'xml':
      return 'application/xml';
    default:
      return 'application/octet-stream';
  }
}

export { router as multiTenancyRoutes };