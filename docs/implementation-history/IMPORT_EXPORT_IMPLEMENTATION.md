# Import/Export Implementation

This document describes the implementation of the import/export functionality for AutoBotZ PM.

## Overview

The import/export system allows users to:
- Export organization data in CSV or JSON format
- Import data from CSV files or Trello JSON exports
- Preview imports before executing them
- Handle large datasets with job-based processing

## Export System

### Features Implemented

1. **Data Export Service** (`apps/api/src/export/service.ts`)
   - JSON export with complete data structure
   - CSV export with flattened task data
   - Organization-scoped data access
   - Custom CSV generation (no external dependencies)

2. **Export Routes** (`apps/api/src/export/routes.ts`)
   - `POST /export` - Direct export with immediate download
   - `POST /export/job` - Create export job for large datasets
   - `GET /export/job/:jobId/status` - Check job status
   - `GET /export/job/:jobId/download` - Download completed export

3. **Export Options**
   - Format selection (CSV/JSON)
   - Include/exclude specific data types (projects, boards, tasks, comments, attachments)
   - Filter by specific project or board IDs
   - Organization permission validation

4. **Security Features**
   - JWT authentication required
   - Organization scoping enforced
   - Project/board access validation
   - Audit logging for all exports

### Export Data Structure

**JSON Export includes:**
- Organization metadata
- Projects with nested boards, lists, and tasks
- Task assignees, comments, attachments, and custom fields
- Complete relational data structure

**CSV Export includes:**
- Flattened task data with related information
- Project, board, and list names
- Assignee details
- Custom field values
- Comment and attachment counts

## Import System

### Features Implemented

1. **Data Import Service** (`apps/api/src/import/service.ts`)
   - CSV import with field mapping
   - Trello JSON import with structure conversion
   - Preview mode for data validation
   - Batch processing with error handling

2. **Import Routes** (`apps/api/src/import/routes.ts`)
   - `POST /import` - Direct import execution
   - `POST /import/preview` - Preview import data
   - `POST /import/job` - Create import job for large datasets
   - `GET /import/job/:jobId/status` - Check job status
   - `POST /import/field-mapping` - Get suggested field mappings

3. **CSV Import Features**
   - Automatic field mapping detection
   - Custom field mapping support
   - Data validation and error reporting
   - Missing entity creation (projects, boards, lists)
   - Status and priority value mapping

4. **Trello Import Features**
   - Complete board structure import
   - List and card conversion
   - Checklist items as subtasks
   - Due date preservation
   - Closed item filtering

### Field Mapping

The system automatically maps common CSV headers to internal fields:

| CSV Header Patterns | Internal Field |
|-------------------|----------------|
| title, name | title |
| description, desc | description |
| status | status |
| priority | priority |
| due, date | dueDate |
| assignee, assigned | assigneeEmail |
| project | projectName |
| board | boardName |
| list | listName |

### Status and Priority Mapping

**Status Mapping:**
- "todo", "to do", "new" → TODO
- "progress", "doing", "active" → IN_PROGRESS
- "done", "complete", "finished" → DONE
- "block", "stuck" → BLOCKED

**Priority Mapping:**
- "low" → LOW
- "medium", "normal" → MEDIUM
- "high" → HIGH
- "urgent", "critical" → URGENT

## API Endpoints

### Export Endpoints

```
POST /export
- Body: { options: ExportOptions }
- Response: File download (CSV/JSON)

POST /export/job
- Body: { options: ExportOptions }
- Response: { jobId, status, statusUrl }

GET /export/job/:jobId/status
- Response: { jobId, status, progress, downloadUrl? }
```

### Import Endpoints

```
POST /import
- Body: { data: string, options: ImportOptions }
- Response: { success, result: ImportResult }

POST /import/preview
- Body: { data: string, options: ImportOptions }
- Response: { success, preview, errors }

POST /import/job
- Body: { data: string, options: ImportOptions }
- Response: { jobId, status, statusUrl }

GET /import/job/:jobId/status
- Response: { jobId, status, progress, result? }

POST /import/field-mapping
- Body: { headers: string[] }
- Response: { suggestedMapping, availableFields }
```

## Data Types

### ExportOptions
```typescript
{
  format: 'csv' | 'json';
  includeProjects?: boolean;
  includeBoards?: boolean;
  includeTasks?: boolean;
  includeComments?: boolean;
  includeAttachments?: boolean;
  projectIds?: string[];
  boardIds?: string[];
}
```

### ImportOptions
```typescript
{
  format: 'csv' | 'trello-json';
  preview?: boolean;
  fieldMapping?: Record<string, string>;
  createMissingProjects?: boolean;
  createMissingBoards?: boolean;
  createMissingLists?: boolean;
}
```

### ImportResult
```typescript
{
  success: boolean;
  imported: {
    projects: number;
    boards: number;
    lists: number;
    tasks: number;
    comments: number;
  };
  errors: Array<{
    row?: number;
    field?: string;
    message: string;
    data?: any;
  }>;
  preview?: any[];
}
```

## Testing

### Test Coverage

1. **Export Tests**
   - Service functionality with mocked data
   - Route authentication and validation
   - CSV and JSON format generation
   - Permission validation

2. **Import Tests**
   - CSV parsing and field mapping
   - Trello JSON structure conversion
   - Error handling and validation
   - Preview functionality

3. **Validation Tests**
   - Schema validation for all input types
   - Default value application
   - Error cases and edge conditions

### Test Files

- `apps/api/src/export/__tests__/service.test.ts`
- `apps/api/src/export/__tests__/routes.test.ts`
- `apps/api/src/export/__tests__/validation.test.ts`
- `apps/api/src/import/__tests__/service.test.ts`
- `apps/api/src/import/__tests__/routes.test.ts`
- `apps/api/src/import/__tests__/validation.test.ts`

## Security Considerations

1. **Authentication**: All endpoints require valid JWT tokens
2. **Authorization**: Organization scoping enforced on all operations
3. **Data Validation**: Input validation using Zod schemas
4. **Audit Logging**: All import/export operations are logged
5. **File Size Limits**: Handled by Express body parser limits
6. **Error Handling**: Sanitized error messages to prevent information leakage

## Performance Considerations

1. **Streaming**: Large exports use streaming responses
2. **Batch Processing**: Imports process data in batches
3. **Job System**: Background job support for large datasets
4. **Memory Management**: Efficient data processing to minimize memory usage
5. **Database Optimization**: Efficient queries with proper indexing

## Future Enhancements

1. **File Upload**: Support for file upload instead of text data
2. **Progress Tracking**: Real-time progress updates for large operations
3. **Scheduled Exports**: Automated export scheduling
4. **Format Extensions**: Support for additional formats (Excel, XML)
5. **Data Transformation**: Advanced data transformation rules
6. **Incremental Imports**: Support for incremental data updates

## Requirements Satisfied

This implementation satisfies the following requirements from the specification:

- **8.1**: CSV import with field mapping and validation ✅
- **8.2**: Trello JSON import with structure conversion ✅
- **8.3**: Import preview and error handling ✅
- **8.4**: CSV export for tasks, projects, and boards ✅
- **8.5**: JSON export with complete data structure ✅

All import/export operations are organization-scoped and include proper permission checks as required.