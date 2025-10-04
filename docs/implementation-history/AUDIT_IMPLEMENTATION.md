# Audit Logging System Implementation

## Overview

The audit logging system provides comprehensive tracking of all data modifications within the AutoBotZ PM platform. It captures user actions, data changes, and maintains a complete audit trail for compliance and security purposes.

## Architecture

### Components

1. **Audit Middleware** (`src/audit/middleware.ts`)
   - Automatically captures all POST, PUT, PATCH, and DELETE operations
   - Extracts entity information from URL patterns
   - Sanitizes sensitive data before logging
   - Handles errors gracefully without affecting main application flow

2. **Audit Service** (`src/audit/service.ts`)
   - Provides querying capabilities with filtering and pagination
   - Generates audit statistics and reports
   - Handles audit log archival and retention
   - Manages user activity tracking

3. **Audit Routes** (`src/audit/routes.ts`)
   - RESTful API endpoints for audit log access
   - Admin-only endpoints for sensitive operations
   - Comprehensive error handling and validation

4. **Validation Schemas** (`src/audit/validation.ts`)
   - Zod schemas for request validation
   - Type-safe parameter handling
   - Input sanitization and bounds checking

## Features

### Automatic Audit Logging

The system automatically logs:
- **CREATE** operations: Captures created entity data
- **UPDATE** operations: Records changed fields
- **DELETE** operations: Logs deletion events
- **Entity metadata**: Type, ID, user, organization, timestamp

### Data Security

- Sensitive fields (passwords, tokens) are automatically redacted
- Large change objects are truncated to prevent storage bloat
- Organization-scoped data access ensures tenant isolation
- Failed operations are not logged to prevent noise

### Query Capabilities

- **Filtering**: By action, entity type, entity ID, user, date range
- **Pagination**: Configurable page size with reasonable limits
- **Sorting**: By timestamp, action, or entity type
- **Entity-specific logs**: Get complete history for any entity
- **User activity**: Track individual user actions

### Administrative Features

- **Statistics**: Action breakdowns, entity summaries, user activity
- **Archival**: Automated cleanup of old logs based on retention policy
- **Monitoring**: Health checks and performance metrics

## API Endpoints

### Query Audit Logs
```
GET /audit/logs
Query Parameters:
- action: CREATE|UPDATE|DELETE
- entityType: Organization|User|Project|Task|etc.
- entityId: CUID
- userId: CUID
- startDate: ISO datetime
- endDate: ISO datetime
- page: number (default: 1)
- limit: number (default: 50, max: 100)
- sortBy: createdAt|action|entityType
- sortOrder: asc|desc
```

### Entity Audit History
```
GET /audit/entity/:entityType/:entityId
Parameters:
- entityType: Entity type enum
- entityId: CUID
Query Parameters:
- limit: number (default: 20, max: 100)
```

### Audit Statistics
```
GET /audit/stats
Query Parameters:
- days: number (default: 30, max: 365)
```

### User Activity
```
GET /audit/user/:userId
Parameters:
- userId: CUID
Query Parameters:
- limit: number (default: 10, max: 50)
```

### Archive Old Logs (Admin Only)
```
POST /audit/archive
Body:
- retentionDays: number (min: 30, max: 2555)
```

## Database Schema

The audit logs are stored in the `audit_logs` table:

```sql
CREATE TABLE audit_logs (
  id TEXT PRIMARY KEY,
  action TEXT NOT NULL,
  entityType TEXT NOT NULL,
  entityId TEXT NOT NULL,
  changes TEXT, -- JSON string
  userId TEXT NOT NULL,
  orgId TEXT NOT NULL,
  createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (userId) REFERENCES users(id),
  FOREIGN KEY (orgId) REFERENCES organizations(id)
);
```

## Integration

### Middleware Integration

The audit middleware is automatically applied to all routes in the main application:

```typescript
import { createAuditMiddleware } from './audit/middleware.js';

app.use(createAuditMiddleware(prisma));
```

### Manual Logging

For custom audit logging needs:

```typescript
import { logAudit, setAuditInfo } from './audit/middleware.js';

// Manual logging
await logAudit(prisma, {
  action: 'CUSTOM_ACTION',
  entityType: 'Task',
  entityId: 'task123',
  changes: { field: 'value' },
  userId: 'user123',
  orgId: 'org123'
});

// Set custom audit info on request
setAuditInfo(req, 'BULK_UPDATE', 'Task', 'multiple', { count: 5 });
```

## Security Considerations

1. **Data Sanitization**: Sensitive fields are automatically redacted
2. **Access Control**: All endpoints require authentication and organization access
3. **Admin Operations**: Archival requires admin role
4. **Rate Limiting**: Should be applied to prevent abuse
5. **Retention Policy**: Configurable retention periods for compliance

## Performance Considerations

1. **Asynchronous Logging**: Audit entries are logged asynchronously to avoid blocking requests
2. **Pagination**: All query endpoints use pagination to handle large datasets
3. **Indexing**: Database indexes on orgId, entityType, entityId, and createdAt
4. **Archival**: Regular cleanup of old logs to maintain performance
5. **Error Handling**: Audit failures don't affect main application functionality

## Testing

The audit system includes comprehensive tests:

- **Unit Tests**: Individual component testing
- **Integration Tests**: End-to-end audit flow testing
- **Validation Tests**: Schema and input validation
- **Error Handling**: Graceful failure scenarios

Run tests with:
```bash
npm test src/audit/__tests__
```

## Compliance Features

- **Complete Audit Trail**: All data modifications are tracked
- **Immutable Logs**: Audit entries cannot be modified after creation
- **User Attribution**: Every action is linked to a specific user
- **Timestamp Accuracy**: Precise timing of all operations
- **Data Retention**: Configurable retention policies for regulatory compliance

## Monitoring and Alerting

The system provides metrics for:
- Audit log volume and growth
- Failed audit logging attempts
- User activity patterns
- System performance impact

These can be integrated with monitoring systems for operational visibility.