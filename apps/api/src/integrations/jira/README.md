# Jira Integration

This module provides comprehensive integration with Jira for exporting meeting document requirements as Epics, Stories, and Tasks.

## Features

- **Epic and Story Creation**: Automatically create Jira Epics and Stories from document requirements
- **Given/When/Then Formatting**: Format acceptance criteria in Given/When/Then format
- **Priority Mapping**: Automatic mapping of internal priorities to Jira priorities
- **Label Assignment**: Automatic label generation based on requirement metadata
- **Traceability**: Link requirements to source documents with full traceability
- **Bulk Export**: Export multiple requirements with progress tracking
- **Bidirectional Sync**: Sync status changes between Jira and documents
- **Remote Links**: Add links to source documents in Jira issues

## Configuration

### Basic Authentication

```typescript
const config: JiraConfig = {
  baseUrl: 'https://your-domain.atlassian.net',
  username: 'your-email@example.com',
  apiToken: 'your-api-token',
};
```

### OAuth Authentication

```typescript
const config: JiraConfig = {
  baseUrl: 'https://your-domain.atlassian.net',
  accessToken: 'your-oauth-token',
};
```

## Usage

### Export Document to Jira

```typescript
import { JiraIntegrationService } from './integrations/jira';

const service = new JiraIntegrationService(config);

const result = await service.exportDocument(
  document,
  requirements,
  acceptanceCriteria,
  {
    projectKey: 'PROJ',
    createEpic: true,
    epicName: 'My Epic',
    labelPrefix: 'my-project',
    linkToDocument: true,
    documentUrl: 'https://example.com/doc/123',
  }
);

console.log('Created Epic:', result.epicKey);
console.log('Created Stories:', result.storyKeys);
```

### Bulk Export Requirements

```typescript
const issueLinks = await service.bulkExportRequirements(
  requirements,
  acceptanceCriteria,
  options,
  (current, total) => {
    console.log(`Progress: ${current}/${total}`);
  }
);
```

### Update Existing Issue

```typescript
await service.updateIssueFromRequirement(
  'PROJ-123',
  updatedRequirement,
  updatedCriteria,
  documentUrl
);
```

### Add Traceability

```typescript
await service.addTraceabilityComment(
  'PROJ-123',
  'req-456',
  ['transcript-1.txt', 'meeting-notes.docx']
);
```

### Sync from Jira

```typescript
const syncStatus = await service.syncFromJira(
  'doc-123',
  ['PROJ-1', 'PROJ-2', 'PROJ-3']
);

console.log('Sync status:', syncStatus.status);
```

## API Endpoints

### POST /api/integrations/jira/export

Export a document with requirements to Jira.

**Request Body:**
```json
{
  "config": {
    "baseUrl": "https://your-domain.atlassian.net",
    "username": "user@example.com",
    "apiToken": "token"
  },
  "document": { ... },
  "requirements": [ ... ],
  "acceptanceCriteria": { ... },
  "options": {
    "projectKey": "PROJ",
    "createEpic": true,
    "epicName": "My Epic",
    "labelPrefix": "my-project"
  }
}
```

**Response:**
```json
{
  "success": true,
  "epicKey": "PROJ-1",
  "epicUrl": "https://your-domain.atlassian.net/browse/PROJ-1",
  "storyKeys": ["PROJ-2", "PROJ-3"],
  "storyUrls": ["https://...", "https://..."],
  "issueLinks": [
    {
      "requirementId": "req-1",
      "issueKey": "PROJ-2",
      "issueUrl": "https://...",
      "issueType": "Story"
    }
  ]
}
```

### POST /api/integrations/jira/bulk-export

Bulk export requirements with progress tracking.

### POST /api/integrations/jira/sync

Sync status from Jira back to document.

### POST /api/integrations/jira/find-linked

Find issues linked to a document.

### POST /api/integrations/jira/update-issue

Update an existing Jira issue with new requirement data.

### POST /api/integrations/jira/add-traceability

Add traceability comment to an issue.

### POST /api/integrations/jira/test-connection

Test Jira connection and credentials.

## Priority Mapping

| Internal Priority | Default Jira Priority | Custom Mapping |
|------------------|----------------------|----------------|
| CRITICAL         | Highest              | Configurable   |
| HIGH             | High                 | Configurable   |
| MEDIUM           | Medium               | Configurable   |
| LOW              | Low                  | Configurable   |

## Issue Type Determination

- **Epic**: Business rules, scope requirements, or long descriptions (>500 chars)
- **Story**: User stories
- **Task**: All other requirements

## Label Generation

Automatically generated labels include:
- Label prefix (if provided)
- Requirement type (e.g., `user-story`, `functional`)
- Requirement category (e.g., `scope`, `constraint`)
- Confidence indicator (`high-confidence` or `needs-review`)

## Given/When/Then Formatting

Acceptance criteria are automatically formatted in Given/When/Then format:

**Input (EARS format):**
```
WHEN user clicks submit THEN system SHALL validate form
IF validation fails THEN error SHALL be displayed
```

**Output (Jira description):**
```
## Acceptance Criteria

**When:**
- user clicks submit

**Then:**
- system SHALL validate form
- error SHALL be displayed

**Given:**
- validation fails
```

## Traceability

Each Jira issue includes:
- Link to source document (remote link)
- Traceability comment with requirement ID and sources
- Labels for easy filtering and searching
- Parent-child relationships (Epic → Story)

## Error Handling

The service handles common errors gracefully:
- Invalid credentials → 401 error with clear message
- Project not found → 404 error with suggestion
- Rate limiting → Automatic retry with exponential backoff
- Network errors → Detailed error messages

## Testing

### Unit Tests

```bash
npm test -- apps/api/src/integrations/jira/__tests__/converter.test.ts
npm test -- apps/api/src/integrations/jira/__tests__/service.test.ts
```

### Integration Tests

Set environment variables:
```bash
export JIRA_BASE_URL=https://your-domain.atlassian.net
export JIRA_USERNAME=your-email@example.com
export JIRA_API_TOKEN=your-api-token
export JIRA_TEST_PROJECT=TEST
```

Run integration tests:
```bash
npm test -- apps/api/src/integrations/jira/__tests__/integration.test.ts
```

## Requirements Satisfied

This implementation satisfies the following requirements:

- **Requirement 8.3**: Jira integration with Epic and Story creation
- **Requirement 17.2**: Bidirectional linking between requirements and work items

### Key Features:

1. ✅ **Jira API Integration**: Full integration with Jira Cloud API v3
2. ✅ **Epic and Story Creation**: Automatic creation based on requirement type
3. ✅ **Given/When/Then Formatting**: Acceptance criteria formatted correctly
4. ✅ **Priority Mapping**: Automatic and customizable priority mapping
5. ✅ **Label Assignment**: Intelligent label generation from metadata
6. ✅ **Traceability**: Complete requirement-to-issue linking
7. ✅ **Bulk Export**: Progress tracking for multiple requirements
8. ✅ **Remote Links**: Links to source documents
9. ✅ **Bidirectional Sync**: Status synchronization
10. ✅ **Error Handling**: Comprehensive error handling and recovery

## Architecture

```
jira/
├── types.ts          # TypeScript interfaces and types
├── client.ts         # Low-level Jira API client
├── converter.ts      # Format conversion utilities
├── service.ts        # High-level integration service
├── routes.ts         # Express API routes
├── index.ts          # Module exports
├── README.md         # This file
└── __tests__/
    ├── converter.test.ts      # Converter unit tests
    ├── service.test.ts        # Service unit tests
    └── integration.test.ts    # End-to-end integration tests
```

## Future Enhancements

- Webhook support for real-time updates from Jira
- Custom field mapping
- Attachment synchronization
- Advanced JQL query builder
- Jira Server support (in addition to Cloud)
- Bulk update operations
- Issue transition automation
