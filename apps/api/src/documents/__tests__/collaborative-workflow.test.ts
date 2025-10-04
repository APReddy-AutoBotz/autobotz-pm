import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { PrismaClient } from '@prisma/client';
import { CollaborativeWorkflowService } from '../collaborative-workflow';

// Mock Prisma
vi.mock('@autobotz-pm/db');
const mockPrisma = {
  document: {
    findFirst: vi.fn(),
    findUnique: vi.fn(),
    update: vi.fn(),
    create: vi.fn(),
  },
  user: {
    findMany: vi.fn(),
  },
  project: {
    findFirst: vi.fn(),
  },
  task: {
    create: vi.fn(),
    findMany: vi.fn(),
    findFirst: vi.fn(),
    findUnique: vi.fn(),
    update: vi.fn(),
  },
  list: {
    findFirst: vi.fn(),
  },
  board: {
    findFirst: vi.fn(),
  },
  auditLog: {
    create: vi.fn(),
  },
};

vi.mocked(PrismaClient).mockImplementation(() => mockPrisma as any);

const collaborativeService = new CollaborativeWorkflowService(mockPrisma as any);

describe('CollaborativeWorkflowService', () => {
  const testOrgId = 'org_123';
  const testUserId = 'user_123';
  const testDocumentId = 'doc_123';
  const testTaskId = 'task_123';
  const testProjectId = 'project_123';

  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('startCollaborativeSession', () => {
    it('should start a new collaborative session', async () => {
      const mockDocument = {
        id: testDocumentId,
        title: 'Test Document',
        content: JSON.stringify({ sections: [] }),
        author: { id: testUserId, name: 'Test User', email: 'test@example.com' }
      };

      // Mock DocumentService.getDocument
      mockPrisma.document.findFirst.mockResolvedValue(mockDocument);

      const session = await collaborativeService.startCollaborativeSession(
        testDocumentId,
        testUserId,
        testOrgId
      );

      expect(session).toBeDefined();
      expect(session.documentId).toBe(testDocumentId);
      expect(session.activeUsers).toContain(testUserId);
      expect(session.changes).toEqual([]);
    });

    it('should add user to existing session', async () => {
      const mockDocument = {
        id: testDocumentId,
        title: 'Test Document',
        content: JSON.stringify({ sections: [] }),
        author: { id: testUserId, name: 'Test User', email: 'test@example.com' }
      };

      mockPrisma.document.findFirst.mockResolvedValue(mockDocument);

      // Start first session
      await collaborativeService.startCollaborativeSession(
        testDocumentId,
        testUserId,
        testOrgId
      );

      // Start second session with different user
      const secondUserId = 'user_456';
      const session = await collaborativeService.startCollaborativeSession(
        testDocumentId,
        secondUserId,
        testOrgId
      );

      expect(session.activeUsers).toHaveLength(2);
      expect(session.activeUsers).toContain(testUserId);
      expect(session.activeUsers).toContain(secondUserId);
    });

    it('should throw error for non-existent document', async () => {
      mockPrisma.document.findFirst.mockResolvedValue(null);

      await expect(
        collaborativeService.startCollaborativeSession(testDocumentId, testUserId, testOrgId)
      ).rejects.toThrow('Document not found');
    });
  });

  describe('endCollaborativeSession', () => {
    beforeEach(async () => {
      const mockDocument = {
        id: testDocumentId,
        title: 'Test Document',
        content: JSON.stringify({ sections: [] }),
        author: { id: testUserId, name: 'Test User', email: 'test@example.com' }
      };

      mockPrisma.document.findFirst.mockResolvedValue(mockDocument);

      // Start session first
      await collaborativeService.startCollaborativeSession(
        testDocumentId,
        testUserId,
        testOrgId
      );
    });

    it('should remove user from session', async () => {
      await collaborativeService.endCollaborativeSession(
        testDocumentId,
        testUserId,
        testOrgId
      );

      const session = collaborativeService.getCollaborativeSession(testDocumentId, testOrgId);
      expect(session).toBeNull(); // Session should be deleted when no users left
    });

    it('should keep session active with remaining users', async () => {
      // Add second user
      const secondUserId = 'user_456';
      const mockDocument = {
        id: testDocumentId,
        title: 'Test Document',
        content: JSON.stringify({ sections: [] }),
        author: { id: testUserId, name: 'Test User', email: 'test@example.com' }
      };

      mockPrisma.document.findFirst.mockResolvedValue(mockDocument);

      await collaborativeService.startCollaborativeSession(
        testDocumentId,
        secondUserId,
        testOrgId
      );

      // Remove first user
      await collaborativeService.endCollaborativeSession(
        testDocumentId,
        testUserId,
        testOrgId
      );

      const session = collaborativeService.getCollaborativeSession(testDocumentId, testOrgId);
      expect(session).toBeDefined();
      expect(session!.activeUsers).toHaveLength(1);
      expect(session!.activeUsers).toContain(secondUserId);
    });
  });

  describe('updateDocumentCollaboratively', () => {
    beforeEach(async () => {
      const mockDocument = {
        id: testDocumentId,
        title: 'Test Document',
        content: JSON.stringify({ sections: [] }),
        author: { id: testUserId, name: 'Test User', email: 'test@example.com' }
      };

      mockPrisma.document.findFirst.mockResolvedValue(mockDocument);

      // Start session
      await collaborativeService.startCollaborativeSession(
        testDocumentId,
        testUserId,
        testOrgId
      );
    });

    it('should update document and track changes', async () => {
      const currentDocument = {
        id: testDocumentId,
        title: 'Test Document',
        content: JSON.stringify({ sections: [] }),
        author: { id: testUserId, name: 'Test User', email: 'test@example.com' }
      };

      const updatedDocument = {
        ...currentDocument,
        title: 'Updated Document',
        content: JSON.stringify({ sections: [{ id: '1', title: 'New Section' }] })
      };

      mockPrisma.document.findFirst.mockResolvedValue(currentDocument);
      mockPrisma.document.update.mockResolvedValue(updatedDocument);

      const result = await collaborativeService.updateDocumentCollaboratively(
        testDocumentId,
        { title: 'Updated Document', content: updatedDocument.content },
        testUserId,
        testOrgId
      );

      expect(result).toBeDefined();
      expect(mockPrisma.document.update).toHaveBeenCalled();

      // Check that change was tracked
      const session = collaborativeService.getCollaborativeSession(testDocumentId, testOrgId);
      expect(session!.changes).toHaveLength(1);
      expect(session!.changes[0].changeType).toBe('SECTION_UPDATE');
    });
  });

  describe('createApprovalWorkflow', () => {
    it('should create approval workflow successfully', async () => {
      const mockDocument = {
        id: testDocumentId,
        title: 'Test Document',
        content: JSON.stringify({ sections: [] }),
        author: { id: testUserId, name: 'Test User', email: 'test@example.com' }
      };

      const mockUsers = [
        { id: 'approver_1', name: 'Approver 1', email: 'approver1@example.com' },
        { id: 'approver_2', name: 'Approver 2', email: 'approver2@example.com' }
      ];

      mockPrisma.document.findFirst.mockResolvedValue(mockDocument);
      mockPrisma.user.findMany.mockResolvedValue(mockUsers);
      mockPrisma.document.update.mockResolvedValue({ ...mockDocument, status: 'REVIEW' });

      const approvers = ['approver_1', 'approver_2'];
      const workflow = await collaborativeService.createApprovalWorkflow(
        testDocumentId,
        approvers,
        2,
        undefined,
        testOrgId,
        testUserId
      );

      expect(workflow).toBeDefined();
      expect(workflow.documentId).toBe(testDocumentId);
      expect(workflow.approvers).toEqual(approvers);
      expect(workflow.requiredApprovals).toBe(2);
      expect(workflow.status).toBe('PENDING');
      expect(workflow.currentApprovals).toEqual([]);

      // Verify document status was updated to REVIEW
      expect(mockPrisma.document.update).toHaveBeenCalledWith({
        where: { id: testDocumentId },
        data: { status: 'REVIEW' },
        include: expect.any(Object)
      });
    });

    it('should throw error for non-existent approvers', async () => {
      const mockDocument = {
        id: testDocumentId,
        title: 'Test Document',
        content: JSON.stringify({ sections: [] }),
        author: { id: testUserId, name: 'Test User', email: 'test@example.com' }
      };

      mockPrisma.document.findFirst.mockResolvedValue(mockDocument);
      mockPrisma.user.findMany.mockResolvedValue([]); // No users found

      await expect(
        collaborativeService.createApprovalWorkflow(
          testDocumentId,
          ['non_existent'],
          1,
          undefined,
          testOrgId,
          testUserId
        )
      ).rejects.toThrow('Some approvers not found in organization');
    });
  });

  describe('submitApproval', () => {
    beforeEach(async () => {
      const mockDocument = {
        id: testDocumentId,
        title: 'Test Document',
        content: JSON.stringify({ sections: [] }),
        author: { id: testUserId, name: 'Test User', email: 'test@example.com' }
      };

      const mockUsers = [
        { id: 'approver_1', name: 'Approver 1', email: 'approver1@example.com' },
        { id: 'approver_2', name: 'Approver 2', email: 'approver2@example.com' }
      ];

      mockPrisma.document.findFirst.mockResolvedValue(mockDocument);
      mockPrisma.user.findMany.mockResolvedValue(mockUsers);
      mockPrisma.document.update.mockResolvedValue({ ...mockDocument, status: 'REVIEW' });

      // Create approval workflow
      await collaborativeService.createApprovalWorkflow(
        testDocumentId,
        ['approver_1', 'approver_2'],
        2,
        undefined,
        testOrgId,
        testUserId
      );
    });

    it('should submit approval successfully', async () => {
      const workflow = await collaborativeService.submitApproval(
        testDocumentId,
        'approver_1',
        true,
        'Looks good!',
        testOrgId
      );

      expect(workflow.currentApprovals).toContain('approver_1');
      expect(workflow.status).toBe('PENDING'); // Still pending, need 2 approvals
    });

    it('should approve document when enough approvals received', async () => {
      mockPrisma.document.update.mockResolvedValue({
        id: testDocumentId,
        status: 'APPROVED'
      });

      // First approval
      await collaborativeService.submitApproval(
        testDocumentId,
        'approver_1',
        true,
        'Approved',
        testOrgId
      );

      // Second approval - should trigger document approval
      const workflow = await collaborativeService.submitApproval(
        testDocumentId,
        'approver_2',
        true,
        'Approved',
        testOrgId
      );

      expect(workflow.status).toBe('APPROVED');
      expect(workflow.currentApprovals).toHaveLength(2);

      // Verify document status was updated to APPROVED
      expect(mockPrisma.document.update).toHaveBeenCalledWith({
        where: { id: testDocumentId },
        data: { status: 'APPROVED' },
        include: expect.any(Object)
      });
    });

    it('should reject document on negative approval', async () => {
      mockPrisma.document.update.mockResolvedValue({
        id: testDocumentId,
        status: 'DRAFT'
      });

      const workflow = await collaborativeService.submitApproval(
        testDocumentId,
        'approver_1',
        false,
        'Needs more work',
        testOrgId
      );

      expect(workflow.status).toBe('REJECTED');

      // Verify document status was updated to DRAFT
      expect(mockPrisma.document.update).toHaveBeenCalledWith({
        where: { id: testDocumentId },
        data: { status: 'DRAFT' },
        include: expect.any(Object)
      });
    });

    it('should throw error for unauthorized approver', async () => {
      await expect(
        collaborativeService.submitApproval(
          testDocumentId,
          'unauthorized_user',
          true,
          'Approved',
          testOrgId
        )
      ).rejects.toThrow('User not authorized to approve this document');
    });

    it('should throw error for duplicate approval', async () => {
      // Submit first approval
      await collaborativeService.submitApproval(
        testDocumentId,
        'approver_1',
        true,
        'Approved',
        testOrgId
      );

      // Try to submit again
      await expect(
        collaborativeService.submitApproval(
          testDocumentId,
          'approver_1',
          true,
          'Approved again',
          testOrgId
        )
      ).rejects.toThrow('User has already submitted approval');
    });
  });

  describe('linkTaskToDocumentCollaboratively', () => {
    beforeEach(async () => {
      const mockDocument = {
        id: testDocumentId,
        title: 'Test Document',
        content: JSON.stringify({ sections: [] }),
        author: { id: testUserId, name: 'Test User', email: 'test@example.com' }
      };

      mockPrisma.document.findFirst.mockResolvedValue(mockDocument);

      // Start collaborative session
      await collaborativeService.startCollaborativeSession(
        testDocumentId,
        testUserId,
        testOrgId
      );
    });

    it('should link task to document with collaboration tracking', async () => {
      const mockTask = {
        id: testTaskId,
        title: 'Test Task',
        status: 'TODO',
        list: { id: 'list_123', name: 'To Do' }
      };

      // Mock TaskService methods
      mockPrisma.task.findFirst.mockResolvedValue(mockTask);
      mockPrisma.document.findMany.mockResolvedValue([{ id: testDocumentId }]);
      mockPrisma.task.update.mockResolvedValue(mockTask);

      await collaborativeService.linkTaskToDocumentCollaboratively(
        testTaskId,
        testDocumentId,
        testUserId,
        testOrgId
      );

      // Check that change was tracked in session
      const session = collaborativeService.getCollaborativeSession(testDocumentId, testOrgId);
      expect(session!.changes).toHaveLength(1);
      expect(session!.changes[0].changeType).toBe('TASK_LINKED');
      expect(session!.changes[0].newValue).toEqual({ taskId: testTaskId });
    });
  });

  describe('updateTaskWithDocumentSync', () => {
    it('should update task and notify document collaborators', async () => {
      const mockTask = {
        id: testTaskId,
        title: 'Test Task',
        status: 'TODO',
        documents: [{ id: testDocumentId }]
      };

      const mockUpdatedTask = {
        ...mockTask,
        status: 'DONE'
      };

      const mockDocument = {
        id: testDocumentId,
        title: 'Test Document',
        content: JSON.stringify({ sections: [] }),
        author: { id: testUserId, name: 'Test User', email: 'test@example.com' }
      };

      // Mock task update
      mockPrisma.task.findFirst.mockResolvedValue(mockTask);
      mockPrisma.task.update.mockResolvedValue(mockUpdatedTask);
      mockPrisma.document.findFirst.mockResolvedValue(mockDocument);

      // Start collaborative session
      await collaborativeService.startCollaborativeSession(
        testDocumentId,
        testUserId,
        testOrgId
      );

      const result = await collaborativeService.updateTaskWithDocumentSync(
        testTaskId,
        { status: 'DONE' },
        testUserId,
        testOrgId
      );

      expect(result).toBeDefined();
      expect(mockPrisma.task.update).toHaveBeenCalled();
    });
  });

  describe('createProjectPlanFromDocument', () => {
    it('should create project plan with tasks and milestones', async () => {
      const mockDocument = {
        id: testDocumentId,
        title: 'Test Document',
        content: {
          sections: [
            {
              id: 'section_1',
              title: 'Phase 1: Planning',
              content: '- Define requirements\n- Create wireframes',
              order: 1
            },
            {
              id: 'section_2',
              title: 'Milestone: MVP Release',
              content: 'Complete basic functionality',
              order: 2
            }
          ]
        },
        author: { id: testUserId, name: 'Test User', email: 'test@example.com' }
      };

      const mockProject = {
        id: testProjectId,
        name: 'Test Project',
        boards: [{
          id: 'board_123',
          lists: [{ id: 'list_123', name: 'To Do' }]
        }]
      };

      mockPrisma.document.findFirst.mockResolvedValue(mockDocument);
      mockPrisma.project.findFirst.mockResolvedValue(mockProject);
      mockPrisma.task.create.mockResolvedValue({
        id: 'task_123',
        title: 'Test Task'
      });

      const result = await collaborativeService.createProjectPlanFromDocument(
        testDocumentId,
        testProjectId,
        {
          generateTasks: true,
          assignDefaultOwners: false,
          setDueDates: false,
          createMilestones: true
        },
        testUserId,
        testOrgId
      );

      expect(result.success).toBe(true);
      expect(result.milestonesCreated).toBeGreaterThan(0);
      expect(mockPrisma.task.create).toHaveBeenCalled();
    });

    it('should throw error for non-existent project', async () => {
      const mockDocument = {
        id: testDocumentId,
        title: 'Test Document',
        content: { sections: [] },
        author: { id: testUserId, name: 'Test User', email: 'test@example.com' }
      };

      mockPrisma.document.findFirst.mockResolvedValue(mockDocument);
      mockPrisma.project.findFirst.mockResolvedValue(null);

      await expect(
        collaborativeService.createProjectPlanFromDocument(
          testDocumentId,
          'non_existent',
          {
            generateTasks: true,
            assignDefaultOwners: false,
            setDueDates: false,
            createMilestones: true
          },
          testUserId,
          testOrgId
        )
      ).rejects.toThrow('Project or board not found');
    });
  });

  describe('session management', () => {
    it('should get collaborative session', async () => {
      const mockDocument = {
        id: testDocumentId,
        title: 'Test Document',
        content: JSON.stringify({ sections: [] }),
        author: { id: testUserId, name: 'Test User', email: 'test@example.com' }
      };

      mockPrisma.document.findFirst.mockResolvedValue(mockDocument);

      await collaborativeService.startCollaborativeSession(
        testDocumentId,
        testUserId,
        testOrgId
      );

      const session = collaborativeService.getCollaborativeSession(testDocumentId, testOrgId);
      expect(session).toBeDefined();
      expect(session!.documentId).toBe(testDocumentId);
    });

    it('should return null for non-existent session', () => {
      const session = collaborativeService.getCollaborativeSession('non_existent', testOrgId);
      expect(session).toBeNull();
    });

    it('should get approval workflow', async () => {
      const mockDocument = {
        id: testDocumentId,
        title: 'Test Document',
        content: JSON.stringify({ sections: [] }),
        author: { id: testUserId, name: 'Test User', email: 'test@example.com' }
      };

      const mockUsers = [
        { id: 'approver_1', name: 'Approver 1', email: 'approver1@example.com' }
      ];

      mockPrisma.document.findFirst.mockResolvedValue(mockDocument);
      mockPrisma.user.findMany.mockResolvedValue(mockUsers);
      mockPrisma.document.update.mockResolvedValue({ ...mockDocument, status: 'REVIEW' });

      await collaborativeService.createApprovalWorkflow(
        testDocumentId,
        ['approver_1'],
        1,
        undefined,
        testOrgId,
        testUserId
      );

      const workflow = collaborativeService.getApprovalWorkflow(testDocumentId);
      expect(workflow).toBeDefined();
      expect(workflow!.documentId).toBe(testDocumentId);
    });

    it('should return null for non-existent workflow', () => {
      const workflow = collaborativeService.getApprovalWorkflow('non_existent');
      expect(workflow).toBeNull();
    });

    it('should get document change history', async () => {
      const mockDocument = {
        id: testDocumentId,
        title: 'Test Document',
        content: JSON.stringify({ sections: [] }),
        author: { id: testUserId, name: 'Test User', email: 'test@example.com' }
      };

      mockPrisma.document.findFirst.mockResolvedValue(mockDocument);

      await collaborativeService.startCollaborativeSession(
        testDocumentId,
        testUserId,
        testOrgId
      );

      const changes = collaborativeService.getDocumentChangeHistory(testDocumentId, testOrgId);
      expect(changes).toEqual([]);
    });

    it('should cleanup inactive sessions', async () => {
      const mockDocument = {
        id: testDocumentId,
        title: 'Test Document',
        content: JSON.stringify({ sections: [] }),
        author: { id: testUserId, name: 'Test User', email: 'test@example.com' }
      };

      mockPrisma.document.findFirst.mockResolvedValue(mockDocument);

      await collaborativeService.startCollaborativeSession(
        testDocumentId,
        testUserId,
        testOrgId
      );

      // Verify session exists
      let session = collaborativeService.getCollaborativeSession(testDocumentId, testOrgId);
      expect(session).toBeDefined();

      // Cleanup with 0 minutes (should remove all sessions)
      collaborativeService.cleanupInactiveSessions(0);

      // Session should be removed
      session = collaborativeService.getCollaborativeSession(testDocumentId, testOrgId);
      expect(session).toBeNull();
    });
  });
});
