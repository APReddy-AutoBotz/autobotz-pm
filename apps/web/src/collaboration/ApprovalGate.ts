/**
 * Approval Gate Enforcement System
 * Prevents unauthorized status changes and enforces approval workflows
 * Implements Requirement 7.4, 14.4
 */

import { raciAssignmentManager } from './RACIAssignment';
import { eSignatureManager } from './ESignature';

export type DocumentStatus = 'Draft' | 'Review' | 'Approved' | 'Published' | 'Archived';

export interface ApprovalGate {
  id: string;
  documentId: string;
  fromStatus: DocumentStatus;
  toStatus: DocumentStatus;
  requirements: GateRequirement[];
  createdAt: string;
  createdBy: string;
}

export interface GateRequirement {
  type: 'signature' | 'raci_role' | 'review_count' | 'custom';
  description: string;
  config: Record<string, any>;
  required: boolean;
}

export interface GateValidationResult {
  canTransition: boolean;
  gate: ApprovalGate;
  requirementResults: RequirementResult[];
  errors: string[];
  warnings: string[];
}

export interface RequirementResult {
  requirement: GateRequirement;
  satisfied: boolean;
  message: string;
}

export interface StatusTransitionRequest {
  documentId: string;
  fromStatus: DocumentStatus;
  toStatus: DocumentStatus;
  requestedBy: string;
  reason?: string;
  timestamp: string;
}

export interface StatusTransitionLog {
  id: string;
  documentId: string;
  fromStatus: DocumentStatus;
  toStatus: DocumentStatus;
  performedBy: string;
  reason?: string | undefined;
  timestamp: string;
  gateValidation: GateValidationResult;
}

export class ApprovalGateEnforcer {
  private gates = new Map<string, ApprovalGate[]>();
  private transitionLogs = new Map<string, StatusTransitionLog[]>();
  private currentStatuses = new Map<string, DocumentStatus>();
  private callbacks: {
    onStatusChanged: ((log: StatusTransitionLog) => void)[];
    onTransitionBlocked: ((validation: GateValidationResult) => void)[];
  } = {
    onStatusChanged: [],
    onTransitionBlocked: []
  };

  /**
   * Create an approval gate
   */
  createGate(
    documentId: string,
    fromStatus: DocumentStatus,
    toStatus: DocumentStatus,
    requirements: GateRequirement[],
    createdBy: string
  ): ApprovalGate {
    const gate: ApprovalGate = {
      id: this.generateId(),
      documentId,
      fromStatus,
      toStatus,
      requirements,
      createdAt: new Date().toISOString(),
      createdBy
    };

    if (!this.gates.has(documentId)) {
      this.gates.set(documentId, []);
    }

    this.gates.get(documentId)!.push(gate);

    return gate;
  }

  /**
   * Set up default approval gates for a document
   */
  setupDefaultGates(documentId: string, createdBy: string): ApprovalGate[] {
    const gates: ApprovalGate[] = [];

    // Draft -> Review: Requires Responsible role
    gates.push(this.createGate(
      documentId,
      'Draft',
      'Review',
      [
        {
          type: 'raci_role',
          description: 'Must be Responsible for the document',
          config: { role: 'Responsible' },
          required: true
        }
      ],
      createdBy
    ));

    // Review -> Approved: Requires Accountable role + signature
    gates.push(this.createGate(
      documentId,
      'Review',
      'Approved',
      [
        {
          type: 'raci_role',
          description: 'Must be Accountable for the document',
          config: { role: 'Accountable' },
          required: true
        },
        {
          type: 'signature',
          description: 'Electronic signature required',
          config: { verified: true },
          required: true
        },
        {
          type: 'review_count',
          description: 'At least one review required',
          config: { minReviews: 1 },
          required: false
        }
      ],
      createdBy
    ));

    // Approved -> Published: Requires Accountable role
    gates.push(this.createGate(
      documentId,
      'Approved',
      'Published',
      [
        {
          type: 'raci_role',
          description: 'Must be Accountable for the document',
          config: { role: 'Accountable' },
          required: true
        }
      ],
      createdBy
    ));

    return gates;
  }

  /**
   * Validate if a status transition is allowed
   */
  validateTransition(
    documentId: string,
    fromStatus: DocumentStatus,
    toStatus: DocumentStatus,
    userId: string
  ): GateValidationResult {
    const gate = this.findGate(documentId, fromStatus, toStatus);
    
    if (!gate) {
      // No gate defined, allow transition
      return {
        canTransition: true,
        gate: {} as ApprovalGate,
        requirementResults: [],
        errors: [],
        warnings: ['No approval gate defined for this transition']
      };
    }

    const requirementResults: RequirementResult[] = [];
    const errors: string[] = [];
    const warnings: string[] = [];

    // Validate each requirement
    for (const requirement of gate.requirements) {
      const result = this.validateRequirement(documentId, userId, requirement);
      requirementResults.push(result);

      if (!result.satisfied && requirement.required) {
        errors.push(result.message);
      } else if (!result.satisfied) {
        warnings.push(result.message);
      }
    }

    const canTransition = errors.length === 0;

    return {
      canTransition,
      gate,
      requirementResults,
      errors,
      warnings
    };
  }

  /**
   * Validate a single requirement
   */
  private validateRequirement(
    documentId: string,
    userId: string,
    requirement: GateRequirement
  ): RequirementResult {
    switch (requirement.type) {
      case 'raci_role':
        return this.validateRACIRole(documentId, userId, requirement);
      
      case 'signature':
        return this.validateSignature(documentId, userId, requirement);
      
      case 'review_count':
        return this.validateReviewCount(documentId, requirement);
      
      case 'custom':
        return this.validateCustomRequirement(documentId, userId, requirement);
      
      default:
        return {
          requirement,
          satisfied: false,
          message: `Unknown requirement type: ${requirement.type}`
        };
    }
  }

  /**
   * Validate RACI role requirement
   */
  private validateRACIRole(
    documentId: string,
    userId: string,
    requirement: GateRequirement
  ): RequirementResult {
    const role = requirement.config.role;
    const hasRole = raciAssignmentManager.hasRole(documentId, userId, role);

    return {
      requirement,
      satisfied: hasRole,
      message: hasRole
        ? `User has required ${role} role`
        : `User must have ${role} role to perform this action`
    };
  }

  /**
   * Validate signature requirement
   */
  private validateSignature(
    documentId: string,
    userId: string,
    requirement: GateRequirement
  ): RequirementResult {
    const hasSigned = eSignatureManager.hasSigned(documentId, userId);
    const requireVerified = requirement.config.verified === true;

    if (!hasSigned) {
      return {
        requirement,
        satisfied: false,
        message: 'Electronic signature required'
      };
    }

    if (requireVerified) {
      const signatures = eSignatureManager.getUserSignatures(documentId, userId);
      const hasVerifiedSignature = signatures.some(s => s.verified);

      return {
        requirement,
        satisfied: hasVerifiedSignature,
        message: hasVerifiedSignature
          ? 'Verified signature found'
          : 'Verified signature required'
      };
    }

    return {
      requirement,
      satisfied: true,
      message: 'Signature found'
    };
  }

  /**
   * Validate review count requirement
   */
  private validateReviewCount(
    _documentId: string,
    requirement: GateRequirement
  ): RequirementResult {
    const minReviews = requirement.config.minReviews || 1;
    
    // This would integrate with the approval workflow system
    // For now, we'll return a placeholder
    const reviewCount = 0; // Would get from approval workflow

    return {
      requirement,
      satisfied: reviewCount >= minReviews,
      message: reviewCount >= minReviews
        ? `${reviewCount} review(s) found (required: ${minReviews})`
        : `Insufficient reviews: ${reviewCount}/${minReviews}`
    };
  }

  /**
   * Validate custom requirement
   */
  private validateCustomRequirement(
    _documentId: string,
    _userId: string,
    requirement: GateRequirement
  ): RequirementResult {
    // Custom requirements would be implemented based on specific needs
    return {
      requirement,
      satisfied: true,
      message: 'Custom requirement validation not implemented'
    };
  }

  /**
   * Attempt to transition document status
   */
  transitionStatus(
    documentId: string,
    toStatus: DocumentStatus,
    userId: string,
    reason?: string
  ): StatusTransitionLog | null {
    const currentStatus = this.getCurrentStatus(documentId);
    
    // Validate transition
    const validation = this.validateTransition(documentId, currentStatus, toStatus, userId);

    if (!validation.canTransition) {
      this.callbacks.onTransitionBlocked.forEach(callback => callback(validation));
      return null;
    }

    // Perform transition
    const log: StatusTransitionLog = {
      id: this.generateId(),
      documentId,
      fromStatus: currentStatus,
      toStatus,
      performedBy: userId,
      reason: reason || undefined,
      timestamp: new Date().toISOString(),
      gateValidation: validation
    };

    // Update current status
    this.currentStatuses.set(documentId, toStatus);

    // Log transition
    if (!this.transitionLogs.has(documentId)) {
      this.transitionLogs.set(documentId, []);
    }
    this.transitionLogs.get(documentId)!.push(log);

    // Notify callbacks
    this.callbacks.onStatusChanged.forEach(callback => callback(log));

    return log;
  }

  /**
   * Get current document status
   */
  getCurrentStatus(documentId: string): DocumentStatus {
    return this.currentStatuses.get(documentId) || 'Draft';
  }

  /**
   * Set initial document status
   */
  setInitialStatus(documentId: string, status: DocumentStatus): void {
    if (!this.currentStatuses.has(documentId)) {
      this.currentStatuses.set(documentId, status);
    }
  }

  /**
   * Find gate for a transition
   */
  private findGate(
    documentId: string,
    fromStatus: DocumentStatus,
    toStatus: DocumentStatus
  ): ApprovalGate | null {
    const gates = this.gates.get(documentId) || [];
    return gates.find(g => g.fromStatus === fromStatus && g.toStatus === toStatus) || null;
  }

  /**
   * Get all gates for a document
   */
  getGates(documentId: string): ApprovalGate[] {
    return this.gates.get(documentId) || [];
  }

  /**
   * Get transition history
   */
  getTransitionHistory(documentId: string): StatusTransitionLog[] {
    return this.transitionLogs.get(documentId) || [];
  }

  /**
   * Check if user can transition to a status
   */
  canUserTransition(
    documentId: string,
    userId: string,
    toStatus: DocumentStatus
  ): boolean {
    const currentStatus = this.getCurrentStatus(documentId);
    const validation = this.validateTransition(documentId, currentStatus, toStatus, userId);
    return validation.canTransition;
  }

  /**
   * Get available transitions for a user
   */
  getAvailableTransitions(documentId: string, userId: string): DocumentStatus[] {
    const currentStatus = this.getCurrentStatus(documentId);
    const allStatuses: DocumentStatus[] = ['Draft', 'Review', 'Approved', 'Published', 'Archived'];
    
    return allStatuses.filter(status => {
      if (status === currentStatus) return false;
      return this.canUserTransition(documentId, userId, status);
    });
  }

  /**
   * Remove a gate
   */
  removeGate(documentId: string, gateId: string): boolean {
    const gates = this.gates.get(documentId);
    if (!gates) return false;

    const index = gates.findIndex(g => g.id === gateId);
    if (index === -1) return false;

    gates.splice(index, 1);
    return true;
  }

  /**
   * Get gate statistics
   */
  getStatistics(documentId: string) {
    const gates = this.getGates(documentId);
    const logs = this.getTransitionHistory(documentId);
    const currentStatus = this.getCurrentStatus(documentId);

    return {
      currentStatus,
      totalGates: gates.length,
      totalTransitions: logs.length,
      successfulTransitions: logs.filter(l => l.gateValidation.canTransition).length,
      blockedTransitions: logs.filter(l => !l.gateValidation.canTransition).length,
      lastTransition: logs[logs.length - 1]?.timestamp
    };
  }

  /**
   * Event listeners
   */
  onStatusChanged(callback: (log: StatusTransitionLog) => void): void {
    this.callbacks.onStatusChanged.push(callback);
  }

  onTransitionBlocked(callback: (validation: GateValidationResult) => void): void {
    this.callbacks.onTransitionBlocked.push(callback);
  }

  /**
   * Generate unique ID
   */
  private generateId(): string {
    return `gate_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }
}

export const approvalGateEnforcer = new ApprovalGateEnforcer();
