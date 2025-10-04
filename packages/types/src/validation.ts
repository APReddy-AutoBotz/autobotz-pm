// Runtime validation utilities using Zod
import { z } from 'zod';

// Common validation schemas
export const EntityIdSchema = z.string().min(1, 'ID is required');
export const EmailSchema = z.string().email('Invalid email address');
export const PasswordSchema = z.string().min(6, 'Password must be at least 6 characters');
export const NameSchema = z.string().min(1, 'Name is required').max(100, 'Name too long');
export const DescriptionSchema = z.string().max(5000, 'Description too long').optional();

// Enum schemas
export const UserRoleSchema = z.enum(['ADMIN', 'MEMBER', 'VIEWER']);
export const BoardTypeSchema = z.enum(['KANBAN', 'LIST']);
export const TaskStatusSchema = z.enum(['TODO', 'IN_PROGRESS', 'DONE', 'BLOCKED']);
export const PrioritySchema = z.enum(['LOW', 'MEDIUM', 'HIGH', 'URGENT']);
export const CustomFieldTypeSchema = z.enum(['TEXT', 'NUMBER', 'DATE', 'SELECT', 'MULTI_SELECT']);

// Date validation
export const DateStringSchema = z.string().datetime('Invalid date format');
export const OptionalDateStringSchema = DateStringSchema.optional();

// Pagination schemas
export const PaginationParamsSchema = z.object({
  page: z.number().int().min(1).optional().default(1),
  limit: z.number().int().min(1).max(100).optional().default(20),
  sortBy: z.string().optional(),
  sortOrder: z.enum(['asc', 'desc']).optional().default('asc')
});

// Authentication schemas
export const LoginRequestSchema = z.object({
  email: EmailSchema,
  password: PasswordSchema
});

export const RegisterRequestSchema = z.object({
  email: EmailSchema,
  password: PasswordSchema,
  name: NameSchema,
  organizationName: z.string().min(1, 'Organization name is required').max(100, 'Organization name too long')
});

export const RefreshTokenRequestSchema = z.object({
  refreshToken: z.string().min(1, 'Refresh token is required')
});

export const PasswordResetRequestSchema = z.object({
  email: EmailSchema
});

export const PasswordResetConfirmRequestSchema = z.object({
  token: z.string().min(1, 'Reset token is required'),
  newPassword: PasswordSchema
});

// Organization schemas
export const CreateOrganizationSchema = z.object({
  name: NameSchema
});

export const UpdateOrganizationSchema = CreateOrganizationSchema.partial();

export const InviteUserRequestSchema = z.object({
  email: EmailSchema,
  role: UserRoleSchema
});

export const UpdateUserRoleRequestSchema = z.object({
  userId: EntityIdSchema,
  role: UserRoleSchema
});

// Project schemas
export const CreateProjectSchema = z.object({
  name: NameSchema,
  description: DescriptionSchema,
  orgId: EntityIdSchema
});

export const UpdateProjectSchema = CreateProjectSchema.partial().omit({ orgId: true });

// Board schemas
export const CreateBoardSchema = z.object({
  name: NameSchema,
  type: BoardTypeSchema.optional().default('KANBAN'),
  projectId: EntityIdSchema
});

export const UpdateBoardSchema = CreateBoardSchema.partial().omit({ projectId: true });

// List schemas
export const CreateListSchema = z.object({
  name: NameSchema,
  position: z.number().int().min(0),
  boardId: EntityIdSchema
});

export const UpdateListSchema = CreateListSchema.partial().omit({ boardId: true });

export const ReorderListsRequestSchema = z.object({
  listIds: z.array(EntityIdSchema).min(1, 'At least one list ID is required')
});

// Task schemas
export const CreateTaskSchema = z.object({
  title: z.string().min(1, 'Task title is required').max(200, 'Title too long'),
  description: DescriptionSchema,
  status: TaskStatusSchema.optional().default('TODO'),
  priority: PrioritySchema.optional().default('MEDIUM'),
  dueDate: OptionalDateStringSchema,
  assigneeId: EntityIdSchema.optional(),
  listId: EntityIdSchema,
  parentId: EntityIdSchema.optional(),
  position: z.number().int().min(0)
});

export const UpdateTaskSchema = CreateTaskSchema.partial().omit({ listId: true, position: true });

export const MoveTaskRequestSchema = z.object({
  taskId: EntityIdSchema,
  targetListId: EntityIdSchema,
  position: z.number().int().min(0)
});

export const AssignTaskRequestSchema = z.object({
  taskId: EntityIdSchema,
  assigneeId: EntityIdSchema.nullable()
});

// Task filtering schemas
export const TaskFiltersSchema = z.object({
  assigneeId: EntityIdSchema.optional(),
  status: z.array(TaskStatusSchema).optional(),
  priority: z.array(PrioritySchema).optional(),
  dueDateFrom: DateStringSchema.optional(),
  dueDateTo: DateStringSchema.optional(),
  customFields: z.record(z.any()).optional(),
  search: z.string().max(100, 'Search query too long').optional()
});

export const TaskQueryParamsSchema = PaginationParamsSchema.extend({
  filters: TaskFiltersSchema.optional(),
  boardId: EntityIdSchema.optional(),
  listId: EntityIdSchema.optional(),
  projectId: EntityIdSchema.optional()
});

// Comment schemas
export const CreateCommentSchema = z.object({
  content: z.string().min(1, 'Comment content is required').max(2000, 'Comment too long'),
  taskId: EntityIdSchema,
  authorId: EntityIdSchema
});

export const UpdateCommentSchema = z.object({
  content: z.string().min(1, 'Comment content is required').max(2000, 'Comment too long')
});

// Custom field schemas
export const CreateCustomFieldSchema = z.object({
  name: z.string().min(1, 'Field name is required').max(50, 'Field name too long'),
  type: CustomFieldTypeSchema,
  orgId: EntityIdSchema,
  options: z.array(z.string()).optional()
}).refine(
  (data) => {
    if (['SELECT', 'MULTI_SELECT'].includes(data.type)) {
      return data.options && data.options.length > 0;
    }
    return true;
  },
  {
    message: 'Options are required for SELECT and MULTI_SELECT field types',
    path: ['options']
  }
);

export const UpdateCustomFieldSchema = z.object({
  name: z.string().min(1, 'Field name is required').max(50, 'Field name too long').optional(),
  type: CustomFieldTypeSchema.optional(),
  options: z.array(z.string()).optional()
});

export const SetCustomValueRequestSchema = z.object({
  taskId: EntityIdSchema,
  fieldId: EntityIdSchema,
  value: z.string().max(500, 'Custom field value too long')
});

// Saved view schemas
export const CreateSavedViewSchema = z.object({
  name: z.string().min(1, 'View name is required').max(50, 'View name too long'),
  filters: TaskFiltersSchema,
  sortBy: z.string().optional(),
  sortOrder: z.enum(['asc', 'desc']).optional(),
  isShared: z.boolean().optional().default(false)
});

export const UpdateSavedViewSchema = CreateSavedViewSchema.partial();

// File upload schemas
export const UploadAttachmentRequestSchema = z.object({
  taskId: EntityIdSchema
});

// Import/Export schemas
export const ImportPreviewRequestSchema = z.object({
  type: z.enum(['csv', 'trello'])
});

export const ImportConfirmRequestSchema = z.object({
  type: z.enum(['csv', 'trello']),
  mapping: z.record(z.string()),
  projectId: EntityIdSchema
});

export const ExportRequestSchema = z.object({
  format: z.enum(['csv', 'json']),
  filters: TaskFiltersSchema.optional(),
  projectId: EntityIdSchema.optional(),
  boardId: EntityIdSchema.optional()
});

// Report schemas
export const ReportParamsSchema = z.object({
  dateFrom: DateStringSchema.optional(),
  dateTo: DateStringSchema.optional(),
  projectId: EntityIdSchema.optional(),
  assigneeId: EntityIdSchema.optional()
});

// API Token schemas
export const CreateApiTokenSchema = z.object({
  name: z.string().min(1, 'Token name is required').max(50, 'Token name too long'),
  permissions: z.array(z.string()).min(1, 'At least one permission is required'),
  expiresAt: DateStringSchema.optional()
});

// AI Integration schemas
export const AISpecToTasksRequestSchema = z.object({
  specification: z.string().min(10, 'Specification too short').max(10000, 'Specification too long'),
  projectId: EntityIdSchema
});

export const AIEmailToTaskRequestSchema = z.object({
  emailContent: z.string().min(10, 'Email content too short').max(10000, 'Email content too long'),
  projectId: EntityIdSchema
});

export const AIStandupSynthRequestSchema = z.object({
  dateFrom: DateStringSchema,
  dateTo: DateStringSchema,
  userId: EntityIdSchema.optional()
});

// Validation helper functions
export function validateRequest<T>(schema: z.ZodSchema<T>, data: unknown): T {
  try {
    return schema.parse(data);
  } catch (error) {
    if (error instanceof z.ZodError) {
      const formattedErrors = error.errors.map(err => ({
        field: err.path.join('.'),
        message: err.message
      }));
      throw new Error(`Validation failed: ${JSON.stringify(formattedErrors)}`);
    }
    throw error;
  }
}

export function validateRequestSafe<T>(schema: z.ZodSchema<T>, data: unknown): {
  success: boolean;
  data?: T;
  errors?: Array<{ field: string; message: string }>;
} {
  try {
    const result = schema.parse(data);
    return { success: true, data: result };
  } catch (error) {
    if (error instanceof z.ZodError) {
      const formattedErrors = error.errors.map(err => ({
        field: err.path.join('.'),
        message: err.message
      }));
      return { success: false, errors: formattedErrors };
    }
    return { success: false, errors: [{ field: 'unknown', message: 'Validation failed' }] };
  }
}

// Type inference helpers
export type InferSchema<T extends z.ZodSchema> = z.infer<T>;

// Export all schemas for external use
export const ValidationSchemas = {
  // Common
  EntityId: EntityIdSchema,
  Email: EmailSchema,
  Password: PasswordSchema,
  Name: NameSchema,
  Description: DescriptionSchema,
  
  // Enums
  UserRole: UserRoleSchema,
  BoardType: BoardTypeSchema,
  TaskStatus: TaskStatusSchema,
  Priority: PrioritySchema,
  CustomFieldType: CustomFieldTypeSchema,
  
  // Pagination
  PaginationParams: PaginationParamsSchema,
  
  // Authentication
  LoginRequest: LoginRequestSchema,
  RegisterRequest: RegisterRequestSchema,
  RefreshTokenRequest: RefreshTokenRequestSchema,
  PasswordResetRequest: PasswordResetRequestSchema,
  PasswordResetConfirmRequest: PasswordResetConfirmRequestSchema,
  
  // Organization
  CreateOrganization: CreateOrganizationSchema,
  UpdateOrganization: UpdateOrganizationSchema,
  InviteUserRequest: InviteUserRequestSchema,
  UpdateUserRoleRequest: UpdateUserRoleRequestSchema,
  
  // Project
  CreateProject: CreateProjectSchema,
  UpdateProject: UpdateProjectSchema,
  
  // Board
  CreateBoard: CreateBoardSchema,
  UpdateBoard: UpdateBoardSchema,
  
  // List
  CreateList: CreateListSchema,
  UpdateList: UpdateListSchema,
  ReorderListsRequest: ReorderListsRequestSchema,
  
  // Task
  CreateTask: CreateTaskSchema,
  UpdateTask: UpdateTaskSchema,
  MoveTaskRequest: MoveTaskRequestSchema,
  AssignTaskRequest: AssignTaskRequestSchema,
  TaskFilters: TaskFiltersSchema,
  TaskQueryParams: TaskQueryParamsSchema,
  
  // Comment
  CreateComment: CreateCommentSchema,
  UpdateComment: UpdateCommentSchema,
  
  // Custom Field
  CreateCustomField: CreateCustomFieldSchema,
  UpdateCustomField: UpdateCustomFieldSchema,
  SetCustomValueRequest: SetCustomValueRequestSchema,
  
  // Saved View
  CreateSavedView: CreateSavedViewSchema,
  UpdateSavedView: UpdateSavedViewSchema,
  
  // File Upload
  UploadAttachmentRequest: UploadAttachmentRequestSchema,
  
  // Import/Export
  ImportPreviewRequest: ImportPreviewRequestSchema,
  ImportConfirmRequest: ImportConfirmRequestSchema,
  ExportRequest: ExportRequestSchema,
  
  // Reports
  ReportParams: ReportParamsSchema,
  
  // API Tokens
  CreateApiToken: CreateApiTokenSchema,
  
  // AI Integration
  AISpecToTasksRequest: AISpecToTasksRequestSchema,
  AIEmailToTaskRequest: AIEmailToTaskRequestSchema,
  AIStandupSynthRequest: AIStandupSynthRequestSchema,
};