/**
 * Integration tests for real-time collaboration system
 */
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { CollaborationUtils } from '../index';
import { documentCollaboration } from '../DocumentCollaboration';
import { documentVersioning } from '../DocumentVersioning';
import { approvalWorkflow } from '../ApprovalWorkflow';
import { taskLinking } from '../TaskLinking';
import { conflictResolution } from '../ConflictResolution';
import { presenceManager } from '../PresenceManager';
import type { Operation } from '../types';

// Mock dependencies
vi.mock('yjs');
vi.mock('y-websocket');
vi.mock('diff-match-patch', () => ({
  diff_match_patch: vi.fn(() => ({
    Diff_Timeout: 1.0,
    Diff_EditCost: 4,
    diff_main: vi.fn(() => []),
    diff_cleanupSemantic: vi.fn()
  }))
}));

describe('Real-time Collaboration Integration', () => {
  const documentId = 'test-doc-123';
  const userId1 = 'user-1';
  const userId2 = 'user-2';

  beforeEach(() => {
    // Mock WebSocket and Y.js for testing
    global.WebSocket = vi.fn(() => ({
      send: vi.fn(),
      close: vi.fn(),
      readyState: WebSocket.OPEN
    })) as any;

    // Mock navigator.onLine
    Object.defineProperty(navigator, 'onLine', {
      writable: true,
      value: true
    });
  });

  afterEach(() => {
    CollaborationUtils.cleanup();
    vi.clearAllMocks();
  });

  describe('Document Collaboration Workflow', () => {
    it('should initialize collaboration system for a document', async () => {
      // Mock successful connection
      const connectSpy = vi.spyOn(documentCollaboration, 'connect').mockResolvedValue();
      const initSyncSpy = vi.spyOn(conflictResolution, 'initializeSyncState');
      const startCleanupSpy = vi.spyOn(presenceManager, 'startCleanup');

      const result = await CollaborationUtils.initializeDocument(documentId, userId1);

      expect(connectSpy).toHaveBeenCalledWith(documentId, userId1);
      expect(initSyncSpy).toHaveBeenCalledWith(documentId);
      expect(startCleanupSpy).toHaveBeenCalled();
      
      expect(result).toHaveProperty('collaboration');
      expect(result).toHaveProperty('versioning');
      expect(result).toHaveProperty('approval');
      expect(result).toHaveProperty('taskLinking');
      expect(result).toHaveProperty('conflictResolution');
    });

    it('should handle concurrent editing with conflict resolution', async () => {
      // Initialize collaboration
      vi.spyOn(documentCollaboration, 'connect').mockResolvedValue();
      await CollaborationUtils.initializeDocument(documentId, userId1);

      // Create conflicting operations
      const op1: Operation = {
        type: 'insert',
        position: 10,
        content: 'User 1 text',
        userId: userId1,
        timestamp: Date.now()
      };

      const op2: Operation = {
        type: 'insert',
        position: 12,
        content: 'User 2 text',
        userId: userId2,
        timestamp: Date.now() + 100
      };

      // Detect conflicts
      const conflicts = conflictResolution.detectConflicts(documentId, [op2], [op1]);
      expect(conflicts).toHaveLength(1);

      // Auto-resolve conflicts
      const resolvedOps = conflictResolution.autoResolveConflicts(documentId);
      expect(resolvedOps).toHaveLength(1);

      // Verify conflict was resolved
      const stats = conflictResolution.getConflictStats(documentId);
      expect(stats.resolved).toBe(1);
      expect(stats.autoResolved).toBe(1);
    });

    it('should create document version after significant changes', () => {
      const initialContent = {
        title: 'Original Title',
        sections: {
          intro: 'Original introduction',
          body: 'Original body content'
        }
      };

      const updatedContent = {
        title: 'Updated Title',
        sections: {
          intro: 'Updated introduction with more details',
          body: 'Original body content',
          conclusion: 'New conclusion section'
        }
      };

      // Create initial version
      const v1 = documentVersioning.createVersion(
        documentId,
        initialContent,
        userId1,
        'major',
        'Initial document creation'
      );

      expect(v1.version).toBe('1.0.0');
      expect(v1.documentId).toBe(documentId);

      // Create updated version
      const v2 = documentVersioning.createVersion(
        documentId,
        updatedContent,
        userId1,
        'minor',
        'Added conclusion and updated intro'
      );

      expect(v2.version).toBe('1.1.0');

      // Compare versions
      const diff = documentVersioning.compareVersions(documentId, '1.0.0', '1.1.0');
      expect(diff.additions.length).toBeGreaterThan(0);
      expect(diff.modifications.length).toBeGreaterThan(0);
    });

    it('should handle approval workflow for document changes', () => {
      // Set up approval rules
      approvalWorkflow.setApprovalRules(documentId, {
        documentId,
        requiredApprovals: 2,
        requiredReviewers: ['reviewer-1', 'reviewer-2'],
        autoMerge: false,
        allowSelfApproval: false
      });

      // Create change proposal
      const proposal = approvalWorkflow.createProposal(
        documentId,
        userId1,
        'Update document structure',
        'Reorganizing sections for better flow',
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

      expect(proposal.status).toBe('pending');
      expect(proposal.reviewers).toContain('reviewer-1');
      expect(proposal.reviewers).toContain('reviewer-2');

      // Submit reviews
      approvalWorkflow.submitReview(
        proposal.id,
        'reviewer-1',
        'approved',
        [{ content: 'Looks good!', type: 'approval' }]
      );

      // Should still be pending (need 2 approvals)
      let updatedProposal = approvalWorkflow.getProposalsForDocument(documentId)[0];
      expect(updatedProposal.status).toBe('pending');

      // Second approval
      approvalWorkflow.submitReview(
        proposal.id,
        'reviewer-2',
        'approved',
        [{ content: 'Approved!', type: 'approval' }]
      );

      // Should now be approved
      updatedProposal = approvalWorkflow.getProposalsForDocument(documentId)[0];
      expect(updatedProposal.status).toBe('approved');

      // Merge the proposal
      const merged = approvalWorkflow.mergeProposal(proposal.id, userId1);
      expect(merged).toBe(true);

      updatedProposal = approvalWorkflow.getProposalsForDocument(documentId)[0];
      expect(updatedProposal.status).toBe('merged');
    });

    it('should extract and link tasks from document content', () => {
      const documentContent = {
        requirements: `
          The system must implement user authentication.
          TODO: Add password reset functionality
          Action item: Create user registration flow
          Need to implement OAuth integration
        `,
        acceptance_criteria: `
          Given a user wants to log in
          When they enter valid credentials
          Then they should be redirected to dashboard
        `
      };

      // Extract task suggestions
      const suggestions = taskLinking.extractTaskSuggestions(
        documentId,
        documentContent,
        userId1
      );

      expect(suggestions.length).toBeGreaterThan(0);
      
      // Should find TODO, action item, and acceptance criteria
      const todoSuggestion = suggestions.find(s => 
        s.title.toLowerCase().includes('password reset')
      );
      expect(todoSuggestion).toBeDefined();

      const actionSuggestion = suggestions.find(s => 
        s.title.toLowerCase().includes('registration')
      );
      expect(actionSuggestion).toBeDefined();

      // Link a task to the document
      const taskLink = taskLinking.linkTask(
        documentId,
        'requirements',
        0,
        'task-123',
        'reference',
        true,
        userId1
      );

      expect(taskLink.documentId).toBe(documentId);
      expect(taskLink.taskId).toBe('task-123');
      expect(taskLink.bidirectional).toBe(true);

      // Get document task links
      const links = taskLinking.getDocumentTaskLinks(documentId);
      expect(links).toContain(taskLink);
    });

    it('should handle presence and cursor synchronization', () => {
      const callback1 = vi.fn();
      const callback2 = vi.fn();

      presenceManager.onPresenceChange(callback1);
      presenceManager.onPresenceChange(callback2);

      // User 1 joins
      presenceManager.updatePresence(userId1, {
        userName: 'Alice',
        cursor: { line: 1, column: 5 },
        isActive: true
      });

      expect(callback1).toHaveBeenCalled();
      expect(callback2).toHaveBeenCalled();

      // User 2 joins
      presenceManager.updatePresence(userId2, {
        userName: 'Bob',
        cursor: { line: 2, column: 10 },
        isActive: true
      });

      const activeUsers = presenceManager.getActiveUsers();
      expect(activeUsers).toHaveLength(2);
      expect(activeUsers.find(u => u.userId === userId1)?.userName).toBe('Alice');
      expect(activeUsers.find(u => u.userId === userId2)?.userName).toBe('Bob');

      // User 1 leaves
      presenceManager.removePresence(userId1);
      
      const remainingUsers = presenceManager.getActiveUsers();
      expect(remainingUsers).toHaveLength(1);
      expect(remainingUsers[0].userId).toBe(userId2);
    });
  });

  describe('Synchronization and Offline Support', () => {
    it('should queue operations when offline', () => {
      // Initialize sync state
      conflictResolution.initializeSyncState(documentId);
      
      // Simulate going offline
      const syncState = conflictResolution.getSyncState(documentId)!;
      syncState.isOnline = false;

      const operation: Operation = {
        type: 'insert',
        position: 0,
        content: 'Offline edit',
        userId: userId1,
        timestamp: Date.now()
      };

      // Queue operation while offline
      conflictResolution.queueOperation(documentId, operation);

      expect(syncState.pendingOperations).toContain(operation);
      expect(syncState.syncInProgress).toBe(false);
    });

    it('should sync when coming back online', async () => {
      // Initialize with pending operations
      conflictResolution.initializeSyncState(documentId);
      const syncState = conflictResolution.getSyncState(documentId)!;
      
      const operation: Operation = {
        type: 'insert',
        position: 0,
        content: 'Queued edit',
        userId: userId1,
        timestamp: Date.now()
      };

      conflictResolution.queueOperation(documentId, operation);

      // Sync should succeed
      const success = await conflictResolution.synchronizeDocument(documentId);
      expect(success).toBe(true);

      // Pending operations should be cleared
      expect(syncState.pendingOperations).toHaveLength(0);
      expect(syncState.syncErrors).toHaveLength(0);
    });
  });

  describe('System Status and Monitoring', () => {
    it('should provide comprehensive collaboration status', async () => {
      // Initialize system
      vi.spyOn(documentCollaboration, 'connect').mockResolvedValue();
      await CollaborationUtils.initializeDocument(documentId, userId1);

      // Add some presence
      presenceManager.updatePresence(userId1, {
        userName: 'Alice',
        isActive: true
      });

      // Create some conflicts
      const op1: Operation = {
        type: 'insert',
        position: 5,
        content: 'text1',
        userId: userId1,
        timestamp: Date.now()
      };

      const op2: Operation = {
        type: 'insert',
        position: 6,
        content: 'text2',
        userId: userId2,
        timestamp: Date.now() + 100
      };

      conflictResolution.detectConflicts(documentId, [op2], [op1]);

      // Get status
      const status = CollaborationUtils.getStatus(documentId);

      expect(status.collaboration).toBeDefined();
      expect(status.sync).toBeDefined();
      expect(status.presence).toHaveLength(1);
      expect(status.conflicts.total).toBe(1);
    });

    it('should track collaboration metrics', () => {
      // Create proposals and reviews
      approvalWorkflow.setApprovalRules(documentId, {
        documentId,
        requiredApprovals: 1,
        requiredReviewers: ['reviewer-1'],
        autoMerge: false,
        allowSelfApproval: false
      });

      const proposal1 = approvalWorkflow.createProposal(
        documentId,
        userId1,
        'Proposal 1',
        'Description',
        []
      );

      const proposal2 = approvalWorkflow.createProposal(
        documentId,
        userId2,
        'Proposal 2',
        'Description',
        []
      );

      // Approve and merge one
      approvalWorkflow.submitReview(proposal1.id, 'reviewer-1', 'approved', []);
      approvalWorkflow.mergeProposal(proposal1.id, userId1);

      // Reject the other
      approvalWorkflow.submitReview(proposal2.id, 'reviewer-1', 'rejected', []);

      const stats = approvalWorkflow.getProposalStats(documentId);
      expect(stats.total).toBe(2);
      expect(stats.merged).toBe(1);
      expect(stats.rejected).toBe(1);
      expect(stats.pending).toBe(0);
    });
  });

  describe('Error Handling and Recovery', () => {
    it('should handle collaboration connection failures gracefully', async () => {
      const connectSpy = vi.spyOn(documentCollaboration, 'connect')
        .mockRejectedValue(new Error('Connection failed'));

      await expect(
        CollaborationUtils.initializeDocument(documentId, userId1)
      ).rejects.toThrow('Connection failed');

      expect(connectSpy).toHaveBeenCalledWith(documentId, userId1);
    });

    it('should handle sync failures with retry capability', async () => {
      conflictResolution.initializeSyncState(documentId);
      
      // Mock sync failure
      const originalPerformSync = (conflictResolution as any).performSync;
      (conflictResolution as any).performSync = vi.fn()
        .mockRejectedValue(new Error('Sync failed'));

      const success = await conflictResolution.synchronizeDocument(documentId);
      expect(success).toBe(false);

      const syncState = conflictResolution.getSyncState(documentId);
      expect(syncState?.syncErrors).toContain('Sync failed');

      // Restore and retry
      (conflictResolution as any).performSync = originalPerformSync;
      const retrySuccess = await conflictResolution.synchronizeDocument(documentId);
      expect(retrySuccess).toBe(true);
    });

    it('should handle invalid approval workflow operations', () => {
      expect(() => {
        approvalWorkflow.submitReview(
          'non-existent-proposal',
          'reviewer-1',
          'approved',
          []
        );
      }).toThrow('Proposal not found');

      expect(() => {
        taskLinking.queueOperation('non-existent-doc', {} as Operation);
      }).toThrow('Sync state not initialized');
    });
  });
});