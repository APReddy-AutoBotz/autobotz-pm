import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { PrismaClient } from '@prisma/client';
import { TaskService } from '../service';

// Mock Prisma
vi.mock('@autobotz-pm/db');
const mockPrisma = {
  task: {
    create: vi.fn(),
    findMany: vi.fn(),
    findFirst: vi.fn(),
    update: vi.fn(),
    delete: vi.fn(),
  },
  list: {
    findFirst: vi.fn(),
  },
  document: {
    findFirst: vi.fn(),
    findUnique: vi.fn(),
    update: vi.fn(),
  },
  organization: {
    create: vi.fn(),
  },
  user: {
    create: vi.fn(),
  },
  project: {
    create: vi.fn(),
  },
  board: {
    create: vi.fn(),
  },
  auditLog: {
    create: vi.fn(),
  },
};

vi.mocked(PrismaClient).mockImplementation(() => mockPrisma as any);

const taskService = new TaskService();

describe('Task-Document Integration', () => {
  const testOrgId = 'org_123';
  const testUserId = 'user_123';
  const testListId = 'list_123';
  const testDocumentId = 'doc_123';
  const testTaskId = 'task_123';

  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('linkTaskToDocuments', () => {
    it('should successfully link task to documents', async () => {
      // Mock task exists
      mockPrisma.task.findFirst.mockResolvedValue({
        id: testTaskId,
        title: 'Test Task'
      });

      // Mock documents exist
      mockPrisma.document.findMany.mockResolvedValue([
        { id: testDocumentId, title: 'Test Document' }
      ]);

      // Mock task update
      mockPrisma.task.update.mockResolvedValue({
        id: testTaskId,
        title: 'Test Task'
      });

      const result = await taskService.linkTaskToDocuments(
        testTaskId,
        [testDocumentId],
        testOrgId
      );

      expect(result.success).toBe(true);
      expect(result.linkedDocuments).toBe(1);
      expect(result.message).toContain('1 documents');

      // Verify the correct Prisma calls were made
      expect(mockPrisma.task.findFirst).toHaveBeenCalledWith({
        where: { 
          id: testTaskId,
          list: { board: { project: { orgId: testOrgId } } }
        }
      });

      expect(mockPrisma.document.findMany).toHaveBeenCalledWith({
        where: {
          id: { in: [testDocumentId] },
          orgId: testOrgId
        }
      });

      expect(mockPrisma.task.update).toHaveBeenCalledWith({
        where: { id: testTaskId },
        data: {
          documents: {
            connect: [{ id: testDocumentId }]
          }
        }
      });
    });

    it('should throw error for non-existent task', async () => {
      mockPrisma.task.findFirst.mockResolvedValue(null);

      await expect(
        taskService.linkTaskToDocuments('non-existent', [testDocumentId], testOrgId)
      ).rejects.toThrow('Task not found');
    });

    it('should throw error for non-existent documents', async () => {
      mockPrisma.task.findFirst.mockResolvedValue({
        id: testTaskId,
        title: 'Test Task'
      });
      mockPrisma.document.findMany.mockResolvedValue([]); // No documents found

      await expect(
        taskService.linkTaskToDocuments(testTaskId, ['non-existent'], testOrgId)
      ).rejects.toThrow('Some documents not found or access denied');
    });
  });

  describe('unlinkTaskFromDocuments', () => {
    it('should successfully unlink task from documents', async () => {
      // Mock task exists
      mockPrisma.task.findFirst.mockResolvedValue({
        id: testTaskId,
        title: 'Test Task'
      });

      // Mock task update
      mockPrisma.task.update.mockResolvedValue({
        id: testTaskId,
        title: 'Test Task'
      });

      const result = await taskService.unlinkTaskFromDocuments(
        testTaskId,
        [testDocumentId],
        testOrgId
      );

      expect(result.success).toBe(true);
      expect(result.unlinkedDocuments).toBe(1);

      // Verify the correct Prisma calls were made
      expect(mockPrisma.task.update).toHaveBeenCalledWith({
        where: { id: testTaskId },
        data: {
          documents: {
            disconnect: [{ id: testDocumentId }]
          }
        }
      });
    });
  });

  describe('getTaskDocuments', () => {
    it('should return linked documents with details', async () => {
      const mockTask = {
        id: testTaskId,
        title: 'Test Task',
        documents: [
          {
            id: testDocumentId,
            title: 'Test Document',
            type: 'BRD',
            author: {
              id: testUserId,
              name: 'Test User',
              email: 'test@example.com'
            },
            project: {
              id: 'project_123',
              name: 'Test Project'
            },
            _count: {
              versions: 1,
              tasks: 1
            }
          }
        ]
      };

      mockPrisma.task.findFirst.mockResolvedValue(mockTask);

      const documents = await taskService.getTaskDocuments(testTaskId, testOrgId);

      expect(documents).toHaveLength(1);
      expect(documents[0]).toHaveProperty('id');
      expect(documents[0]).toHaveProperty('title');
      expect(documents[0]).toHaveProperty('type');
      expect(documents[0]).toHaveProperty('author');
      expect(documents[0].id).toBe(testDocumentId);
    });

    it('should throw error for non-existent task', async () => {
      mockPrisma.task.findFirst.mockResolvedValue(null);

      await expect(
        taskService.getTaskDocuments('non-existent', testOrgId)
      ).rejects.toThrow('Task not found');
    });
  });

  describe('basic integration', () => {
    it('should have the required methods available', () => {
      expect(typeof taskService.linkTaskToDocuments).toBe('function');
      expect(typeof taskService.unlinkTaskFromDocuments).toBe('function');
      expect(typeof taskService.getTaskDocuments).toBe('function');
    });
  });
});
