// API request/response types
import type { 
  Organization, User, Task, Attachment, ApiToken,
  CreateProject, UpdateProject,
  CreateBoard, UpdateBoard,
  CreateList, UpdateList,
  CreateTask, UpdateTask,
  CreateComment, UpdateComment,
  CreateCustomField, UpdateCustomField,
  UserRole, TaskStatus, Priority
} from './database';

// Base API response structure
export interface ApiResponse<T = any> {
  data: T;
  success: boolean;
  message?: string;
}

export interface ApiError {
  error: {
    code: string;
    message: string;
    details?: Record<string, any>;
    timestamp: string;
    requestId: string;
  };
}

// Pagination
// Pagination types (also defined in common.ts but with different structure)
export interface ApiPaginationParams {
  page?: number;
  limit?: number;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
}

export interface ApiPaginatedResponse<T> {
  data: T[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
    hasNext: boolean;
    hasPrev: boolean;
  };
}

// Authentication
export interface LoginRequest {
  email: string;
  password: string;
}

export interface LoginResponse {
  user: User;
  organization: Organization;
  token: string;
  refreshToken: string;
}

export interface RegisterRequest {
  email: string;
  password: string;
  name: string;
  organizationName: string;
}

export interface RefreshTokenRequest {
  refreshToken: string;
}

export interface PasswordResetRequest {
  email: string;
}

export interface PasswordResetConfirmRequest {
  token: string;
  newPassword: string;
}

// Organization Management
export interface InviteUserRequest {
  email: string;
  role: UserRole;
}

export interface UpdateUserRoleRequest {
  userId: string;
  role: UserRole;
}

// Project Management
export interface CreateProjectRequest extends CreateProject {}
export interface UpdateProjectRequest extends Partial<UpdateProject> {}

// Board Management
export interface CreateBoardRequest extends CreateBoard {}
export interface UpdateBoardRequest extends Partial<UpdateBoard> {}

// List Management
export interface CreateListRequest extends CreateList {}
export interface UpdateListRequest extends Partial<UpdateList> {}
export interface ReorderListsRequest {
  listIds: string[];
}

// Task Management
export interface CreateTaskRequest extends CreateTask {}
export interface UpdateTaskRequest extends Partial<UpdateTask> {}

export interface MoveTaskRequest {
  taskId: string;
  targetListId: string;
  position: number;
}

export interface AssignTaskRequest {
  taskId: string;
  assigneeId: string | null;
}

// Task Filtering
export interface TaskFilters {
  assigneeId?: string;
  status?: TaskStatus[];
  priority?: Priority[];
  dueDateFrom?: string;
  dueDateTo?: string;
  customFields?: Record<string, any>;
  search?: string;
}

// Legacy alias for backward compatibility
export type TaskFilter = TaskFilters;
export type TaskFilterQuery = TaskQueryParams;

export interface TaskQueryParams extends ApiPaginationParams {
  filters?: TaskFilters;
  boardId?: string;
  listId?: string;
  projectId?: string;
}

// Comments
export interface CreateCommentRequest extends CreateComment {}
export interface UpdateCommentRequest extends Partial<UpdateComment> {}

// File Attachments
export interface UploadAttachmentRequest {
  taskId: string;
  file: File;
}

export interface AttachmentResponse extends Attachment {
  downloadUrl: string;
}

// Custom Fields
export interface CreateCustomFieldRequest extends CreateCustomField {
  options?: string[]; // For SELECT and MULTI_SELECT types
}

export interface UpdateCustomFieldRequest extends Partial<UpdateCustomField> {
  options?: string[];
}

export interface SetCustomValueRequest {
  taskId: string;
  fieldId: string;
  value: string;
}

// Saved Views
export interface SavedView {
  id: string;
  name: string;
  filters: TaskFilters;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
  isShared: boolean;
  createdBy: string;
  orgId: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface CreateSavedViewRequest {
  name: string;
  filters: TaskFilters;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
  isShared?: boolean;
}

export interface UpdateSavedViewRequest extends Partial<CreateSavedViewRequest> {}

// Import/Export
export interface ImportPreviewRequest {
  file: File;
  type: 'csv' | 'trello';
}

export interface ImportPreviewResponse {
  preview: {
    headers: string[];
    rows: string[][];
    totalRows: number;
  };
  mapping: Record<string, string>;
  errors: string[];
}

export interface ImportConfirmRequest {
  file: File;
  type: 'csv' | 'trello';
  mapping: Record<string, string>;
  projectId: string;
}

export interface ExportRequest {
  format: 'csv' | 'json';
  filters?: TaskFilters;
  projectId?: string;
  boardId?: string;
}

// Reports
export interface ReportParams {
  dateFrom?: string;
  dateTo?: string;
  projectId?: string;
  assigneeId?: string;
}

export interface OverdueTasksReport {
  tasks: Task[];
  summary: {
    total: number;
    byPriority: Record<Priority, number>;
    byAssignee: Record<string, number>;
  };
}

export interface WeeklyTasksReport {
  tasks: Task[];
  summary: {
    completed: number;
    inProgress: number;
    overdue: number;
    total: number;
  };
}

export interface BlockedTasksReport {
  tasks: Task[];
  summary: {
    total: number;
    byProject: Record<string, number>;
    averageBlockedDays: number;
  };
}

// API Tokens
export interface CreateApiTokenRequest {
  name: string;
  permissions: string[];
  expiresAt?: Date;
}

export interface ApiTokenResponse extends ApiToken {
  token: string; // Only returned on creation
}

// AI Integration
export interface AISpecToTasksRequest {
  specification: string;
  projectId: string;
}

export interface AIEmailToTaskRequest {
  emailContent: string;
  projectId: string;
}

export interface AIStandupSynthRequest {
  dateFrom: string;
  dateTo: string;
  userId?: string;
}

export interface AITaskSuggestion {
  title: string;
  description: string;
  priority: Priority;
  estimatedHours?: number;
  suggestedAssignee?: string;
}

export interface AIResponse<T> {
  suggestions: T[];
  confidence: number;
  reasoning: string;
}

// Health Check
export interface HealthCheckResponse {
  status: 'healthy' | 'degraded' | 'unhealthy';
  timestamp: string;
  services: {
    database: 'up' | 'down';
    storage: 'up' | 'down';
    ai?: 'up' | 'down' | 'disabled';
  };
  version: string;
}

// Note: Zod validation schemas are defined in validation.ts

// Type guards
export function isApiError(response: any): response is ApiError {
  return response && typeof response === 'object' && 'error' in response;
}

export function isApiResponse<T>(response: any): response is ApiResponse<T> {
  return response && typeof response === 'object' && 'data' in response && 'success' in response;
}