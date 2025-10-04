/**
 * Real-time collaboration system exports
 */

// Core collaboration classes
export { DocumentCollaboration, documentCollaboration } from './DocumentCollaboration';
export { PresenceManager, presenceManager } from './PresenceManager';
export { DocumentVersioning, documentVersioning } from './DocumentVersioning';
export { ApprovalWorkflow, approvalWorkflow } from './ApprovalWorkflow';
export { TaskLinking, taskLinking } from './TaskLinking';
export { ConflictResolutionEngine, conflictResolution } from './ConflictResolution';
export { RACIAssignmentManager, raciAssignmentManager } from './RACIAssignment';
export { ESignatureManager, eSignatureManager } from './ESignature';
export { ApprovalGateEnforcer, approvalGateEnforcer } from './ApprovalGate';

// Types
export type {
  CollaborationProvider,
  Operation,
  PresenceState,
  CursorPosition,
  SelectionRange,
  CollaborativeDocument,
  DocumentChange,
  ConflictResolution
} from './types';

export type {
  DocumentVersion,
  VersionDiff,
  DiffChunk
} from './DocumentVersioning';

export type {
  ChangeProposal,
  ProposedChange,
  Review,
  ReviewComment,
  ApprovalRule
} from './ApprovalWorkflow';

export type {
  TaskLink,
  LinkedTask,
  TaskSuggestion,
  DocumentTaskSync,
  SyncConflict
} from './TaskLinking';

export type {
  MergeConflict,
  MergeStrategy,
  SynchronizationState
} from './ConflictResolution';

export type {
  RACIRole,
  RACIAssignment,
  RACIMatrix,
  RACIValidationResult
} from './RACIAssignment';

export type {
  ESignature,
  SignatureRequest,
  SignatureValidation
} from './ESignature';

export type {
  DocumentStatus,
  ApprovalGate,
  GateRequirement,
  GateValidationResult,
  StatusTransitionLog
} from './ApprovalGate';

// Utility functions
import { documentCollaboration as docCollab } from './DocumentCollaboration';
import { presenceManager as presMgr } from './PresenceManager';
import { documentVersioning as docVer } from './DocumentVersioning';
import { approvalWorkflow as appWf } from './ApprovalWorkflow';
import { taskLinking as taskLink } from './TaskLinking';
import { conflictResolution as confRes } from './ConflictResolution';
import { raciAssignmentManager as raciMgr } from './RACIAssignment';
import { eSignatureManager as eSigMgr } from './ESignature';
import { approvalGateEnforcer as gateEnf } from './ApprovalGate';

export const CollaborationUtils = {
  /**
   * Initialize collaboration for a document
   */
  async initializeDocument(documentId: string, userId: string) {
    await docCollab.connect(documentId, userId);
    confRes.initializeSyncState(documentId);
    presMgr.startCleanup();
    
    return {
      collaboration: docCollab,
      versioning: docVer,
      approval: appWf,
      taskLinking: taskLink,
      conflictResolution: confRes,
      raciAssignment: raciMgr,
      eSignature: eSigMgr,
      approvalGate: gateEnf
    };
  },

  /**
   * Clean up collaboration resources
   */
  cleanup() {
    docCollab.disconnect();
  },

  /**
   * Get collaboration status
   */
  getStatus(documentId: string) {
    return {
      collaboration: docCollab.getCollaborationStats(),
      sync: confRes.getSyncState(documentId),
      presence: presMgr.getActiveUsers(),
      conflicts: confRes.getConflictStats(documentId),
      raciStats: raciMgr.getStatistics(documentId),
      signatureStats: eSigMgr.getStatistics(documentId),
      gateStats: gateEnf.getStatistics(documentId)
    };
  }
};