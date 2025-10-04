import { Router } from 'express';
import { z } from 'zod';
import { requireAuth, requireOrgAccess } from '../auth/middleware';
import { validateRequest } from '../middleware/validation';
import { SolutionArchitectService } from './service';

const router = Router();
const solutionArchitectService = new SolutionArchitectService();

// Get Solution Architect metrics
router.get('/metrics', 
  requireAuth,
  requireOrgAccess,
  async (req, res) => {
    try {
      const metrics = await solutionArchitectService.getArchitectureMetrics(req.user!.orgId);
      res.json(metrics);
    } catch (error) {
      console.error('Error fetching Solution Architect metrics:', error);
      res.status(500).json({ error: 'Failed to fetch metrics' });
    }
  }
);

// Get system health status
router.get('/system-health',
  requireAuth,
  requireOrgAccess,
  async (req, res) => {
    try {
      const health = await solutionArchitectService.getSystemHealth(req.user!.orgId);
      res.json(health);
    } catch (error) {
      console.error('Error fetching system health:', error);
      res.status(500).json({ error: 'Failed to fetch system health' });
    }
  }
);

// Get technical debt
router.get('/technical-debt',
  requireAuth,
  requireOrgAccess,
  async (req, res) => {
    try {
      const debt = await solutionArchitectService.getTechnicalDebt(req.user!.orgId);
      res.json(debt);
    } catch (error) {
      console.error('Error fetching technical debt:', error);
      res.status(500).json({ error: 'Failed to fetch technical debt' });
    }
  }
);

// Address technical debt
router.post('/technical-debt/:id/address',
  requireAuth,
  requireOrgAccess,
  async (req, res) => {
    try {
      const result = await solutionArchitectService.addressTechnicalDebt(
        req.user!.orgId,
        req.params.id,
        req.user!.id
      );
      res.json(result);
    } catch (error) {
      console.error('Error addressing technical debt:', error);
      res.status(500).json({ error: 'Failed to address technical debt' });
    }
  }
);

// Get technical risks
router.get('/technical-risks',
  requireAuth,
  requireOrgAccess,
  async (req, res) => {
    try {
      const risks = await solutionArchitectService.getTechnicalRisks(req.user!.orgId);
      res.json(risks);
    } catch (error) {
      console.error('Error fetching technical risks:', error);
      res.status(500).json({ error: 'Failed to fetch technical risks' });
    }
  }
);

// Mitigate technical risk
router.post('/technical-risks/:id/mitigate',
  requireAuth,
  requireOrgAccess,
  async (req, res) => {
    try {
      const result = await solutionArchitectService.mitigateTechnicalRisk(
        req.user!.orgId,
        req.params.id,
        req.user!.id
      );
      res.json(result);
    } catch (error) {
      console.error('Error mitigating technical risk:', error);
      res.status(500).json({ error: 'Failed to mitigate risk' });
    }
  }
);

// Get system integrations
router.get('/system-integrations',
  requireAuth,
  requireOrgAccess,
  async (req, res) => {
    try {
      const integrations = await solutionArchitectService.getSystemIntegrations(req.user!.orgId);
      res.json(integrations);
    } catch (error) {
      console.error('Error fetching system integrations:', error);
      res.status(500).json({ error: 'Failed to fetch system integrations' });
    }
  }
);

// Create system integration
const createIntegrationSchema = z.object({
  fromSystem: z.string().min(1),
  toSystem: z.string().min(1),
  type: z.enum(['api', 'database', 'message-queue', 'file-transfer']),
  dataFlow: z.enum(['bidirectional', 'unidirectional']),
  dependencies: z.array(z.string()).optional(),
  description: z.string().optional()
});

router.post('/system-integrations',
  requireAuth,
  requireOrgAccess,
  validateRequest({ body: createIntegrationSchema }),
  async (req, res) => {
    try {
      const integration = await solutionArchitectService.createSystemIntegration(
        req.user!.orgId,
        req.user!.id,
        req.body
      );
      res.status(201).json(integration);
    } catch (error) {
      console.error('Error creating system integration:', error);
      res.status(500).json({ error: 'Failed to create system integration' });
    }
  }
);

// Generate technical specification
const generateTechSpecSchema = z.object({
  systemId: z.string(),
  templateId: z.string().optional(),
  includeHealthMetrics: z.boolean().default(true),
  includeTechnicalDebt: z.boolean().default(true),
  includeRiskAssessment: z.boolean().default(true),
  includeIntegrationMap: z.boolean().default(false)
});

router.post('/generate-tech-spec',
  requireAuth,
  requireOrgAccess,
  validateRequest({ body: generateTechSpecSchema }),
  async (req, res) => {
    try {
      const document = await solutionArchitectService.generateTechSpecFromSystem(
        req.user!.orgId,
        req.user!.id,
        req.body
      );
      res.status(201).json(document);
    } catch (error) {
      console.error('Error generating technical specification:', error);
      res.status(500).json({ error: 'Failed to generate technical specification' });
    }
  }
);

// Get architecture analytics
router.get('/analytics',
  requireAuth,
  requireOrgAccess,
  async (req, res) => {
    try {
      const analytics = await solutionArchitectService.getArchitectureAnalytics(req.user!.orgId);
      res.json(analytics);
    } catch (error) {
      console.error('Error fetching architecture analytics:', error);
      res.status(500).json({ error: 'Failed to fetch analytics' });
    }
  }
);

// Assess system dependencies
router.post('/assess-dependencies',
  requireAuth,
  requireOrgAccess,
  async (req, res) => {
    try {
      const assessment = await solutionArchitectService.assessSystemDependencies(req.user!.orgId);
      res.json(assessment);
    } catch (error) {
      console.error('Error assessing dependencies:', error);
      res.status(500).json({ error: 'Failed to assess dependencies' });
    }
  }
);

// Create technical risk assessment
const createRiskAssessmentSchema = z.object({
  risk: z.string().min(1),
  category: z.enum(['security', 'performance', 'scalability', 'reliability']),
  probability: z.enum(['low', 'medium', 'high']),
  impact: z.enum(['low', 'medium', 'high']),
  mitigation: z.array(z.string()),
  owner: z.string(),
  dueDate: z.string()
});

router.post('/technical-risks',
  requireAuth,
  requireOrgAccess,
  validateRequest({ body: createRiskAssessmentSchema }),
  async (req, res) => {
    try {
      const risk = await solutionArchitectService.createTechnicalRisk(
        req.user!.orgId,
        req.user!.id,
        req.body
      );
      res.status(201).json(risk);
    } catch (error) {
      console.error('Error creating technical risk:', error);
      res.status(500).json({ error: 'Failed to create technical risk' });
    }
  }
);

// Create technical debt item
const createTechnicalDebtSchema = z.object({
  component: z.string().min(1),
  type: z.enum(['code-quality', 'security', 'performance', 'maintainability']),
  severity: z.enum(['low', 'medium', 'high', 'critical']),
  description: z.string().min(1),
  estimatedEffort: z.number().min(0),
  impact: z.string(),
  recommendations: z.array(z.string())
});

router.post('/technical-debt',
  requireAuth,
  requireOrgAccess,
  validateRequest({ body: createTechnicalDebtSchema }),
  async (req, res) => {
    try {
      const debt = await solutionArchitectService.createTechnicalDebt(
        req.user!.orgId,
        req.user!.id,
        req.body
      );
      res.status(201).json(debt);
    } catch (error) {
      console.error('Error creating technical debt:', error);
      res.status(500).json({ error: 'Failed to create technical debt' });
    }
  }
);

export default router;
