# AutoBotZ PM API Documentation for Third-Party Integrations

## Overview

AutoBotZ PM provides a comprehensive REST API for third-party integrations, enabling seamless connectivity with external tools, systems, and workflows. This documentation covers authentication, endpoints, webhooks, and integration patterns for developers building integrations with AutoBotZ PM.

## Authentication

### API Token Authentication
AutoBotZ PM uses API tokens for third-party authentication. Tokens are organization-scoped and can be configured with specific permissions.

#### Obtaining API Tokens
1. **Admin Access**: Organization administrators can create API tokens
2. **Token Configuration**: Set permissions and expiration dates
3. **Secure Storage**: Store tokens securely in your application

#### Authentication Header
```http
Authorization: Bearer YOUR_API_TOKEN
```

#### Token Permissions
API tokens can be configured with granular permissions:
- `read:projects` - Read project and board data
- `write:projects` - Create and modify projects and boards
- `read:tasks` - Read task data and comments
- `write:tasks` - Create and modify tasks
- `read:documents` - Access document content and metadata
- `write:documents` - Create and modify documents
- `read:analytics` - Access analytics and reporting data
- `admin:organization` - Administrative operations

### Rate Limiting
- **Standard Rate Limit**: 1000 requests per hour per token
- **Burst Limit**: 100 requests per minute
- **Rate Limit Headers**: 
  - `X-RateLimit-Limit`: Total requests allowed
  - `X-RateLimit-Remaining`: Remaining requests
  - `X-RateLimit-Reset`: Reset time (Unix timestamp)

## Core API Endpoints

### Base URL
```
https://your-autobotz-instance.com/api/v1
```

### Projects and Boards

#### List Projects
```http
GET /projects
```

**Response:**
```json
{
  "projects": [
    {
      "id": "proj_123",
      "name": "Product Launch",
      "description": "Q4 product launch project",
      "createdAt": "2024-01-15T10:00:00Z",
      "updatedAt": "2024-01-20T15:30:00Z",
      "boards": [
        {
          "id": "board_456",
          "name": "Development Board",
          "type": "KANBAN"
        }
      ]
    }
  ],
  "pagination": {
    "page": 1,
    "limit": 20,
    "total": 45,
    "hasNext": true
  }
}
```

#### Create Project
```http
POST /projects
Content-Type: application/json

{
  "name": "New Project",
  "description": "Project description",
  "templateId": "template_789" // Optional
}
```

#### Get Board Details
```http
GET /boards/{boardId}
```

**Response:**
```json
{
  "id": "board_456",
  "name": "Development Board",
  "type": "KANBAN",
  "lists": [
    {
      "id": "list_789",
      "name": "To Do",
      "position": 0,
      "taskCount": 12
    }
  ],
  "metrics": {
    "totalTasks": 45,
    "completedTasks": 23,
    "averageCycleTime": "3.2 days"
  }
}
```

### Tasks Management

#### List Tasks
```http
GET /tasks?boardId={boardId}&status=TODO&assignee={userId}
```

**Query Parameters:**
- `boardId` - Filter by board
- `status` - Filter by task status (TODO, IN_PROGRESS, DONE, BLOCKED)
- `assignee` - Filter by assigned user
- `priority` - Filter by priority (LOW, MEDIUM, HIGH, URGENT)
- `dueDate` - Filter by due date range
- `page` - Page number for pagination
- `limit` - Items per page (max 100)

#### Create Task
```http
POST /tasks
Content-Type: application/json

{
  "title": "Implement user authentication",
  "description": "Add JWT-based authentication system",
  "listId": "list_789",
  "assigneeId": "user_123",
  "priority": "HIGH",
  "dueDate": "2024-02-15T17:00:00Z",
  "customFields": {
    "effort": "8",
    "complexity": "Medium"
  }
}
```

#### Update Task
```http
PATCH /tasks/{taskId}
Content-Type: application/json

{
  "status": "IN_PROGRESS",
  "assigneeId": "user_456",
  "description": "Updated task description"
}
```

#### Add Task Comment
```http
POST /tasks/{taskId}/comments
Content-Type: application/json

{
  "content": "Task is progressing well. @john.doe please review the requirements.",
  "mentions": ["user_789"]
}
```

### Document Management

#### List Documents
```http
GET /documents?type=PRD&status=PUBLISHED&projectId={projectId}
```

#### Create Document
```http
POST /documents
Content-Type: application/json

{
  "title": "Product Requirements Document",
  "type": "PRD",
  "templateId": "template_123",
  "projectId": "proj_456",
  "content": {
    "sections": [
      {
        "title": "Product Vision",
        "content": "Our vision for this product..."
      }
    ]
  }
}
```

#### Generate Document from Transcript
```http
POST /documents/generate
Content-Type: multipart/form-data

transcript: [file]
documentType: PRD
templateId: template_123
```

#### Export Document
```http
GET /documents/{documentId}/export?format=pdf&includeComments=true
```

**Supported Formats:**
- `pdf` - PDF with professional formatting
- `docx` - Microsoft Word document
- `markdown` - Markdown format
- `html` - HTML with embedded styles

### Analytics and Reporting

#### Process Metrics
```http
GET /analytics/process-metrics?boardId={boardId}&period=30d
```

**Response:**
```json
{
  "metrics": {
    "averageCycleTime": 4.2,
    "averageLeadTime": 6.8,
    "throughput": 23,
    "bottlenecks": [
      {
        "listId": "list_456",
        "listName": "Code Review",
        "averageWaitTime": 2.1,
        "taskCount": 8
      }
    ]
  },
  "trends": {
    "cycleTime": [3.8, 4.1, 4.2, 4.0, 4.3],
    "throughput": [20, 22, 23, 21, 25]
  }
}
```

#### Generate Report
```http
POST /reports/generate
Content-Type: application/json

{
  "type": "overdue_tasks",
  "filters": {
    "projectId": "proj_123",
    "assignee": "user_456"
  },
  "format": "csv",
  "includeCharts": true
}
```

### AI-Powered Features

#### Spec to Tasks Conversion
```http
POST /ai/spec-to-tasks
Content-Type: application/json

{
  "specification": "Build a user authentication system with JWT tokens...",
  "projectId": "proj_123",
  "boardId": "board_456"
}
```

**Response:**
```json
{
  "tasks": [
    {
      "title": "Design authentication API",
      "description": "Create API endpoints for login/logout",
      "estimatedEffort": "5 hours",
      "priority": "HIGH",
      "suggestedAssignee": "backend_developer"
    }
  ],
  "confidence": 0.85
}
```

#### Email to Task Conversion
```http
POST /ai/email-to-task
Content-Type: application/json

{
  "emailContent": "Subject: Bug Report - Login Issue\n\nUsers are reporting...",
  "projectId": "proj_123"
}
```

## Webhooks

### Webhook Configuration
Configure webhooks to receive real-time notifications about events in AutoBotZ PM.

#### Supported Events
- `task.created` - New task created
- `task.updated` - Task modified
- `task.completed` - Task marked as complete
- `document.published` - Document published
- `project.created` - New project created
- `comment.added` - New comment added

#### Webhook Setup
```http
POST /webhooks
Content-Type: application/json

{
  "url": "https://your-app.com/webhooks/autobotz",
  "events": ["task.created", "task.updated"],
  "secret": "your_webhook_secret",
  "active": true
}
```

#### Webhook Payload Example
```json
{
  "event": "task.created",
  "timestamp": "2024-01-20T15:30:00Z",
  "data": {
    "task": {
      "id": "task_123",
      "title": "New feature request",
      "status": "TODO",
      "assigneeId": "user_456",
      "projectId": "proj_789"
    }
  },
  "organization": {
    "id": "org_123",
    "name": "Acme Corp"
  }
}
```

#### Webhook Security
- **Signature Verification**: Verify webhook signatures using HMAC-SHA256
- **Secret Management**: Use secure webhook secrets
- **Retry Logic**: Implement retry logic for failed webhook deliveries

```javascript
// Webhook signature verification example
const crypto = require('crypto');

function verifyWebhookSignature(payload, signature, secret) {
  const expectedSignature = crypto
    .createHmac('sha256', secret)
    .update(payload)
    .digest('hex');
  
  return crypto.timingSafeEqual(
    Buffer.from(signature),
    Buffer.from(expectedSignature)
  );
}
```

## Integration Patterns

### Slack Integration
Integrate AutoBotZ PM with Slack for team notifications and task management.

#### Setup
1. Create Slack app with bot permissions
2. Configure webhook URL in AutoBotZ PM
3. Set up slash commands for task creation

#### Example Slack Bot Commands
```
/autobotz create task "Fix login bug" --project "Web App" --assignee "@john"
/autobotz list tasks --status "TODO" --assignee "me"
/autobotz show project "Product Launch"
```

### Microsoft Teams Integration
Connect with Microsoft Teams for seamless collaboration.

#### Adaptive Cards
Send rich task notifications using Adaptive Cards:
```json
{
  "type": "AdaptiveCard",
  "version": "1.3",
  "body": [
    {
      "type": "TextBlock",
      "text": "New Task Assigned",
      "weight": "Bolder",
      "size": "Medium"
    },
    {
      "type": "TextBlock",
      "text": "Implement user authentication",
      "wrap": true
    }
  ],
  "actions": [
    {
      "type": "Action.OpenUrl",
      "title": "View Task",
      "url": "https://autobotz.com/tasks/123"
    }
  ]
}
```

### JIRA Integration
Synchronize tasks between AutoBotZ PM and JIRA.

#### Bidirectional Sync
```javascript
// Example sync configuration
{
  "mapping": {
    "autobotz_status": {
      "TODO": "To Do",
      "IN_PROGRESS": "In Progress", 
      "DONE": "Done"
    },
    "jira_priority": {
      "Highest": "URGENT",
      "High": "HIGH",
      "Medium": "MEDIUM",
      "Low": "LOW"
    }
  },
  "sync_frequency": "5m",
  "conflict_resolution": "autobotz_wins"
}
```

### Email Integration
Process emails and convert them to tasks automatically.

#### Email Processing Rules
```json
{
  "rules": [
    {
      "condition": {
        "subject_contains": ["bug", "issue", "problem"],
        "from_domain": "customer.com"
      },
      "action": {
        "create_task": true,
        "project": "Support",
        "priority": "HIGH",
        "assignee": "support_team"
      }
    }
  ]
}
```

## SDK and Libraries

### JavaScript/Node.js SDK
```bash
npm install @autobotz/pm-sdk
```

```javascript
const AutoBotzPM = require('@autobotz/pm-sdk');

const client = new AutoBotzPM({
  apiToken: 'your_api_token',
  baseUrl: 'https://your-instance.com/api/v1'
});

// Create a task
const task = await client.tasks.create({
  title: 'New feature',
  listId: 'list_123',
  assigneeId: 'user_456'
});

// List projects
const projects = await client.projects.list({
  page: 1,
  limit: 20
});
```

### Python SDK
```bash
pip install autobotz-pm-sdk
```

```python
from autobotz_pm import AutoBotzClient

client = AutoBotzClient(
    api_token='your_api_token',
    base_url='https://your-instance.com/api/v1'
)

# Create a document
document = client.documents.create(
    title='Requirements Document',
    type='BRD',
    project_id='proj_123'
)

# Get analytics
metrics = client.analytics.process_metrics(
    board_id='board_456',
    period='30d'
)
```

## Error Handling

### Error Response Format
```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Invalid request data",
    "details": {
      "field": "title",
      "issue": "Title is required"
    },
    "timestamp": "2024-01-20T15:30:00Z",
    "requestId": "req_123456"
  }
}
```

### Common Error Codes
- `AUTHENTICATION_ERROR` (401) - Invalid or expired API token
- `AUTHORIZATION_ERROR` (403) - Insufficient permissions
- `VALIDATION_ERROR` (400) - Invalid request data
- `NOT_FOUND` (404) - Resource not found
- `RATE_LIMIT_EXCEEDED` (429) - Rate limit exceeded
- `INTERNAL_ERROR` (500) - Server error

### Retry Strategy
Implement exponential backoff for retrying failed requests:
```javascript
async function retryRequest(requestFn, maxRetries = 3) {
  for (let i = 0; i < maxRetries; i++) {
    try {
      return await requestFn();
    } catch (error) {
      if (error.status === 429 || error.status >= 500) {
        const delay = Math.pow(2, i) * 1000; // Exponential backoff
        await new Promise(resolve => setTimeout(resolve, delay));
      } else {
        throw error; // Don't retry client errors
      }
    }
  }
  throw new Error('Max retries exceeded');
}
```

## Best Practices

### Performance Optimization
1. **Pagination**: Always use pagination for large datasets
2. **Field Selection**: Request only needed fields using `fields` parameter
3. **Caching**: Implement appropriate caching strategies
4. **Batch Operations**: Use batch endpoints when available

### Security Considerations
1. **Token Security**: Store API tokens securely, never in client-side code
2. **HTTPS Only**: Always use HTTPS for API communications
3. **Input Validation**: Validate all input data before sending to API
4. **Error Handling**: Don't expose sensitive information in error messages

### Monitoring and Logging
1. **Request Logging**: Log all API requests and responses
2. **Error Tracking**: Monitor and alert on API errors
3. **Performance Monitoring**: Track API response times and success rates
4. **Usage Analytics**: Monitor API usage patterns and limits

Remember: This API is designed to be RESTful, predictable, and developer-friendly. Use the sandbox environment for testing, and reach out to our developer support team for assistance with complex integrations.