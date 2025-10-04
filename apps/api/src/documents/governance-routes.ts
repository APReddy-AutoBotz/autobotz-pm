import { Router } from 'express';
import { PrismaClient } from '@prisma/client';
import { DigitalSignatureService } from './digital-signature-service';
import { GovernanceService } from './governance-service';
import { requireAuth, requireOrgAccess } from '../auth/middleware';
import { createDocumentSecurityMiddleware } from './security-middleware';
import { z } from 'zod';

const signatureRequestSchema = z.object({
  reason: z.string().min(1),
  location: z.string().optional(),
  contactInfo: z.string().optional(),
});

const batchSignatureSchema = z.object({
  documentIds: z.array(z.string()),
  reason: z.string().min(1),
});

const governancePolicySchema = z.object({
  name: z.string().min(1),
  description: z.string().min(1),
  rules: z.array(z.object({
    id: z.string(),
    type: z.enum(['APPROVAL_REQUIRED', 'RETENTION_PERIOD', 'ACCESS_CONTROL', 'ENCRYPTION_REQUIRED', 'SIGNATURE_REQUIRED']),
    condition: z.string(),
    action: z.string(),
    parameters: z.record(z.any()),
  })),
  applicableDocumentTypes: z.array(z.string()),
  enforcementLevel: z.enum(['WARNING', 'BLOCKING', 'AUDIT_ONLY']),
  isActive: z.boolean(),
});

const violationStatusSchema = z.object({
  status: z.enum(['ACKNOWLEDGED', 'RESOLVED', 'WAIVED']),
  comments: z.string().optional(),
});

export function createGovernanceRoutes(prisma: PrismaClient): Router {
  const router = Router();
  const signatureService = new DigitalSignatureService(prisma);
  const governanceService = new GovernanceService(prisma);
  const securityMiddleware = createDocumentSecurityMiddleware(prisma);

  // Digital Signature Routes

  // Sign document
  router.post('/:id/sign',
    requireAuth,
    requireOrgAccess,
    securityMiddleware.checkDocumentAccess('APPROVE'),
    async (req, res) => {
      try {
        const { id } = req.params;
        const { id: userId } = req.user!;
        
        const validatedData = signatureRequestSchema.parse(req.body);
        
        const signature = await signatureService.signDocument({
          documentId: id,
          userId,
          ...validatedData,
        });

        res.json({
          success: true,
          signature,
          message: 'Document signed successfully'
        });
      } catch (error) {
        console.error('Sign document error:', error);
        if (error instanceof z.ZodError) {
          return res.status(400).json({
            error: {
              code: 'VALIDATION_ERROR',
              message: 'Invalid signature request',
              details: error.errors,
              timestamp: new Date().toISOString(),
            }
          });
        }
        res.status(500).json({
          error: {
            code: 'SIGNATURE_FAILED',
            message: error instanceof Error ? error.message : 'Failed to sign document',
            timestamp: new Date().toISOString(),
          }
        });
      }
    }
  );

  // Verify document signature
  router.get('/:id/signature/verify',
    requireAuth,
    requireOrgAccess,
    securityMiddleware.checkDocumentAccess('READ'),
    async (req, res) => {
      try {
        const { id } = req.params;
        
        const verification = await signatureService.verifySignature(id);

        res.json({
          success: true,
          verification
        });
      } catch (error) {
        console.error('Verify signature error:', error);
        res.status(500).json({
          error: {
            code: 'SIGNATURE_VERIFICATION_FAILED',
            message: error instanceof Error ? error.message : 'Failed to verify signature',
            timestamp: new Date().toISOString(),
          }
        });
      }
    }
  );

  // Create timestamped signature
  router.post('/:id/timestamp-sign',
    requireAuth,
    requireOrgAccess,
    securityMiddleware.checkDocumentAccess('APPROVE'),
    async (req, res) => {
      try {
        const { id } = req.params;
        const { id: userId } = req.user!;
        const { reason } = req.body;

        if (!reason) {
          return res.status(400).json({
            error: {
              code: 'MISSING_REASON',
              message: 'Reason is required for timestamped signature',
              timestamp: new Date().toISOString(),
            }
          });
        }
        
        const signature = await signatureService.createTimestampedSignature(id, userId, reason);

        res.json({
          success: true,
          signature,
          message: 'Timestamped signature created successfully'
        });
      } catch (error) {
        console.error('Timestamped signature error:', error);
        res.status(500).json({
          error: {
            code: 'TIMESTAMP_SIGNATURE_FAILED',
            message: error instanceof Error ? error.message : 'Failed to create timestamped signature',
            timestamp: new Date().toISOString(),
          }
        });
      }
    }
  );

  // Batch sign documents
  router.post('/batch-sign',
    requireAuth,
    requireOrgAccess,
    async (req, res) => {
      try {
        const { id: userId } = req.user!;
        
        const validatedData = batchSignatureSchema.parse(req.body);
        
        const results = await signatureService.batchSignDocuments(
          validatedData.documentIds,
          userId,
          validatedData.reason
        );

        res.json({
          success: true,
          results,
          totalDocuments: results.length,
          successfulSigns: results.filter(r => r.success).length,
          failedSigns: results.filter(r => !r.success).length,
        });
      } catch (error) {
        console.error('Batch sign error:', error);
        if (error instanceof z.ZodError) {
          return res.status(400).json({
            error: {
              code: 'VALIDATION_ERROR',
              message: 'Invalid batch signature request',
              details: error.errors,
              timestamp: new Date().toISOString(),
            }
          });
        }
        res.status(500).json({
          error: {
            code: 'BATCH_SIGNATURE_FAILED',
            message: error instanceof Error ? error.message : 'Failed to batch sign documents',
            timestamp: new Date().toISOString(),
          }
        });
      }
    }
  );

  // Get signature history
  router.get('/:id/signature/history',
    requireAuth,
    requireOrgAccess,
    securityMiddleware.checkDocumentAccess('READ'),
    async (req, res) => {
      try {
        const { id } = req.params;
        
        const history = await signatureService.getSignatureHistory(id);

        res.json({
          success: true,
          history,
          total: history.length
        });
      } catch (error) {
        console.error('Get signature history error:', error);
        res.status(500).json({
          error: {
            code: 'SIGNATURE_HISTORY_FAILED',
            message: error instanceof Error ? error.message : 'Failed to get signature history',
            timestamp: new Date().toISOString(),
          }
        });
      }
    }
  );

  // Validate signature compliance
  router.get('/:id/signature/compliance/:type',
    requireAuth,
    requireOrgAccess,
    securityMiddleware.checkDocumentAccess('READ'),
    async (req, res) => {
      try {
        const { id, type } = req.params;
        
        if (!['SOX', 'GDPR', 'HIPAA', 'FDA'].includes(type)) {
          return res.status(400).json({
            error: {
              code: 'INVALID_COMPLIANCE_TYPE',
              message: 'Compliance type must be SOX, GDPR, HIPAA, or FDA',
              timestamp: new Date().toISOString(),
            }
          });
        }
        
        const validation = await signatureService.validateSignatureCompliance(
          id,
          type as 'SOX' | 'GDPR' | 'HIPAA' | 'FDA'
        );

        res.json({
          success: true,
          validation
        });
      } catch (error) {
        console.error('Validate signature compliance error:', error);
        res.status(500).json({
          error: {
            code: 'SIGNATURE_COMPLIANCE_VALIDATION_FAILED',
            message: error instanceof Error ? error.message : 'Failed to validate signature compliance',
            timestamp: new Date().toISOString(),
          }
        });
      }
    }
  );

  // Governance Routes

  // Create governance policy
  router.post('/governance/policies',
    requireAuth,
    requireOrgAccess,
    async (req, res) => {
      try {
        const { orgId, role } = req.user!;

        // Only admins can create governance policies
        if (role !== 'ADMIN') {
          return res.status(403).json({
            error: {
              code: 'ADMIN_REQUIRED',
              message: 'Administrator privileges required to create governance policies',
              timestamp: new Date().toISOString(),
            }
          });
        }
        
        const validatedData = governancePolicySchema.parse(req.body);
        
        const policy = await governanceService.createGovernancePolicy(validatedData, orgId);

        res.json({
          success: true,
          policy,
          message: 'Governance policy created successfully'
        });
      } catch (error) {
        console.error('Create governance policy error:', error);
        if (error instanceof z.ZodError) {
          return res.status(400).json({
            error: {
              code: 'VALIDATION_ERROR',
              message: 'Invalid governance policy data',
              details: error.errors,
              timestamp: new Date().toISOString(),
            }
          });
        }
        res.status(500).json({
          error: {
            code: 'GOVERNANCE_POLICY_CREATE_FAILED',
            message: error instanceof Error ? error.message : 'Failed to create governance policy',
            timestamp: new Date().toISOString(),
          }
        });
      }
    }
  );

  // Get governance policies
  router.get('/governance/policies',
    requireAuth,
    requireOrgAccess,
    async (req, res) => {
      try {
        const { orgId } = req.user!;
        
        const policies = await governanceService.getGovernancePolicies(orgId);

        res.json({
          success: true,
          policies,
          total: policies.length
        });
      } catch (error) {
        console.error('Get governance policies error:', error);
        res.status(500).json({
          error: {
            code: 'GET_GOVERNANCE_POLICIES_FAILED',
            message: error instanceof Error ? error.message : 'Failed to get governance policies',
            timestamp: new Date().toISOString(),
          }
        });
      }
    }
  );

  // Evaluate document governance
  router.get('/:id/governance',
    requireAuth,
    requireOrgAccess,
    securityMiddleware.checkDocumentAccess('READ'),
    async (req, res) => {
      try {
        const { id } = req.params;
        const { orgId } = req.user!;
        
        const evaluation = await governanceService.evaluateDocumentGovernance(id, orgId);

        res.json({
          success: true,
          evaluation
        });
      } catch (error) {
        console.error('Evaluate document governance error:', error);
        res.status(500).json({
          error: {
            code: 'GOVERNANCE_EVALUATION_FAILED',
            message: error instanceof Error ? error.message : 'Failed to evaluate document governance',
            timestamp: new Date().toISOString(),
          }
        });
      }
    }
  );

  // Generate governance report
  router.get('/governance/report',
    requireAuth,
    requireOrgAccess,
    async (req, res) => {
      try {
        const { orgId } = req.user!;
        
        const report = await governanceService.generateGovernanceReport(orgId);

        res.json({
          success: true,
          report
        });
      } catch (error) {
        console.error('Generate governance report error:', error);
        res.status(500).json({
          error: {
            code: 'GOVERNANCE_REPORT_FAILED',
            message: error instanceof Error ? error.message : 'Failed to generate governance report',
            timestamp: new Date().toISOString(),
          }
        });
      }
    }
  );

  // Create default governance policies
  router.post('/governance/policies/defaults',
    requireAuth,
    requireOrgAccess,
    async (req, res) => {
      try {
        const { orgId, role } = req.user!;

        // Only admins can create default policies
        if (role !== 'ADMIN') {
          return res.status(403).json({
            error: {
              code: 'ADMIN_REQUIRED',
              message: 'Administrator privileges required to create default governance policies',
              timestamp: new Date().toISOString(),
            }
          });
        }
        
        const policies = await governanceService.createDefaultGovernancePolicies(orgId);

        res.json({
          success: true,
          policies,
          created: policies.length,
          message: 'Default governance policies created successfully'
        });
      } catch (error) {
        console.error('Create default governance policies error:', error);
        res.status(500).json({
          error: {
            code: 'DEFAULT_GOVERNANCE_POLICIES_FAILED',
            message: error instanceof Error ? error.message : 'Failed to create default governance policies',
            timestamp: new Date().toISOString(),
          }
        });
      }
    }
  );

  // Get policy violations
  router.get('/governance/violations',
    requireAuth,
    requireOrgAccess,
    async (req, res) => {
      try {
        const { orgId } = req.user!;
        const { status } = req.query;
        
        const violations = await governanceService.getPolicyViolations(
          orgId,
          status as 'OPEN' | 'ACKNOWLEDGED' | 'RESOLVED' | 'WAIVED' | undefined
        );

        res.json({
          success: true,
          violations,
          total: violations.length
        });
      } catch (error) {
        console.error('Get policy violations error:', error);
        res.status(500).json({
          error: {
            code: 'GET_VIOLATIONS_FAILED',
            message: error instanceof Error ? error.message : 'Failed to get policy violations',
            timestamp: new Date().toISOString(),
          }
        });
      }
    }
  );

  // Update violation status
  router.put('/governance/violations/:violationId',
    requireAuth,
    requireOrgAccess,
    async (req, res) => {
      try {
        const { violationId } = req.params;
        const { id: userId } = req.user!;
        
        const validatedData = violationStatusSchema.parse(req.body);
        
        await governanceService.updateViolationStatus(
          violationId,
          validatedData.status,
          userId,
          validatedData.comments
        );

        res.json({
          success: true,
          message: 'Violation status updated successfully'
        });
      } catch (error) {
        console.error('Update violation status error:', error);
        if (error instanceof z.ZodError) {
          return res.status(400).json({
            error: {
              code: 'VALIDATION_ERROR',
              message: 'Invalid violation status data',
              details: error.errors,
              timestamp: new Date().toISOString(),
            }
          });
        }
        res.status(500).json({
          error: {
            code: 'UPDATE_VIOLATION_STATUS_FAILED',
            message: error instanceof Error ? error.message : 'Failed to update violation status',
            timestamp: new Date().toISOString(),
          }
        });
      }
    }
  );

  // Enforce governance policy
  router.post('/:id/governance/enforce',
    requireAuth,
    requireOrgAccess,
    securityMiddleware.checkDocumentAccess('WRITE'),
    async (req, res) => {
      try {
        const { id } = req.params;
        const { id: userId, orgId } = req.user!;
        const { operation } = req.body;

        if (!operation || !['CREATE', 'UPDATE', 'DELETE', 'PUBLISH'].includes(operation)) {
          return res.status(400).json({
            error: {
              code: 'INVALID_OPERATION',
              message: 'Operation must be CREATE, UPDATE, DELETE, or PUBLISH',
              timestamp: new Date().toISOString(),
            }
          });
        }
        
        const enforcement = await governanceService.enforceGovernancePolicy(
          id,
          operation,
          userId,
          orgId
        );

        res.json({
          success: true,
          enforcement
        });
      } catch (error) {
        console.error('Enforce governance policy error:', error);
        res.status(500).json({
          error: {
            code: 'GOVERNANCE_ENFORCEMENT_FAILED',
            message: error instanceof Error ? error.message : 'Failed to enforce governance policy',
            timestamp: new Date().toISOString(),
          }
        });
      }
    }
  );

  return router;
}
