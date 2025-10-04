import { Router, Request, Response } from 'express';
import { FlowGenerationService } from './service';
import { FlowGenerationRequest } from './types';
import { FLAGS } from '../config/flags';
import { authMiddleware } from '../auth/middleware';

const router = Router();
const flowService = new FlowGenerationService();

// Apply auth middleware to all routes
router.use(authMiddleware);

/**
 * POST /api/ai/flows/generate
 * Generate process flows from notes or project data
 */
router.post('/generate', async (req: Request, res: Response) => {
  try {
    // Check if AI features are enabled
    if (!FLAGS.ENABLE_AI) {
      return res.status(501).json({
        error: {
          code: 'AI_NOT_ENABLED',
          message: 'AI features are not enabled. Please configure ENABLE_AI=1 and provide AI credentials.'
        }
      });
    }

    const { source, input, projectId } = req.body;
    const userId = req.user?.id;
    const orgId = req.user?.orgId;

    // Validate request
    if (!source || !input) {
      return res.status(400).json({
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Missing required fields: source and input are required'
        }
      });
    }

    if (!['notes', 'project'].includes(source)) {
      return res.status(400).json({
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Invalid source. Must be "notes" or "project"'
        }
      });
    }

    if (!userId || !orgId) {
      return res.status(401).json({
        error: {
          code: 'AUTHENTICATION_ERROR',
          message: 'User authentication required'
        }
      });
    }

    const request: FlowGenerationRequest = {
      source,
      input,
      projectId,
      organizationId: orgId,
      userId
    };

    // Generate flow based on source type
    let flowPair;
    if (source === 'notes') {
      flowPair = await flowService.generateFlowFromNotes(input, orgId);
    } else {
      // For project source, parse the input as project data
      let projectData;
      try {
        projectData = typeof input === 'string' ? JSON.parse(input) : input;
      } catch (error) {
        projectData = { name: 'Project', description: input };
      }
      
      flowPair = await flowService.generateFlowFromProject(projectData, orgId);
    }

    // Store the generated flow
    const flowId = await flowService.storeFlow(flowPair, request);

    res.json({
      id: flowId,
      flowPair,
      status: 'generated',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    });

  } catch (error) {
    console.error('Flow generation error:', error);
    res.status(500).json({
      error: {
        code: 'FLOW_GENERATION_ERROR',
        message: 'Failed to generate process flow'
      }
    });
  }
});

/**
 * GET /api/ai/flows/:id
 * Retrieve a specific flow by ID
 */
router.get('/:id', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const orgId = req.user?.orgId;

    if (!orgId) {
      return res.status(401).json({
        error: {
          code: 'AUTHENTICATION_ERROR',
          message: 'User authentication required'
        }
      });
    }

    const flow = await flowService.getFlow(id, orgId);
    
    if (!flow) {
      return res.status(404).json({
        error: {
          code: 'FLOW_NOT_FOUND',
          message: 'Flow not found'
        }
      });
    }

    res.json({
      id,
      flowPair: flow,
      status: 'generated',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    });

  } catch (error) {
    console.error('Flow retrieval error:', error);
    res.status(500).json({
      error: {
        code: 'FLOW_RETRIEVAL_ERROR',
        message: 'Failed to retrieve flow'
      }
    });
  }
});

/**
 * GET /api/ai/flows
 * List flows for the organization
 */
router.get('/', async (req: Request, res: Response) => {
  try {
    const orgId = req.user?.orgId;
    const { projectId } = req.query;

    if (!orgId) {
      return res.status(401).json({
        error: {
          code: 'AUTHENTICATION_ERROR',
          message: 'User authentication required'
        }
      });
    }

    const flows = await flowService.listFlows(orgId, projectId as string);

    res.json({
      flows,
      total: flows.length
    });

  } catch (error) {
    console.error('Flow listing error:', error);
    res.status(500).json({
      error: {
        code: 'FLOW_LISTING_ERROR',
        message: 'Failed to list flows'
      }
    });
  }
});

/**
 * Demo mode handler - returns mock data when DEMO_MODE is enabled
 */
if (FLAGS.DEMO_MODE) {
  // Override routes with demo responses
  router.post('/generate', (req: Request, res: Response) => {
    const mockFlowPair = {
      asIs: {
        nodes: [
          { id: '1', label: 'Start', kind: 'start', position: { x: 100, y: 100 } },
          { id: '2', label: 'Manual Process', kind: 'process', position: { x: 300, y: 100 } },
          { id: '3', label: 'End', kind: 'end', position: { x: 500, y: 100 } }
        ],
        edges: [
          { id: 'e1', from: '1', to: '2', label: 'Begin' },
          { id: 'e2', from: '2', to: '3', label: 'Complete' }
        ],
        metadata: {
          title: 'Demo As-Is Process',
          description: 'Current demo process',
          lastUpdated: new Date().toISOString()
        }
      },
      toBe: {
        nodes: [
          { id: '1', label: 'Start', kind: 'start', position: { x: 100, y: 100 } },
          { id: '2', label: 'Automated Process', kind: 'process', position: { x: 300, y: 100 } },
          { id: '3', label: 'End', kind: 'end', position: { x: 500, y: 100 } }
        ],
        edges: [
          { id: 'e1', from: '1', to: '2', label: 'Begin' },
          { id: 'e2', from: '2', to: '3', label: 'Auto-Complete' }
        ],
        metadata: {
          title: 'Demo To-Be Process',
          description: 'Optimized demo process',
          improvements: ['Automation', 'Faster processing'],
          lastUpdated: new Date().toISOString()
        }
      },
      rationale: ['Demo optimization'],
      implementationPlan: [
        {
          phase: 'Demo Phase',
          tasks: ['Demo task'],
          timeline: '1 week',
          dependencies: []
        }
      ]
    };

    res.json({
      id: 'demo_flow_123',
      flowPair: mockFlowPair,
      status: 'generated',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    });
  });

  router.get('/:id', (req: Request, res: Response) => {
    res.json({
      id: req.params.id,
      flowPair: {
        asIs: { nodes: [], edges: [], metadata: { title: 'Demo Flow', lastUpdated: new Date().toISOString() } },
        toBe: { nodes: [], edges: [], metadata: { title: 'Demo Flow', improvements: [], lastUpdated: new Date().toISOString() } }
      },
      status: 'generated',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    });
  });

  router.get('/', (req: Request, res: Response) => {
    res.json({
      flows: [],
      total: 0
    });
  });
}

export default router;