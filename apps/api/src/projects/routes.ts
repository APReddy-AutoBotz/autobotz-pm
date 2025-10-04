import { Router } from 'express';
import { requireAuth, requireMember, requireOrgAccess } from '../auth/middleware';
import { demoMiddleware } from '../middleware/demo';
import { projectService } from './service';
import {
  createProjectSchema,
  updateProjectSchema,
  createBoardSchema,
  updateBoardSchema,
  createListSchema,
  updateListSchema,
  reorderListsSchema,
  getProjectsQuerySchema,
  getBoardsQuerySchema,
  getListsQuerySchema
} from './validation';

const router = Router();

// Apply demo middleware to all routes
router.use(demoMiddleware('projects'));

/**
 * Create standardized error response
 */
function createErrorResponse(code: string, message: string, req: any) {
  return {
    error: {
      code,
      message,
      timestamp: new Date().toISOString(),
      requestId: req.headers['x-request-id'] || 'unknown'
    }
  };
}

// ===== PROJECT ROUTES =====

/**
 * POST /projects
 * Create a new project
 */
router.post('/', requireAuth, requireMember, async (req, res) => {
  try {
    const validatedData = createProjectSchema.parse(req.body);
    const project = await projectService.createProject(validatedData, req.user!.orgId);
    
    res.status(201).json(project);
  } catch (error) {
    if (error instanceof Error) {
      res.status(400).json(createErrorResponse('VALIDATION_ERROR', error.message, req));
    } else {
      res.status(500).json(createErrorResponse('INTERNAL_ERROR', 'Failed to create project', req));
    }
  }
});

/**
 * GET /projects
 * Get projects with pagination and search
 */
router.get('/', requireAuth, async (req, res) => {
  try {
    const query = getProjectsQuerySchema.parse(req.query);
    const result = await projectService.getProjects(query, req.user!.orgId);
    
    res.json(result);
  } catch (error) {
    if (error instanceof Error) {
      res.status(400).json(createErrorResponse('VALIDATION_ERROR', error.message, req));
    } else {
      res.status(500).json(createErrorResponse('INTERNAL_ERROR', 'Failed to get projects', req));
    }
  }
});

/**
 * GET /projects/:projectId
 * Get project details
 */
router.get('/:projectId', requireAuth, async (req, res) => {
  try {
    const { projectId } = req.params;
    const project = await projectService.getProject(projectId, req.user!.orgId);
    
    res.json(project);
  } catch (error) {
    if (error instanceof Error) {
      if (error.message === 'Project not found') {
        res.status(404).json(createErrorResponse('NOT_FOUND', error.message, req));
      } else {
        res.status(500).json(createErrorResponse('INTERNAL_ERROR', 'Failed to get project', req));
      }
    } else {
      res.status(500).json(createErrorResponse('INTERNAL_ERROR', 'Failed to get project', req));
    }
  }
});

/**
 * PUT /projects/:projectId
 * Update project
 */
router.put('/:projectId', requireAuth, requireMember, async (req, res) => {
  try {
    const { projectId } = req.params;
    const validatedData = updateProjectSchema.parse(req.body);
    const project = await projectService.updateProject(projectId, validatedData, req.user!.orgId);
    
    res.json(project);
  } catch (error) {
    if (error instanceof Error) {
      if (error.message === 'Project not found') {
        res.status(404).json(createErrorResponse('NOT_FOUND', error.message, req));
      } else {
        res.status(400).json(createErrorResponse('VALIDATION_ERROR', error.message, req));
      }
    } else {
      res.status(500).json(createErrorResponse('INTERNAL_ERROR', 'Failed to update project', req));
    }
  }
});

/**
 * DELETE /projects/:projectId
 * Delete project
 */
router.delete('/:projectId', requireAuth, requireMember, async (req, res) => {
  try {
    const { projectId } = req.params;
    await projectService.deleteProject(projectId, req.user!.orgId);
    
    res.status(204).send();
  } catch (error) {
    if (error instanceof Error) {
      if (error.message === 'Project not found') {
        res.status(404).json(createErrorResponse('NOT_FOUND', error.message, req));
      } else if (error.message === 'Cannot delete project with existing boards') {
        res.status(409).json(createErrorResponse('CONFLICT', error.message, req));
      } else {
        res.status(500).json(createErrorResponse('INTERNAL_ERROR', 'Failed to delete project', req));
      }
    } else {
      res.status(500).json(createErrorResponse('INTERNAL_ERROR', 'Failed to delete project', req));
    }
  }
});

// ===== BOARD ROUTES =====

/**
 * POST /projects/:projectId/boards
 * Create a new board in a project
 */
router.post('/:projectId/boards', requireAuth, requireMember, async (req, res) => {
  try {
    const { projectId } = req.params;
    const validatedData = createBoardSchema.parse(req.body);
    const board = await projectService.createBoard(projectId, validatedData, req.user!.orgId);
    
    res.status(201).json(board);
  } catch (error) {
    if (error instanceof Error) {
      if (error.message === 'Project not found') {
        res.status(404).json(createErrorResponse('NOT_FOUND', error.message, req));
      } else {
        res.status(400).json(createErrorResponse('VALIDATION_ERROR', error.message, req));
      }
    } else {
      res.status(500).json(createErrorResponse('INTERNAL_ERROR', 'Failed to create board', req));
    }
  }
});

/**
 * GET /projects/:projectId/boards
 * Get boards for a project
 */
router.get('/:projectId/boards', requireAuth, async (req, res) => {
  try {
    const { projectId } = req.params;
    const query = getBoardsQuerySchema.parse(req.query);
    const result = await projectService.getBoards(projectId, query, req.user!.orgId);
    
    res.json(result);
  } catch (error) {
    if (error instanceof Error) {
      if (error.message === 'Project not found') {
        res.status(404).json(createErrorResponse('NOT_FOUND', error.message, req));
      } else {
        res.status(400).json(createErrorResponse('VALIDATION_ERROR', error.message, req));
      }
    } else {
      res.status(500).json(createErrorResponse('INTERNAL_ERROR', 'Failed to get boards', req));
    }
  }
});

/**
 * GET /boards/:boardId
 * Get board details with lists
 */
router.get('/boards/:boardId', requireAuth, async (req, res) => {
  try {
    const { boardId } = req.params;
    const board = await projectService.getBoard(boardId, req.user!.orgId);
    
    res.json(board);
  } catch (error) {
    if (error instanceof Error) {
      if (error.message === 'Board not found') {
        res.status(404).json(createErrorResponse('NOT_FOUND', error.message, req));
      } else {
        res.status(500).json(createErrorResponse('INTERNAL_ERROR', 'Failed to get board', req));
      }
    } else {
      res.status(500).json(createErrorResponse('INTERNAL_ERROR', 'Failed to get board', req));
    }
  }
});

/**
 * PUT /boards/:boardId
 * Update board
 */
router.put('/boards/:boardId', requireAuth, requireMember, async (req, res) => {
  try {
    const { boardId } = req.params;
    const validatedData = updateBoardSchema.parse(req.body);
    const board = await projectService.updateBoard(boardId, validatedData, req.user!.orgId);
    
    res.json(board);
  } catch (error) {
    if (error instanceof Error) {
      if (error.message === 'Board not found') {
        res.status(404).json(createErrorResponse('NOT_FOUND', error.message, req));
      } else {
        res.status(400).json(createErrorResponse('VALIDATION_ERROR', error.message, req));
      }
    } else {
      res.status(500).json(createErrorResponse('INTERNAL_ERROR', 'Failed to update board', req));
    }
  }
});

/**
 * DELETE /boards/:boardId
 * Delete board
 */
router.delete('/boards/:boardId', requireAuth, requireMember, async (req, res) => {
  try {
    const { boardId } = req.params;
    await projectService.deleteBoard(boardId, req.user!.orgId);
    
    res.status(204).send();
  } catch (error) {
    if (error instanceof Error) {
      if (error.message === 'Board not found') {
        res.status(404).json(createErrorResponse('NOT_FOUND', error.message, req));
      } else if (error.message === 'Cannot delete board with existing tasks') {
        res.status(409).json(createErrorResponse('CONFLICT', error.message, req));
      } else {
        res.status(500).json(createErrorResponse('INTERNAL_ERROR', 'Failed to delete board', req));
      }
    } else {
      res.status(500).json(createErrorResponse('INTERNAL_ERROR', 'Failed to delete board', req));
    }
  }
});

// ===== LIST ROUTES =====

/**
 * POST /boards/:boardId/lists
 * Create a new list in a board
 */
router.post('/boards/:boardId/lists', requireAuth, requireMember, async (req, res) => {
  try {
    const { boardId } = req.params;
    const validatedData = createListSchema.parse(req.body);
    const list = await projectService.createList(boardId, validatedData, req.user!.orgId);
    
    res.status(201).json(list);
  } catch (error) {
    if (error instanceof Error) {
      if (error.message === 'Board not found') {
        res.status(404).json(createErrorResponse('NOT_FOUND', error.message, req));
      } else {
        res.status(400).json(createErrorResponse('VALIDATION_ERROR', error.message, req));
      }
    } else {
      res.status(500).json(createErrorResponse('INTERNAL_ERROR', 'Failed to create list', req));
    }
  }
});

/**
 * GET /boards/:boardId/lists
 * Get lists for a board
 */
router.get('/boards/:boardId/lists', requireAuth, async (req, res) => {
  try {
    const { boardId } = req.params;
    const query = getListsQuerySchema.parse(req.query);
    const lists = await projectService.getLists(boardId, query, req.user!.orgId);
    
    res.json(lists);
  } catch (error) {
    if (error instanceof Error) {
      if (error.message === 'Board not found') {
        res.status(404).json(createErrorResponse('NOT_FOUND', error.message, req));
      } else {
        res.status(400).json(createErrorResponse('VALIDATION_ERROR', error.message, req));
      }
    } else {
      res.status(500).json(createErrorResponse('INTERNAL_ERROR', 'Failed to get lists', req));
    }
  }
});

/**
 * PUT /lists/:listId
 * Update list
 */
router.put('/lists/:listId', requireAuth, requireMember, async (req, res) => {
  try {
    const { listId } = req.params;
    const validatedData = updateListSchema.parse(req.body);
    const list = await projectService.updateList(listId, validatedData, req.user!.orgId);
    
    res.json(list);
  } catch (error) {
    if (error instanceof Error) {
      if (error.message === 'List not found') {
        res.status(404).json(createErrorResponse('NOT_FOUND', error.message, req));
      } else {
        res.status(400).json(createErrorResponse('VALIDATION_ERROR', error.message, req));
      }
    } else {
      res.status(500).json(createErrorResponse('INTERNAL_ERROR', 'Failed to update list', req));
    }
  }
});

/**
 * DELETE /lists/:listId
 * Delete list
 */
router.delete('/lists/:listId', requireAuth, requireMember, async (req, res) => {
  try {
    const { listId } = req.params;
    await projectService.deleteList(listId, req.user!.orgId);
    
    res.status(204).send();
  } catch (error) {
    if (error instanceof Error) {
      if (error.message === 'List not found') {
        res.status(404).json(createErrorResponse('NOT_FOUND', error.message, req));
      } else if (error.message === 'Cannot delete list with existing tasks') {
        res.status(409).json(createErrorResponse('CONFLICT', error.message, req));
      } else {
        res.status(500).json(createErrorResponse('INTERNAL_ERROR', 'Failed to delete list', req));
      }
    } else {
      res.status(500).json(createErrorResponse('INTERNAL_ERROR', 'Failed to delete list', req));
    }
  }
});

/**
 * PUT /boards/:boardId/lists/reorder
 * Reorder lists within a board
 */
router.put('/boards/:boardId/lists/reorder', requireAuth, requireMember, async (req, res) => {
  try {
    const { boardId } = req.params;
    const validatedData = reorderListsSchema.parse(req.body);
    const lists = await projectService.reorderLists(boardId, validatedData, req.user!.orgId);
    
    res.json(lists);
  } catch (error) {
    if (error instanceof Error) {
      if (error.message === 'Board not found') {
        res.status(404).json(createErrorResponse('NOT_FOUND', error.message, req));
      } else if (error.message === 'One or more lists not found in this board') {
        res.status(400).json(createErrorResponse('VALIDATION_ERROR', error.message, req));
      } else {
        res.status(400).json(createErrorResponse('VALIDATION_ERROR', error.message, req));
      }
    } else {
      res.status(500).json(createErrorResponse('INTERNAL_ERROR', 'Failed to reorder lists', req));
    }
  }
});

export default router;
