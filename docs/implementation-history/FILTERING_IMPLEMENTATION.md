# Filtering and Saved Views Implementation

This document describes the implementation of task filtering and saved views functionality for AutoBotZ PM.

## Overview

The filtering system allows users to:
- Filter tasks by multiple criteria (assignee, status, priority, due date, custom fields, etc.)
- Create and manage saved views with custom filter configurations
- Share saved views within their organization
- Apply pagination and sorting to filtered results

## Architecture

### Components

1. **Validation Layer** (`src/filters/validation.ts`)
   - Zod schemas for request validation
   - Type definitions for filters and saved views

2. **Service Layer** (`src/filters/service.ts`)
   - Business logic for filtering tasks
   - CRUD operations for saved views
   - Database query optimization

3. **Route Layer** (`src/filters/routes.ts`)
   - REST API endpoints
   - Authentication and authorization middleware
   - Request/response handling

4. **Database Schema**
   - `SavedView` model for storing filter configurations
   - Relationships with User and Organization models

## API Endpoints

### Task Filtering
- `GET /filters/tasks` - Filter tasks with query parameters
  - Supports: assignee, status, priority, date ranges, search, custom fields
  - Includes pagination and sorting options

### Saved Views Management
- `GET /filters/views` - List saved views (personal and shared)
- `POST /filters/views` - Create new saved view
- `GET /filters/views/:id` - Get specific saved view
- `PUT /filters/views/:id` - Update saved view (owner only)
- `DELETE /filters/views/:id` - Delete saved view (owner only)
- `GET /filters/views/:id/tasks` - Apply saved view to get filtered tasks

## Filter Criteria

### Basic Filters
- `assigneeId` - Filter by assigned user
- `status` - Task status (TODO, IN_PROGRESS, DONE, BLOCKED)
- `priority` - Task priority (LOW, MEDIUM, HIGH, URGENT)
- `projectId` - Filter by project
- `boardId` - Filter by board
- `listId` - Filter by list

### Date Filters
- `dueDateFrom` - Tasks due after this date
- `dueDateTo` - Tasks due before this date

### Advanced Filters
- `search` - Text search in title and description
- `hasSubtasks` - Tasks that have subtasks
- `isSubtask` - Tasks that are subtasks
- `customFields` - Filter by custom field values

### Pagination & Sorting
- `page` - Page number (default: 1)
- `limit` - Items per page (default: 20, max: 100)
- `sortBy` - Sort field (title, status, priority, dueDate, createdAt, updatedAt)
- `sortOrder` - Sort direction (asc, desc)

## Saved Views

### Features
- **Personal Views**: Private to the creator
- **Shared Views**: Accessible to all organization members
- **Filter Persistence**: Stores complete filter configuration as JSON
- **Metadata**: Name, description, creation date, creator info

### Security
- Organization-scoped access control
- Owner-only modification rights
- Shared views readable by all org members

## Database Schema

```sql
CREATE TABLE saved_views (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  description TEXT,
  filters TEXT NOT NULL, -- JSON string
  is_shared BOOLEAN DEFAULT FALSE,
  created_by TEXT NOT NULL,
  org_id TEXT NOT NULL,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (created_by) REFERENCES users(id),
  FOREIGN KEY (org_id) REFERENCES organizations(id)
);
```

## Performance Considerations

### Query Optimization
- Efficient WHERE clause construction
- Proper indexing on frequently filtered fields
- Pagination to limit result sets
- Organization-scoped queries for data isolation

### Caching Strategy
- Filter results can be cached based on criteria hash
- Saved view metadata cached for quick access
- Invalidation on data changes

## Testing

### Test Coverage
- **Validation Tests**: Schema validation for all input types
- **Service Tests**: Business logic and database operations
- **Route Tests**: API endpoint functionality and authentication
- **Integration Tests**: End-to-end filtering scenarios

### Test Scenarios
- Basic filtering by single criteria
- Complex multi-criteria filtering
- Custom field filtering
- Saved view CRUD operations
- Shared view access control
- Pagination and sorting
- Organization data isolation
- Performance with large datasets

## Usage Examples

### Filter High Priority TODO Tasks
```javascript
GET /filters/tasks?status=TODO&priority=HIGH&page=1&limit=20
```

### Create Saved View
```javascript
POST /filters/views
{
  "name": "My High Priority Tasks",
  "description": "Tasks that need immediate attention",
  "filters": {
    "status": "TODO",
    "priority": "HIGH",
    "assigneeId": "user123"
  },
  "isShared": false
}
```

### Apply Saved View with Additional Filters
```javascript
GET /filters/views/view123/tasks?dueDateTo=2024-12-31T23:59:59Z
```

## Error Handling

- **400 Bad Request**: Invalid filter parameters or validation errors
- **401 Unauthorized**: Missing or invalid authentication
- **403 Forbidden**: Insufficient permissions for saved view operations
- **404 Not Found**: Saved view not found or access denied
- **500 Internal Server Error**: Database or system errors

## Future Enhancements

1. **Advanced Search**: Full-text search with ranking
2. **Filter Templates**: Predefined filter sets for common use cases
3. **View Analytics**: Usage statistics for saved views
4. **Export Filters**: Export filtered results to CSV/JSON
5. **Real-time Updates**: WebSocket updates for collaborative filtering
6. **Filter History**: Track and revert to previous filter states