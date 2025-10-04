import { z } from 'zod';

// Custom boolean coercion that handles string "false" correctly
const booleanCoercion = z.union([
  z.boolean(),
  z.string().transform(val => val.toLowerCase() === 'true')
]);

// Task validation schemas
export const createTaskSchema = z.object({
  title: z.string()
    .min(1, 'Task title is required')
    .max(200, 'Task title must be less than 200 characters')
    .trim(),
  description: z.string()
    .max(2000, 'Task description must be less than 2000 characters')
    .trim()
    .optional(),
  status: z.enum(['TODO', 'IN_PROGRESS', 'DONE', 'BLOCKED'])
    .default('TODO'),
  priority: z.enum(['LOW', 'MEDIUM', 'HIGH', 'URGENT'])
    .default('MEDIUM'),
  dueDate: z.string()
    .datetime()
    .transform(str => new Date(str))
    .optional(),
  assigneeId: z.string()
    .optional(),
  listId: z.string()
    .min(1, 'List ID is required'),
  parentId: z.string()
    .optional(), // For subtasks
  position: z.number()
    .int()
    .min(0, 'Position must be non-negative')
    .optional() // Will be auto-calculated if not provided
});

export const updateTaskSchema = z.object({
  title: z.string()
    .min(1, 'Task title is required')
    .max(200, 'Task title must be less than 200 characters')
    .trim()
    .optional(),
  description: z.string()
    .max(2000, 'Task description must be less than 2000 characters')
    .trim()
    .optional(),
  status: z.enum(['TODO', 'IN_PROGRESS', 'DONE', 'BLOCKED'])
    .optional(),
  priority: z.enum(['LOW', 'MEDIUM', 'HIGH', 'URGENT'])
    .optional(),
  dueDate: z.string()
    .datetime()
    .transform(str => new Date(str))
    .optional()
    .nullable(),
  assigneeId: z.string()
    .optional()
    .nullable()
});

export const moveTaskSchema = z.object({
  listId: z.string()
    .min(1, 'List ID is required'),
  position: z.number()
    .int()
    .min(0, 'Position must be non-negative')
});

export const reorderTasksSchema = z.object({
  tasks: z.array(z.object({
    id: z.string(),
    position: z.number().int().min(0)
  }))
});

// Query parameter validation
export const getTasksQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(20),
  offset: z.coerce.number().int().min(0).default(0),
  listId: z.string().optional(),
  boardId: z.string().optional(),
  projectId: z.string().optional(),
  assigneeId: z.string().optional(),
  status: z.enum(['TODO', 'IN_PROGRESS', 'DONE', 'BLOCKED']).optional(),
  priority: z.enum(['LOW', 'MEDIUM', 'HIGH', 'URGENT']).optional(),
  search: z.string().trim().optional(),
  includeSubtasks: booleanCoercion.default(false),
  parentId: z.string().optional() // For filtering subtasks
});

export const getTaskQuerySchema = z.object({
  includeSubtasks: booleanCoercion.default(true),
  includeComments: booleanCoercion.default(false),
  includeAttachments: booleanCoercion.default(false)
});

// Type exports
export type CreateTaskRequest = z.infer<typeof createTaskSchema>;
export type UpdateTaskRequest = z.infer<typeof updateTaskSchema>;
export type MoveTaskRequest = z.infer<typeof moveTaskSchema>;
export type ReorderTasksRequest = z.infer<typeof reorderTasksSchema>;
export type GetTasksQuery = z.infer<typeof getTasksQuerySchema>;
export type GetTaskQuery = z.infer<typeof getTaskQuerySchema>;

// Custom field validation schemas
export const createCustomFieldSchema = z.object({
  name: z.string()
    .min(1, 'Custom field name is required')
    .max(100, 'Custom field name must be less than 100 characters')
    .trim(),
  type: z.enum(['TEXT', 'NUMBER', 'DATE', 'SELECT', 'MULTI_SELECT'])
});

export const updateCustomFieldSchema = z.object({
  name: z.string()
    .min(1, 'Custom field name is required')
    .max(100, 'Custom field name must be less than 100 characters')
    .trim()
    .optional(),
  type: z.enum(['TEXT', 'NUMBER', 'DATE', 'SELECT', 'MULTI_SELECT'])
    .optional()
});

export const setCustomValueSchema = z.object({
  fieldId: z.string()
    .min(1, 'Field ID is required'),
  value: z.string()
    .max(1000, 'Custom field value must be less than 1000 characters')
    .trim()
});

export const getCustomFieldsQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(20),
  offset: z.coerce.number().int().min(0).default(0),
  type: z.enum(['TEXT', 'NUMBER', 'DATE', 'SELECT', 'MULTI_SELECT']).optional()
});

// Task-document linking validation
export const linkTaskDocumentsSchema = z.object({
  documentIds: z.array(z.string().cuid()).min(1, 'At least one document ID is required'),
});

// Type exports for custom fields
export type CreateCustomFieldRequest = z.infer<typeof createCustomFieldSchema>;
export type UpdateCustomFieldRequest = z.infer<typeof updateCustomFieldSchema>;
export type SetCustomValueRequest = z.infer<typeof setCustomValueSchema>;
export type GetCustomFieldsQuery = z.infer<typeof getCustomFieldsQuerySchema>;
export type LinkTaskDocuments = z.infer<typeof linkTaskDocumentsSchema>;
