# Administrative Features Implementation

This document describes the implementation of administrative features for AutoBotZ PM, including API token management and reporting system.

## Overview

The administrative features provide:
1. **API Token Management** - Create, manage, and validate API tokens for programmatic access
2. **Reporting System** - Generate reports for overdue tasks, weekly summaries, and blocked tasks with caching

## API Token Management

### Features Implemented

#### Token Generation
- Secure token generation using crypto.randomBytes()
- Token format: `apm_` prefix + 64-character hex string
- Configurable permissions system
- Optional expiry dates

#### Token Validation
- Middleware for API token authentication
- Permission-based access control
- Organization scoping
- Usage tracking with lastUsed timestamps

#### Token Management
- CRUD operations for API tokens
- Token listing with pagination and search
- Usage statistics and analytics
- Token revocation and expiry management

### API Endpoints

#### Admin Token Routes (`/admin/tokens`)
- `GET /admin/tokens` - List API tokens with pagination
- `POST /admin/tokens` - Create new API token
- `GET /admin/tokens/:tokenId` - Get specific token details
- `PUT /admin/tokens/:tokenId` - Update token properties
- `DELETE /admin/tokens/:tokenId` - Delete/revoke token
- `GET /admin/tokens/:tokenId/usage` - Get token usage statistics
- `GET /admin/permissions` - List available permissions

#### Available Permissions
- `read:tasks` - Read access to tasks
- `write:tasks` - Create, update, and delete tasks
- `read:projects` - Read access to projects and boards
- `write:projects` - Create, update, and delete projects and boards
- `read:organizations` - Read organization information
- `write:organizations` - Update organization settings
- `read:comments` - Read task comments
- `write:comments` - Create, update, and delete comments
- `read:files` - Download file attachments
- `write:files` - Upload and delete file attachments
- `read:reports` - Access reporting endpoints
- `admin:tokens` - Manage API tokens (admin only)

### Authentication Middleware

#### `requireApiToken(prisma)`
- Validates API tokens from Authorization header
- Supports both "Bearer" and "Token" prefixes
- Updates lastUsed timestamp on successful validation
- Attaches token info to request object

#### `requireApiPermission(...permissions)`
- Checks if API token has required permissions
- Supports multiple permission requirements (OR logic)
- Returns 403 for insufficient permissions

#### `requireApiOrgAccess`
- Ensures API token has access to specified organization
- Checks orgId from params, body, or query

#### `requireAuthOrApiToken(prisma)`
- Accepts either JWT or API token authentication
- Automatically detects token type based on format

### Security Features

- Secure token generation with crypto.randomBytes()
- Token expiry support with automatic validation
- Organization-scoped access control
- Permission-based authorization
- Usage tracking and audit logging
- Rate limiting on token creation (inherited from auth middleware)

## Reporting System

### Features Implemented

#### Report Types
1. **Overdue Tasks Report** - Tasks past their due date (excluding completed)
2. **Weekly Tasks Report** - Tasks due or created in a specific week
3. **Blocked Tasks Report** - Tasks with BLOCKED status
4. **Summary Report** - High-level statistics and breakdowns

#### Caching System
- In-memory caching with configurable TTL (default 5 minutes)
- Cache key generation based on report type, organization, and filters
- Automatic cache cleanup for expired entries
- Organization-specific cache clearing
- Cache statistics and monitoring

#### Filtering and Sorting
- Pagination support (page, limit)
- Sorting by multiple fields (dueDate, priority, createdAt, updatedAt, title)
- Filtering by project, assignee, priority, status
- Date range filtering for specific report types

### API Endpoints

#### Report Routes (`/reports`)
- `GET /reports/overdue` - Get overdue tasks report
- `GET /reports/weekly` - Get weekly tasks report  
- `GET /reports/blocked` - Get blocked tasks report
- `GET /reports/summary` - Get summary statistics
- `POST /reports/cache/clear` - Clear report cache
- `GET /reports/cache/stats` - Get cache statistics

### Report Parameters

#### Overdue Report
- `daysOverdue` - Minimum days overdue (default: 0)
- Standard filtering and pagination parameters

#### Weekly Report  
- `weekOffset` - Week offset from current (0=current, -1=last week, 1=next week)
- Standard filtering and pagination parameters

#### Blocked Report
- `blockedSince` - Only tasks blocked since this date
- Standard filtering and pagination parameters

### Response Format

All reports return:
```json
{
  "success": true,
  "data": {
    "data": [...], // Array of tasks
    "pagination": {
      "page": 1,
      "limit": 50,
      "total": 100,
      "pages": 2
    },
    "summary": {
      "totalTasks": 100,
      "byStatus": { "TODO": 30, "IN_PROGRESS": 20, ... },
      "byPriority": { "HIGH": 15, "MEDIUM": 40, ... }
    }
  },
  "meta": {
    "reportType": "overdue",
    "generatedAt": "2024-01-15T10:30:00.000Z",
    "filters": { ... }
  }
}
```

### Performance Optimizations

#### Database Queries
- Optimized queries with proper indexing considerations
- Efficient joins using Prisma includes
- Count queries run in parallel with data queries
- Organization scoping at database level

#### Caching Strategy
- Intelligent cache key generation
- Configurable TTL per report type
- Memory-efficient cache cleanup
- Organization-specific cache invalidation

#### Query Optimization
- Base query building with reusable patterns
- Filter application with proper WHERE clause construction
- Efficient date range calculations
- Minimal data transformation overhead

## File Structure

```
apps/api/src/
├── admin/
│   ├── __tests__/
│   │   ├── service.test.ts
│   │   ├── middleware.test.ts
│   │   ├── routes.test.ts
│   │   ├── validation.test.ts
│   │   └── simple.test.ts
│   ├── middleware.ts      # API token authentication middleware
│   ├── routes.ts          # Admin API routes
│   ├── service.ts         # API token management service
│   └── validation.ts      # Request validation schemas
├── reports/
│   ├── __tests__/
│   │   ├── service.test.ts
│   │   ├── routes.test.ts
│   │   └── validation.test.ts
│   ├── routes.ts          # Report API routes
│   ├── service.ts         # Report generation service
│   └── validation.ts      # Report validation schemas
└── middleware/
    └── validation.ts      # Shared validation middleware
```

## Testing

### Test Coverage
- **API Token Service**: 15+ test cases covering CRUD operations, validation, caching
- **API Token Middleware**: 10+ test cases covering authentication, permissions, error handling
- **API Token Routes**: 12+ test cases covering all endpoints and error scenarios
- **Report Service**: 20+ test cases covering all report types, caching, filtering
- **Report Routes**: 10+ test cases covering endpoints and error handling
- **Validation**: Comprehensive schema validation tests

### Test Types
- Unit tests for services and middleware
- Integration tests for API routes
- Validation tests for request schemas
- Error handling and edge case tests
- Database interaction tests with cleanup

## Security Considerations

### API Token Security
- Cryptographically secure token generation
- Token format prevents enumeration attacks
- Expiry date validation prevents stale token usage
- Permission-based access control
- Organization scoping prevents cross-tenant access

### Report Security
- Organization-scoped data access
- Authentication required for all endpoints
- Member-level permissions required
- Input validation and sanitization
- Error message sanitization

## Usage Examples

### Creating an API Token
```bash
curl -X POST /admin/tokens \
  -H "Authorization: Bearer <jwt-token>" \
  -H "Content-Type: application/json" \
  -d '{
    "name": "CI/CD Integration",
    "permissions": ["read:tasks", "write:tasks"],
    "expiresAt": "2024-12-31T23:59:59.000Z"
  }'
```

### Using an API Token
```bash
curl -X GET /tasks \
  -H "Authorization: Bearer apm_abc123..." \
  -H "Content-Type: application/json"
```

### Generating Reports
```bash
# Overdue tasks report
curl -X GET "/reports/overdue?daysOverdue=7&page=1&limit=25" \
  -H "Authorization: Bearer <jwt-token>"

# Weekly report for last week
curl -X GET "/reports/weekly?weekOffset=-1" \
  -H "Authorization: Bearer <jwt-token>"

# Blocked tasks since specific date
curl -X GET "/reports/blocked?blockedSince=2024-01-01T00:00:00.000Z" \
  -H "Authorization: Bearer <jwt-token>"
```

## Future Enhancements

### API Token Management
- Token scoping to specific projects/boards
- Rate limiting per token
- Token usage analytics and alerting
- Bulk token operations
- Token templates for common use cases

### Reporting System
- Export reports to PDF/Excel formats
- Scheduled report generation
- Email report delivery
- Custom report builders
- Report sharing and collaboration
- Historical trend analysis
- Performance metrics and SLA tracking

### Monitoring and Analytics
- Token usage dashboards
- Report generation metrics
- Cache hit/miss ratios
- Performance monitoring
- Security audit logs
- Usage pattern analysis

This implementation provides a solid foundation for administrative features while maintaining security, performance, and extensibility.