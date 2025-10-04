// Stakeholder Management Tests
// Tests for stakeholder identification, management, and notification systems

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { StakeholderManagementService } from '../stakeholder-management-service.js';
import { NotificationService } from '../notification-service.js';

describe('StakeholderManagementService', () => {
  let service: StakeholderManagementService;
  const mockOrganizationId = 'org_123';

  beforeEach(() => {
    service = new StakeholderManagementService();
  });

  afterEach(() => {
    // Clean up any event listeners
    service.removeAllListeners();
  });

  describe('Stakeholder Creation and Management', () => {
    it('should create a new stakeholder', async () => {
      const stakeholderData = {
        name: 'John Doe',
        email: 'john.doe@example.com',
        role: 'Product Manager',
        department: 'Product',
        confidence: 0.9,
        verified: false
      };

      const stakeholder = await service.upsertStakeholder(stakeholderData, mockOrganizationId);

      expect(stakeholder).toMatchObject({
        name: 'John Doe',
        email: 'john.doe@example.com',
        role: 'Product Manager',
        department: 'Product',
        organization: mockOrganizationId,
        confidence: 0.9,
        verified: false
      });
      expect(stakeholder.id).toBeDefined();
      expect(stakeholder.createdAt).toBeInstanceOf(Date);
      expect(stakeholder.updatedAt).toBeInstanceOf(Date);
    });

    it('should update existing stakeholder when upserting with same name', async () => {
      const initialData = {
        name: 'Jane Smith',
        email: 'jane.smith@example.com',
        role: 'Business Analyst',
        confidence: 0.7,
        verified: false
      };

      // Create initial stakeholder
      const initial = await service.upsertStakeholder(initialData, mockOrganizationId);

      // Update with new data
      const updateData = {
        name: 'Jane Smith', // Same name
        email: 'jane.smith@company.com', // Updated email
        role: 'Senior Business Analyst', // Updated role
        confidence: 0.9,
        verified: true
      };

      const updated = await service.upsertStakeholder(updateData, mockOrganizationId);

      expect(updated.id).toBe(initial.id);
      expect(updated.email).toBe('jane.smith@company.com');
      expect(updated.role).toBe('Senior Business Analyst');
      expect(updated.confidence).toBe(0.9);
      expect(updated.verified).toBe(true);
    });

    it('should find stakeholder by name', async () => {
      const stakeholderData = {
        name: 'Alice Johnson',
        role: 'Developer',
        confidence: 0.8,
        verified: false
      };

      await service.upsertStakeholder(stakeholderData, mockOrganizationId);

      const found = await service.findStakeholderByName('Alice Johnson', mockOrganizationId);
      expect(found).toBeDefined();
      expect(found?.name).toBe('Alice Johnson');
      expect(found?.role).toBe('Developer');
    });

    it('should return null when stakeholder not found', async () => {
      const found = await service.findStakeholderByName('Non Existent', mockOrganizationId);
      expect(found).toBeNull();
    });

    it('should update stakeholder profile', async () => {
      const stakeholderData = {
        name: 'Bob Wilson',
        role: 'Designer',
        confidence: 0.6,
        verified: false
      };

      const created = await service.upsertStakeholder(stakeholderData, mockOrganizationId);

      const updates = {
        role: 'Senior Designer',
        verified: true,
        contactInfo: {
          phone: '+1-555-0123',
          location: 'New York'
        }
      };

      const updated = await service.updateStakeholder(created.id, updates);

      expect(updated.role).toBe('Senior Designer');
      expect(updated.verified).toBe(true);
      expect(updated.contactInfo).toEqual({
        phone: '+1-555-0123',
        location: 'New York'
      });
    });
  });

  describe('Stakeholder Assignment', () => {
    let stakeholder: any;

    beforeEach(async () => {
      stakeholder = await service.upsertStakeholder({
        name: 'Test Stakeholder',
        role: 'Tester',
        confidence: 0.9,
        verified: true
      }, mockOrganizationId);
    });

    it('should assign stakeholder to document', async () => {
      const assignmentData = {
        stakeholderId: stakeholder.id,
        documentId: 'doc_123',
        assignmentType: 'REVIEWER' as const,
        status: 'PENDING' as const,
        assignedBy: 'user_123'
      };

      const assignment = await service.assignStakeholder(assignmentData);

      expect(assignment).toMatchObject({
        stakeholderId: stakeholder.id,
        documentId: 'doc_123',
        assignmentType: 'REVIEWER',
        status: 'PENDING',
        assignedBy: 'user_123'
      });
      expect(assignment.id).toBeDefined();
      expect(assignment.assignedAt).toBeInstanceOf(Date);
    });

    it('should assign stakeholder with RACI role', async () => {
      const assignmentData = {
        stakeholderId: stakeholder.id,
        documentId: 'doc_456',
        assignmentType: 'RACI' as const,
        raciRole: 'RESPONSIBLE' as const,
        status: 'PENDING' as const,
        assignedBy: 'user_123'
      };

      const assignment = await service.assignStakeholder(assignmentData);

      expect(assignment.assignmentType).toBe('RACI');
      expect(assignment.raciRole).toBe('RESPONSIBLE');
    });

    it('should get stakeholder assignments', async () => {
      // Create multiple assignments
      await service.assignStakeholder({
        stakeholderId: stakeholder.id,
        documentId: 'doc_1',
        assignmentType: 'REVIEWER' as const,
        status: 'PENDING' as const,
        assignedBy: 'user_123'
      });

      await service.assignStakeholder({
        stakeholderId: stakeholder.id,
        documentId: 'doc_2',
        assignmentType: 'APPROVER' as const,
        status: 'ACCEPTED' as const,
        assignedBy: 'user_123'
      });

      const assignments = await service.getStakeholderAssignments(stakeholder.id);
      expect(assignments).toHaveLength(2);

      // Test filtering
      const pendingAssignments = await service.getStakeholderAssignments(
        stakeholder.id,
        { status: 'PENDING' }
      );
      expect(pendingAssignments).toHaveLength(1);
      expect(pendingAssignments[0].status).toBe('PENDING');
    });

    it('should update assignment status', async () => {
      const assignment = await service.assignStakeholder({
        stakeholderId: stakeholder.id,
        documentId: 'doc_789',
        assignmentType: 'APPROVER' as const,
        status: 'PENDING' as const,
        assignedBy: 'user_123'
      });

      const updated = await service.updateAssignmentStatus(
        assignment.id,
        'ACCEPTED',
        'user_456'
      );

      expect(updated.status).toBe('ACCEPTED');
      expect(updated.respondedAt).toBeInstanceOf(Date);
    });
  });

  describe('Stakeholder Validation', () => {
    let stakeholder: any;

    beforeEach(async () => {
      stakeholder = await service.upsertStakeholder({
        name: 'Unverified User',
        role: 'Unknown',
        confidence: 0.5,
        verified: false
      }, mockOrganizationId);
    });

    it('should validate stakeholder information', async () => {
      const validation = await service.validateStakeholder({
        stakeholderId: stakeholder.id,
        validationType: 'ROLE',
        status: 'VERIFIED',
        validatedBy: 'admin_123',
        notes: 'Role confirmed via HR'
      });

      expect(validation).toMatchObject({
        stakeholderId: stakeholder.id,
        validationType: 'ROLE',
        status: 'VERIFIED',
        validatedBy: 'admin_123',
        notes: 'Role confirmed via HR'
      });
      expect(validation.validatedAt).toBeInstanceOf(Date);

      // Check that stakeholder was updated
      const updatedStakeholder = await service.getStakeholder(stakeholder.id);
      expect(updatedStakeholder?.verified).toBe(true);
      expect(updatedStakeholder?.confidence).toBe(1.0);
    });

    it('should get stakeholders requiring validation', async () => {
      // Create stakeholders with different confidence levels
      await service.upsertStakeholder({
        name: 'High Confidence',
        role: 'Manager',
        confidence: 0.9,
        verified: false
      }, mockOrganizationId);

      await service.upsertStakeholder({
        name: 'Low Confidence',
        role: 'Unknown',
        confidence: 0.3,
        verified: false
      }, mockOrganizationId);

      const requiring = await service.getStakeholdersRequiringValidation(
        mockOrganizationId,
        0.7
      );

      expect(requiring.length).toBeGreaterThanOrEqual(2); // Including the one from beforeEach
      requiring.forEach(s => {
        expect(s.confidence).toBeLessThan(0.7);
        expect(s.verified).toBe(false);
      });
    });
  });

  describe('RACI Matrix', () => {
    it('should generate RACI matrix for document', async () => {
      const documentId = 'doc_raci_test';

      // Create stakeholders
      const pm = await service.upsertStakeholder({
        name: 'Project Manager',
        role: 'PM',
        confidence: 1.0,
        verified: true
      }, mockOrganizationId);

      const dev = await service.upsertStakeholder({
        name: 'Developer',
        role: 'Dev',
        confidence: 1.0,
        verified: true
      }, mockOrganizationId);

      // Assign RACI roles
      await service.assignStakeholder({
        stakeholderId: pm.id,
        documentId,
        assignmentType: 'RACI',
        raciRole: 'ACCOUNTABLE',
        status: 'ACCEPTED',
        assignedBy: 'system'
      });

      await service.assignStakeholder({
        stakeholderId: dev.id,
        documentId,
        assignmentType: 'RACI',
        raciRole: 'RESPONSIBLE',
        status: 'ACCEPTED',
        assignedBy: 'system'
      });

      const raciMatrix = await service.getRACIMatrix(documentId);

      expect(raciMatrix).toHaveLength(2);
      
      const pmEntry = raciMatrix.find(entry => entry.stakeholder.id === pm.id);
      expect(pmEntry).toBeDefined();
      expect(pmEntry?.assignments[0].raciRole).toBe('ACCOUNTABLE');

      const devEntry = raciMatrix.find(entry => entry.stakeholder.id === dev.id);
      expect(devEntry).toBeDefined();
      expect(devEntry?.assignments[0].raciRole).toBe('RESPONSIBLE');
    });
  });

  describe('Search and Statistics', () => {
    beforeEach(async () => {
      // Create test stakeholders
      await service.upsertStakeholder({
        name: 'John Developer',
        email: 'john@dev.com',
        role: 'Senior Developer',
        department: 'Engineering',
        confidence: 0.9,
        verified: true
      }, mockOrganizationId);

      await service.upsertStakeholder({
        name: 'Jane Manager',
        email: 'jane@mgmt.com',
        role: 'Product Manager',
        department: 'Product',
        confidence: 0.8,
        verified: true
      }, mockOrganizationId);

      await service.upsertStakeholder({
        name: 'Bob Analyst',
        email: 'bob@analysis.com',
        role: 'Business Analyst',
        department: 'Business',
        confidence: 0.6,
        verified: false
      }, mockOrganizationId);
    });

    it('should search stakeholders by name', async () => {
      const results = await service.searchStakeholders(mockOrganizationId, 'John');
      expect(results).toHaveLength(1);
      expect(results[0].name).toBe('John Developer');
    });

    it('should search stakeholders by role', async () => {
      const results = await service.searchStakeholders(mockOrganizationId, 'Manager');
      expect(results).toHaveLength(1);
      expect(results[0].name).toBe('Jane Manager');
    });

    it('should search stakeholders by email', async () => {
      const results = await service.searchStakeholders(mockOrganizationId, 'dev.com');
      expect(results).toHaveLength(1);
      expect(results[0].email).toBe('john@dev.com');
    });

    it('should get stakeholder statistics', async () => {
      const stats = await service.getStakeholderStatistics(mockOrganizationId);

      expect(stats.total).toBeGreaterThanOrEqual(3);
      expect(stats.verified).toBeGreaterThanOrEqual(2);
      expect(stats.unverified).toBeGreaterThanOrEqual(1);
      expect(stats.lowConfidence).toBeGreaterThanOrEqual(1);
    });
  });

  describe('Event Emission', () => {
    it('should emit stakeholderCreated event', async () => {
      const eventSpy = vi.fn();
      service.on('stakeholderCreated', eventSpy);

      await service.upsertStakeholder({
        name: 'Event Test',
        role: 'Tester',
        confidence: 0.8,
        verified: false
      }, mockOrganizationId);

      expect(eventSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          name: 'Event Test',
          role: 'Tester'
        })
      );
    });

    it('should emit stakeholderAssigned event', async () => {
      const stakeholder = await service.upsertStakeholder({
        name: 'Assignment Test',
        role: 'Tester',
        confidence: 0.8,
        verified: false
      }, mockOrganizationId);

      const eventSpy = vi.fn();
      service.on('stakeholderAssigned', eventSpy);

      await service.assignStakeholder({
        stakeholderId: stakeholder.id,
        documentId: 'doc_test',
        assignmentType: 'REVIEWER',
        status: 'PENDING',
        assignedBy: 'user_123'
      });

      expect(eventSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          stakeholderId: stakeholder.id,
          documentId: 'doc_test'
        })
      );
    });
  });
});

describe('NotificationService', () => {
  let service: NotificationService;
  const mockStakeholderId = 'stakeholder_123';

  beforeEach(() => {
    service = new NotificationService();
  });

  afterEach(() => {
    service.stop();
    service.removeAllListeners();
  });

  describe('Notification Sending', () => {
    it('should send notification to stakeholder', async () => {
      const messages = await service.sendNotification(
        mockStakeholderId,
        'DOCUMENT_CREATED',
        {
          recipientName: 'John Doe',
          recipientEmail: 'john@example.com',
          documentTitle: 'Test Document',
          assignmentRole: 'Reviewer',
          documentType: 'BRD',
          createdBy: 'Admin',
          createdAt: new Date().toISOString(),
          documentUrl: 'https://example.com/doc/123'
        }
      );

      expect(messages).toHaveLength(2); // Default: EMAIL and IN_APP
      expect(messages[0].type).toBe('DOCUMENT_CREATED');
      expect(messages[0].recipientId).toBe(mockStakeholderId);
      expect(messages[0].status).toBe('PENDING');
    });

    it('should respect notification preferences', async () => {
      // Set preferences to only in-app
      await service.updatePreferences(mockStakeholderId, {
        email: false,
        inApp: true,
        sms: false,
        frequency: 'IMMEDIATE',
        types: {
          DOCUMENT_CREATED: true
        }
      });

      const messages = await service.sendNotification(
        mockStakeholderId,
        'DOCUMENT_CREATED',
        {
          recipientName: 'John Doe',
          documentTitle: 'Test Document'
        }
      );

      expect(messages).toHaveLength(1);
      expect(messages[0].channel).toBe('IN_APP');
    });

    it('should skip notification if type is disabled in preferences', async () => {
      await service.updatePreferences(mockStakeholderId, {
        email: true,
        inApp: true,
        sms: false,
        frequency: 'IMMEDIATE',
        types: {
          DOCUMENT_CREATED: false // Disabled
        }
      });

      const messages = await service.sendNotification(
        mockStakeholderId,
        'DOCUMENT_CREATED',
        {
          recipientName: 'John Doe',
          documentTitle: 'Test Document'
        }
      );

      expect(messages).toHaveLength(0);
    });

    it('should use custom template if provided', async () => {
      const customTemplate = await service.createTemplate({
        name: 'Custom Document Created',
        type: 'DOCUMENT_CREATED',
        subject: 'Custom: {{documentTitle}}',
        bodyTemplate: 'Custom body for {{recipientName}}',
        variables: ['recipientName', 'documentTitle'],
        channels: ['EMAIL'],
        priority: 'HIGH'
      });

      const messages = await service.sendNotification(
        mockStakeholderId,
        'DOCUMENT_CREATED',
        {
          recipientName: 'John Doe',
          documentTitle: 'Test Document'
        },
        {
          templateId: customTemplate.id
        }
      );

      expect(messages[0].subject).toContain('Custom: Test Document');
      expect(messages[0].body).toContain('Custom body for John Doe');
    });
  });

  describe('Bulk Notifications', () => {
    it('should send bulk notifications to multiple recipients', async () => {
      const recipients = [
        {
          stakeholderId: 'stakeholder_1',
          variables: {
            recipientName: 'User 1',
            documentTitle: 'Doc 1'
          }
        },
        {
          stakeholderId: 'stakeholder_2',
          variables: {
            recipientName: 'User 2',
            documentTitle: 'Doc 2'
          }
        },
        {
          stakeholderId: 'stakeholder_3',
          variables: {
            recipientName: 'User 3',
            documentTitle: 'Doc 3'
          }
        }
      ];

      const batch = await service.sendBulkNotifications(
        recipients,
        'DOCUMENT_CREATED',
        {
          batchName: 'Test Bulk Send'
        }
      );

      expect(batch.name).toBe('Test Bulk Send');
      expect(batch.messages.length).toBeGreaterThanOrEqual(3);
      expect(batch.status).toBe('PROCESSING');
    });
  });

  describe('Notification Preferences', () => {
    it('should update notification preferences', async () => {
      const preferences = await service.updatePreferences(mockStakeholderId, {
        email: true,
        inApp: false,
        sms: true,
        frequency: 'DAILY',
        quietHours: {
          start: '22:00',
          end: '08:00',
          timezone: 'America/New_York'
        },
        types: {
          DOCUMENT_CREATED: true,
          DOCUMENT_UPDATED: false,
          APPROVAL_REQUESTED: true
        }
      });

      expect(preferences.stakeholderId).toBe(mockStakeholderId);
      expect(preferences.email).toBe(true);
      expect(preferences.inApp).toBe(false);
      expect(preferences.sms).toBe(true);
      expect(preferences.frequency).toBe('DAILY');
      expect(preferences.quietHours).toBeDefined();
      expect(preferences.types.DOCUMENT_CREATED).toBe(true);
      expect(preferences.types.DOCUMENT_UPDATED).toBe(false);
    });

    it('should get notification preferences', () => {
      const preferences = service.getPreferences(mockStakeholderId);
      
      expect(preferences).toBeDefined();
      expect(preferences.stakeholderId).toBe(mockStakeholderId);
      expect(preferences.email).toBeDefined();
      expect(preferences.inApp).toBeDefined();
    });
  });

  describe('Notification Templates', () => {
    it('should create custom notification template', async () => {
      const template = await service.createTemplate({
        name: 'Test Template',
        type: 'DOCUMENT_CREATED',
        subject: 'Test: {{title}}',
        bodyTemplate: 'Hello {{name}}, test message.',
        variables: ['title', 'name'],
        channels: ['EMAIL', 'IN_APP'],
        priority: 'MEDIUM'
      });

      expect(template.id).toBeDefined();
      expect(template.name).toBe('Test Template');
      expect(template.type).toBe('DOCUMENT_CREATED');
      expect(template.createdAt).toBeInstanceOf(Date);
    });

    it('should get all notification templates', () => {
      const templates = service.getTemplates();
      
      expect(templates.length).toBeGreaterThan(0);
      expect(templates[0]).toHaveProperty('id');
      expect(templates[0]).toHaveProperty('name');
      expect(templates[0]).toHaveProperty('type');
    });
  });

  describe('Notification Testing', () => {
    it('should send test notification', async () => {
      const success = await service.testNotification(
        mockStakeholderId,
        'EMAIL',
        'This is a test message'
      );

      expect(success).toBe(true);
    });
  });

  describe('Event Emission', () => {
    it('should emit notificationCreated event', async () => {
      const eventSpy = vi.fn();
      service.on('notificationCreated', eventSpy);

      await service.sendNotification(
        mockStakeholderId,
        'DOCUMENT_CREATED',
        {
          recipientName: 'Test User',
          documentTitle: 'Test Doc'
        }
      );

      expect(eventSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          recipientId: mockStakeholderId,
          type: 'DOCUMENT_CREATED'
        })
      );
    });

    it('should emit preferencesUpdated event', async () => {
      const eventSpy = vi.fn();
      service.on('preferencesUpdated', eventSpy);

      await service.updatePreferences(mockStakeholderId, {
        email: false
      });

      expect(eventSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          stakeholderId: mockStakeholderId
        })
      );
    });
  });
});
