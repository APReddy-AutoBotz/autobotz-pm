import { Router } from 'express';
import { z } from 'zod';
import { requireAuth, requireOrgAccess } from '../auth/middleware';
import { validateRequest } from '../middleware/validation';
import { BAService } from './service';

const router = Router();
const baService = new BAService();

// Get BA metrics
router.get('/metrics', 
  requireAuth,
  requireOrgAccess,
  async (req, res) => {
    try {
      const metrics = await baService.getBAMetrics(req.user!.orgId);
      res.json(metrics);
    } catch (error) {
      console.error('Error fetching BA metrics:', error);
      res.status(500).json({ error: 'Failed to fetch metrics' });
    }
  }
);

// Get requirements traceability matrix
router.get('/traceability-matrix',
  requireAuth,
  requireOrgAccess,
  async (req, res) => {
    try {
      const matrix = await baService.getTraceabilityMatrix(req.user!.orgId);
      res.json(matrix);
    } catch (error) {
      console.error('Error fetching traceability matrix:', error);
      res.status(500).json({ error: 'Failed to fetch traceability matrix' });
    }
  }
);

// Get stakeholder requirements
router.get('/stakeholder-requirements',
  requireAuth,
  requireOrgAccess,
  async (req, res) => {
    try {
      const requirements = await baService.getStakeholderRequirements(req.user!.orgId);
      res.json(requirements);
    } catch (error) {
      console.error('Error fetching stakeholder requirements:', error);
      res.status(500).json({ error: 'Failed to fetch stakeholder requirements' });
    }
  }
);

// Approve stakeholder requirement
router.post('/stakeholder-requirements/:id/approve',
  requireAuth,
  requireOrgAccess,
  async (req, res) => {
    try {
      const result = await baService.approveRequirement(
        req.user!.orgId,
        req.params.id,
        req.user!.id
      );
      res.json(result);
    } catch (error) {
      console.error('Error approving requirement:', error);
      res.status(500).json({ error: 'Failed to approve requirement' });
    }
  }
);

// Request clarification on requirement
const clarificationSchema = z.object({
  message: z.string().min(1)
});

router.post('/stakeholder-requirements/:id/clarification',
  requireAuth,
  requireOrgAccess,
  validateRequest({ body: clarificationSchema }),
  async (req, res) => {
    try {
      const result = await baService.requestClarification(
        req.user!.orgId,
        req.params.id,
        req.user!.id,
        req.body.message
      );
      res.json(result);
    } catch (error) {
      console.error('Error requesting clarification:', error);
      res.status(500).json({ error: 'Failed to request clarification' });
    }
  }
);

// Get gap analysis
router.get('/gap-analysis',
  requireAuth,
  requireOrgAccess,
  async (req, res) => {
    try {
      const analysis = await baService.getGapAnalysis(req.user!.orgId);
      res.json(analysis);
    } catch (error) {
      console.error('Error fetching gap analysis:', error);
      res.status(500).json({ error: 'Failed to fetch gap analysis' });
    }
  }
);

// Create gap analysis
const createGapAnalysisSchema = z.object({
  area: z.string().min(1),
  currentState: z.string().min(1),
  desiredState: z.string().min(1),
  gap: z.string().min(1),
  impact: z.enum(['low', 'medium', 'high']),
  effort: z.enum(['low', 'medium', 'high']),
  recommendations: z.array(z.string()).optional()
});

router.post('/gap-analysis',
  requireAuth,
  requireOrgAccess,
  validateRequest({ body: createGapAnalysisSchema }),
  async (req, res) => {
    try {
      const analysis = await baService.createGapAnalysis(
        req.user!.orgId,
        req.user!.id,
        req.body
      );
      res.status(201).json(analysis);
    } catch (error) {
      console.error('Error creating gap analysis:', error);
      res.status(500).json({ error: 'Failed to create gap analysis' });
    }
  }
);

// Generate BRD from requirements
const generateBRDSchema = z.object({
  requirementIds: z.array(z.string()),
  templateId: z.string().optional(),
  includeTraceability: z.boolean().default(true),
  includeGapAnalysis: z.boolean().default(false)
});

router.post('/generate-brd',
  requireAuth,
  requireOrgAccess,
  validateRequest({ body: generateBRDSchema }),
  async (req, res) => {
    try {
      const document = await baService.generateBRDFromRequirements(
        req.user!.orgId,
        req.user!.id,
        req.body
      );
      res.status(201).json(document);
    } catch (error) {
      console.error('Error generating BRD:', error);
      res.status(500).json({ error: 'Failed to generate BRD' });
    }
  }
);

// Get BA-specific analytics
router.get('/analytics',
  requireAuth,
  requireOrgAccess,
  async (req, res) => {
    try {
      const analytics = await baService.getBAAnalytics(req.user!.orgId);
      res.json(analytics);
    } catch (error) {
      console.error('Error fetching BA analytics:', error);
      res.status(500).json({ error: 'Failed to fetch analytics' });
    }
  }
);

// Validate requirements
router.post('/validate-requirements',
  requireAuth,
  requireOrgAccess,
  async (req, res) => {
    try {
      const validation = await baService.validateRequirements(req.user!.orgId);
      res.json(validation);
    } catch (error) {
      console.error('Error validating requirements:', error);
      res.status(500).json({ error: 'Failed to validate requirements' });
    }
  }
);

export default router;
