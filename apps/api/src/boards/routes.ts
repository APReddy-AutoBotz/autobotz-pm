import { Router } from 'express';
import { requireAuth, requireMember } from '../auth/middleware';
import { demoMiddleware } from '../middleware/demo';
import { ProjectService } from '../projects/service';
import { BoardAnalyticsService } from './analytics-service';
import { z } from 'zod';

const router = Router();

// Apply demo middleware to all routes
router.use(demoMiddleware('boards'));

const projectService = new ProjectService();
const analyticsService = new BoardAnalyticsService();

// Validation schemas
const boardViewConfigSchema = z.object({
  type: z.enum(['KANBAN', 'LIST', 'PROCESS_FLOW', 'TIMELINE', 'SWIMLANES']),
  swimlanes: z.array(z.object({
    id: z.string(),
    name: z.string(),
    type: z.enum(['user', 'department', 'priority', 'custom']),
    field: z.string().optional(),
    color: z.string().optional()
  })).optional(),
  processFlow: z.object({
    nodes: z.array(z.any()),
    edges: z.array(z.any()),
    bottlenecks: z.array(z.string())
  }).optional(),
  timeline: z.object({
    startDate: z.string().transform(str => new Date(str)),
    endDate: z.string().transform(str => new Date(str)),
    viewMode: z.enum(['day', 'week', 'month'])
  }).optional(),
  filters: z.object({
    assignee: z.array(z.string()).optional(),
    priority: z.array(z.string()).optional(),
    status: z.array(z.string()).optional(),
    dueDate: z.object({
      start: z.string().transform(str => new Date(str)).optional(),
      end: z.string().transform(str => new Date(str)).optional()
    }).optional()
  }).optional()
});

/**
 * GET /boards
 * Get all boards for the user's organization
 */
router.get('/', requireAuth, async (req, res) => {
  try {
    const orgId = req.user!.orgId;

    // Get all projects and their boards for the organization
    const result = await projectService.getProjects({ limit: 1000, offset: 0 }, orgId);
    const boards = result.projects.flatMap(project => 
      project.boards?.map(board => ({
        ...board,
        project: {
          id: project.id,
          name: project.name
        }
      })) || []
    );
    
    res.json(boards);
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to get boards';
    
    res.status(500).json({
      error: {
        code: 'BOARDS_FETCH_FAILED',
        message,
        timestamp: new Date().toISOString(),
        requestId: req.headers['x-request-id'] || 'unknown'
      }
    });
  }
});

/**
 * GET /boards/:boardId
 * Get board details with lists
 */
router.get('/:boardId', requireAuth, async (req, res) => {
  try {
    const { boardId } = req.params;
    const orgId = req.user!.orgId;

    const board = await projectService.getBoard(boardId, orgId);
    
    if (!board) {
      return res.status(404).json({
        error: {
          code: 'BOARD_NOT_FOUND',
          message: 'Board not found',
          timestamp: new Date().toISOString(),
          requestId: req.headers['x-request-id'] || 'unknown'
        }
      });
    }

    res.json(board);
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to get board';
    
    res.status(500).json({
      error: {
        code: 'BOARD_FETCH_FAILED',
        message,
        timestamp: new Date().toISOString(),
        requestId: req.headers['x-request-id'] || 'unknown'
      }
    });
  }
});

/**
 * PUT /boards/:boardId
 * Update board
 */
router.put('/:boardId', requireAuth, requireMember, async (req, res) => {
  try {
    const { boardId } = req.params;
    const orgId = req.user!.orgId;
    const updateData = req.body;

    const board = await projectService.updateBoard(boardId, updateData, orgId);
    
    res.json(board);
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to update board';
    
    res.status(500).json({
      error: {
        code: 'BOARD_UPDATE_FAILED',
        message,
        timestamp: new Date().toISOString(),
        requestId: req.headers['x-request-id'] || 'unknown'
      }
    });
  }
});

/**
 * DELETE /boards/:boardId
 * Delete board
 */
router.delete('/:boardId', requireAuth, requireMember, async (req, res) => {
  try {
    const { boardId } = req.params;
    const orgId = req.user!.orgId;

    await projectService.deleteBoard(boardId, orgId);
    
    res.status(204).send();
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to delete board';
    
    res.status(500).json({
      error: {
        code: 'BOARD_DELETE_FAILED',
        message,
        timestamp: new Date().toISOString(),
        requestId: req.headers['x-request-id'] || 'unknown'
      }
    });
  }
});

/**
 * GET /boards/:boardId/lists
 * Get lists for a board
 */
router.get('/:boardId/lists', requireAuth, async (req, res) => {
  try {
    const { boardId } = req.params;
    const orgId = req.user!.orgId;

    const lists = await projectService.getLists(boardId, {}, orgId);
    
    res.json(lists);
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to get board lists';
    
    res.status(500).json({
      error: {
        code: 'BOARD_LISTS_FETCH_FAILED',
        message,
        timestamp: new Date().toISOString(),
        requestId: req.headers['x-request-id'] || 'unknown'
      }
    });
  }
});

/**
 * POST /boards/:boardId/lists
 * Create a new list in a board
 */
router.post('/:boardId/lists', requireAuth, requireMember, async (req, res) => {
  try {
    const { boardId } = req.params;
    const orgId = req.user!.orgId;
    const listData = req.body;

    const list = await projectService.createList(boardId, listData, orgId);
    
    res.status(201).json(list);
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to create list';
    
    res.status(500).json({
      error: {
        code: 'LIST_CREATE_FAILED',
        message,
        timestamp: new Date().toISOString(),
        requestId: req.headers['x-request-id'] || 'unknown'
      }
    });
  }
});

/**
 * GET /boards/:boardId/analytics
 * Get comprehensive board analytics
 */
router.get('/:boardId/analytics', requireAuth, async (req, res) => {
  try {
    const { boardId } = req.params;
    const orgId = req.user!.orgId;

    const analytics = await analyticsService.calculateBoardAnalytics(boardId, orgId);
    
    res.json(analytics);
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to get board analytics';
    
    res.status(500).json({
      error: {
        code: 'BOARD_ANALYTICS_FAILED',
        message,
        timestamp: new Date().toISOString(),
        requestId: req.headers['x-request-id'] || 'unknown'
      }
    });
  }
});

/**
 * GET /boards/:boardId/process-flow
 * Get process flow visualization data
 */
router.get('/:boardId/process-flow', requireAuth, async (req, res) => {
  try {
    const { boardId } = req.params;
    const orgId = req.user!.orgId;

    const processFlow = await analyticsService.generateProcessFlowData(boardId, orgId);
    
    res.json(processFlow);
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to get process flow data';
    
    res.status(500).json({
      error: {
        code: 'PROCESS_FLOW_FAILED',
        message,
        timestamp: new Date().toISOString(),
        requestId: req.headers['x-request-id'] || 'unknown'
      }
    });
  }
});

/**
 * GET /boards/:boardId/timeline
 * Get timeline view data
 */
router.get('/:boardId/timeline', requireAuth, async (req, res) => {
  try {
    const { boardId } = req.params;
    const orgId = req.user!.orgId;

    const timeline = await analyticsService.generateTimelineData(boardId, orgId);
    
    res.json(timeline);
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to get timeline data';
    
    res.status(500).json({
      error: {
        code: 'TIMELINE_DATA_FAILED',
        message,
        timestamp: new Date().toISOString(),
        requestId: req.headers['x-request-id'] || 'unknown'
      }
    });
  }
});

/**
 * GET /boards/:boardId/view-config
 * Get board view configuration
 */
router.get('/:boardId/view-config', requireAuth, async (req, res) => {
  try {
    const { boardId } = req.params;
    const orgId = req.user!.orgId;

    const viewConfig = await analyticsService.getBoardViewConfig(boardId, orgId);
    
    res.json(viewConfig || {});
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to get view configuration';
    
    res.status(500).json({
      error: {
        code: 'VIEW_CONFIG_FAILED',
        message,
        timestamp: new Date().toISOString(),
        requestId: req.headers['x-request-id'] || 'unknown'
      }
    });
  }
});

/**
 * PUT /boards/:boardId/view-config
 * Update board view configuration
 */
router.put('/:boardId/view-config', requireAuth, requireMember, async (req, res) => {
  try {
    const { boardId } = req.params;
    const orgId = req.user!.orgId;
    
    const validatedConfig = boardViewConfigSchema.parse(req.body);

    await analyticsService.updateBoardViewConfig(boardId, validatedConfig, orgId);
    
    res.json({ success: true });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Invalid view configuration',
          details: error.errors,
          timestamp: new Date().toISOString(),
          requestId: req.headers['x-request-id'] || 'unknown'
        }
      });
    }

    const message = error instanceof Error ? error.message : 'Failed to update view configuration';
    
    res.status(500).json({
      error: {
        code: 'VIEW_CONFIG_UPDATE_FAILED',
        message,
        timestamp: new Date().toISOString(),
        requestId: req.headers['x-request-id'] || 'unknown'
      }
    });
  }
});

/**
 * POST /boards/:boardId/calculate-metrics
 * Manually trigger metrics calculation for a board
 */
router.post('/:boardId/calculate-metrics', requireAuth, requireMember, async (req, res) => {
  try {
    const { boardId } = req.params;
    const orgId = req.user!.orgId;

    // Verify board belongs to organization
    const board = await projectService.getBoard(boardId, orgId);
    if (!board) {
      return res.status(404).json({
        error: {
          code: 'BOARD_NOT_FOUND',
          message: 'Board not found',
          timestamp: new Date().toISOString(),
          requestId: req.headers['x-request-id'] || 'unknown'
        }
      });
    }

    // Import scheduler here to avoid circular dependencies
    const { metricsScheduler } = await import('./metrics-scheduler.js');
    await metricsScheduler.calculateBoardMetrics(boardId);
    
    res.json({ 
      success: true, 
      message: 'Metrics calculation triggered successfully' 
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to calculate metrics';
    
    res.status(500).json({
      error: {
        code: 'METRICS_CALCULATION_FAILED',
        message,
        timestamp: new Date().toISOString(),
        requestId: req.headers['x-request-id'] || 'unknown'
      }
    });
  }
});

/**
 * GET /boards/metrics/status
 * Get metrics scheduler status
 */
router.get('/metrics/status', requireAuth, async (req, res) => {
  try {
    // Import scheduler here to avoid circular dependencies
    const { metricsScheduler } = await import('./metrics-scheduler.js');
    const status = metricsScheduler.getStatus();
    
    res.json(status);
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to get metrics status';
    
    res.status(500).json({
      error: {
        code: 'METRICS_STATUS_FAILED',
        message,
        timestamp: new Date().toISOString(),
        requestId: req.headers['x-request-id'] || 'unknown'
      }
    });
  }
});

export default router;
