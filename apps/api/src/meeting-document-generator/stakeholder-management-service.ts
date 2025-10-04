// Stakeholder Management Service
// Manages stakeholder profiles, assignments, and validation

import { EventEmitter } from 'events';
import { PrismaClient } from '@prisma/client';
import { db } from '../lib/db.js';
import { logger } from '../lib/logger.js';

export interface StakeholderProfile {
  id: string;
  name: string;
  email?: string;
  role: string;
  department?: string;
  organization: string;
  confidence: number;
  verified: boolean;
  contactInfo?: {
    phone?: string;
    location?: string;
  };
  preferences?: {
    notificationEmail?: boolean;
    notificationInApp?: boolean;
    language?: string;
  };
  createdAt: Date;
  updatedAt: Date;
}

export interface StakeholderAssignment {
  id: string;
  stakeholderId: string;
  documentId?: string;
  requirementId?: string;
  sectionId?: string;
  assignmentType: 'RACI' | 'REVIEWER' | 'APPROVER' | 'CONTRIBUTOR';
  raciRole?: 'RESPONSIBLE' | 'ACCOUNTABLE' | 'CONSULTED' | 'INFORMED';
  status: 'PENDING' | 'ACCEPTED' | 'DECLINED' | 'COMPLETED';
  assignedBy: string;
  assignedAt: Date;
  respondedAt?: Date;
}

export interface StakeholderValidation {
  stakeholderId: string;
  validationType: 'ROLE' | 'CONTACT' | 'DEPARTMENT' | 'AUTHORITY';
  status: 'PENDING' | 'VERIFIED' | 'REJECTED';
  validatedBy?: string;
  validatedAt?: Date;
  notes?: string;
}

export class StakeholderManagementService extends EventEmitter {
  private prisma: PrismaClient;

  constructor() {
    super();
    this.prisma = db;
  }

  /**
   * Create or update stakeholder profile
   */
  async upsertStakeholder(
    data: Omit<StakeholderProfile, 'id' | 'createdAt' | 'updatedAt'>,
    organizationId: string
  ): Promise<StakeholderProfile> {
    try {
      // Check if stakeholder already exists by name and organization
      const existing = await this.findStakeholderByName(data.name, organizationId);

      if (existing) {
        // Update existing stakeholder
        const updated = await this.updateStakeholder(existing.id, {
          email: data.email || existing.email,
          role: data.role,
          department: data.department || existing.department,
          confidence: Math.max(data.confidence, existing.confidence),
          verified: data.verified || existing.verified,
          contactInfo: { ...existing.contactInfo, ...data.contactInfo },
          preferences: { ...existing.preferences, ...data.preferences }
        });

        this.emit('stakeholderUpdated', updated);
        return updated;
      }

      // Create new stakeholder
      const stakeholder: StakeholderProfile = {
        id: this.generateId(),
        ...data,
        organization: organizationId,
        createdAt: new Date(),
        updatedAt: new Date()
      };

      // Store in database (simplified - would use actual Prisma model)
      await this.storeStakeholder(stakeholder);

      this.emit('stakeholderCreated', stakeholder);
      logger.info(`Created stakeholder: ${stakeholder.name} (${stakeholder.id})`);

      return stakeholder;
    } catch (error) {
      logger.error('Error upserting stakeholder:', error);
      throw error;
    }
  }

  /**
   * Find stakeholder by name
   */
  async findStakeholderByName(
    name: string,
    organizationId: string
  ): Promise<StakeholderProfile | null> {
    try {
      // Normalize name for comparison
      const normalizedName = name.toLowerCase().trim();

      // Query database (simplified)
      const stakeholders = await this.getStakeholdersByOrganization(organizationId);
      
      return stakeholders.find(
        s => s.name.toLowerCase().trim() === normalizedName
      ) || null;
    } catch (error) {
      logger.error('Error finding stakeholder by name:', error);
      return null;
    }
  }

  /**
   * Get stakeholder by ID
   */
  async getStakeholder(stakeholderId: string): Promise<StakeholderProfile | null> {
    try {
      // Query database (simplified)
      const stakeholders = await this.getAllStakeholders();
      return stakeholders.find(s => s.id === stakeholderId) || null;
    } catch (error) {
      logger.error('Error getting stakeholder:', error);
      return null;
    }
  }

  /**
   * Update stakeholder profile
   */
  async updateStakeholder(
    stakeholderId: string,
    updates: Partial<Omit<StakeholderProfile, 'id' | 'createdAt' | 'organization'>>
  ): Promise<StakeholderProfile> {
    try {
      const existing = await this.getStakeholder(stakeholderId);
      
      if (!existing) {
        throw new Error(`Stakeholder not found: ${stakeholderId}`);
      }

      const updated: StakeholderProfile = {
        ...existing,
        ...updates,
        updatedAt: new Date()
      };

      await this.storeStakeholder(updated);

      this.emit('stakeholderUpdated', updated);
      return updated;
    } catch (error) {
      logger.error('Error updating stakeholder:', error);
      throw error;
    }
  }

  /**
   * Assign stakeholder to document/requirement/section
   */
  async assignStakeholder(
    assignment: Omit<StakeholderAssignment, 'id' | 'assignedAt'>
  ): Promise<StakeholderAssignment> {
    try {
      const stakeholder = await this.getStakeholder(assignment.stakeholderId);
      
      if (!stakeholder) {
        throw new Error(`Stakeholder not found: ${assignment.stakeholderId}`);
      }

      const newAssignment: StakeholderAssignment = {
        ...assignment,
        id: this.generateId(),
        assignedAt: new Date()
      };

      await this.storeAssignment(newAssignment);

      this.emit('stakeholderAssigned', {
        assignment: newAssignment,
        stakeholder
      });

      logger.info(`Assigned stakeholder ${stakeholder.name} as ${assignment.assignmentType}`);

      return newAssignment;
    } catch (error) {
      logger.error('Error assigning stakeholder:', error);
      throw error;
    }
  }

  /**
   * Get assignments for stakeholder
   */
  async getStakeholderAssignments(
    stakeholderId: string,
    filters?: {
      documentId?: string;
      status?: StakeholderAssignment['status'];
      assignmentType?: StakeholderAssignment['assignmentType'];
    }
  ): Promise<StakeholderAssignment[]> {
    try {
      let assignments = await this.getAllAssignments();
      
      assignments = assignments.filter(a => a.stakeholderId === stakeholderId);

      if (filters?.documentId) {
        assignments = assignments.filter(a => a.documentId === filters.documentId);
      }

      if (filters?.status) {
        assignments = assignments.filter(a => a.status === filters.status);
      }

      if (filters?.assignmentType) {
        assignments = assignments.filter(a => a.assignmentType === filters.assignmentType);
      }

      return assignments;
    } catch (error) {
      logger.error('Error getting stakeholder assignments:', error);
      return [];
    }
  }

  /**
   * Update assignment status
   */
  async updateAssignmentStatus(
    assignmentId: string,
    status: StakeholderAssignment['status'],
    respondedBy?: string
  ): Promise<StakeholderAssignment> {
    try {
      const assignments = await this.getAllAssignments();
      const assignment = assignments.find(a => a.id === assignmentId);

      if (!assignment) {
        throw new Error(`Assignment not found: ${assignmentId}`);
      }

      const updated: StakeholderAssignment = {
        ...assignment,
        status,
        respondedAt: new Date()
      };

      await this.storeAssignment(updated);

      this.emit('assignmentStatusChanged', {
        assignment: updated,
        previousStatus: assignment.status
      });

      return updated;
    } catch (error) {
      logger.error('Error updating assignment status:', error);
      throw error;
    }
  }

  /**
   * Validate stakeholder information
   */
  async validateStakeholder(
    validation: Omit<StakeholderValidation, 'validatedAt'>
  ): Promise<StakeholderValidation> {
    try {
      const stakeholder = await this.getStakeholder(validation.stakeholderId);
      
      if (!stakeholder) {
        throw new Error(`Stakeholder not found: ${validation.stakeholderId}`);
      }

      const completedValidation: StakeholderValidation = {
        ...validation,
        validatedAt: new Date()
      };

      // If validation is verified, update stakeholder
      if (validation.status === 'VERIFIED') {
        await this.updateStakeholder(validation.stakeholderId, {
          verified: true,
          confidence: 1.0
        });
      }

      this.emit('stakeholderValidated', {
        validation: completedValidation,
        stakeholder
      });

      logger.info(`Validated stakeholder ${stakeholder.name}: ${validation.status}`);

      return completedValidation;
    } catch (error) {
      logger.error('Error validating stakeholder:', error);
      throw error;
    }
  }

  /**
   * Get stakeholders requiring validation
   */
  async getStakeholdersRequiringValidation(
    organizationId: string,
    confidenceThreshold: number = 0.7
  ): Promise<StakeholderProfile[]> {
    try {
      const stakeholders = await this.getStakeholdersByOrganization(organizationId);
      
      return stakeholders.filter(
        s => !s.verified && s.confidence < confidenceThreshold
      );
    } catch (error) {
      logger.error('Error getting stakeholders requiring validation:', error);
      return [];
    }
  }

  /**
   * Get stakeholders by organization
   */
  async getStakeholdersByOrganization(
    organizationId: string
  ): Promise<StakeholderProfile[]> {
    try {
      const allStakeholders = await this.getAllStakeholders();
      return allStakeholders.filter(s => s.organization === organizationId);
    } catch (error) {
      logger.error('Error getting stakeholders by organization:', error);
      return [];
    }
  }

  /**
   * Search stakeholders
   */
  async searchStakeholders(
    organizationId: string,
    query: string
  ): Promise<StakeholderProfile[]> {
    try {
      const stakeholders = await this.getStakeholdersByOrganization(organizationId);
      const lowerQuery = query.toLowerCase();

      return stakeholders.filter(
        s =>
          s.name.toLowerCase().includes(lowerQuery) ||
          s.role.toLowerCase().includes(lowerQuery) ||
          s.email?.toLowerCase().includes(lowerQuery) ||
          s.department?.toLowerCase().includes(lowerQuery)
      );
    } catch (error) {
      logger.error('Error searching stakeholders:', error);
      return [];
    }
  }

  /**
   * Get RACI matrix for document
   */
  async getRACIMatrix(documentId: string): Promise<{
    stakeholder: StakeholderProfile;
    assignments: StakeholderAssignment[];
  }[]> {
    try {
      const assignments = await this.getAllAssignments();
      const documentAssignments = assignments.filter(
        a => a.documentId === documentId && a.assignmentType === 'RACI'
      );

      const stakeholderIds = [...new Set(documentAssignments.map(a => a.stakeholderId))];
      const stakeholders = await Promise.all(
        stakeholderIds.map(id => this.getStakeholder(id))
      );

      return stakeholders
        .filter((s): s is StakeholderProfile => s !== null)
        .map(stakeholder => ({
          stakeholder,
          assignments: documentAssignments.filter(
            a => a.stakeholderId === stakeholder.id
          )
        }));
    } catch (error) {
      logger.error('Error getting RACI matrix:', error);
      return [];
    }
  }

  /**
   * Get stakeholder statistics
   */
  async getStakeholderStatistics(organizationId: string): Promise<{
    total: number;
    verified: number;
    unverified: number;
    lowConfidence: number;
    activeAssignments: number;
    pendingValidations: number;
  }> {
    try {
      const stakeholders = await this.getStakeholdersByOrganization(organizationId);
      const assignments = await this.getAllAssignments();

      const verified = stakeholders.filter(s => s.verified).length;
      const lowConfidence = stakeholders.filter(s => s.confidence < 0.7).length;
      const activeAssignments = assignments.filter(
        a => a.status === 'PENDING' || a.status === 'ACCEPTED'
      ).length;

      return {
        total: stakeholders.length,
        verified,
        unverified: stakeholders.length - verified,
        lowConfidence,
        activeAssignments,
        pendingValidations: lowConfidence
      };
    } catch (error) {
      logger.error('Error getting stakeholder statistics:', error);
      return {
        total: 0,
        verified: 0,
        unverified: 0,
        lowConfidence: 0,
        activeAssignments: 0,
        pendingValidations: 0
      };
    }
  }

  // Private helper methods

  private generateId(): string {
    return `sh_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  private async storeStakeholder(stakeholder: StakeholderProfile): Promise<void> {
    // In a real implementation, this would use Prisma to store in database
    // For now, we'll use in-memory storage
    if (!this.stakeholderCache) {
      this.stakeholderCache = new Map();
    }
    this.stakeholderCache.set(stakeholder.id, stakeholder);
  }

  private async getAllStakeholders(): Promise<StakeholderProfile[]> {
    if (!this.stakeholderCache) {
      this.stakeholderCache = new Map();
    }
    return Array.from(this.stakeholderCache.values());
  }

  private async storeAssignment(assignment: StakeholderAssignment): Promise<void> {
    if (!this.assignmentCache) {
      this.assignmentCache = new Map();
    }
    this.assignmentCache.set(assignment.id, assignment);
  }

  private async getAllAssignments(): Promise<StakeholderAssignment[]> {
    if (!this.assignmentCache) {
      this.assignmentCache = new Map();
    }
    return Array.from(this.assignmentCache.values());
  }

  // In-memory caches (would be replaced with database in production)
  private stakeholderCache?: Map<string, StakeholderProfile>;
  private assignmentCache?: Map<string, StakeholderAssignment>;
}

// Export singleton instance
export const stakeholderManagement = new StakeholderManagementService();
