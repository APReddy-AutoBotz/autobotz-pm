# @autobotz-pm/types

Shared TypeScript types and validation schemas for AutoBotZ PM. This package provides type-safe interfaces for the entire application, including database entities, API contracts, and runtime validation.

## Features

- **Generated Database Types**: TypeScript interfaces generated from Prisma schema
- **API Types**: Comprehensive request/response interfaces with Zod validation
- **Runtime Validation**: Type-safe validation schemas using Zod
- **OpenAPI Support**: Types for OpenAPI specification generation
- **Utility Types**: Common types for UI components, forms, and application state

## Installation

```bash
npm install @autobotz-pm/types
```

## Usage

### Database Types

```typescript
import { User, Task, Organization, UserRole, TaskStatus } from '@autobotz-pm/types';

// Use generated interfaces
const user: User = {
  id: 'user-123',
  email: 'user@example.com',
  name: 'John Doe',
  role: UserRole.MEMBER,
  orgId: 'org-123',
  createdAt: new Date(),
  updatedAt: new Date()
};

// Create/Update types
const createTask: CreateTask = {
  title: 'New Task',
  description: 'Task description',
  listId: 'list-123',
  status: TaskStatus.TODO,
  priority: Priority.MEDIUM,
  position: 0
};
```

### API Types

```typescript
import { 
  LoginRequest, 
  LoginResponse, 
  ApiResponse, 
  CreateTaskRequest,
  TaskFilters 
} from '@autobotz-pm/types';

// Authentication
const loginData: LoginRequest = {
  email: 'user@example.com',
  password: 'password123'
};

// API responses
const response: ApiResponse<LoginResponse> = {
  success: true,
  data: {
    user: { /* user data */ },
    organization: { /* org data */ },
    token: 'jwt-token',
    refreshToken: 'refresh-token'
  }
};

// Task filtering
const filters: TaskFilters = {
  assigneeId: 'user-123',
  status: [TaskStatus.TODO, TaskStatus.IN_PROGRESS],
  priority: [Priority.HIGH, Priority.URGENT],
  search: 'urgent bug'
};
```

### Runtime Validation

```typescript
import { 
  ValidationSchemas, 
  validateRequest, 
  validateRequestSafe 
} from '@autobotz-pm/types';

// Validate request data
try {
  const validatedData = validateRequest(
    ValidationSchemas.CreateTask,
    requestBody
  );
  // Use validatedData safely
} catch (error) {
  // Handle validation errors
}

// Safe validation with error handling
const result = validateRequestSafe(
  ValidationSchemas.LoginRequest,
  requestBody
);

if (result.success) {
  // Use result.data
} else {
  // Handle result.errors
  console.log(result.errors);
}
```

### Common Utility Types

```typescript
import { 
  PaginatedResponse, 
  LoadingState, 
  Notification, 
  ModalProps 
} from '@autobotz-pm/types';

// Pagination
const paginatedTasks: PaginatedResponse<Task> = {
  data: tasks,
  pagination: {
    page: 1,
    limit: 20,
    total: 100,
    totalPages: 5,
    hasNext: true,
    hasPrev: false
  }
};

// Loading state
const loadingState: LoadingState = {
  isLoading: false,
  error: undefined,
  lastUpdated: new Date()
};

// Notifications
const notification: Notification = {
  id: 'notif-123',
  type: 'success',
  title: 'Task Created',
  message: 'Your task has been created successfully',
  duration: 5000
};
```

## Type Generation

The package includes scripts to generate types from various sources:

### Generate from Prisma Schema

```bash
npm run generate:prisma
```

This generates TypeScript interfaces from the Prisma schema, including:
- Base entity interfaces
- Create/Update types
- Relation types
- Enums

### Generate OpenAPI Types

```bash
npm run generate:openapi
```

This generates types for OpenAPI specification handling.

### Generate All Types

```bash
npm run generate
```

Runs all type generation scripts.

## Available Types

### Database Entities

- `Organization` - Multi-tenant organization
- `User` - User accounts with roles
- `Project` - Project containers
- `Board` - Kanban/List boards
- `List` - Board columns
- `Task` - Tasks with rich metadata
- `Comment` - Task comments
- `Attachment` - File attachments
- `CustomField` - Custom field definitions
- `CustomValue` - Custom field values
- `AuditLog` - Audit trail entries
- `ApiToken` - API access tokens

### Enums

- `UserRole` - ADMIN, MEMBER, VIEWER
- `BoardType` - KANBAN, LIST
- `TaskStatus` - TODO, IN_PROGRESS, DONE, BLOCKED
- `Priority` - LOW, MEDIUM, HIGH, URGENT
- `CustomFieldType` - TEXT, NUMBER, DATE, SELECT, MULTI_SELECT

### API Types

- Authentication: `LoginRequest`, `RegisterRequest`, `LoginResponse`
- Task Management: `CreateTaskRequest`, `UpdateTaskRequest`, `TaskFilters`
- Project Management: `CreateProjectRequest`, `UpdateProjectRequest`
- File Handling: `UploadAttachmentRequest`, `AttachmentResponse`
- Reports: `OverdueTasksReport`, `WeeklyTasksReport`, `BlockedTasksReport`
- AI Integration: `AISpecToTasksRequest`, `AIEmailToTaskRequest`

### Utility Types

- `ApiResponse<T>` - Standard API response wrapper
- `PaginatedResponse<T>` - Paginated data response
- `LoadingState` - Component loading state
- `Notification` - Toast notification data
- `ModalProps` - Modal component props
- `FormField` - Form field configuration
- `FilterOption` - Filter dropdown options

### Validation Schemas

All API types have corresponding Zod validation schemas:

- `ValidationSchemas.LoginRequest`
- `ValidationSchemas.CreateTask`
- `ValidationSchemas.TaskFilters`
- `ValidationSchemas.PaginationParams`
- And many more...

## Development

### Building

```bash
npm run build
```

### Type Checking

```bash
npm run typecheck
```

### Cleaning

```bash
npm run clean
```

## Integration

This package is designed to be used across the entire AutoBotZ PM application:

- **API Server**: Use for request validation and response typing
- **Web Frontend**: Use for component props and state management
- **Database Layer**: Use for type-safe database operations
- **Testing**: Use for mock data and test assertions

## Best Practices

1. **Always use validation schemas** for API endpoints
2. **Prefer generated types** over manual type definitions
3. **Use utility types** for common patterns (pagination, loading states)
4. **Keep types in sync** by running generation scripts after schema changes
5. **Use type guards** for runtime type checking when needed

## Contributing

When adding new types:

1. Add to the appropriate file (`database.ts`, `api.ts`, `common.ts`)
2. Create corresponding Zod validation schemas in `validation.ts`
3. Export from `index.ts`
4. Update this README with examples
5. Run type generation scripts to ensure consistency

## Dependencies

- **zod**: Runtime validation and type inference
- **tsx**: TypeScript execution for generation scripts
- **@types/node**: Node.js type definitions