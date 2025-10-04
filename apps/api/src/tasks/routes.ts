import { Router } from 'express';
import { requireAuth, requireMember } from '../auth/middleware';
import { demoMiddleware } from '../middleware/demo';
import { taskService } from './service';
import { commentService } from '../comments/service';
import {
  createTaskSchema,
  updateTaskSchema,
  moveTaskSchema,
  reorderTasksSchema,
  getTasksQuerySchema,
  getTaskQuerySchema,
  createCustomFieldSchema,
  updateCustomFieldSchema,
  setCustomValueSchema,
  getCustomFieldsQuerySchema,
  linkTaskDocumentsSchema
} from './validation';

const router = Router();

// Apply demo middleware to all routes
router.use(demoMiddleware('tasks'));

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

// ===== TASK ROUTES =====

/**
 * POST /tasks
 * Create a new task
 */
router.post('/', requireAuth, requireMember, async (req, res) => {
  try {
    const validatedData = createTaskSchema.parse(req.body);
    const task = await taskService.createTask(validatedData, req.user!.orgId, req.user!.userId);
    
    res.status(201).json(task);
  } catch (error) {
    if (error instanceof Error) {
      if (error.message.includes('not found')) {
        res.status(404).json(createErrorResponse('NOT_FOUND', error.message, req));
      } else {
        res.status(400).json(createErrorResponse('VALIDATION_ERROR', error.message, req));
      }
    } else {
      res.status(500).json(createErrorResponse('INTERNAL_ERROR', 'Failed to create task', req));
    }
  }
});

/**
 * GET /tasks
 * Get tasks with filtering and pagination
 */
router.get('/', requireAuth, async (req, res) => {
  try {
    const query = getTasksQuerySchema.parse(req.query);
    const result = await taskService.getTasks(query, req.user!.orgId);
    
    res.json(result);
  } catch (error) {
    if (error instanceof Error) {
      res.status(400).json(createErrorResponse('VALIDATION_ERROR', error.message, req));
    } else {
      res.status(500).json(createErrorResponse('INTERNAL_ERROR', 'Failed to get tasks', req));
    }
  }
});

/**
 * GET /tasks/:id
 * Get task by ID
 */
router.get('/:id', requireAuth, async (req, res) => {
  try {
    const query = getTaskQuerySchema.parse(req.query);
    const task = await taskService.getTask(req.params.id, query, req.user!.orgId);
    
    res.json(task);
  } catch (error) {
    if (error instanceof Error) {
      if (error.message === 'Task not found') {
        res.status(404).json(createErrorResponse('NOT_FOUND', error.message, req));
      } else {
        res.status(400).json(createErrorResponse('VALIDATION_ERROR', error.message, req));
      }
    } else {
      res.status(500).json(createErrorResponse('INTERNAL_ERROR', 'Failed to get task', req));
    }
  }
});

/**
 * PUT /tasks/:id
 * Update task
 */
router.put('/:id', requireAuth, requireMember, async (req, res) => {
  try {
    const validatedData = updateTaskSchema.parse(req.body);
    const task = await taskService.updateTask(req.params.id, validatedData, req.user!.orgId, req.user!.userId);
    
    res.json(task);
  } catch (error) {
    if (error instanceof Error) {
      if (error.message === 'Task not found') {
        res.status(404).json(createErrorResponse('NOT_FOUND', error.message, req));
      } else if (error.message.includes('not found')) {
        res.status(404).json(createErrorResponse('NOT_FOUND', error.message, req));
      } else {
        res.status(400).json(createErrorResponse('VALIDATION_ERROR', error.message, req));
      }
    } else {
      res.status(500).json(createErrorResponse('INTERNAL_ERROR', 'Failed to update task', req));
    }
  }
});

/**
 * POST /tasks/:id/move
 * Move task to different list
 */
router.post('/:id/move', requireAuth, requireMember, async (req, res) => {
  try {
    const validatedData = moveTaskSchema.parse(req.body);
    const task = await taskService.moveTask(req.params.id, validatedData, req.user!.orgId, req.user!.userId);
    
    res.json(task);
  } catch (error) {
    if (error instanceof Error) {
      if (error.message.includes('not found')) {
        res.status(404).json(createErrorResponse('NOT_FOUND', error.message, req));
      } else {
        res.status(400).json(createErrorResponse('VALIDATION_ERROR', error.message, req));
      }
    } else {
      res.status(500).json(createErrorResponse('INTERNAL_ERROR', 'Failed to move task', req));
    }
  }
});

/**
 * DELETE /tasks/:id
 * Delete task
 */
router.delete('/:id', requireAuth, requireMember, async (req, res) => {
  try {
    const result = await taskService.deleteTask(req.params.id, req.user!.orgId, req.user!.userId);
    
    res.json(result);
  } catch (error) {
    if (error instanceof Error) {
      if (error.message === 'Task not found') {
        res.status(404).json(createErrorResponse('NOT_FOUND', error.message, req));
      } else if (error.message.includes('Cannot delete')) {
        res.status(409).json(createErrorResponse('CONFLICT', error.message, req));
      } else {
        res.status(400).json(createErrorResponse('VALIDATION_ERROR', error.message, req));
      }
    } else {
      res.status(500).json(createErrorResponse('INTERNAL_ERROR', 'Failed to delete task', req));
    }
  }
});

/**
 * POST /lists/:listId/tasks/reorder
 * Reorder tasks within a list
 */
router.post('/lists/:listId/reorder', requireAuth, requireMember, async (req, res) => {
  try {
    const validatedData = reorderTasksSchema.parse(req.body);
    const tasks = await taskService.reorderTasks(req.params.listId, validatedData, req.user!.orgId, req.user!.userId);
    
    res.json(tasks);
  } catch (error) {
    if (error instanceof Error) {
      if (error.message.includes('not found')) {
        res.status(404).json(createErrorResponse('NOT_FOUND', error.message, req));
      } else {
        res.status(400).json(createErrorResponse('VALIDATION_ERROR', error.message, req));
      }
    } else {
      res.status(500).json(createErrorResponse('INTERNAL_ERROR', 'Failed to reorder tasks', req));
    }
  }
});

// ===== CUSTOM FIELD ROUTES =====

/**
 * POST /tasks/custom-fields
 * Create a new custom field
 */
router.post('/custom-fields', requireAuth, requireMember, async (req, res) => {
  try {
    const validatedData = createCustomFieldSchema.parse(req.body);
    const customField = await taskService.createCustomField(validatedData, req.user!.orgId, req.user!.userId);
    
    res.status(201).json(customField);
  } catch (error) {
    if (error instanceof Error) {
      res.status(400).json(createErrorResponse('VALIDATION_ERROR', error.message, req));
    } else {
      res.status(500).json(createErrorResponse('INTERNAL_ERROR', 'Failed to create custom field', req));
    }
  }
});

/**
 * GET /tasks/custom-fields
 * Get custom fields for organization
 */
router.get('/custom-fields', requireAuth, async (req, res) => {
  try {
    const query = getCustomFieldsQuerySchema.parse(req.query);
    const result = await taskService.getCustomFields(query, req.user!.orgId);
    
    res.json(result);
  } catch (error) {
    if (error instanceof Error) {
      res.status(400).json(createErrorResponse('VALIDATION_ERROR', error.message, req));
    } else {
      res.status(500).json(createErrorResponse('INTERNAL_ERROR', 'Failed to get custom fields', req));
    }
  }
});

/**
 * GET /tasks/custom-fields/:id
 * Get custom field by ID
 */
router.get('/custom-fields/:id', requireAuth, async (req, res) => {
  try {
    const customField = await taskService.getCustomField(req.params.id, req.user!.orgId);
    
    res.json(customField);
  } catch (error) {
    if (error instanceof Error) {
      if (error.message === 'Custom field not found') {
        res.status(404).json(createErrorResponse('NOT_FOUND', error.message, req));
      } else {
        res.status(400).json(createErrorResponse('VALIDATION_ERROR', error.message, req));
      }
    } else {
      res.status(500).json(createErrorResponse('INTERNAL_ERROR', 'Failed to get custom field', req));
    }
  }
});

/**
 * PUT /tasks/custom-fields/:id
 * Update custom field
 */
router.put('/custom-fields/:id', requireAuth, requireMember, async (req, res) => {
  try {
    const validatedData = updateCustomFieldSchema.parse(req.body);
    const customField = await taskService.updateCustomField(req.params.id, validatedData, req.user!.orgId, req.user!.userId);
    
    res.json(customField);
  } catch (error) {
    if (error instanceof Error) {
      if (error.message === 'Custom field not found') {
        res.status(404).json(createErrorResponse('NOT_FOUND', error.message, req));
      } else {
        res.status(400).json(createErrorResponse('VALIDATION_ERROR', error.message, req));
      }
    } else {
      res.status(500).json(createErrorResponse('INTERNAL_ERROR', 'Failed to update custom field', req));
    }
  }
});

/**
 * DELETE /tasks/custom-fields/:id
 * Delete custom field
 */
router.delete('/custom-fields/:id', requireAuth, requireMember, async (req, res) => {
  try {
    const result = await taskService.deleteCustomField(req.params.id, req.user!.orgId, req.user!.userId);
    
    res.json(result);
  } catch (error) {
    if (error instanceof Error) {
      if (error.message === 'Custom field not found') {
        res.status(404).json(createErrorResponse('NOT_FOUND', error.message, req));
      } else if (error.message.includes('Cannot delete')) {
        res.status(409).json(createErrorResponse('CONFLICT', error.message, req));
      } else {
        res.status(400).json(createErrorResponse('VALIDATION_ERROR', error.message, req));
      }
    } else {
      res.status(500).json(createErrorResponse('INTERNAL_ERROR', 'Failed to delete custom field', req));
    }
  }
});

/**
 * POST /tasks/:id/custom-values
 * Set custom field value for a task
 */
router.post('/:id/custom-values', requireAuth, requireMember, async (req, res) => {
  try {
    const validatedData = setCustomValueSchema.parse(req.body);
    const customValue = await taskService.setCustomValue(req.params.id, validatedData, req.user!.orgId, req.user!.userId);
    
    res.json(customValue);
  } catch (error) {
    if (error instanceof Error) {
      if (error.message.includes('not found')) {
        res.status(404).json(createErrorResponse('NOT_FOUND', error.message, req));
      } else if (error.message.includes('Invalid')) {
        res.status(400).json(createErrorResponse('VALIDATION_ERROR', error.message, req));
      } else {
        res.status(400).json(createErrorResponse('VALIDATION_ERROR', error.message, req));
      }
    } else {
      res.status(500).json(createErrorResponse('INTERNAL_ERROR', 'Failed to set custom value', req));
    }
  }
});

/**
 * DELETE /tasks/:id/custom-values/:fieldId
 * Remove custom field value from a task
 */
router.delete('/:id/custom-values/:fieldId', requireAuth, requireMember, async (req, res) => {
  try {
    const result = await taskService.removeCustomValue(req.params.id, req.params.fieldId, req.user!.orgId, req.user!.userId);
    
    res.json(result);
  } catch (error) {
    if (error instanceof Error) {
      if (error.message.includes('not found')) {
        res.status(404).json(createErrorResponse('NOT_FOUND', error.message, req));
      } else {
        res.status(400).json(createErrorResponse('VALIDATION_ERROR', error.message, req));
      }
    } else {
      res.status(500).json(createErrorResponse('INTERNAL_ERROR', 'Failed to remove custom value', req));
    }
  }
});

// ===== COMMENT ROUTES =====

/**
 * GET /tasks/:id/comments
 * Get all comments for a specific task
 */
router.get('/:id/comments', requireAuth, async (req, res) => {
  try {
    const comments = await commentService.getTaskComments(req.params.id, req.user!.orgId);
    
    res.json(comments);
  } catch (error) {
    if (error instanceof Error) {
      if (error.message.includes('not found') || error.message.includes('access denied')) {
        res.status(404).json(createErrorResponse('NOT_FOUND', error.message, req));
      } else {
        res.status(400).json(createErrorResponse('VALIDATION_ERROR', error.message, req));
      }
    } else {
      res.status(500).json(createErrorResponse('INTERNAL_ERROR', 'Failed to get task comments', req));
    }
  }
});

// ===== TASK-DOCUMENT LINKING ROUTES =====

/**
 * GET /tasks/:id/documents
 * Get documents linked to a task
 */
router.get('/:id/documents', requireAuth, async (req, res) => {
  try {
    const documents = await taskService.getTaskDocuments(req.params.id, req.user!.orgId);
    
    res.json({
      success: true,
      data: documents
    });
  } catch (error) {
    if (error instanceof Error) {
      if (error.message === 'Task not found') {
        res.status(404).json(createErrorResponse('NOT_FOUND', error.message, req));
      } else {
        res.status(400).json(createErrorResponse('VALIDATION_ERROR', error.message, req));
      }
    } else {
      res.status(500).json(createErrorResponse('INTERNAL_ERROR', 'Failed to get task documents', req));
    }
  }
});

/**
 * POST /tasks/:id/documents/link
 * Link task to documents
 */
router.post('/:id/documents/link', requireAuth, requireMember, async (req, res) => {
  try {
    const validatedData = linkTaskDocumentsSchema.parse(req.body);
    const result = await taskService.linkTaskToDocuments(
      req.params.id, 
      validatedData.documentIds, 
      req.user!.orgId, 
      req.user!.userId
    );
    
    res.json({
      success: true,
      ...result
    });
  } catch (error) {
    if (error instanceof Error) {
      if (error.message.includes('not found')) {
        res.status(404).json(createErrorResponse('NOT_FOUND', error.message, req));
      } else {
        res.status(400).json(createErrorResponse('VALIDATION_ERROR', error.message, req));
      }
    } else {
      res.status(500).json(createErrorResponse('INTERNAL_ERROR', 'Failed to link task to documents', req));
    }
  }
});

/**
 * POST /tasks/:id/documents/unlink
 * Unlink task from documents
 */
router.post('/:id/documents/unlink', requireAuth, requireMember, async (req, res) => {
  try {
    const validatedData = linkTaskDocumentsSchema.parse(req.body);
    const result = await taskService.unlinkTaskFromDocuments(
      req.params.id, 
      validatedData.documentIds, 
      req.user!.orgId, 
      req.user!.userId
    );
    
    res.json({
      success: true,
      ...result
    });
  } catch (error) {
    if (error instanceof Error) {
      if (error.message === 'Task not found') {
        res.status(404).json(createErrorResponse('NOT_FOUND', error.message, req));
      } else {
        res.status(400).json(createErrorResponse('VALIDATION_ERROR', error.message, req));
      }
    } else {
      res.status(500).json(createErrorResponse('INTERNAL_ERROR', 'Failed to unlink task from documents', req));
    }
  }
});

/**
 * PUT /tasks/:id/sync
 * Update task with document synchronization
 */
router.put('/:id/sync', requireAuth, requireMember, async (req, res) => {
  try {
    const validatedData = updateTaskSchema.parse(req.body);
    const task = await taskService.updateTaskWithDocumentSync(
      req.params.id, 
      validatedData, 
      req.user!.orgId, 
      req.user!.userId
    );
    
    res.json(task);
  } catch (error) {
    if (error instanceof Error) {
      if (error.message === 'Task not found') {
        res.status(404).json(createErrorResponse('NOT_FOUND', error.message, req));
      } else if (error.message.includes('not found')) {
        res.status(404).json(createErrorResponse('NOT_FOUND', error.message, req));
      } else {
        res.status(400).json(createErrorResponse('VALIDATION_ERROR', error.message, req));
      }
    } else {
      res.status(500).json(createErrorResponse('INTERNAL_ERROR', 'Failed to update task with sync', req));
    }
  }
});

export default router;
