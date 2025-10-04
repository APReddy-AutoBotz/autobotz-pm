# Confluence Integration

This module provides comprehensive integration with Atlassian Confluence for document synchronization and collaboration.

## Features

- ✅ **Page Creation and Updates**: Automatically create or update Confluence pages from documents
- ✅ **Automatic Organization**: Organize pages by document type (BRD, PRD, PDD, SDD, ADLC)
- ✅ **Attachment Support**: Attach PDF/DOCX exports to Confluence pages
- ✅ **Source Linkbacks**: Maintain links back to original documents in AutoBotZ PM
- ✅ **Bidirectional Sync**: Sync changes between AutoBotZ PM and Confluence
- ✅ **Conflict Detection**: Detect and report concurrent modifications
- ✅ **Format Conversion**: Convert between internal format and Confluence storage format

## Configuration

### Environment Variables

```bash
# Confluence Cloud (recommended)
CONFLUENCE_BASE_URL=https://your-domain.atlassian.net
CONFLUENCE_USERNAME=your-email@example.com
CONFLUENCE_API_TOKEN=your-api-token

# Or OAuth 2.0
CONFLUENCE_ACCESS_TOKEN=your-oauth-token
```

### Getting Confluence API Token

1. Go to https://id.atlassian.com/manage-profile/security/api-tokens
2. Click "Create API token"
3. Give it a name and copy the token
4. Use your email as username and the token as password for Basic Auth

## API Endpoints

### Export Document to Confluence

```http
POST /api/integrations/confluence/export
Authorization: Bearer <token>
Content-Type: application/json

{
  "documentId": "doc-123",
  "spaceKey": "DOCS",
  "parentPageId": "page-456",
  "includeAttachments": true,
  "createBacklinks": true,
  "organizationByType": true
}
```

**Response:**
```json
{
  "success": true,
  "pageId": "page-789",
  "pageUrl": "https://your-domain.atlassian.net/wiki/spaces/DOCS/pages/page-789",
  "attachments": [
    {
      "id": "att-123",
      "title": "Document.pdf",
      "mediaType": "application/pdf"
    }
  ],
  "backlinks": [
    "http://localhost:3000/documents/doc-123"
  ]
}
```

### Import Page from Confluence

```http
POST /api/integrations/confluence/import
Authorization: Bearer <token>
Content-Type: application/json

{
  "pageId": "page-789",
  "projectId": "project-123"
}
```

**Response:**
```json
{
  "success": true,
  "documentId": "doc-456"
}
```

### Sync Document

```http
POST /api/integrations/confluence/sync/:documentId
Authorization: Bearer <token>
```

**Response (Success):**
```json
{
  "success": true,
  "message": "Document synced successfully"
}
```

**Response (Conflict):**
```json
{
  "success": false,
  "conflicts": [
    {
      "type": "concurrent_modification",
      "documentVersion": 2,
      "confluenceVersion": 3,
      "message": "Both document and Confluence page were modified since last sync"
    }
  ]
}
```

### Unlink Document

```http
DELETE /api/integrations/confluence/link/:documentId
Authorization: Bearer <token>
```

### Get Synced Documents

```http
GET /api/integrations/confluence/synced
Authorization: Bearer <token>
```

### Test Connection

```http
GET /api/integrations/confluence/test?spaceKey=DOCS
Authorization: Bearer <token>
```

## Usage Examples

### Export a Document

```typescript
import { ConfluenceIntegrationService } from './integrations/confluence';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();
const config = {
  baseUrl: 'https://your-domain.atlassian.net',
  username: 'your-email@example.com',
  apiToken: 'your-api-token',
};

const service = new ConfluenceIntegrationService(prisma, config);

const result = await service.exportToConfluence(
  'doc-123',
  {
    spaceKey: 'DOCS',
    includeAttachments: true,
    createBacklinks: true,
    organizationByType: true,
  },
  'org-123'
);

console.log('Page URL:', result.pageUrl);
```

### Import a Page

```typescript
const result = await service.importFromConfluence(
  'page-789',
  'project-123',
  'org-123'
);

console.log('Created document:', result.documentId);
```

### Sync Changes

```typescript
const result = await service.syncDocument('doc-123', 'org-123');

if (result.conflicts) {
  console.log('Conflicts detected:', result.conflicts);
  // Handle conflicts manually
} else {
  console.log('Synced successfully');
}
```

## Document Organization

When `organizationByType` is enabled, documents are automatically organized under parent pages:

- **BRD** → Business Requirements
- **PRD** → Product Requirements
- **PDD** → Process Design
- **SDD** → Solution Design
- **ADLC** → Agent Design

## Format Conversion

The converter handles:

- **Markdown to Confluence**: Bold, italic, headers, lists, code blocks
- **Confluence Macros**: Info panels, code blocks, table of contents
- **Metadata Panels**: Document type, version, author, dates
- **Source Linkbacks**: Links back to AutoBotZ PM

## Bidirectional Sync

The sync process:

1. Checks last sync timestamp
2. Compares document and page modification times
3. Detects conflicts if both were modified
4. Syncs in the appropriate direction:
   - Document → Confluence if document is newer
   - Confluence → Document if page is newer
5. Updates sync status

## Conflict Resolution

When conflicts are detected:

1. Sync status is set to "conflict"
2. Conflict details are stored
3. User must manually resolve:
   - Choose document version
   - Choose Confluence version
   - Manually merge changes

## Testing

Run tests:

```bash
npm test apps/api/src/integrations/confluence/__tests__
```

## Architecture

```
confluence/
├── types.ts          # TypeScript interfaces
├── client.ts         # Low-level API client
├── converter.ts      # Format conversion
├── service.ts        # High-level service
├── routes.ts         # Express routes
├── index.ts          # Module exports
├── README.md         # Documentation
└── __tests__/
    └── integration.test.ts
```

## Requirements Satisfied

This implementation satisfies **Requirement 8.2**:

✅ Create/update pages per artifact  
✅ Attach PDF/DOCX with source linkbacks  
✅ Automatic page organization by document type  
✅ Bidirectional synchronization for updates  

## Future Enhancements

- Webhook support for real-time sync
- Bulk export operations
- Custom page templates
- Advanced conflict resolution UI
- Confluence macro support (expand, status, etc.)
- Multi-space support
- Page versioning and history
