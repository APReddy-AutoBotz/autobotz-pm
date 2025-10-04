import { Router } from 'express';
import { z } from 'zod';
import { requireAuth, requireOrgAccess } from '../auth/middleware';
import { validateRequest } from '../middleware/validation';
import { ProcessAnalystService } from './service';

const router = Router();
const processAnalystService = new ProcessAnalystService();

// Get Process Analyst metrics
router.get('/metrics', 
  requireAuth,
  requireOrgAccess,
  async (req, res) => {
    try {
      const metrics = await processAnalystService.getProcessMetrics(req.user!.orgId);
      res.json(metrics);
    } catch (error) {
      console.error('Error fetching Process Analyst metrics:', error);
      res.status(500).json({ error: 'Failed to fetch metrics' });
    }
  }
);

// Get workflow efficiency metrics
router.get('/workflow-efficiency',
  requireAuth,
  requireOrgAccess,
  async (req, res) => {
    try {
      const efficiency = await processAnalystService.getWorkflowEfficiency(req.user!.orgId);
      res.json(efficiency);
    } catch (error) {
      console.error('Error fetching workflow efficiency:', error);
      res.status(500).json({ error: 'Failed to fetch workflow efficiency' });
    }
  }
);

// Get process bottlenecks
router.get('/bottlenecks',
  requireAuth,
  requireOrgAccess,
  async (req, res) => {
    try {
      const bottlenecks = await processAnalystService.getProcessBottlenecks(req.user!.orgId);
      res.json(bottlenecks);
    } catch (error) {
      console.error('Error fetching process bottlenecks:', error);
      res.status(500).json({ error: 'Failed to fetch bottlenecks' });
    }
  }
);

// Get process optimizations
router.get('/optimizations',
  requireAuth,
  requireOrgAccess,
  async (req, res) => {
    try {
      const optimizations = await processAnalystService.getProcessOptimizations(req.user!.orgId);
      res.json(optimizations);
    } catch (error) {
      console.error('Error fetching process optimizations:', error);
      res.status(500).json({ error: 'Failed to fetch optimizations' });
    }
  }
);

// Implement process optimization
router.post('/optimizations/:id/implement',
  requireAuth,
  requireOrgAccess,
  async (req, res) => {
    try {
      const result = await processAnalystService.implementOptimization(
        req.user!.orgId,
        req.params.id,
        req.user!.id
      );
      res.json(result);
    } catch (error) {
      console.error('Error implementing optimization:', error);
      res.status(500).json({ error: 'Failed to implement optimization' });
    }
  }
);

// Create process mapping
const createProcessMapSchema = z.object({
  processName: z.string().min(1),
  description: z.string().optional(),
  steps: z.array(z.object({
    name: z.string(),
    duration: z.number(),
    resources: z.array(z.string()).optional(),
    dependencies: z.array(z.string()).optional()
  })),
  stakeholders: z.array(z.string()).optional()
});

router.post('/process-maps',
  requireAuth,
  requireOrgAccess,
  validateRequest({ body: createProcessMapSchema }),
  async (req, res) => {
    try {
      const processMap = await processAnalystService.createProcessMap(
        req.user!.orgId,
        req.user!.id,
        req.body
      );
      res.status(201).json(processMap);
    } catch (error) {
      console.error('Error creating process map:', error);
      res.status(500).json({ error: 'Failed to create process map' });
    }
  }
);

// Generate PDD from process
const generatePDDSchema = z.object({
  processId: z.string(),
  templateId: z.string().optional(),
  includeBottlenecks: z.boolean().default(true),
  includeOptimizations: z.boolean().default(true),
  includeROIAnalysis: z.boolean().default(false)
});

router.post('/generate-pdd',
  requireAuth,
  requireOrgAccess,
  validateRequest({ body: generatePDDSchema }),
  async (req, res) => {
    try {
      const document = await processAnalystService.generatePDDFromProcess(
        req.user!.orgId,
        req.user!.id,
        req.body
      );
      res.status(201).json(document);
    } catch (error) {
      console.error('Error generating PDD:', error);
      res.status(500).json({ error: 'Failed to generate PDD' });
    }
  }
);

// Get process analytics
router.get('/analytics',
  requireAuth,
  requireOrgAccess,
  async (req, res) => {
    try {
      const analytics = await processAnalystService.getProcessAnalytics(req.user!.orgId);
      res.json(analytics);
    } catch (error) {
      console.error('Error fetching process analytics:', error);
      res.status(500).json({ error: 'Failed to fetch analytics' });
    }
  }
);

// Calculate ROI for optimization
const calculateROISchema = z.object({
  processId: z.string(),
  currentCost: z.number(),
  proposedCost: z.number(),
  implementationCost: z.number(),
  timeframe: z.number() // months
});

router.post('/calculate-roi',
  requireAuth,
  requireOrgAccess,
  validateRequest({ body: calculateROISchema }),
  async (req, res) => {
    try {
      const roi = await processAnalystService.calculateROI(req.body);
      res.json(roi);
    } catch (error) {
      console.error('Error calculating ROI:', error);
      res.status(500).json({ error: 'Failed to calculate ROI' });
    }
  }
);

// Identify process bottlenecks
router.post('/identify-bottlenecks',
  requireAuth,
  requireOrgAccess,
  async (req, res) => {
    try {
      const bottlenecks = await processAnalystService.identifyBottlenecks(req.user!.orgId);
      res.json(bottlenecks);
    } catch (error) {
      console.error('Error identifying bottlenecks:', error);
      res.status(500).json({ error: 'Failed to identify bottlenecks' });
    }
  }
);

export default router;
