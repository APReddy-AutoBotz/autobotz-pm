/**
 * RACI Assignment System
 * Manages Responsible, Accountable, Consulted, and Informed roles for documents
 * Implements Requirement 7.2
 */

export type RACIRole = 'Responsible' | 'Accountable' | 'Consulted' | 'Informed';

export interface RACIAssignment {
  id: string;
  documentId: string;
  sectionId?: string | undefined; // Optional: assign to specific section
  userId: string;
  role: RACIRole;
  assignedBy: string;
  assignedAt: string;
  notified: boolean;
  metadata?: Record<string, any>;
}

export interface RACIMatrix {
  documentId: string;
  assignments: RACIAssignment[];
  lastUpdated: string;
  updatedBy: string;
}

export interface RACIValidationResult {
  isValid: boolean;
  errors: string[];
  warnings: string[];
}

export class RACIAssignmentManager {
  private assignments = new Map<string, RACIAssignment[]>();
  private callbacks: {
    onAssignmentCreated: ((assignment: RACIAssignment) => void)[];
    onAssignmentRemoved: ((assignmentId: string) => void)[];
    onMatrixUpdated: ((matrix: RACIMatrix) => void)[];
  } = {
    onAssignmentCreated: [],
    onAssignmentRemoved: [],
    onMatrixUpdated: []
  };

  /**
   * Assign a RACI role to a user for a document or section
   */
  assignRole(
    documentId: string,
    userId: string,
    role: RACIRole,
    assignedBy: string,
    sectionId?: string
  ): RACIAssignment {
    const assignment: RACIAssignment = {
      id: this.generateId(),
      documentId,
      sectionId: sectionId || undefined,
      userId,
      role,
      assignedBy,
      assignedAt: new Date().toISOString(),
      notified: false
    };

    if (!this.assignments.has(documentId)) {
      this.assignments.set(documentId, []);
    }

    this.assignments.get(documentId)!.push(assignment);
    this.callbacks.onAssignmentCreated.forEach(callback => callback(assignment));
    this.notifyMatrixUpdate(documentId, assignedBy);

    return assignment;
  }

  /**
   * Remove a RACI assignment
   */
  removeAssignment(documentId: string, assignmentId: string): boolean {
    const assignments = this.assignments.get(documentId);
    if (!assignments) {
      return false;
    }

    const index = assignments.findIndex(a => a.id === assignmentId);
    if (index === -1) {
      return false;
    }

    assignments.splice(index, 1);
    this.callbacks.onAssignmentRemoved.forEach(callback => callback(assignmentId));
    
    return true;
  }

  /**
   * Update an existing assignment
   */
  updateAssignment(
    documentId: string,
    assignmentId: string,
    updates: Partial<Pick<RACIAssignment, 'role' | 'sectionId'>>
  ): RACIAssignment | null {
    const assignments = this.assignments.get(documentId);
    if (!assignments) {
      return null;
    }

    const assignment = assignments.find(a => a.id === assignmentId);
    if (!assignment) {
      return null;
    }

    Object.assign(assignment, updates);
    this.notifyMatrixUpdate(documentId, 'system');

    return assignment;
  }

  /**
   * Get all assignments for a document
   */
  getAssignments(documentId: string, sectionId?: string): RACIAssignment[] {
    const assignments = this.assignments.get(documentId) || [];
    
    if (sectionId) {
      return assignments.filter(a => a.sectionId === sectionId);
    }

    return assignments;
  }

  /**
   * Get assignments for a specific user
   */
  getUserAssignments(documentId: string, userId: string): RACIAssignment[] {
    const assignments = this.assignments.get(documentId) || [];
    return assignments.filter(a => a.userId === userId);
  }

  /**
   * Get users by RACI role
   */
  getUsersByRole(documentId: string, role: RACIRole, sectionId?: string): string[] {
    const assignments = this.getAssignments(documentId, sectionId);
    return assignments
      .filter(a => a.role === role)
      .map(a => a.userId);
  }

  /**
   * Get the RACI matrix for a document
   */
  getRACIMatrix(documentId: string): RACIMatrix {
    return {
      documentId,
      assignments: this.getAssignments(documentId),
      lastUpdated: new Date().toISOString(),
      updatedBy: 'system'
    };
  }

  /**
   * Validate RACI matrix for a document
   */
  validateMatrix(documentId: string): RACIValidationResult {
    const assignments = this.getAssignments(documentId);
    const errors: string[] = [];
    const warnings: string[] = [];

    // Check for at least one Accountable person
    const accountable = assignments.filter(a => a.role === 'Accountable');
    if (accountable.length === 0) {
      errors.push('Document must have at least one Accountable person');
    }

    // Warn if more than one Accountable person
    if (accountable.length > 1) {
      warnings.push('Multiple Accountable persons found. Consider having only one.');
    }

    // Check for at least one Responsible person
    const responsible = assignments.filter(a => a.role === 'Responsible');
    if (responsible.length === 0) {
      warnings.push('No Responsible persons assigned. Consider assigning at least one.');
    }

    // Check for duplicate assignments (same user, same role, same section)
    const duplicates = this.findDuplicateAssignments(assignments);
    if (duplicates.length > 0) {
      warnings.push(`Found ${duplicates.length} duplicate assignment(s)`);
    }

    return {
      isValid: errors.length === 0,
      errors,
      warnings
    };
  }

  /**
   * Find duplicate assignments
   */
  private findDuplicateAssignments(assignments: RACIAssignment[]): RACIAssignment[] {
    const seen = new Set<string>();
    const duplicates: RACIAssignment[] = [];

    for (const assignment of assignments) {
      const key = `${assignment.userId}-${assignment.role}-${assignment.sectionId || 'document'}`;
      if (seen.has(key)) {
        duplicates.push(assignment);
      } else {
        seen.add(key);
      }
    }

    return duplicates;
  }

  /**
   * Check if a user has a specific role
   */
  hasRole(documentId: string, userId: string, role: RACIRole, sectionId?: string): boolean {
    const assignments = this.getUserAssignments(documentId, userId);
    return assignments.some(a => 
      a.role === role && 
      (sectionId ? a.sectionId === sectionId : true)
    );
  }

  /**
   * Check if a user can approve (Accountable role)
   */
  canApprove(documentId: string, userId: string): boolean {
    return this.hasRole(documentId, userId, 'Accountable');
  }

  /**
   * Check if a user is responsible
   */
  isResponsible(documentId: string, userId: string): boolean {
    return this.hasRole(documentId, userId, 'Responsible');
  }

  /**
   * Get all stakeholders (all RACI roles)
   */
  getAllStakeholders(documentId: string): string[] {
    const assignments = this.getAssignments(documentId);
    return [...new Set(assignments.map(a => a.userId))];
  }

  /**
   * Bulk assign roles from a matrix
   */
  bulkAssign(
    documentId: string,
    assignments: Array<{
      userId: string;
      role: RACIRole;
      sectionId?: string;
    }>,
    assignedBy: string
  ): RACIAssignment[] {
    const created: RACIAssignment[] = [];

    for (const { userId, role, sectionId } of assignments) {
      const assignment = this.assignRole(documentId, userId, role, assignedBy, sectionId);
      created.push(assignment);
    }

    return created;
  }

  /**
   * Clear all assignments for a document
   */
  clearAssignments(documentId: string): void {
    this.assignments.delete(documentId);
    this.notifyMatrixUpdate(documentId, 'system');
  }

  /**
   * Export RACI matrix to CSV format
   */
  exportToCSV(documentId: string): string {
    const assignments = this.getAssignments(documentId);
    const headers = ['User ID', 'Role', 'Section', 'Assigned By', 'Assigned At'];
    const rows = assignments.map(a => [
      a.userId,
      a.role,
      a.sectionId || 'Document',
      a.assignedBy,
      a.assignedAt
    ]);

    return [
      headers.join(','),
      ...rows.map(row => row.join(','))
    ].join('\n');
  }

  /**
   * Get RACI summary statistics
   */
  getStatistics(documentId: string) {
    const assignments = this.getAssignments(documentId);
    
    return {
      total: assignments.length,
      responsible: assignments.filter(a => a.role === 'Responsible').length,
      accountable: assignments.filter(a => a.role === 'Accountable').length,
      consulted: assignments.filter(a => a.role === 'Consulted').length,
      informed: assignments.filter(a => a.role === 'Informed').length,
      uniqueUsers: new Set(assignments.map(a => a.userId)).size,
      sectionsWithAssignments: new Set(assignments.map(a => a.sectionId).filter(Boolean)).size
    };
  }

  /**
   * Event listeners
   */
  onAssignmentCreated(callback: (assignment: RACIAssignment) => void): void {
    this.callbacks.onAssignmentCreated.push(callback);
  }

  onAssignmentRemoved(callback: (assignmentId: string) => void): void {
    this.callbacks.onAssignmentRemoved.push(callback);
  }

  onMatrixUpdated(callback: (matrix: RACIMatrix) => void): void {
    this.callbacks.onMatrixUpdated.push(callback);
  }

  /**
   * Notify matrix update
   */
  private notifyMatrixUpdate(documentId: string, updatedBy: string): void {
    const matrix = this.getRACIMatrix(documentId);
    matrix.updatedBy = updatedBy;
    this.callbacks.onMatrixUpdated.forEach(callback => callback(matrix));
  }

  /**
   * Generate unique ID
   */
  private generateId(): string {
    return `raci_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }
}

export const raciAssignmentManager = new RACIAssignmentManager();
