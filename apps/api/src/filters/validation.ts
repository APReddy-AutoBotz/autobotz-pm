import { z } from 'zod';

// Filter criteria schema
export const TaskFilterSchema = z.object({
  assigneeId: z.string().optional(),
  status: z.enum(['TODO', 'IN_PROGRESS', 'DONE', 'BLOCKED']).optional(),
  priority: z.enum(['LOW', 'MEDIUM', 'HIGH', 'URGENT']).optional(),
  dueDateFrom: z.string().datetime().optional(),
  dueDateTo: z.string().datetime().optional(),
  projectId: z.string().optional(),
  boardId: z.string().optional(),
  listId: z.string().optional(),
  customFields: z.record(z.string(), z.string()).optional(),
  search: z.string().optional(),
  hasSubtasks: z.boolean().optional(),
  isSubtask: z.boolean().optional(),
});

export const TaskFilterQuerySchema = z.object({
  ...TaskFilterSchema.shape,
  page: z.coerce.number().min(1).default(1),
  limit: z.coerce.number().min(1).max(100).default(20),
  sortBy: z.enum(['title', 'status', 'priority', 'dueDate', 'createdAt', 'updatedAt']).default('createdAt'),
  sortOrder: z.enum(['asc', 'desc']).default('desc'),
});

// Saved view schemas
export const CreateSavedViewSchema = z.object({
  name: z.string().min(1).max(100),
  description: z.string().max(500).optional(),
  filters: TaskFilterSchema,
  isShared: z.boolean().default(false),
});

export const UpdateSavedViewSchema = z.object({
  name: z.string().min(1).max(100).optional(),
  description: z.string().max(500).optional(),
  filters: TaskFilterSchema.optional(),
  isShared: z.boolean().optional(),
});

export const SavedViewParamsSchema = z.object({
  id: z.string(),
});

export const SavedViewQuerySchema = z.object({
  page: z.coerce.number().min(1).default(1),
  limit: z.coerce.number().min(1).max(100).default(20),
  includeShared: z.coerce.boolean().default(true),
});

export type TaskFilter = z.infer<typeof TaskFilterSchema>;
export type TaskFilterQuery = z.infer<typeof TaskFilterQuerySchema>;
export type CreateSavedView = z.infer<typeof CreateSavedViewSchema>;
export type UpdateSavedView = z.infer<typeof UpdateSavedViewSchema>;
export type SavedViewParams = z.infer<typeof SavedViewParamsSchema>;
export type SavedViewQuery = z.infer<typeof SavedViewQuerySchema>;
