import { Router } from 'express';
import { z } from 'zod';
import { requireAuth, requireOrgAccess } from '../auth/middleware';
import { validateRequest } from '../middleware/validation';
import { PMService } from './service';

const router = Router();
const pmService = new PMService();

// Get PM metrics
router.get('/metrics', 
  requireAuth,
  requireOrgAccess,
  async (req, res) => {
    try {
      const metrics = await pmService.getProductMetrics(req.user!.orgId);
      res.json(metrics);
    } catch (error) {
      console.error('Error fetching PM metrics:', error);
      res.status(500).json({ error: 'Failed to fetch metrics' });
    }
  }
);

// Get epics with stories and tasks hierarchy
router.get('/epics',
  requireAuth,
  requireOrgAccess,
  async (req, res) => {
    try {
      const epics = await pmService.getEpicsHierarchy(req.user!.orgId);
      res.json(epics);
    } catch (error) {
      console.error('Error fetching epics:', error);
      res.status(500).json({ error: 'Failed to fetch epics' });
    }
  }
);

// Create new epic
const createEpicSchema = z.object({
  title: z.string().min(1),
  description: z.string().optional(),
  projectId: z.string(),
  stakeholders: z.array(z.string()).optional(),
  priority: z.enum(['LOW', 'MEDIUM', 'HIGH', 'URGENT']).default('MEDIUM')
});

router.post('/epics',
  requireAuth,
  requireOrgAccess,
  validateRequest({ body: createEpicSchema }),
  async (req, res) => {
    try {
      const epic = await pmService.createEpic(req.user!.orgId, req.body);
      res.status(201).json(epic);
    } catch (error) {
      console.error('Error creating epic:', error);
      res.status(500).json({ error: 'Failed to create epic' });
    }
  }
);

// Get stakeholder updates
router.get('/stakeholder-updates',
  requireAuth,
  requireOrgAccess,
  async (req, res) => {
    try {
      const updates = await pmService.getStakeholderUpdates(req.user!.orgId);
      res.json(updates);
    } catch (error) {
      console.error('Error fetching stakeholder updates:', error);
      res.status(500).json({ error: 'Failed to fetch stakeholder updates' });
    }
  }
);

// Send stakeholder update
router.post('/stakeholder-updates/:id/send',
  requireAuth,
  requireOrgAccess,
  async (req, res) => {
    try {
      const result = await pmService.sendStakeholderUpdate(
        req.user!.orgId,
        req.params.id,
        req.user!.id
      );
      res.json(result);
    } catch (error) {
      console.error('Error sending stakeholder update:', error);
      res.status(500).json({ error: 'Failed to send update' });
    }
  }
);

// Get product roadmap
router.get('/roadmap',
  requireAuth,
  requireOrgAccess,
  async (req, res) => {
    try {
      const roadmap = await pmService.getProductRoadmap(req.user!.orgId);
      res.json(roadmap);
    } catch (error) {
      console.error('Error fetching roadmap:', error);
      res.status(500).json({ error: 'Failed to fetch roadmap' });
    }
  }
);

// Generate PRD from epic
const generatePRDSchema = z.object({
  epicId: z.string(),
  templateId: z.string().optional(),
  includeStories: z.boolean().default(true),
  includeTasks: z.boolean().default(false)
});

router.post('/generate-prd',
  requireAuth,
  requireOrgAccess,
  validateRequest({ body: generatePRDSchema }),
  async (req, res) => {
    try {
      const document = await pmService.generatePRDFromEpic(
        req.user!.orgId,
        req.user!.id,
        req.body
      );
      res.status(201).json(document);
    } catch (error) {
      console.error('Error generating PRD:', error);
      res.status(500).json({ error: 'Failed to generate PRD' });
    }
  }
);

// Get PM-specific analytics
router.get('/analytics',
  requireAuth,
  requireOrgAccess,
  async (req, res) => {
    try {
      const analytics = await pmService.getPMAnalytics(req.user!.orgId);
      res.json(analytics);
    } catch (error) {
      console.error('Error fetching PM analytics:', error);
      res.status(500).json({ error: 'Failed to fetch analytics' });
    }
  }
);

export default router;
