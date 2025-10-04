import { Router } from 'express';
import { PrismaClient } from '@prisma/client';
import { DocumentSecurityService } from './security-service';
import { ComplianceService } from './compliance-service';
import { createDocumentSecurityMiddleware } from './security-middleware';
import { requireAuth, requireOrgAccess } from '../auth/middleware';
import { z } from 'zod';

const securityConfigSchema = z.object({
  securityLevel: z.enum(['PUBLIC', 'INTERNAL', 'CONFIDENTIAL', 'RESTRICTED']),
  accessLevel: z.enum(['ORGANIZATION', 'PROJECT', 'AUTHOR_ONLY', 'CUSTOM']),
  isEncrypted: z.boolean(),
  watermark: z.string().optional(),
  approvalRequired: z.boolean(),
  complianceFlags: z.object({
    sox: z.boolean().optional(),
    gdpr: z.boolean().optional(),
    hipaa: z.boolean().optional(),
    iso27001: z.boolean().optional(),
  }).optional(),
  retentionPolicy: z.object({
    retentionPeriodDays: z.number().min(1),
    autoArchive: z.boolean(),
    autoDelete: z.boolean(),
    archiveAfterDays: z.number().optional(),
    deleteAfterDays: z.number().optional(),
  }).optional(),
});

const permissionSchema = z.object({
  userId: z.string().optional(),
  role: z.string().optional(),
  permission: z.enum(['READ', 'WRITE', 'DELETE', 'APPROVE', 'EXPORT']),
  expiresAt: z.string().datetime().optional(),
});

const approvalSchema = z.object({
  status: z.enum(['APPROVED', 'REJECTED']),
  comments: z.string().optional(),
  signature: z.string().optional(),
});

const complianceTemplateSchema = z.object({
  name: z.string().min(1),
  type: z.string().min(1),
  requirements: z.array(z.object({
    id: z.string(),
    name: z.string(),
    description: z.string(),
    mandatory: z.boolean(),
    category: z.string(),
  })),
  retentionPolicy: z.object({
    retentionPeriodDays: z.number().min(1),
    autoArchive: z.boolean(),
    autoDelete: z.boolean(),
    archiveAfterDays: z.number().optional(),
    deleteAfterDays: z.number().optional(),
  }),
});

export function createDocumentSecurityRoutes(prisma: PrismaClient): Router {
  const router = Router();
  const securityService = new DocumentSecurityService(prisma);
  const complianceService = new ComplianceService(prisma);
  const securityMiddleware = createDocumentSecurityMiddleware(prisma);

  // Apply security configuration to document
  router.put('/:id/security', 
    requireAuth,
    requireOrgAccess,
    securityMiddleware.checkDocumentAccess('WRITE'),
    async (req, res) => {
      try {
        const { id } = req.params;
        const { orgId, id: userId } = req.user!;
        
        const validatedData = securityConfigSchema.parse(req.body);
        
        const result = await securityService.applySecurityConfig(
          id,
          validatedData,
          userId,
          orgId
        );

        res.json({
          success: true,
          document: result,
          message: 'Security configuration applied successfully'
        });
      } catch (error) {
        console.error('Apply security config error:', error);
        if (error instanceof z.ZodError) {
          return res.status(400).json({
            error: {
              code: 'VALIDATION_ERROR',
              message: 'Invalid security configuration',
              details: error.errors,
              timestamp: new Date().toISOString(),
            }
          });
        }
        res.status(500).json({
          error: {
            code: 'SECURITY_CONFIG_FAILED',
            message: error instanceof Error ? error.message : 'Failed to apply security configuration',
            timestamp: new Date().toISOString(),
          }
        });
      }
    }
  );

  // Grant permission to user or role
  router.post('/:id/permissions',
    requireAuth,
    requireOrgAccess,
    securityMiddleware.checkDocumentAccess('WRITE'),
    async (req, res) => {
      try {
        const { id } = req.params;
        const { orgId, id: userId } = req.user!;
        
        const validatedData = permissionSchema.parse(req.body);
        
        const permission = {
          ...validatedData,
          expiresAt: validatedData.expiresAt ? new Date(validatedData.expiresAt) : undefined,
        };

        const result = await securityService.grantPermission(
          id,
          permission,
          userId,
          orgId
        );

        res.json({
          success: true,
          permission: result,
          message: 'Permission granted successfully'
        });
      } catch (error) {
        console.error('Grant permission error:', error);
        if (error instanceof z.ZodError) {
          return res.status(400).json({
            error: {
              code: 'VALIDATION_ERROR',
              message: 'Invalid permission data',
              details: error.errors,
              timestamp: new Date().toISOString(),
            }
          });
        }
        res.status(500).json({
          error: {
            code: 'PERMISSION_GRANT_FAILED',
            message: error instanceof Error ? error.message : 'Failed to grant permission',
            timestamp: new Date().toISOString(),
          }
        });
      }
    }
  );

  // Revoke permission from user or role
  router.delete('/:id/permissions',
    requireAuth,
    requireOrgAccess,
    securityMiddleware.checkDocumentAccess('WRITE'),
    async (req, res) => {
      try {
        const { id } = req.params;
        const { userId, role, permission } = req.query;
        const { orgId, id: revokedBy } = req.user!;

        if (!permission) {
          return res.status(400).json({
            error: {
              code: 'MISSING_PERMISSION',
              message: 'Permission type is required',
              timestamp: new Date().toISOString(),
            }
          });
        }

        const result = await securityService.revokePermission(
          id,
          userId as string,
          role as string,
          permission as string,
          revokedBy,
          orgId
        );

        res.json({
          success: true,
          result,
          message: 'Permission revoked successfully'
        });
      } catch (error) {
        console.error('Revoke permission error:', error);
        res.status(500).json({
          error: {
            code: 'PERMISSION_REVOKE_FAILED',
            message: error instanceof Error ? error.message : 'Failed to revoke permission',
            timestamp: new Date().toISOString(),
          }
        });
      }
    }
  );

  // Get document permissions
  router.get('/:id/permissions',
    requireAuth,
    requireOrgAccess,
    securityMiddleware.checkDocumentAccess('READ'),
    async (req, res) => {
      try {
        const { id } = req.params;
        const { orgId } = req.user!;

        const permissions = await securityService.getDocumentPermissions(id, orgId);

        res.json({
          success: true,
          permissions,
          total: permissions.length
        });
      } catch (error) {
        console.error('Get permissions error:', error);
        res.status(500).json({
          error: {
            code: 'GET_PERMISSIONS_FAILED',
            message: error instanceof Error ? error.message : 'Failed to get permissions',
            timestamp: new Date().toISOString(),
          }
        });
      }
    }
  );

  // Get document access logs
  router.get('/:id/access-logs',
    requireAuth,
    requireOrgAccess,
    securityMiddleware.checkDocumentAccess('READ'),
    async (req, res) => {
      try {
        const { id } = req.params;
        const { orgId } = req.user!;
        const limit = parseInt(req.query.limit as string) || 50;
        const offset = parseInt(req.query.offset as string) || 0;

        const result = await securityService.getDocumentAccessLogs(id, orgId, limit, offset);

        res.json({
          success: true,
          ...result
        });
      } catch (error) {
        console.error('Get access logs error:', error);
        res.status(500).json({
          error: {
            code: 'GET_ACCESS_LOGS_FAILED',
            message: error instanceof Error ? error.message : 'Failed to get access logs',
            timestamp: new Date().toISOString(),
          }
        });
      }
    }
  );

  // Create approval workflow
  router.post('/:id/approvals',
    requireAuth,
    requireOrgAccess,
    securityMiddleware.checkDocumentAccess('WRITE'),
    async (req, res) => {
      try {
        const { id } = req.params;
        const { approverIds } = req.body;
        const { orgId, id: userId } = req.user!;

        if (!Array.isArray(approverIds) || approverIds.length === 0) {
          return res.status(400).json({
            error: {
              code: 'INVALID_APPROVERS',
              message: 'At least one approver ID is required',
              timestamp: new Date().toISOString(),
            }
          });
        }

        const approvals = await securityService.createApprovalWorkflow(
          id,
          approverIds,
          userId,
          orgId
        );

        res.json({
          success: true,
          approvals,
          message: 'Approval workflow created successfully'
        });
      } catch (error) {
        console.error('Create approval workflow error:', error);
        res.status(500).json({
          error: {
            code: 'APPROVAL_WORKFLOW_FAILED',
            message: error instanceof Error ? error.message : 'Failed to create approval workflow',
            timestamp: new Date().toISOString(),
          }
        });
      }
    }
  );

  // Process document approval
  router.put('/:id/approvals/:approverId',
    requireAuth,
    requireOrgAccess,
    async (req, res) => {
      try {
        const { id, approverId } = req.params;
        const { orgId } = req.user!;
        
        const validatedData = approvalSchema.parse(req.body);

        const result = await securityService.processApproval(
          id,
          approverId,
          validatedData.status,
          validatedData.comments,
          validatedData.signature,
          orgId
        );

        res.json({
          success: true,
          approval: result,
          message: 'Approval processed successfully'
        });
      } catch (error) {
        console.error('Process approval error:', error);
        if (error instanceof z.ZodError) {
          return res.status(400).json({
            error: {
              code: 'VALIDATION_ERROR',
              message: 'Invalid approval data',
              details: error.errors,
              timestamp: new Date().toISOString(),
            }
          });
        }
        res.status(500).json({
          error: {
            code: 'APPROVAL_PROCESS_FAILED',
            message: error instanceof Error ? error.message : 'Failed to process approval',
            timestamp: new Date().toISOString(),
          }
        });
      }
    }
  );

  // Get secure document content
  router.get('/:id/secure-content',
    requireAuth,
    requireOrgAccess,
    securityMiddleware.logDocumentAccess(),
    securityMiddleware.addSecurityHeaders(),
    async (req, res) => {
      try {
        const { id } = req.params;
        const { id: userId, role } = req.user!;
        
        const ipAddress = req.ip || req.connection.remoteAddress || 'unknown';
        const userAgent = req.get('User-Agent') || 'unknown';

        const context = {
          userId,
          userRole: role,
          ipAddress,
          userAgent,
        };

        const document = await securityService.getSecureDocumentContent(id, userId, context);

        res.json({
          success: true,
          document
        });
      } catch (error) {
        console.error('Get secure content error:', error);
        res.status(error instanceof Error && error.message === 'Access denied' ? 403 : 500).json({
          error: {
            code: error instanceof Error && error.message === 'Access denied' ? 'ACCESS_DENIED' : 'GET_CONTENT_FAILED',
            message: error instanceof Error ? error.message : 'Failed to get document content',
            timestamp: new Date().toISOString(),
          }
        });
      }
    }
  );

  // Compliance routes

  // Create compliance template
  router.post('/compliance/templates',
    requireAuth,
    requireOrgAccess,
    async (req, res) => {
      try {
        const { orgId } = req.user!;
        const validatedData = complianceTemplateSchema.parse(req.body);

        const template = await complianceService.createComplianceTemplate(
          validatedData.name,
          validatedData.type,
          validatedData.requirements,
          validatedData.retentionPolicy,
          orgId
        );

        res.json({
          success: true,
          template,
          message: 'Compliance template created successfully'
        });
      } catch (error) {
        console.error('Create compliance template error:', error);
        if (error instanceof z.ZodError) {
          return res.status(400).json({
            error: {
              code: 'VALIDATION_ERROR',
              message: 'Invalid template data',
              details: error.errors,
              timestamp: new Date().toISOString(),
            }
          });
        }
        res.status(500).json({
          error: {
            code: 'TEMPLATE_CREATE_FAILED',
            message: error instanceof Error ? error.message : 'Failed to create compliance template',
            timestamp: new Date().toISOString(),
          }
        });
      }
    }
  );

  // Get compliance templates
  router.get('/compliance/templates',
    requireAuth,
    requireOrgAccess,
    async (req, res) => {
      try {
        const { orgId } = req.user!;
        const { type } = req.query;

        const templates = await complianceService.getComplianceTemplates(orgId, type as string);

        res.json({
          success: true,
          templates,
          total: templates.length
        });
      } catch (error) {
        console.error('Get compliance templates error:', error);
        res.status(500).json({
          error: {
            code: 'GET_TEMPLATES_FAILED',
            message: error instanceof Error ? error.message : 'Failed to get compliance templates',
            timestamp: new Date().toISOString(),
          }
        });
      }
    }
  );

  // Apply compliance template to document
  router.post('/:id/compliance/:templateId',
    requireAuth,
    requireOrgAccess,
    securityMiddleware.checkDocumentAccess('WRITE'),
    async (req, res) => {
      try {
        const { id, templateId } = req.params;
        const { orgId } = req.user!;

        const result = await complianceService.applyComplianceTemplate(id, templateId, orgId);

        res.json({
          success: true,
          result,
          message: 'Compliance template applied successfully'
        });
      } catch (error) {
        console.error('Apply compliance template error:', error);
        res.status(500).json({
          error: {
            code: 'COMPLIANCE_APPLY_FAILED',
            message: error instanceof Error ? error.message : 'Failed to apply compliance template',
            timestamp: new Date().toISOString(),
          }
        });
      }
    }
  );

  // Check document compliance
  router.get('/:id/compliance',
    requireAuth,
    requireOrgAccess,
    securityMiddleware.checkDocumentAccess('READ'),
    async (req, res) => {
      try {
        const { id } = req.params;
        const { orgId } = req.user!;

        const compliance = await complianceService.checkDocumentCompliance(id, orgId);

        res.json({
          success: true,
          compliance
        });
      } catch (error) {
        console.error('Check compliance error:', error);
        res.status(500).json({
          error: {
            code: 'COMPLIANCE_CHECK_FAILED',
            message: error instanceof Error ? error.message : 'Failed to check document compliance',
            timestamp: new Date().toISOString(),
          }
        });
      }
    }
  );

  // Generate compliance report
  router.get('/compliance/report',
    requireAuth,
    requireOrgAccess,
    async (req, res) => {
      try {
        const { orgId } = req.user!;

        const report = await complianceService.generateComplianceReport(orgId);

        res.json({
          success: true,
          report
        });
      } catch (error) {
        console.error('Generate compliance report error:', error);
        res.status(500).json({
          error: {
            code: 'COMPLIANCE_REPORT_FAILED',
            message: error instanceof Error ? error.message : 'Failed to generate compliance report',
            timestamp: new Date().toISOString(),
          }
        });
      }
    }
  );

  // Execute retention policy actions
  router.post('/compliance/retention/execute',
    requireAuth,
    requireOrgAccess,
    async (req, res) => {
      try {
        const { orgId, role } = req.user!;
        const { dryRun = true } = req.body;

        // Only admins can execute retention actions
        if (role !== 'ADMIN') {
          return res.status(403).json({
            error: {
              code: 'ADMIN_REQUIRED',
              message: 'Administrator privileges required for retention actions',
              timestamp: new Date().toISOString(),
            }
          });
        }

        const result = await complianceService.executeRetentionActions(orgId, dryRun);

        res.json({
          success: true,
          result,
          message: dryRun ? 'Retention actions simulated' : 'Retention actions executed'
        });
      } catch (error) {
        console.error('Execute retention actions error:', error);
        res.status(500).json({
          error: {
            code: 'RETENTION_EXECUTION_FAILED',
            message: error instanceof Error ? error.message : 'Failed to execute retention actions',
            timestamp: new Date().toISOString(),
          }
        });
      }
    }
  );

  // Create default compliance templates
  router.post('/compliance/templates/defaults',
    requireAuth,
    requireOrgAccess,
    async (req, res) => {
      try {
        const { orgId, role } = req.user!;

        // Only admins can create default templates
        if (role !== 'ADMIN') {
          return res.status(403).json({
            error: {
              code: 'ADMIN_REQUIRED',
              message: 'Administrator privileges required to create default templates',
              timestamp: new Date().toISOString(),
            }
          });
        }

        const templates = await complianceService.createDefaultComplianceTemplates(orgId);

        res.json({
          success: true,
          templates,
          created: templates.length,
          message: 'Default compliance templates created successfully'
        });
      } catch (error) {
        console.error('Create default templates error:', error);
        res.status(500).json({
          error: {
            code: 'DEFAULT_TEMPLATES_FAILED',
            message: error instanceof Error ? error.message : 'Failed to create default compliance templates',
            timestamp: new Date().toISOString(),
          }
        });
      }
    }
  );

  return router;
}
