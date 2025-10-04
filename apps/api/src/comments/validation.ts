import { z } from 'zod';

/**
 * Schema for creating a new comment
 */
export const createCommentSchema = z.object({
  content: z.string().min(1, 'Content is required').max(10000, 'Content must be less than 10000 characters'),
  taskId: z.string().cuid('Invalid task ID format')
});

/**
 * Schema for updating a comment
 */
export const updateCommentSchema = z.object({
  content: z.string().min(1, 'Content is required').max(10000, 'Content must be less than 10000 characters')
});

/**
 * Schema for getting comments with pagination
 */
export const getCommentsQuerySchema = z.object({
  page: z.string().optional().transform(val => val ? parseInt(val, 10) : 1),
  limit: z.string().optional().transform(val => val ? parseInt(val, 10) : 50),
  taskId: z.string().cuid('Invalid task ID format').optional()
}).refine(data => {
  if (data.page && (data.page < 1 || data.page > 1000)) {
    throw new Error('Page must be between 1 and 1000');
  }
  if (data.limit && (data.limit < 1 || data.limit > 100)) {
    throw new Error('Limit must be between 1 and 100');
  }
  return true;
});

export type CreateCommentRequest = z.infer<typeof createCommentSchema>;
export type UpdateCommentRequest = z.infer<typeof updateCommentSchema>;
export type GetCommentsQuery = z.infer<typeof getCommentsQuerySchema>;
