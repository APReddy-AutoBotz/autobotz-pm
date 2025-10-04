/**
 * Conflict-free merge resolution with automatic synchronization
 */
import * as Y from 'yjs';
import { Operation, ConflictResolution } from './types';

export interface MergeConflict {
  id: string;
  documentId: string;
  conflictType: 'concurrent_edit' | 'version_mismatch' | 'schema_conflict';
  operations: Operation[];
  resolution?: ConflictResolution;
  status: 'pending' | 'resolved' | 'ignored';
  createdAt: string;
  resolvedAt?: string;
  resolvedBy?: string;
}

export interface MergeStrategy {
  name: string;
  description: string;
  apply: (conflict: MergeConflict) => Operation;
}

export interface SynchronizationState {
  documentId: string;
  lastSyncedVersion: string;
  pendingOperations: Operation[];
  isOnline: boolean;
  syncInProgress: boolean;
  lastSyncAttempt?: string;
  syncErrors: string[];
}

export class ConflictResolutionEngine {
  private conflicts = new Map<string, MergeConflict>();
  private syncStates = new Map<string, SynchronizationState>();
  private mergeStrategies = new Map<string, MergeStrategy>();
  private callbacks: {
    onConflictDetected: ((conflict: MergeConflict) => void)[];
    onConflictResolved: ((conflict: MergeConflict) => void)[];
    onSyncStateChanged: ((state: SynchronizationState) => void)[];
  } = {
    onConflictDetected: [],
    onConflictResolved: [],
    onSyncStateChanged: []
  };

  constructor() {
    this.initializeDefaultStrategies();
  }

  /**
   * Initialize default merge strategies
   */
  private initializeDefaultStrategies(): void {
    // Last Write Wins strategy
    this.registerMergeStrategy({
      name: 'last-write-wins',
      description: 'Accept the most recent change',
      apply: (conflict: MergeConflict) => {
        const sortedOps = conflict.operations.sort((a, b) => b.timestamp - a.timestamp);
        return sortedOps[0];
      }
    });

    // First Write Wins strategy
    this.registerMergeStrategy({
      name: 'first-write-wins',
      description: 'Accept the earliest change',
      apply: (conflict: MergeConflict) => {
        const sortedOps = conflict.operations.sort((a, b) => a.timestamp - b.timestamp);
        return sortedOps[0];
      }
    });

    // Merge strategy for text operations
    this.registerMergeStrategy({
      name: 'text-merge',
      description: 'Intelligently merge text changes',
      apply: (conflict: MergeConflict) => {
        return this.mergeTextOperations(conflict.operations);
      }
    });

    // User priority strategy
    this.registerMergeStrategy({
      name: 'user-priority',
      description: 'Prioritize changes from specific users',
      apply: (conflict: MergeConflict) => {
        // In practice, this would use user roles/permissions
        return conflict.operations[0];
      }
    });
  }

  /**
   * Register a custom merge strategy
   */
  registerMergeStrategy(strategy: MergeStrategy): void {
    this.mergeStrategies.set(strategy.name, strategy);
  }

  /**
   * Detect conflicts between operations
   */
  detectConflicts(
    documentId: string,
    newOperations: Operation[],
    existingOperations: Operation[]
  ): MergeConflict[] {
    const conflicts: MergeConflict[] = [];

    for (const newOp of newOperations) {
      const conflictingOps = existingOperations.filter(existingOp =>
        this.operationsConflict(newOp, existingOp)
      );

      if (conflictingOps.length > 0) {
        const conflict: MergeConflict = {
          id: this.generateId(),
          documentId,
          conflictType: this.determineConflictType(newOp, conflictingOps),
          operations: [newOp, ...conflictingOps],
          status: 'pending',
          createdAt: new Date().toISOString()
        };

        conflicts.push(conflict);
        this.conflicts.set(conflict.id, conflict);
        this.callbacks.onConflictDetected.forEach(callback => callback(conflict));
      }
    }

    return conflicts;
  }

  /**
   * Check if two operations conflict
   */
  private operationsConflict(op1: Operation, op2: Operation): boolean {
    // Same user operations don't conflict
    if (op1.userId === op2.userId) {
      return false;
    }

    // Check for overlapping positions
    const op1End = op1.position + (op1.length || 0);
    const op2End = op2.position + (op2.length || 0);

    return !(op1End <= op2.position || op2End <= op1.position);
  }

  /**
   * Determine the type of conflict
   */
  private determineConflictType(
    newOp: Operation,
    conflictingOps: Operation[]
  ): MergeConflict['conflictType'] {
    // Check if operations are happening at the same time
    const timeDiff = Math.abs(newOp.timestamp - conflictingOps[0].timestamp);
    if (timeDiff < 1000) { // Within 1 second
      return 'concurrent_edit';
    }

    // Check for different operation types on same content
    if (conflictingOps.some(op => op.type !== newOp.type)) {
      return 'schema_conflict';
    }

    return 'version_mismatch';
  }

  /**
   * Automatically resolve conflicts using CRDT principles
   */
  autoResolveConflicts(documentId: string): Operation[] {
    const documentConflicts = Array.from(this.conflicts.values())
      .filter(c => c.documentId === documentId && c.status === 'pending');

    const resolvedOperations: Operation[] = [];

    for (const conflict of documentConflicts) {
      const strategy = this.selectMergeStrategy(conflict);
      const resolvedOperation = strategy.apply(conflict);

      conflict.resolution = {
        conflictId: conflict.id,
        documentId,
        conflictingOperations: conflict.operations,
        resolvedOperation,
        strategy: strategy.name as any,
        resolvedBy: 'system',
        resolvedAt: new Date().toISOString()
      };

      conflict.status = 'resolved';
      conflict.resolvedAt = new Date().toISOString();
      conflict.resolvedBy = 'system';

      resolvedOperations.push(resolvedOperation);
      this.callbacks.onConflictResolved.forEach(callback => callback(conflict));
    }

    return resolvedOperations;
  }

  /**
   * Select appropriate merge strategy for a conflict
   */
  private selectMergeStrategy(conflict: MergeConflict): MergeStrategy {
    switch (conflict.conflictType) {
      case 'concurrent_edit':
        return this.mergeStrategies.get('text-merge') || this.mergeStrategies.get('last-write-wins')!;
      case 'version_mismatch':
        return this.mergeStrategies.get('last-write-wins')!;
      case 'schema_conflict':
        return this.mergeStrategies.get('user-priority')!;
      default:
        return this.mergeStrategies.get('last-write-wins')!;
    }
  }

  /**
   * Merge text operations intelligently
   */
  private mergeTextOperations(operations: Operation[]): Operation {
    // Sort operations by position
    const sortedOps = operations.sort((a, b) => a.position - b.position);
    
    // For text operations, we can often merge them by combining content
    if (sortedOps.every(op => op.type === 'insert')) {
      const combinedContent = sortedOps
        .map(op => op.content || '')
        .join(' ');
      
      return {
        ...sortedOps[0],
        content: combinedContent,
        timestamp: Math.max(...sortedOps.map(op => op.timestamp))
      };
    }

    // For mixed operations, use last-write-wins
    return sortedOps.sort((a, b) => b.timestamp - a.timestamp)[0];
  }

  /**
   * Initialize synchronization state for a document
   */
  initializeSyncState(documentId: string, initialVersion = '1.0.0'): SynchronizationState {
    const state: SynchronizationState = {
      documentId,
      lastSyncedVersion: initialVersion,
      pendingOperations: [],
      isOnline: navigator.onLine,
      syncInProgress: false,
      syncErrors: []
    };

    this.syncStates.set(documentId, state);
    this.setupNetworkListeners(documentId);

    return state;
  }

  /**
   * Add operation to pending sync queue
   */
  queueOperation(documentId: string, operation: Operation): void {
    const state = this.syncStates.get(documentId);
    if (!state) {
      throw new Error('Sync state not initialized');
    }

    state.pendingOperations.push(operation);
    
    // Trigger sync if online
    if (state.isOnline && !state.syncInProgress) {
      this.synchronizeDocument(documentId);
    }
  }

  /**
   * Synchronize document with server
   */
  async synchronizeDocument(documentId: string): Promise<boolean> {
    const state = this.syncStates.get(documentId);
    if (!state || state.syncInProgress) {
      return false;
    }

    state.syncInProgress = true;
    state.lastSyncAttempt = new Date().toISOString();
    this.notifySyncStateChanged(state);

    try {
      // In a real implementation, this would sync with the server
      await this.performSync(documentId, state);
      
      state.pendingOperations = [];
      state.syncErrors = [];
      state.syncInProgress = false;
      
      this.notifySyncStateChanged(state);
      return true;
    } catch (error) {
      state.syncErrors.push(error instanceof Error ? error.message : 'Unknown sync error');
      state.syncInProgress = false;
      
      this.notifySyncStateChanged(state);
      return false;
    }
  }

  /**
   * Perform actual synchronization (mock implementation)
   */
  private async performSync(documentId: string, state: SynchronizationState): Promise<void> {
    // Simulate network delay
    await new Promise(resolve => setTimeout(resolve, 100));

    // Auto-resolve any conflicts
    const resolvedOps = this.autoResolveConflicts(documentId);
    
    // Apply resolved operations
    for (const operation of resolvedOps) {
      console.log('Applied resolved operation:', operation);
    }

    // Update version
    const [major, minor, patch] = state.lastSyncedVersion.split('.').map(Number);
    state.lastSyncedVersion = `${major}.${minor}.${patch + 1}`;
  }

  /**
   * Setup network status listeners
   */
  private setupNetworkListeners(documentId: string): void {
    const handleOnline = () => {
      const state = this.syncStates.get(documentId);
      if (state) {
        state.isOnline = true;
        this.notifySyncStateChanged(state);
        
        // Trigger sync when coming back online
        if (state.pendingOperations.length > 0) {
          this.synchronizeDocument(documentId);
        }
      }
    };

    const handleOffline = () => {
      const state = this.syncStates.get(documentId);
      if (state) {
        state.isOnline = false;
        this.notifySyncStateChanged(state);
      }
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
  }

  /**
   * Get synchronization state
   */
  getSyncState(documentId: string): SynchronizationState | null {
    return this.syncStates.get(documentId) || null;
  }

  /**
   * Get all conflicts for a document
   */
  getDocumentConflicts(documentId: string): MergeConflict[] {
    return Array.from(this.conflicts.values())
      .filter(c => c.documentId === documentId);
  }

  /**
   * Manually resolve a conflict
   */
  resolveConflict(
    conflictId: string,
    selectedOperation: Operation,
    resolvedBy: string
  ): boolean {
    const conflict = this.conflicts.get(conflictId);
    if (!conflict) {
      return false;
    }

    conflict.resolution = {
      conflictId,
      documentId: conflict.documentId,
      conflictingOperations: conflict.operations,
      resolvedOperation: selectedOperation,
      strategy: 'manual',
      resolvedBy,
      resolvedAt: new Date().toISOString()
    };

    conflict.status = 'resolved';
    conflict.resolvedAt = new Date().toISOString();
    conflict.resolvedBy = resolvedBy;

    this.callbacks.onConflictResolved.forEach(callback => callback(conflict));
    return true;
  }

  /**
   * Event listeners
   */
  onConflictDetected(callback: (conflict: MergeConflict) => void): void {
    this.callbacks.onConflictDetected.push(callback);
  }

  onConflictResolved(callback: (conflict: MergeConflict) => void): void {
    this.callbacks.onConflictResolved.push(callback);
  }

  onSyncStateChanged(callback: (state: SynchronizationState) => void): void {
    this.callbacks.onSyncStateChanged.push(callback);
  }

  private notifySyncStateChanged(state: SynchronizationState): void {
    this.callbacks.onSyncStateChanged.forEach(callback => callback(state));
  }

  private generateId(): string {
    return `${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  /**
   * Get conflict resolution statistics
   */
  getConflictStats(documentId: string) {
    const conflicts = this.getDocumentConflicts(documentId);
    
    return {
      total: conflicts.length,
      pending: conflicts.filter(c => c.status === 'pending').length,
      resolved: conflicts.filter(c => c.status === 'resolved').length,
      autoResolved: conflicts.filter(c => c.resolvedBy === 'system').length,
      manuallyResolved: conflicts.filter(c => c.resolvedBy !== 'system' && c.status === 'resolved').length
    };
  }
}

export const conflictResolution = new ConflictResolutionEngine();