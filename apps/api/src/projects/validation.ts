import { z } from 'zod';

// Project validation schemas
export const createProjectSchema = z.object({
  name: z.string()
    .min(1, 'Project name is required')
    .max(100, 'Project name must be less than 100 characters')
    .trim(),
  description: z.string()
    .max(500, 'Project description must be less than 500 characters')
    .trim()
    .optional()
});

export const updateProjectSchema = z.object({
  name: z.string()
    .min(1, 'Project name is required')
    .max(100, 'Project name must be less than 100 characters')
    .trim()
    .optional(),
  description: z.string()
    .max(500, 'Project description must be less than 500 characters')
    .trim()
    .optional()
});

// Board validation schemas
export const createBoardSchema = z.object({
  name: z.string()
    .min(1, 'Board name is required')
    .max(100, 'Board name must be less than 100 characters')
    .trim(),
  type: z.enum(['KANBAN', 'LIST'])
    .default('KANBAN')
});

export const updateBoardSchema = z.object({
  name: z.string()
    .min(1, 'Board name is required')
    .max(100, 'Board name must be less than 100 characters')
    .trim()
    .optional(),
  type: z.enum(['KANBAN', 'LIST'])
    .optional()
});

// List validation schemas
export const createListSchema = z.object({
  name: z.string()
    .min(1, 'List name is required')
    .max(100, 'List name must be less than 100 characters')
    .trim(),
  position: z.number()
    .int()
    .min(0, 'Position must be non-negative')
    .optional() // Will be auto-calculated if not provided
});

export const updateListSchema = z.object({
  name: z.string()
    .min(1, 'List name is required')
    .max(100, 'List name must be less than 100 characters')
    .trim()
    .optional(),
  position: z.number()
    .int()
    .min(0, 'Position must be non-negative')
    .optional()
});

export const reorderListsSchema = z.object({
  lists: z.array(z.object({
    id: z.string(),
    position: z.number().int().min(0)
  }))
});

// Query parameter validation
export const getProjectsQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(20),
  offset: z.coerce.number().int().min(0).default(0),
  search: z.string().trim().optional()
});

export const getBoardsQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(20),
  offset: z.coerce.number().int().min(0).default(0),
  type: z.enum(['KANBAN', 'LIST']).optional()
});

export const getListsQuerySchema = z.object({
  includeTaskCount: z.coerce.boolean().default(false)
});

// Type exports
export type CreateProjectRequest = z.infer<typeof createProjectSchema>;
export type UpdateProjectRequest = z.infer<typeof updateProjectSchema>;
export type CreateBoardRequest = z.infer<typeof createBoardSchema>;
export type UpdateBoardRequest = z.infer<typeof updateBoardSchema>;
export type CreateListRequest = z.infer<typeof createListSchema>;
export type UpdateListRequest = z.infer<typeof updateListSchema>;
export type ReorderListsRequest = z.infer<typeof reorderListsSchema>;
export type GetProjectsQuery = z.infer<typeof getProjectsQuerySchema>;
export type GetBoardsQuery = z.infer<typeof getBoardsQuerySchema>;
export type GetListsQuery = z.infer<typeof getListsQuerySchema>;
