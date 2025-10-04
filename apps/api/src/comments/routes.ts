import { Router } from 'express';
import { requireAuth, requireMember } from '../auth/middleware.js';
import { commentService } from './service.js';
import {
  createCommentSchema,
  updateCommentSchema,
  getCommentsQuerySchema
} from './validation.js';

const router = Router();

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

/**
 * POST /comments
 * Create a new comment
 */
router.post('/', requireAuth, requireMember, async (req, res) => {
  try {
    const validatedData = createCommentSchema.parse(req.body);
    const comment = await commentService.createComment(validatedData, req.user!.orgId, req.user!.userId);
    
    res.status(201).json(comment);
  } catch (error) {
    if (error instanceof Error) {
      if (error.message.includes('not found') || error.message.includes('access denied')) {
        res.status(404).json(createErrorResponse('NOT_FOUND', error.message, req));
      } else {
        res.status(400).json(createErrorResponse('VALIDATION_ERROR', error.message, req));
      }
    } else {
      res.status(500).json(createErrorResponse('INTERNAL_ERROR', 'Failed to create comment', req));
    }
  }
});

/**
 * GET /comments
 * Get comments with filtering and pagination
 */
router.get('/', requireAuth, async (req, res) => {
  try {
    const query = getCommentsQuerySchema.parse(req.query);
    const result = await commentService.getComments(query, req.user!.orgId);
    
    res.json(result);
  } catch (error) {
    if (error instanceof Error) {
      if (error.message.includes('not found') || error.message.includes('access denied')) {
        res.status(404).json(createErrorResponse('NOT_FOUND', error.message, req));
      } else {
        res.status(400).json(createErrorResponse('VALIDATION_ERROR', error.message, req));
      }
    } else {
      res.status(500).json(createErrorResponse('INTERNAL_ERROR', 'Failed to get comments', req));
    }
  }
});

/**
 * GET /comments/:id
 * Get comment by ID
 */
router.get('/:id', requireAuth, async (req, res) => {
  try {
    const comment = await commentService.getComment(req.params.id, req.user!.orgId);
    
    res.json(comment);
  } catch (error) {
    if (error instanceof Error) {
      if (error.message === 'Comment not found') {
        res.status(404).json(createErrorResponse('NOT_FOUND', error.message, req));
      } else {
        res.status(400).json(createErrorResponse('VALIDATION_ERROR', error.message, req));
      }
    } else {
      res.status(500).json(createErrorResponse('INTERNAL_ERROR', 'Failed to get comment', req));
    }
  }
});

/**
 * PUT /comments/:id
 * Update comment (only by author)
 */
router.put('/:id', requireAuth, requireMember, async (req, res) => {
  try {
    const validatedData = updateCommentSchema.parse(req.body);
    const comment = await commentService.updateComment(req.params.id, validatedData, req.user!.orgId, req.user!.userId);
    
    res.json(comment);
  } catch (error) {
    if (error instanceof Error) {
      if (error.message.includes('not found') || error.message.includes('permission')) {
        res.status(404).json(createErrorResponse('NOT_FOUND', error.message, req));
      } else {
        res.status(400).json(createErrorResponse('VALIDATION_ERROR', error.message, req));
      }
    } else {
      res.status(500).json(createErrorResponse('INTERNAL_ERROR', 'Failed to update comment', req));
    }
  }
});

/**
 * DELETE /comments/:id
 * Delete comment (only by author or admin)
 */
router.delete('/:id', requireAuth, requireMember, async (req, res) => {
  try {
    const result = await commentService.deleteComment(req.params.id, req.user!.orgId, req.user!.userId);
    
    res.json(result);
  } catch (error) {
    if (error instanceof Error) {
      if (error.message.includes('not found')) {
        res.status(404).json(createErrorResponse('NOT_FOUND', error.message, req));
      } else if (error.message.includes('permission')) {
        res.status(403).json(createErrorResponse('FORBIDDEN', error.message, req));
      } else {
        res.status(400).json(createErrorResponse('VALIDATION_ERROR', error.message, req));
      }
    } else {
      res.status(500).json(createErrorResponse('INTERNAL_ERROR', 'Failed to delete comment', req));
    }
  }
});

/**
 * GET /tasks/:taskId/comments
 * Get all comments for a specific task
 */
router.get('/tasks/:taskId/comments', requireAuth, async (req, res) => {
  try {
    const comments = await commentService.getTaskComments(req.params.taskId, req.user!.orgId);
    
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

export default router;
