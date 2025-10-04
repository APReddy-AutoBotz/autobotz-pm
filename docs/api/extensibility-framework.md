# Public API and Extensibility Framework

## Overview

The AutoBotZ PM Extensibility Framework provides comprehensive REST and GraphQL APIs with OAuth authentication, custom fields system, marketplace-style integrations, and data migration capabilities.

## Features

- **OAuth 2.0 Authentication** - Secure API access with scoped permissions
- **Custom Fields System** - Dynamic fields for Tasks, Projects, and Documents
- **Marketplace Integrations** - Pre-built connectors for GitHub, Slack, Teams, Drive, SharePoint
- **Data Migration Framework** - Import from Jira, Linear, ClickUp with field mapping
- **GraphQL API** - Flexible query interface with real-time subscriptions
- **SDK Generation** - Auto-generated SDKs for TypeScript, JavaScript, Python, Go
- **Comprehensive Documentation** - OpenAPI 3.1 specification with interactive docs

## Authentication

### OAuth 2.0 Flow

1. **Register Application**
```http
POST /api/extensibility/oauth/applications
Content-Type: application/json
Authorization: Bearer {admin-token}

{
  "name": "My Integration",
  "description": "Custom integration for project management",
  "redirectUris": ["https://myapp.com/callback"],
  "scopes": ["read:projects", "write:tasks", "read:documents"]
}
```

2. **Authorization URL**
```
GET /oauth/authorize?client_id={client_id}&redirect_uri={redirect_uri}&scope={scopes}&response_type=code
```

3. **Exchange Code for Token**
```http
POST /oauth/token
Content-Type: application/x-www-form-urlencoded

grant_type=authorization_code&
code={authorization_code}&
client_id={client_id}&
client_secret={client_secret}&
redirect_uri={redirect_uri}
```

### Available Scopes

- `read:projects` - Read project information
- `write:projects` - Create and modify projects
- `read:tasks` - Read task information
- `write:tasks` - Create and modify tasks
- `read:documents` - Read document content
- `write:documents` - Create and modify documents
- `read:users` - Read user information
- `write:users` - Manage user accounts
- `read:organizations` - Read organization data
- `write:organizations` - Modify organization settings
- `admin` - Full administrative access

## Custom Fields API

### Create Custom Field

```http
POST /api/extensibility/custom-fields
Content-Type: application/json
Authorization: Bearer {access-token}

{
  "name": "Priority Level",
  "type": "SELECT",
  "entityType": "TASK",
  "isRequired": false,
  "options": [
    {"label": "Low", "value": "low", "color": "#green"},
    {"label": "Medium", "value": "medium", "color": "#yellow"},
    {"label": "High", "value": "high", "color": "#red"}
  ],
  "validation": {
    "required": false
  }
}
```

### Supported Field Types

- `TEXT` - Single line text input
- `NUMBER` - Numeric values with validation
- `DATE` - Date picker
- `DATETIME` - Date and time picker
- `BOOLEAN` - Checkbox/toggle
- `SELECT` - Single selection dropdown
- `MULTI_SELECT` - Multiple selection
- `URL` - URL with validation
- `EMAIL` - Email with validation
- `PHONE` - Phone number with formatting
- `CURRENCY` - Monetary values
- `PERCENTAGE` - Percentage values
- `FORMULA` - Calculated fields

### Set Custom Field Value

```http
POST /api/extensibility/custom-field-values
Content-Type: application/json
Authorization: Bearer {access-token}

{
  "fieldId": "field_123",
  "entityId": "task_456",
  "entityType": "TASK",
  "value": "high"
}
```

## Integrations API

### Create Integration

```http
POST /api/extensibility/integrations
Content-Type: application/json
Authorization: Bearer {access-token}

{
  "name": "GitHub Repository",
  "type": "SOURCE_CONTROL",
  "provider": "GITHUB",
  "configuration": {
    "repository": "owner/repo",
    "branch": "main"
  },
  "credentials": {
    "accessToken": "github_pat_..."
  }
}
```

### Supported Providers

#### Source Control
- **GitHub** - Issues, Pull Requests, Commits
- **GitLab** - Issues, Merge Requests, Pipelines
- **Bitbucket** - Issues, Pull Requests

#### Communication
- **Slack** - Channels, Messages, Notifications
- **Microsoft Teams** - Channels, Messages, Notifications
- **Discord** - Channels, Messages

#### File Storage
- **Google Drive** - Files, Folders, Sharing
- **SharePoint** - Documents, Lists, Libraries
- **Dropbox** - Files, Folders, Sharing

#### Project Management
- **Jira** - Issues, Projects, Workflows
- **Linear** - Issues, Projects, Teams
- **ClickUp** - Tasks, Spaces, Lists
- **Asana** - Tasks, Projects, Teams
- **Trello** - Cards, Boards, Lists

### Test Integration Connection

```http
POST /api/extensibility/integrations/{id}/test
Authorization: Bearer {access-token}
```

Response:
```json
{
  "data": {
    "success": true,
    "message": "Connected as username",
    "details": {
      "username": "johndoe",
      "repositories": 25
    }
  }
}
```

### Sync Integration Data

```http
POST /api/extensibility/integrations/{id}/sync
Authorization: Bearer {access-token}
```

Response:
```json
{
  "data": {
    "success": true,
    "message": "Synced 45 items from GitHub",
    "syncedItems": 45,
    "errors": []
  }
}
```

## Data Migration API

### Analyze Source Data

```http
POST /api/extensibility/migrations/analyze
Content-Type: application/json
Authorization: Bearer {access-token}

{
  "sourceProvider": "JIRA",
  "sourceConfiguration": {
    "baseUrl": "https://company.atlassian.net",
    "projectKey": "PROJ",
    "email": "user@company.com",
    "apiToken": "jira_token"
  }
}
```

Response:
```json
{
  "data": {
    "totalItems": 150,
    "itemTypes": {
      "Story": 80,
      "Bug": 50,
      "Task": 20
    },
    "sampleData": [...],
    "suggestedMapping": {
      "summary": {
        "targetField": "title",
        "targetType": "string",
        "required": true
      },
      "description": {
        "targetField": "description",
        "targetType": "string",
        "required": false
      }
    }
  }
}
```

### Create Migration Job

```http
POST /api/extensibility/migrations
Content-Type: application/json
Authorization: Bearer {access-token}

{
  "name": "Jira Project Migration",
  "sourceProvider": "JIRA",
  "sourceConfiguration": {
    "baseUrl": "https://company.atlassian.net",
    "projectKey": "PROJ",
    "email": "user@company.com",
    "apiToken": "jira_token"
  },
  "fieldMapping": {
    "summary": {
      "targetField": "title",
      "targetType": "string",
      "required": true
    },
    "description": {
      "targetField": "description",
      "targetType": "string",
      "required": false
    },
    "status.name": {
      "targetField": "status",
      "targetType": "enum",
      "transformation": "mapJiraStatus",
      "required": true
    }
  },
  "projectId": "project_123"
}
```

### Start Migration

```http
POST /api/extensibility/migrations/{id}/start
Authorization: Bearer {access-token}
```

### Monitor Migration Progress

```http
GET /api/extensibility/migrations/{id}
Authorization: Bearer {access-token}
```

Response:
```json
{
  "data": {
    "id": "migration_123",
    "name": "Jira Project Migration",
    "status": "MIGRATING",
    "progress": 65,
    "totalItems": 150,
    "processedItems": 98,
    "errorCount": 2,
    "errors": [
      {
        "itemId": "PROJ-123",
        "itemType": "Issue",
        "error": "Invalid assignee email",
        "field": "assignee",
        "value": "invalid@email"
      }
    ]
  }
}
```

## GraphQL API

### Endpoint
```
POST /graphql
Authorization: Bearer {access-token}
```

### Example Queries

#### Get Projects with Custom Fields
```graphql
query GetProjects {
  projects(limit: 10) {
    nodes {
      id
      name
      description
      customFieldValues {
        field {
          name
          type
        }
        value
      }
      tasks {
        id
        title
        status
        customFieldValues {
          field {
            name
          }
          value
        }
      }
    }
    totalCount
    pageInfo {
      hasNextPage
      hasPreviousPage
    }
  }
}
```

#### Create Task with Custom Fields
```graphql
mutation CreateTask {
  createTask(input: {
    title: "New Feature Implementation"
    description: "Implement the new user dashboard"
    status: TODO
    priority: HIGH
    listId: "list_123"
  }) {
    id
    title
    status
    createdAt
  }
  
  setCustomFieldValue(input: {
    fieldId: "field_priority"
    entityId: $taskId
    entityType: TASK
    value: "high"
  }) {
    id
    value
  }
}
```

#### Real-time Subscriptions
```graphql
subscription TaskUpdates {
  taskUpdated(projectId: "project_123") {
    id
    title
    status
    updatedAt
    customFieldValues {
      field {
        name
      }
      value
    }
  }
}
```

## SDK Generation

### Generate SDK

```http
POST /api/extensibility/sdk/generate
Content-Type: application/json
Authorization: Bearer {access-token}

{
  "language": "typescript",
  "packageName": "autobotz-pm-sdk",
  "version": "1.0.0",
  "author": "Your Company",
  "description": "AutoBotZ PM TypeScript SDK",
  "repository": "https://github.com/company/autobotz-pm-sdk"
}
```

### Supported Languages

- **TypeScript** - Full type safety with interfaces
- **JavaScript** - ES6+ with JSDoc comments
- **Python** - Type hints and dataclasses
- **Go** - Structs and interfaces
- **Java** - POJOs and interfaces (coming soon)
- **C#** - Classes and interfaces (coming soon)

### Usage Examples

#### TypeScript SDK
```typescript
import { AutoBotzPMClient, ProjectsService } from 'autobotz-pm-sdk';

const client = new AutoBotzPMClient('https://api.autobotz.com', 'your-api-key');
const projects = new ProjectsService(client);

const projectList = await projects.getProjects({ limit: 10 });
const newProject = await projects.createProject({
  name: 'New Project',
  description: 'Project created via SDK'
});
```

#### Python SDK
```python
from autobotz_pm_sdk import AutoBotzPMClient, ProjectsService

client = AutoBotzPMClient('https://api.autobotz.com', 'your-api-key')
projects = ProjectsService(client)

project_list = projects.get_projects(limit=10)
new_project = projects.create_project({
    'name': 'New Project',
    'description': 'Project created via SDK'
})
```

## Rate Limits

- **OAuth Applications**: 100 requests per hour per application
- **API Endpoints**: 1000 requests per hour per organization
- **GraphQL**: 500 queries per hour per organization
- **Integrations**: 50 sync operations per hour per integration
- **Migrations**: 5 concurrent jobs per organization

## Error Handling

### Standard Error Response
```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Invalid field type specified",
    "details": {
      "field": "type",
      "allowedValues": ["TEXT", "NUMBER", "SELECT"]
    },
    "timestamp": "2024-01-15T10:30:00Z",
    "requestId": "req_123456"
  }
}
```

### Common Error Codes

- `AUTHENTICATION_REQUIRED` - Missing or invalid authentication
- `INSUFFICIENT_PERMISSIONS` - OAuth scope insufficient for operation
- `VALIDATION_ERROR` - Request validation failed
- `RATE_LIMIT_EXCEEDED` - Too many requests
- `RESOURCE_NOT_FOUND` - Requested resource doesn't exist
- `INTEGRATION_ERROR` - External service integration failed
- `MIGRATION_ERROR` - Data migration operation failed

## Webhooks

### Configure Webhook URL
```http
PUT /api/extensibility/oauth/applications/{id}
Content-Type: application/json
Authorization: Bearer {access-token}

{
  "webhookUrl": "https://myapp.com/webhooks/autobotz"
}
```

### Webhook Events

- `task.created` - New task created
- `task.updated` - Task modified
- `task.deleted` - Task deleted
- `project.created` - New project created
- `project.updated` - Project modified
- `document.created` - New document created
- `document.updated` - Document modified
- `custom_field.value_changed` - Custom field value updated

### Webhook Payload Example
```json
{
  "event": "task.updated",
  "timestamp": "2024-01-15T10:30:00Z",
  "data": {
    "id": "task_123",
    "title": "Updated Task Title",
    "status": "IN_PROGRESS",
    "customFields": {
      "priority": "high",
      "department": "engineering"
    }
  },
  "organization": {
    "id": "org_456",
    "name": "Acme Corp"
  }
}
```

## Best Practices

### Security
- Always use HTTPS for OAuth redirects
- Store client secrets securely
- Implement proper token refresh logic
- Validate webhook signatures
- Use least-privilege OAuth scopes

### Performance
- Implement pagination for large datasets
- Use GraphQL field selection to minimize data transfer
- Cache frequently accessed custom field definitions
- Batch custom field value updates when possible
- Monitor rate limits and implement backoff strategies

### Integration Design
- Handle partial sync failures gracefully
- Implement idempotent operations
- Store external system IDs for deduplication
- Provide clear error messages for configuration issues
- Test integrations with sandbox/test environments

### Migration Planning
- Start with data analysis to understand scope
- Test field mappings with sample data
- Plan for data validation and cleanup
- Implement rollback procedures
- Monitor migration progress and handle errors

## Support

For technical support and questions:
- Documentation: https://docs.autobotz.com/api
- Support Email: api-support@autobotz.com
- Community Forum: https://community.autobotz.com
- GitHub Issues: https://github.com/autobotz/api-issues