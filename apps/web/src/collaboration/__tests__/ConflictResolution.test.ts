/**
 * Tests for conflict resolution and automatic synchronization
 */
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { ConflictResolutionEngine } from '../ConflictResolution';
import { Operation } from '../types';

describe('ConflictResolutionEngine', () => {
  let engine: ConflictResolutionEngine;

  beforeEach(() => {
    engine = new ConflictResolutionEngine();
    
    // Mock navigator.onLine
    Object.defineProperty(navigator, 'onLine', {
      writable: true,
      value: true
    });
  });

  describe('Conflict Detection', () => {
    it('should detect overlapping operations as conflicts', () => {
      const documentId = 'doc-123';
      
      const newOp: Operation = {
        type: 'insert',
        position: 5,
        content: 'new text',
        length: 8,
        userId: 'user-1',
        timestamp: Date.now()
      };

      const existingOp: Operation = {
        type: 'delete',
        position: 3,
        length: 5,
        userId: 'user-2',
        timestamp: Date.now() - 1000
      };

      const conflicts = engine.detectConflicts(documentId, [newOp], [existingOp]);

      expect(conflicts).toHaveLength(1);
      expect(conflicts[0].operations).toContain(newOp);
      expect(conflicts[0].operations).toContain(existingOp);
      expect(conflicts[0].conflictType).toBe('version_mismatch');
    });

    it('should not detect conflicts for non-overlapping operations', () => {
      const documentId = 'doc-123';
      
      const newOp: Operation = {
        type: 'insert',
        position: 10,
        content: 'text',
        userId: 'user-1',
        timestamp: Date.now()
      };

      const existingOp: Operation = {
        type: 'insert',
        position: 0,
        content: 'other',
        userId: 'user-2',
        timestamp: Date.now() - 1000
      };

      const conflicts = engine.detectConflicts(documentId, [newOp], [existingOp]);

      expect(conflicts).toHaveLength(0);
    });

    it('should not detect conflicts for same user operations', () => {
      const documentId = 'doc-123';
      
      const newOp: Operation = {
        type: 'insert',
        position: 5,
        content: 'text',
        userId: 'user-1',
        timestamp: Date.now()
      };

      const existingOp: Operation = {
        type: 'delete',
        position: 3,
        length: 5,
        userId: 'user-1', // Same user
        timestamp: Date.now() - 1000
      };

      const conflicts = engine.detectConflicts(documentId, [newOp], [existingOp]);

      expect(conflicts).toHaveLength(0);
    });

    it('should detect concurrent edits', () => {
      const documentId = 'doc-123';
      const now = Date.now();
      
      const newOp: Operation = {
        type: 'insert',
        position: 5,
        content: 'text',
        userId: 'user-1',
        timestamp: now
      };

      const existingOp: Operation = {
        type: 'insert',
        position: 6,
        content: 'other',
        userId: 'user-2',
        timestamp: now - 500 // Within 1 second
      };

      const conflicts = engine.detectConflicts(documentId, [newOp], [existingOp]);

      expect(conflicts).toHaveLength(1);
      expect(conflicts[0].conflictType).toBe('concurrent_edit');
    });
  });

  describe('Automatic Conflict Resolution', () => {
    it('should auto-resolve conflicts using last-write-wins strategy', () => {
      const documentId = 'doc-123';
      
      const olderOp: Operation = {
        type: 'insert',
        position: 5,
        content: 'old text',
        userId: 'user-1',
        timestamp: Date.now() - 2000
      };

      const newerOp: Operation = {
        type: 'insert',
        position: 6,
        content: 'new text',
        userId: 'user-2',
        timestamp: Date.now()
      };

      // Create conflict
      engine.detectConflicts(documentId, [newerOp], [olderOp]);
      
      // Auto-resolve
      const resolvedOps = engine.autoResolveConflicts(documentId);

      expect(resolvedOps).toHaveLength(1);
      expect(resolvedOps[0]).toEqual(newerOp);
    });

    it('should merge text operations intelligently', () => {
      const documentId = 'doc-123';
      
      const op1: Operation = {
        type: 'insert',
        position: 0,
        content: 'Hello',
        userId: 'user-1',
        timestamp: Date.now() - 100
      };

      const op2: Operation = {
        type: 'insert',
        position: 5,
        content: 'World',
        userId: 'user-2',
        timestamp: Date.now()
      };

      // Create conflict
      engine.detectConflicts(documentId, [op2], [op1]);
      
      // Auto-resolve
      const resolvedOps = engine.autoResolveConflicts(documentId);

      expect(resolvedOps).toHaveLength(1);
      expect(resolvedOps[0].content).toBe('Hello World');
    });

    it('should handle mixed operation types', () => {
      const documentId = 'doc-123';
      
      const insertOp: Operation = {
        type: 'insert',
        position: 5,
        content: 'text',
        userId: 'user-1',
        timestamp: Date.now() - 100
      };

      const deleteOp: Operation = {
        type: 'delete',
        position: 3,
        length: 5,
        userId: 'user-2',
        timestamp: Date.now()
      };

      // Create conflict
      engine.detectConflicts(documentId, [deleteOp], [insertOp]);
      
      // Auto-resolve (should use last-write-wins for mixed types)
      const resolvedOps = engine.autoResolveConflicts(documentId);

      expect(resolvedOps).toHaveLength(1);
      expect(resolvedOps[0]).toEqual(deleteOp);
    });
  });

  describe('Manual Conflict Resolution', () => {
    it('should allow manual conflict resolution', () => {
      const documentId = 'doc-123';
      
      const op1: Operation = {
        type: 'insert',
        position: 5,
        content: 'option 1',
        userId: 'user-1',
        timestamp: Date.now()
      };

      const op2: Operation = {
        type: 'insert',
        position: 6,
        content: 'option 2',
        userId: 'user-2',
        timestamp: Date.now() + 100
      };

      // Create conflict
      const conflicts = engine.detectConflicts(documentId, [op2], [op1]);
      const conflictId = conflicts[0].id;

      // Manually resolve
      const success = engine.resolveConflict(conflictId, op1, 'user-3');

      expect(success).toBe(true);
      
      const resolvedConflict = engine.getDocumentConflicts(documentId)[0];
      expect(resolvedConflict.status).toBe('resolved');
      expect(resolvedConflict.resolvedBy).toBe('user-3');
      expect(resolvedConflict.resolution?.resolvedOperation).toEqual(op1);
    });

    it('should fail to resolve non-existent conflict', () => {
      const success = engine.resolveConflict('non-existent', {} as Operation, 'user-1');
      expect(success).toBe(false);
    });
  });

  describe('Synchronization State Management', () => {
    it('should initialize sync state', () => {
      const documentId = 'doc-123';
      const state = engine.initializeSyncState(documentId, '1.0.0');

      expect(state.documentId).toBe(documentId);
      expect(state.lastSyncedVersion).toBe('1.0.0');
      expect(state.pendingOperations).toEqual([]);
      expect(state.isOnline).toBe(true);
      expect(state.syncInProgress).toBe(false);
    });

    it('should queue operations for sync', () => {
      const documentId = 'doc-123';
      engine.initializeSyncState(documentId);

      const operation: Operation = {
        type: 'insert',
        position: 0,
        content: 'test',
        userId: 'user-1',
        timestamp: Date.now()
      };

      engine.queueOperation(documentId, operation);

      const state = engine.getSyncState(documentId);
      expect(state?.pendingOperations).toContain(operation);
    });

    it('should handle sync when offline', () => {
      const documentId = 'doc-123';
      const state = engine.initializeSyncState(documentId);
      
      // Simulate offline
      state.isOnline = false;

      const operation: Operation = {
        type: 'insert',
        position: 0,
        content: 'test',
        userId: 'user-1',
        timestamp: Date.now()
      };

      engine.queueOperation(documentId, operation);

      // Should queue but not sync
      expect(state.pendingOperations).toContain(operation);
      expect(state.syncInProgress).toBe(false);
    });

    it('should synchronize document successfully', async () => {
      const documentId = 'doc-123';
      engine.initializeSyncState(documentId);

      const operation: Operation = {
        type: 'insert',
        position: 0,
        content: 'test',
        userId: 'user-1',
        timestamp: Date.now()
      };

      engine.queueOperation(documentId, operation);

      const success = await engine.synchronizeDocument(documentId);

      expect(success).toBe(true);
      
      const state = engine.getSyncState(documentId);
      expect(state?.pendingOperations).toEqual([]);
      expect(state?.syncErrors).toEqual([]);
      expect(state?.syncInProgress).toBe(false);
    });

    it('should handle sync errors', async () => {
      const documentId = 'doc-123';
      engine.initializeSyncState(documentId);

      // Mock performSync to throw error
      const originalPerformSync = (engine as any).performSync;
      (engine as any).performSync = vi.fn().mockRejectedValue(new Error('Network error'));

      const success = await engine.synchronizeDocument(documentId);

      expect(success).toBe(false);
      
      const state = engine.getSyncState(documentId);
      expect(state?.syncErrors).toContain('Network error');
      expect(state?.syncInProgress).toBe(false);

      // Restore original method
      (engine as any).performSync = originalPerformSync;
    });
  });

  describe('Custom Merge Strategies', () => {
    it('should register custom merge strategy', () => {
      const customStrategy = {
        name: 'custom-strategy',
        description: 'Custom merge logic',
        apply: (conflict: any) => conflict.operations[0]
      };

      engine.registerMergeStrategy(customStrategy);

      // Strategy should be available for use
      expect(() => engine.registerMergeStrategy(customStrategy)).not.toThrow();
    });

    it('should use appropriate strategy for conflict type', () => {
      const documentId = 'doc-123';
      
      // Create concurrent edit conflict
      const op1: Operation = {
        type: 'insert',
        position: 5,
        content: 'text1',
        userId: 'user-1',
        timestamp: Date.now()
      };

      const op2: Operation = {
        type: 'insert',
        position: 6,
        content: 'text2',
        userId: 'user-2',
        timestamp: Date.now() + 100 // Within concurrent threshold
      };

      engine.detectConflicts(documentId, [op2], [op1]);
      const resolvedOps = engine.autoResolveConflicts(documentId);

      // Should use text-merge strategy for concurrent edits
      expect(resolvedOps).toHaveLength(1);
      expect(resolvedOps[0].content).toBe('text1 text2');
    });
  });

  describe('Event Callbacks', () => {
    it('should trigger conflict detected callback', () => {
      const callback = vi.fn();
      engine.onConflictDetected(callback);

      const documentId = 'doc-123';
      const op1: Operation = {
        type: 'insert',
        position: 5,
        content: 'text',
        userId: 'user-1',
        timestamp: Date.now()
      };

      const op2: Operation = {
        type: 'delete',
        position: 3,
        length: 5,
        userId: 'user-2',
        timestamp: Date.now() + 100
      };

      engine.detectConflicts(documentId, [op2], [op1]);

      expect(callback).toHaveBeenCalledWith(
        expect.objectContaining({
          documentId,
          operations: expect.arrayContaining([op1, op2])
        })
      );
    });

    it('should trigger conflict resolved callback', () => {
      const callback = vi.fn();
      engine.onConflictResolved(callback);

      const documentId = 'doc-123';
      const op1: Operation = {
        type: 'insert',
        position: 5,
        content: 'text',
        userId: 'user-1',
        timestamp: Date.now()
      };

      const op2: Operation = {
        type: 'insert',
        position: 6,
        content: 'other',
        userId: 'user-2',
        timestamp: Date.now() + 100
      };

      engine.detectConflicts(documentId, [op2], [op1]);
      engine.autoResolveConflicts(documentId);

      expect(callback).toHaveBeenCalledWith(
        expect.objectContaining({
          status: 'resolved',
          resolvedBy: 'system'
        })
      );
    });

    it('should trigger sync state changed callback', () => {
      const callback = vi.fn();
      engine.onSyncStateChanged(callback);

      const documentId = 'doc-123';
      engine.initializeSyncState(documentId);

      expect(callback).toHaveBeenCalledWith(
        expect.objectContaining({
          documentId,
          isOnline: true,
          syncInProgress: false
        })
      );
    });
  });

  describe('Statistics and Monitoring', () => {
    it('should provide conflict statistics', () => {
      const documentId = 'doc-123';
      
      // Create some conflicts
      const op1: Operation = {
        type: 'insert',
        position: 5,
        content: 'text1',
        userId: 'user-1',
        timestamp: Date.now()
      };

      const op2: Operation = {
        type: 'insert',
        position: 6,
        content: 'text2',
        userId: 'user-2',
        timestamp: Date.now() + 100
      };

      engine.detectConflicts(documentId, [op2], [op1]);
      engine.autoResolveConflicts(documentId);

      const stats = engine.getConflictStats(documentId);

      expect(stats.total).toBe(1);
      expect(stats.resolved).toBe(1);
      expect(stats.autoResolved).toBe(1);
      expect(stats.pending).toBe(0);
    });

    it('should track manual vs automatic resolutions', () => {
      const documentId = 'doc-123';
      
      // Create conflict and resolve manually
      const op1: Operation = {
        type: 'insert',
        position: 5,
        content: 'text1',
        userId: 'user-1',
        timestamp: Date.now()
      };

      const op2: Operation = {
        type: 'insert',
        position: 6,
        content: 'text2',
        userId: 'user-2',
        timestamp: Date.now() + 100
      };

      const conflicts = engine.detectConflicts(documentId, [op2], [op1]);
      engine.resolveConflict(conflicts[0].id, op1, 'user-3');

      const stats = engine.getConflictStats(documentId);

      expect(stats.manuallyResolved).toBe(1);
      expect(stats.autoResolved).toBe(0);
    });
  });
});