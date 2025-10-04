import { Router } from 'express';
import { body, param, query } from 'express-validator';
import { authMiddleware } from '../auth/middleware';
import { validateRequest } from '../middleware/validation';
import { GovernanceService } from './service';
import { logger } from '../lib/logger';

const router = Router();
const governanceService = new GovernanceService();

// Apply authentication to all routes
router.use(authMiddleware);

// Governance Policies
router.post('/policies',
  [
    body('name').isString().isLength({ min: 1, max: 255 }),
    body('description').isString().isLength({ max: 1000 }),
    body('documentTypes').isArray().notEmpty(),
    body('requiresApproval').isBoolean(),
    body('approvalWorkflow').isObject(),
    body('complianceRules').isArray()
  ],
  validateRequest,
  async (req, res) => {
    try {
      const policy = await governanceService.createPolicy(req.user.orgId, req.body);
      res.status(201).json({ success: true, data: policy });
    } catch (error) {
      logger.error('Failed to create governance policy', { error, userId: req.user.id });
      res.status(500).json({ 
        success: false, 
        error: 'Failed to create governance policy' 
      });
    }
  }
);

router.get('/policies', async (req, res) => {
  try {
    const policies = await governanceService.getPolicies(req.user.orgId);
    res.json({ success: true, data: policies });
  } catch (error) {
    logger.error('Failed to fetch governance policies', { error, userId: req.user.id });
    res.status(500).json({ 
      success: false, 
      error: 'Failed to fetch governance policies' 
    });
  }
});

router.put('/policies/:policyId',
  [
    param('policyId').isUUID(),
    body('name').optional().isString().isLength({ min: 1, max: 255 }),
    body('description').optional().isString().isLength({ max: 1000 }),
    body('isActive').optional().isBoolean()
  ],
  validateRequest,
  async (req, res) => {
    try {
      const policy = await governanceService.updatePolicy(
        req.params.policyId,
        req.user.orgId,
        req.body
      );
      res.json({ success: true, data: policy });
    } catch (error) {
      logger.error('Failed to update governance policy', { error, userId: req.user.id });
      res.status(500).json({ 
        success: false, 
        error: 'Failed to update governance policy' 
      });
    }
  }
);

// Organization Templates
router.post('/templates',
  [
    body('name').isString().isLength({ min: 1, max: 255 }),
    body('type').isIn(['BRD', 'PDD', 'PRD', 'SRS', 'FRD', 'TRD']),
    body('structure').isObject(),
    body('styling').optional().isObject()
  ],
  validateRequest,
  async (req, res) => {
    try {
      const template = await governanceService.createOrganizationTemplate(
        req.user.orgId,
        req.body
      );
      res.status(201).json({ success: true, data: template });
    } catch (error) {
      logger.error('Failed to create organization template', { error, userId: req.user.id });
      res.status(500).json({ 
        success: false, 
        error: 'Failed to create organization template' 
      });
    }
  }
);

router.get('/templates',
  [
    query('type').optional().isIn(['BRD', 'PDD', 'PRD', 'SRS', 'FRD', 'TRD'])
  ],
  validateRequest,
  async (req, res) => {
    try {
      const templates = await governanceService.getOrganizationTemplates(
        req.user.orgId,
        req.query.type as any
      );
      res.json({ success: true, data: templates });
    } catch (error) {
      logger.error('Failed to fetch organization templates', { error, userId: req.user.id });
      res.status(500).json({ 
        success: false, 
        error: 'Failed to fetch organization templates' 
      });
    }
  }
);

router.post('/templates/:templateId/version',
  [
    param('templateId').isUUID(),
    body('changes').isObject()
  ],
  validateRequest,
  async (req, res) => {
    try {
      const newTemplate = await governanceService.versionTemplate(
        req.params.templateId,
        req.user.orgId,
        req.body.changes
      );
      res.status(201).json({ success: true, data: newTemplate });
    } catch (error) {
      logger.error('Failed to version template', { error, userId: req.user.id });
      res.status(500).json({ 
        success: false, 
        error: 'Failed to version template' 
      });
    }
  }
);

// Approval Workflows
router.post('/approvals/submit',
  [
    body('documentId').isUUID(),
    body('workflowId').optional().isUUID(),
    body('comments').optional().isString().isLength({ max: 1000 }),
    body('urgency').optional().isIn(['low', 'normal', 'high', 'urgent'])
  ],
  validateRequest,
  async (req, res) => {
    try {
      const approval = await governanceService.submitForApproval(
        req.user.id,
        req.user.orgId,
        req.body
      );
      res.status(201).json({ success: true, data: approval });
    } catch (error) {
      logger.error('Failed to submit document for approval', { error, userId: req.user.id });
      res.status(500).json({ 
        success: false, 
        error: 'Failed to submit document for approval' 
      });
    }
  }
);

router.post('/approvals/:approvalId/decision',
  [
    param('approvalId').isUUID(),
    body('decision').isIn(['approved', 'rejected', 'needs_changes']),
    body('comment').optional().isString().isLength({ max: 1000 }),
    body('signature').optional().isObject()
  ],
  validateRequest,
  async (req, res) => {
    try {
      const approval = await governanceService.processApprovalDecision(
        req.params.approvalId,
        req.user.id,
        req.user.orgId,
        req.body
      );
      res.json({ success: true, data: approval });
    } catch (error) {
      logger.error('Failed to process approval decision', { error, userId: req.user.id });
      res.status(500).json({ 
        success: false, 
        error: 'Failed to process approval decision' 
      });
    }
  }
);

// Compliance Tracking
router.post('/compliance/check',
  [
    body('documentId').isUUID(),
    body('templateId').isUUID()
  ],
  validateRequest,
  async (req, res) => {
    try {
      const compliance = await governanceService.checkTemplateCompliance(
        req.body.documentId,
        req.body.templateId
      );
      res.json({ success: true, data: compliance });
    } catch (error) {
      logger.error('Failed to check template compliance', { error, userId: req.user.id });
      res.status(500).json({ 
        success: false, 
        error: 'Failed to check template compliance' 
      });
    }
  }
);

// Governance Reports
router.get('/reports/:reportType',
  [
    param('reportType').isIn(['compliance_summary', 'approval_metrics', 'template_usage', 'violation_trends']),
    query('startDate').isISO8601(),
    query('endDate').isISO8601()
  ],
  validateRequest,
  async (req, res) => {
    try {
      const report = await governanceService.generateGovernanceReport(
        req.user.orgId,
        req.params.reportType,
        req.query.startDate as string,
        req.query.endDate as string
      );
      res.json({ success: true, data: report });
    } catch (error) {
      logger.error('Failed to generate governance report', { error, userId: req.user.id });
      res.status(500).json({ 
        success: false, 
        error: 'Failed to generate governance report' 
      });
    }
  }
);

export { router as governanceRoutes };