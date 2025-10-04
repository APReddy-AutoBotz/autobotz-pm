# Real-Time Collaboration System

This module implements a comprehensive real-time collaboration system for AutoBotZ PM, featuring CRDT-based document editing, version control, approval workflows, and task linking.

## Features

### 1. CRDT-based Collaborative Editing
- **Conflict-free document editing** using Yjs
- **Real-time synchronization** across multiple users
- **Presence awareness** with cursor positions and user status
- **Automatic conflict resolution** using CRDT algorithms

### 2. Document Versioning
- **Semantic versioning** (major.minor.patch)
- **Diff generation** between versions
- **Version comparison** with detailed change tracking
- **Rollback capabilities** to previous versions

### 3. Approval Workflow
- **Change proposals** with reviewer assignments
- **Review comments** and feedback system
- **Approval rules** with configurable requirements
- **Merge capabilities** for approved changes

### 4. Task Linking
- **Automatic task extraction** from document content
- **Bidirectional linking** between documents and Kanban boards
- **Task suggestions** based on content analysis
- **Sync conflict resolution** for linked data

### 5. Conflict Resolution
- **Automatic conflict detection** for concurrent edits
- **Multiple merge strategies** (last-write-wins, text-merge, etc.)
- **Manual conflict resolution** options
- **Offline synchronization** with conflict-free merge

## Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                    Collaboration Layer                      │
├─────────────────────────────────────────────────────────────┤
│  DocumentCollaboration  │  PresenceManager  │  TaskLinking  │
├─────────────────────────────────────────────────────────────┤
│  DocumentVersioning     │  ApprovalWorkflow │  ConflictRes  │
├─────────────────────────────────────────────────────────────┤
│                      CRDT Layer (Yjs)                      │
├─────────────────────────────────────────────────────────────┤
│                   WebSocket Transport                       │
└─────────────────────────────────────────────────────────────┘
```

## Usage

### Basic Setup

```typescript
import { CollaborationUtils } from './collaboration';

// Initialize collaboration for a document
const collaboration = await CollaborationUtils.initializeDocument(
  'document-123',
  'user-456'
);

// Get collaboration status
const status = CollaborationUtils.getStatus('document-123');
console.log('Connected:', status.collaboration.isConnected);
console.log('Active users:', status.presence.length);
```

### Document Collaboration

```typescript
import { documentCollaboration } from './collaboration/DocumentCollaboration';

// Connect to a document
await documentCollaboration.connect('doc-123', 'user-456');

// Send operations
documentCollaboration.sendOperation({
  type: 'insert',
  position: 10,
  content: 'Hello World',
  userId: 'user-456',
  timestamp: Date.now()
});

// Listen for remote operations
documentCollaboration.onOperation((operation) => {
  console.log('Remote operation:', operation);
});
```

### Presence Management

```typescript
import { presenceManager } from './collaboration/PresenceManager';

// Update user presence
presenceManager.updatePresence('user-456', {
  userName: 'John Doe',
  cursor: { line: 5, column: 10 },
  isActive: true
});

// Listen for presence changes
presenceManager.onPresenceChange((states) => {
  console.log('Active users:', states.length);
});
```

### Document Versioning

```typescript
import { documentVersioning } from './collaboration/DocumentVersioning';

// Create a new version
const version = documentVersioning.createVersion(
  'doc-123',
  { title: 'My Document', content: 'Document content' },
  'user-456',
  'minor',
  'Added new section'
);

// Compare versions
const diff = documentVersioning.compareVersions('doc-123', '1.0.0', '1.1.0');
console.log('Changes:', diff.summary);
```

### Approval Workflow

```typescript
import { approvalWorkflow } from './collaboration/ApprovalWorkflow';

// Set approval rules
approvalWorkflow.setApprovalRules('doc-123', {
  documentId: 'doc-123',
  requiredApprovals: 2,
  requiredReviewers: ['reviewer-1', 'reviewer-2'],
  autoMerge: false,
  allowSelfApproval: false
});

// Create a proposal
const proposal = approvalWorkflow.createProposal(
  'doc-123',
  'author-1',
  'Update introduction',
  'Improved clarity and added examples',
  [
    {
      sectionId: 'intro',
      type: 'modify',
      position: 0,
      oldContent: 'Old intro',
      newContent: 'New improved intro',
      reason: 'Better clarity'
    }
  ]
);

// Submit a review
approvalWorkflow.submitReview(
  proposal.id,
  'reviewer-1',
  'approved',
  [{ content: 'Looks great!', type: 'approval' }]
);
```

### Task Linking

```typescript
import { taskLinking } from './collaboration/TaskLinking';

// Extract task suggestions
const suggestions = taskLinking.extractTaskSuggestions(
  'doc-123',
  {
    requirements: 'TODO: Implement user authentication',
    notes: 'Action item: Create login form'
  },
  'user-456'
);

// Link a task to the document
const link = taskLinking.linkTask(
  'doc-123',
  'requirements',
  0,
  'task-auth-001',
  'reference',
  true,
  'user-456'
);
```

### Conflict Resolution

```typescript
import { conflictResolution } from './collaboration/ConflictResolution';

// Initialize sync state
conflictResolution.initializeSyncState('doc-123');

// Queue operations (automatically synced when online)
conflictResolution.queueOperation('doc-123', {
  type: 'insert',
  position: 0,
  content: 'New content',
  userId: 'user-456',
  timestamp: Date.now()
});

// Manual synchronization
await conflictResolution.synchronizeDocument('doc-123');
```

## React Component Usage

```typescript
import { CollaborativeEditor } from './components/collaboration/CollaborativeEditor';

function DocumentPage() {
  return (
    <CollaborativeEditor
      documentId="doc-123"
      userId="user-456"
      userName="John Doe"
      initialContent={{ title: 'My Document', main: 'Content here' }}
      onContentChange={(content) => console.log('Content updated:', content)}
    />
  );
}
```

## Configuration

### Environment Variables

```bash
# WebSocket server for real-time collaboration
VITE_WS_URL=ws://localhost:3003

# Enable/disable collaboration features
VITE_ENABLE_REAL_TIME=true
VITE_ENABLE_AI_FEATURES=true
```

### Approval Rules Configuration

```typescript
interface ApprovalRule {
  documentId: string;
  requiredApprovals: number;        // Number of approvals needed
  requiredReviewers?: string[];     // Specific reviewers required
  autoMerge: boolean;              // Auto-merge when approved
  allowSelfApproval: boolean;      // Allow authors to approve own changes
}
```

## Testing

The collaboration system includes comprehensive tests:

```bash
# Run all collaboration tests
npm test src/collaboration

# Run specific test suites
npm test src/collaboration/__tests__/basic.test.ts
npm test src/collaboration/__tests__/DocumentCollaboration.test.ts
npm test src/collaboration/__tests__/ConflictResolution.test.ts
```

## Performance Considerations

### Scalability
- **CRDT operations** are efficient for concurrent editing
- **Presence updates** are throttled to prevent spam
- **Conflict resolution** uses optimized algorithms
- **Memory management** with automatic cleanup

### Network Optimization
- **Operation batching** for reduced network calls
- **Compression** for large document states
- **Reconnection logic** with exponential backoff
- **Offline support** with sync on reconnect

## Security

### Data Protection
- **Encrypted WebSocket** connections (WSS)
- **User authentication** required for all operations
- **Permission checks** for document access
- **Audit logging** for all collaboration activities

### Privacy
- **No data retention** by external services
- **PII anonymization** in logs
- **Secure key storage** for encryption
- **GDPR compliance** features

## Troubleshooting

### Common Issues

1. **Connection Failures**
   ```typescript
   // Check WebSocket URL configuration
   console.log('WS URL:', import.meta.env.VITE_WS_URL);
   
   // Verify network connectivity
   const status = CollaborationUtils.getStatus(documentId);
   console.log('Connection status:', status.collaboration.isConnected);
   ```

2. **Sync Conflicts**
   ```typescript
   // Check conflict statistics
   const stats = conflictResolution.getConflictStats(documentId);
   console.log('Conflicts:', stats);
   
   // Manual conflict resolution
   conflictResolution.resolveConflict(conflictId, selectedOperation, userId);
   ```

3. **Performance Issues**
   ```typescript
   // Monitor collaboration stats
   const stats = documentCollaboration.getCollaborationStats();
   console.log('Collaborators:', stats.collaboratorCount);
   console.log('Document size:', stats.documentSize);
   ```

### Debug Mode

Enable debug logging:

```typescript
// Enable verbose logging
localStorage.setItem('collaboration-debug', 'true');

// Check sync state
const syncState = conflictResolution.getSyncState(documentId);
console.log('Sync state:', syncState);
```

## API Reference

### Core Classes

- **DocumentCollaboration**: Main collaboration controller
- **PresenceManager**: User presence and cursor management
- **DocumentVersioning**: Version control and diff generation
- **ApprovalWorkflow**: Change proposal and review system
- **TaskLinking**: Document-task integration
- **ConflictResolutionEngine**: Conflict detection and resolution

### Event System

All collaboration classes support event listeners:

```typescript
// Document operations
documentCollaboration.onOperation(callback);

// Presence changes
presenceManager.onPresenceChange(callback);

// Proposal updates
approvalWorkflow.onProposalUpdated(callback);

// Task suggestions
taskLinking.onTaskSuggested(callback);

// Conflict detection
conflictResolution.onConflictDetected(callback);
```

## Requirements Mapping

This implementation satisfies the following requirements:

- **18.1**: ✅ CRDT-based collaborative editing with Yjs and presence cursors
- **18.2**: ✅ Document versioning with semantic versioning and diff viewer
- **18.3**: ✅ "Propose changes" approval workflow with reviewer comments
- **18.4**: ✅ Inline task linking between documents and Kanban boards
- **18.5**: ✅ Conflict-free merge resolution with automatic synchronization

## Future Enhancements

- **Voice/video collaboration** integration
- **Advanced diff visualization** with syntax highlighting
- **Real-time commenting** system
- **Collaborative whiteboarding** features
- **Mobile collaboration** optimizations
- **AI-powered conflict resolution** suggestions