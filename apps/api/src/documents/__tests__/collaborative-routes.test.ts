import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import request from 'supertest';
import express from 'express';
import { PrismaClient } from '@prisma/client';
import collaborativeRoutes from '../collaborative-routes';
import { requireAuth, requireOrgAccess } from '../../auth/middleware';

// Mock dependencies
vi.mock('@autobotz-pm/db');
vi.mock('../../auth/middleware');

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

// Mock auth middleware
vi.mocked(requireAuth).mockImplementation((req, res, next) => {
  req.user = {
    id: 'user_123',
    orgId: 'org_123',
    email: 'test@example.com',
    name: 'Test User'
  };
  next();
});

vi.mocked(requireOrgAccess).mockImplementation((req, res, next) => {
  next();
});

const app = express();
app.use(express.json());
app.use('/api/documents', collaborativeRoutes);

describe('Collaborative Routes', () => {
  const testDocumentId = 'doc_123';
  const testTaskId = 'task_123';
  const testProjectId = 'project_123';

  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('POST /:documentId/collaborate/start', () => {
    it('should start collaborative session successfully', async () => {
      const mockDocument = {
        id: testDocumentId,
        title: 'Test Document',
        content: JSON.stringify({ sections: [] }),
        author: { id: 'user_123', name: 'Test User', email: 'test@example.com' }
      };

      mockPrisma.document.findFirst.mockResolvedValue(mockDocument);

      const response = await request(app)
        .post(`/api/documents/${testDocumentId}/collaborate/start`)
        .send({ documentId: testDocumentId });

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data).toBeDefined();
      expect(response.body.data.documentId).toBe(testDocumentId);
      expect(response.body.data.activeUsers).toContain('user_123');
    });

    it('should return 500 for non-existent document', async () => {
      mockPrisma.document.findFirst.mockResolvedValue(null);

      const response = await request(app)
        .post(`/api/documents/${testDocumentId}/collaborate/start`)
        .send({ documentId: testDocumentId });

      expect(response.status).toBe(500);
      expect(response.body.error.code).toBe('COLLABORATION_ERROR');
    });
  });

  describe('POST /:documentId/collaborate/end', () => {
    it('should end collaborative session successfully', async () => {
      const response = await request(app)
        .post(`/api/documents/${testDocumentId}/collaborate/end`)
        .send();

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.message).toBe('Collaborative session ended');
    });
  });

  describe('PUT /:documentId/collaborate/update', () => {
    it('should update document collaboratively', async () => {
      const mockDocument = {
        id: testDocumentId,
        title: 'Test Document',
        content: JSON.stringify({ sections: [] }),
        author: { id: 'user_123', name: 'Test User', email: 'test@example.com' }
      };

      const updatedDocument = {
        ...mockDocument,
        title: 'Updated Document'
      };

      mockPrisma.document.findFirst.mockResolvedValue(mockDocument);
      mockPrisma.document.update.mockResolvedValue(updatedDocument);

      const response = await request(app)
        .put(`/api/documents/${testDocumentId}/collaborate/update`)
        .send({
          title: 'Updated Document',
          content: JSON.stringify({ sections: [{ id: '1', title: 'New Section' }] })
        });

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data).toBeDefined();
    });

    it('should validate request body', async () => {
      const response = await request(app)
        .put(`/api/documents/${testDocumentId}/collaborate/update`)
        .send({
          status: 'INVALID_STATUS' // Invalid enum value
        });

      expect(response.status).toBe(400);
    });
  });

  describe('POST /:documentId/approval/create', () => {
    it('should create approval workflow successfully', async () => {
      const mockDocument = {
        id: testDocumentId,
        title: 'Test Document',
        content: JSON.stringify({ sections: [] }),
        author: { id: 'user_123', name: 'Test User', email: 'test@example.com' }
      };

      const mockUsers = [
        { id: 'approver_1', name: 'Approver 1', email: 'approver1@example.com' },
        { id: 'approver_2', name: 'Approver 2', email: 'approver2@example.com' }
      ];

      mockPrisma.document.findFirst.mockResolvedValue(mockDocument);
      mockPrisma.user.findMany.mockResolvedValue(mockUsers);
      mockPrisma.document.update.mockResolvedValue({ ...mockDocument, status: 'REVIEW' });

      const response = await request(app)
        .post(`/api/documents/${testDocumentId}/approval/create`)
        .send({
          approvers: ['approver_1', 'approver_2'],
          requiredApprovals: 2,
          deadline: '2024-12-31T23:59:59.000Z'
        });

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.documentId).toBe(testDocumentId);
      expect(response.body.data.approvers).toEqual(['approver_1', 'approver_2']);
      expect(response.body.data.requiredApprovals).toBe(2);
      expect(response.body.data.status).toBe('PENDING');
    });

    it('should validate required fields', async () => {
      const response = await request(app)
        .post(`/api/documents/${testDocumentId}/approval/create`)
        .send({
          approvers: [], // Empty array should fail validation
          requiredApprovals: 2
        });

      expect(response.status).toBe(400);
    });

    it('should validate minimum required approvals', async () => {
      const response = await request(app)
        .post(`/api/documents/${testDocumentId}/approval/create`)
        .send({
          approvers: ['approver_1'],
          requiredApprovals: 0 // Should be at least 1
        });

      expect(response.status).toBe(400);
    });
  });

  describe('POST /:documentId/approval/submit', () => {
    it('should submit approval successfully', async () => {
      const mockDocument = {
        id: testDocumentId,
        title: 'Test Document',
        content: JSON.stringify({ sections: [] }),
        author: { id: 'user_123', name: 'Test User', email: 'test@example.com' }
      };

      const mockUsers = [
        { id: 'user_123', name: 'Test User', email: 'test@example.com' }
      ];

      mockPrisma.document.findFirst.mockResolvedValue(mockDocument);
      mockPrisma.user.findMany.mockResolvedValue(mockUsers);
      mockPrisma.document.update.mockResolvedValue({ ...mockDocument, status: 'REVIEW' });

      // First create approval workflow
      await request(app)
        .post(`/api/documents/${testDocumentId}/approval/create`)
        .send({
          approvers: ['user_123'],
          requiredApprovals: 1
        });

      // Then submit approval
      const response = await request(app)
        .post(`/api/documents/${testDocumentId}/approval/submit`)
        .send({
          approved: true,
          comments: 'Looks good!'
        });

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.currentApprovals).toContain('user_123');
    });

    it('should validate required fields', async () => {
      const response = await request(app)
        .post(`/api/documents/${testDocumentId}/approval/submit`)
        .send({
          comments: 'Missing approved field'
        });

      expect(response.status).toBe(400);
    });
  });

  describe('POST /:documentId/tasks/link', () => {
    it('should link task to document successfully', async () => {
      const mockTask = {
        id: testTaskId,
        title: 'Test Task',
        status: 'TODO',
        list: { id: 'list_123', name: 'To Do' }
      };

      const mockDocument = {
        id: testDocumentId,
        title: 'Test Document',
        content: JSON.stringify({ sections: [] }),
        author: { id: 'user_123', name: 'Test User', email: 'test@example.com' }
      };

      mockPrisma.task.findFirst.mockResolvedValue(mockTask);
      mockPrisma.document.findMany.mockResolvedValue([{ id: testDocumentId }]);
      mockPrisma.task.update.mockResolvedValue(mockTask);
      mockPrisma.document.findFirst.mockResolvedValue(mockDocument);

      const response = await request(app)
        .post(`/api/documents/${testDocumentId}/tasks/link`)
        .send({
          taskId: testTaskId
        });

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.message).toBe('Task linked to document successfully');
    });

    it('should validate required fields', async () => {
      const response = await request(app)
        .post(`/api/documents/${testDocumentId}/tasks/link`)
        .send({});

      expect(response.status).toBe(400);
    });
  });

  describe('PUT /tasks/:taskId/update-with-sync', () => {
    it('should update task with document sync', async () => {
      const mockTask = {
        id: testTaskId,
        title: 'Test Task',
        status: 'TODO',
        documents: []
      };

      const updatedTask = {
        ...mockTask,
        status: 'DONE'
      };

      mockPrisma.task.findFirst.mockResolvedValue(mockTask);
      mockPrisma.task.update.mockResolvedValue(updatedTask);

      const response = await request(app)
        .put(`/api/documents/tasks/${testTaskId}/update-with-sync`)
        .send({
          status: 'DONE',
          title: 'Updated Task'
        });

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data).toBeDefined();
    });

    it('should validate enum values', async () => {
      const response = await request(app)
        .put(`/api/documents/tasks/${testTaskId}/update-with-sync`)
        .send({
          status: 'INVALID_STATUS'
        });

      expect(response.status).toBe(400);
    });
  });

  describe('POST /:documentId/project-plan', () => {
    it('should create project plan successfully', async () => {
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
            }
          ]
        },
        author: { id: 'user_123', name: 'Test User', email: 'test@example.com' }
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

      const response = await request(app)
        .post(`/api/documents/${testDocumentId}/project-plan`)
        .send({
          projectId: testProjectId,
          generateTasks: true,
          assignDefaultOwners: false,
          setDueDates: false,
          createMilestones: true
        });

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.success).toBe(true);
    });

    it('should validate required fields', async () => {
      const response = await request(app)
        .post(`/api/documents/${testDocumentId}/project-plan`)
        .send({
          generateTasks: true
          // Missing projectId
        });

      expect(response.status).toBe(400);
    });
  });

  describe('GET /:documentId/collaborate/session', () => {
    it('should return collaborative session if exists', async () => {
      const mockDocument = {
        id: testDocumentId,
        title: 'Test Document',
        content: JSON.stringify({ sections: [] }),
        author: { id: 'user_123', name: 'Test User', email: 'test@example.com' }
      };

      mockPrisma.document.findFirst.mockResolvedValue(mockDocument);

      // Start session first
      await request(app)
        .post(`/api/documents/${testDocumentId}/collaborate/start`)
        .send({ documentId: testDocumentId });

      const response = await request(app)
        .get(`/api/documents/${testDocumentId}/collaborate/session`);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.documentId).toBe(testDocumentId);
    });

    it('should return 404 if no session exists', async () => {
      const response = await request(app)
        .get(`/api/documents/non_existent/collaborate/session`);

      expect(response.status).toBe(404);
      expect(response.body.error.code).toBe('SESSION_NOT_FOUND');
    });
  });

  describe('GET /:documentId/approval/status', () => {
    it('should return approval workflow if exists', async () => {
      const mockDocument = {
        id: testDocumentId,
        title: 'Test Document',
        content: JSON.stringify({ sections: [] }),
        author: { id: 'user_123', name: 'Test User', email: 'test@example.com' }
      };

      const mockUsers = [
        { id: 'user_123', name: 'Test User', email: 'test@example.com' }
      ];

      mockPrisma.document.findFirst.mockResolvedValue(mockDocument);
      mockPrisma.user.findMany.mockResolvedValue(mockUsers);
      mockPrisma.document.update.mockResolvedValue({ ...mockDocument, status: 'REVIEW' });

      // Create workflow first
      await request(app)
        .post(`/api/documents/${testDocumentId}/approval/create`)
        .send({
          approvers: ['user_123'],
          requiredApprovals: 1
        });

      const response = await request(app)
        .get(`/api/documents/${testDocumentId}/approval/status`);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.documentId).toBe(testDocumentId);
    });

    it('should return 404 if no workflow exists', async () => {
      const response = await request(app)
        .get(`/api/documents/non_existent/approval/status`);

      expect(response.status).toBe(404);
      expect(response.body.error.code).toBe('WORKFLOW_NOT_FOUND');
    });
  });

  describe('GET /:documentId/changes', () => {
    it('should return document change history', async () => {
      const response = await request(app)
        .get(`/api/documents/${testDocumentId}/changes`);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data).toEqual([]);
    });
  });

  describe('error handling', () => {
    it('should handle internal server errors gracefully', async () => {
      mockPrisma.document.findFirst.mockRejectedValue(new Error('Database error'));

      const response = await request(app)
        .post(`/api/documents/${testDocumentId}/collaborate/start`)
        .send({ documentId: testDocumentId });

      expect(response.status).toBe(500);
      expect(response.body.error).toBeDefined();
      expect(response.body.error.code).toBe('COLLABORATION_ERROR');
    });

    it('should validate path parameters', async () => {
      const response = await request(app)
        .post('/api/documents//collaborate/start') // Empty documentId
        .send({ documentId: testDocumentId });

      expect(response.status).toBe(404); // Route not found
    });
  });
});
