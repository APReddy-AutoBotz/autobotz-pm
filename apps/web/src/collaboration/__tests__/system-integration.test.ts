/**
 * System integration test for real-time collaboration
 */
import { describe, it, expect, beforeEach } from 'vitest';
import { CollaborationUtils } from '../index';

describe('Real-time Collaboration System Integration', () => {
  const documentId = 'test-doc-integration';
  const userId1 = 'user-alice';
  const userId2 = 'user-bob';

  beforeEach(() => {
    // Reset any global state
  });

  describe('End-to-End Collaboration Workflow', () => {
    it('should demonstrate complete collaboration workflow', async () => {
      // This test demonstrates the complete workflow without external dependencies
      
      // 1. Document versioning
      const { documentVersioning } = await import('../DocumentVersioning');
      
      const initialContent = {
        title: 'Project Requirements',
        introduction: 'This document outlines the project requirements.',
        requirements: 'TODO: Define user authentication requirements'
      };

      const v1 = documentVersioning.createVersion(
        documentId,
        initialContent,
        userId1,
        'major',
        'Initial requirements document'
      );

      expect(v1.version).toBe('1.0.0');
      expect(v1.documentId).toBe(documentId);

      // 2. Task extraction
      const { taskLinking } = await import('../TaskLinking');
      
      const suggestions = taskLinking.extractTaskSuggestions(
        documentId,
        initialContent,
        userId1
      );

      expect(suggestions.length).toBeGreaterThan(0);
      
      const authTask = suggestions.find(s => 
        s.title.toLowerCase().includes('authentication')
      );
      expect(authTask).toBeDefined();
      expect(authTask?.priority).toBe('medium');

      // 3. Link task to document
      const taskLink = taskLinking.linkTask(
        documentId,
        'requirements',
        0,
        'task-auth-001',
        'reference',
        true,
        userId1
      );

      expect(taskLink.documentId).toBe(documentId);
      expect(taskLink.taskId).toBe('task-auth-001');

      // 4. Create change proposal
      const { approvalWorkflow } = await import('../ApprovalWorkflow');
      
      approvalWorkflow.setApprovalRules(documentId, {
        documentId,
        requiredApprovals: 1,
        requiredReviewers: [userId2],
        autoMerge: false,
        allowSelfApproval: false
      });

      const updatedContent = {
        ...initialContent,
        requirements: 'User authentication must support email/password and OAuth providers'
      };

      const proposal = approvalWorkflow.createProposal(
        documentId,
        userId1,
        'Update authentication requirements',
        'Added specific authentication methods',
        [
          {
            sectionId: 'requirements',
            type: 'modify',
            position: 0,
            oldContent: initialContent.requirements,
            newContent: updatedContent.requirements,
            reason: 'Clarify authentication methods'
          }
        ]
      );

      expect(proposal.status).toBe('pending');
      expect(proposal.reviewers).toContain(userId2);

      // 5. Review and approve proposal
      const review = approvalWorkflow.submitReview(
        proposal.id,
        userId2,
        'approved',
        [
          {
            content: 'Good clarification on authentication methods',
            type: 'approval'
          }
        ],
        'Approved - requirements are clear and comprehensive'
      );

      expect(review.status).toBe('approved');

      // Check proposal status
      const updatedProposal = approvalWorkflow.getProposalsForDocument(documentId)[0];
      expect(updatedProposal.status).toBe('approved');

      // 6. Merge proposal
      const merged = approvalWorkflow.mergeProposal(proposal.id, userId1);
      expect(merged).toBe(true);

      // 7. Create new version after merge
      const v2 = documentVersioning.createVersion(
        documentId,
        updatedContent,
        userId1,
        'minor',
        'Updated authentication requirements'
      );

      expect(v2.version).toBe('1.1.0');

      // 8. Compare versions
      const diff = documentVersioning.compareVersions(documentId, '1.0.0', '1.1.0');
      expect(diff.modifications.length).toBeGreaterThan(0);
      expect(diff.summary.modifiedLines).toBeGreaterThan(0);

      // 9. Presence management
      const { presenceManager } = await import('../PresenceManager');
      
      presenceManager.updatePresence(userId1, {
        userName: 'Alice',
        cursor: { line: 3, column: 15 },
        isActive: true
      });

      presenceManager.updatePresence(userId2, {
        userName: 'Bob',
        cursor: { line: 5, column: 8 },
        isActive: true
      });

      const activeUsers = presenceManager.getActiveUsers();
      expect(activeUsers).toHaveLength(2);
      expect(activeUsers.find(u => u.userId === userId1)?.userName).toBe('Alice');
      expect(activeUsers.find(u => u.userId === userId2)?.userName).toBe('Bob');

      // 10. Conflict resolution simulation
      const { conflictResolution } = await import('../ConflictResolution');
      
      conflictResolution.initializeSyncState(documentId);

      const operation1 = {
        type: 'insert' as const,
        position: 10,
        content: 'Alice\'s edit',
        userId: userId1,
        timestamp: Date.now()
      };

      const operation2 = {
        type: 'insert' as const,
        position: 12,
        content: 'Bob\'s edit',
        userId: userId2,
        timestamp: Date.now() + 100
      };

      // Detect conflicts
      const conflicts = conflictResolution.detectConflicts(
        documentId,
        [operation2],
        [operation1]
      );

      expect(conflicts).toHaveLength(1);
      expect(conflicts[0].conflictType).toBe('concurrent_edit');

      // Auto-resolve conflicts
      const resolvedOps = conflictResolution.autoResolveConflicts(documentId);
      expect(resolvedOps).toHaveLength(1);

      // Verify conflict resolution stats
      const conflictStats = conflictResolution.getConflictStats(documentId);
      expect(conflictStats.total).toBe(1);
      expect(conflictStats.resolved).toBe(1);
      expect(conflictStats.autoResolved).toBe(1);

      // 11. Final statistics
      const proposalStats = approvalWorkflow.getProposalStats(documentId);
      expect(proposalStats.total).toBe(1);
      expect(proposalStats.merged).toBe(1);

      const versionHistory = documentVersioning.getVersionHistory(documentId);
      expect(versionHistory.versions).toHaveLength(2);
      expect(versionHistory.total).toBe(2);

      const documentLinks = taskLinking.getDocumentTaskLinks(documentId);
      expect(documentLinks).toHaveLength(1);
      expect(documentLinks[0].taskId).toBe('task-auth-001');
    });

    it('should handle complex multi-user scenarios', async () => {
      const { presenceManager } = await import('../PresenceManager');
      const { conflictResolution } = await import('../ConflictResolution');
      
      // Initialize multiple users
      const users = [
        { id: 'user-1', name: 'Alice' },
        { id: 'user-2', name: 'Bob' },
        { id: 'user-3', name: 'Charlie' }
      ];

      // Set up presence for all users
      users.forEach(user => {
        presenceManager.updatePresence(user.id, {
          userName: user.name,
          isActive: true,
          cursor: { line: Math.floor(Math.random() * 10), column: Math.floor(Math.random() * 50) }
        });
      });

      const activeUsers = presenceManager.getActiveUsers();
      expect(activeUsers).toHaveLength(3);

      // Initialize sync for multi-user document
      conflictResolution.initializeSyncState(documentId);

      // Simulate concurrent operations from multiple users
      const operations = users.map((user, index) => ({
        type: 'insert' as const,
        position: 5 + index,
        content: `${user.name}'s contribution`,
        userId: user.id,
        timestamp: Date.now() + index * 50
      }));

      // Process operations in pairs to create conflicts
      const conflicts1 = conflictResolution.detectConflicts(
        documentId,
        [operations[1]],
        [operations[0]]
      );

      const conflicts2 = conflictResolution.detectConflicts(
        documentId,
        [operations[2]],
        [operations[0], operations[1]]
      );

      expect(conflicts1.length + conflicts2.length).toBeGreaterThan(0);

      // Auto-resolve all conflicts
      const resolvedOps = conflictResolution.autoResolveConflicts(documentId);
      expect(resolvedOps.length).toBeGreaterThan(0);

      // Verify all conflicts were resolved
      const finalStats = conflictResolution.getConflictStats(documentId);
      expect(finalStats.pending).toBe(0);
      expect(finalStats.resolved).toBeGreaterThan(0);
    });

    it('should demonstrate offline/online synchronization', async () => {
      const { conflictResolution } = await import('../ConflictResolution');
      
      // Initialize sync state
      const syncState = conflictResolution.initializeSyncState(documentId);
      expect(syncState.isOnline).toBe(true);

      // Simulate going offline
      syncState.isOnline = false;

      // Queue operations while offline
      const offlineOperations = [
        {
          type: 'insert' as const,
          position: 0,
          content: 'Offline edit 1',
          userId: userId1,
          timestamp: Date.now()
        },
        {
          type: 'insert' as const,
          position: 15,
          content: 'Offline edit 2',
          userId: userId1,
          timestamp: Date.now() + 1000
        }
      ];

      offlineOperations.forEach(op => {
        conflictResolution.queueOperation(documentId, op);
      });

      expect(syncState.pendingOperations).toHaveLength(2);

      // Simulate coming back online
      syncState.isOnline = true;

      // Sync should process pending operations
      const syncSuccess = await conflictResolution.synchronizeDocument(documentId);
      expect(syncSuccess).toBe(true);

      // Pending operations should be cleared
      expect(syncState.pendingOperations).toHaveLength(0);
      expect(syncState.syncErrors).toHaveLength(0);
    });
  });

  describe('Performance and Scalability', () => {
    it('should handle large numbers of operations efficiently', async () => {
      const { conflictResolution } = await import('../ConflictResolution');
      
      conflictResolution.initializeSyncState(documentId);

      // Generate many operations
      const operations = Array.from({ length: 100 }, (_, i) => ({
        type: 'insert' as const,
        position: i,
        content: `Operation ${i}`,
        userId: `user-${i % 5}`, // 5 different users
        timestamp: Date.now() + i
      }));

      // Process operations in batches
      const batchSize = 10;
      for (let i = 0; i < operations.length; i += batchSize) {
        const batch = operations.slice(i, i + batchSize);
        const existingOps = operations.slice(0, i);
        
        const conflicts = conflictResolution.detectConflicts(
          documentId,
          batch,
          existingOps
        );

        // Should handle conflicts efficiently
        if (conflicts.length > 0) {
          const resolved = conflictResolution.autoResolveConflicts(documentId);
          expect(resolved.length).toBeGreaterThan(0);
        }
      }

      const stats = conflictResolution.getConflictStats(documentId);
      expect(stats.total).toBeGreaterThan(0);
      expect(stats.resolved).toBe(stats.total); // All should be resolved
    });

    it('should manage presence for many users', async () => {
      const { presenceManager } = await import('../PresenceManager');
      
      // Add many users
      const userCount = 50;
      for (let i = 0; i < userCount; i++) {
        presenceManager.updatePresence(`user-${i}`, {
          userName: `User ${i}`,
          isActive: true,
          cursor: { line: i % 20, column: i % 80 }
        });
      }

      const allUsers = presenceManager.getPresenceStates();
      expect(allUsers).toHaveLength(userCount);

      const activeUsers = presenceManager.getActiveUsers();
      expect(activeUsers).toHaveLength(userCount);

      // Simulate some users going inactive
      for (let i = 0; i < 10; i++) {
        presenceManager.updatePresence(`user-${i}`, {
          isActive: false
        });
      }

      const remainingActive = presenceManager.getActiveUsers();
      expect(remainingActive).toHaveLength(userCount - 10);
    });
  });

  describe('Error Recovery and Resilience', () => {
    it('should handle version creation errors gracefully', async () => {
      const { documentVersioning } = await import('../DocumentVersioning');
      
      // Test with invalid content
      expect(() => {
        documentVersioning.createVersion(
          '',  // Invalid document ID
          {},
          '',  // Invalid user ID
          'major'
        );
      }).not.toThrow(); // Should handle gracefully

      // Test version comparison with non-existent versions
      expect(() => {
        documentVersioning.compareVersions(documentId, '999.0.0', '1000.0.0');
      }).toThrow('Version not found');
    });

    it('should handle approval workflow edge cases', async () => {
      const { approvalWorkflow } = await import('../ApprovalWorkflow');
      
      // Test with non-existent proposal
      expect(() => {
        approvalWorkflow.submitReview(
          'non-existent-proposal',
          'reviewer-1',
          'approved',
          []
        );
      }).toThrow('Proposal not found');

      // Test unauthorized reviewer
      const proposal = approvalWorkflow.createProposal(
        documentId,
        userId1,
        'Test',
        'Description',
        []
      );

      expect(() => {
        approvalWorkflow.submitReview(
          proposal.id,
          'unauthorized-user',
          'approved',
          []
        );
      }).toThrow('Reviewer not authorized');
    });

    it('should recover from sync failures', async () => {
      const { conflictResolution } = await import('../ConflictResolution');
      
      conflictResolution.initializeSyncState(documentId);
      
      // Mock a sync failure by manipulating the sync state
      const syncState = conflictResolution.getSyncState(documentId)!;
      
      // Add some operations to queue
      const operation = {
        type: 'insert' as const,
        position: 0,
        content: 'test',
        userId: userId1,
        timestamp: Date.now()
      };

      conflictResolution.queueOperation(documentId, operation);
      expect(syncState.pendingOperations).toHaveLength(1);

      // Simulate sync failure by setting error
      syncState.syncErrors.push('Network error');
      
      // Should still be able to queue more operations
      conflictResolution.queueOperation(documentId, {
        ...operation,
        content: 'test2'
      });

      expect(syncState.pendingOperations).toHaveLength(2);
      expect(syncState.syncErrors).toHaveLength(1);
    });
  });
});