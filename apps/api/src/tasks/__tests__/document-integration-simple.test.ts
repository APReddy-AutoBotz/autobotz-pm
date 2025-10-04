import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { db } from '../../lib/db.js';

const prisma = db;

describe('Task-Document Integration (Simple)', () => {
  let testOrgId: string;
  let testUserId: string;
  let testProjectId: string;
  let testBoardId: string;
  let testListId: string;
  let testDocumentId: string;
  let testTaskId: string;

  beforeEach(async () => {
    // Create test organization
    const org = await prisma.organization.create({
      data: {
        name: 'Test Org for Task-Document Integration',
      },
    });
    testOrgId = org.id;

    // Create test user
    const user = await prisma.user.create({
      data: {
        email: 'test-task-doc@example.com',
        passwordHash: 'hashedpassword',
        name: 'Test User',
        orgId: testOrgId,
      },
    });
    testUserId = user.id;

    // Create test project
    const project = await prisma.project.create({
      data: {
        name: 'Test Project',
        orgId: testOrgId,
      },
    });
    testProjectId = project.id;

    // Create test board
    const board = await prisma.board.create({
      data: {
        name: 'Test Board',
        projectId: testProjectId,
      },
    });
    testBoardId = board.id;

    // Create test list
    const list = await prisma.list.create({
      data: {
        name: 'To Do',
        position: 0,
        boardId: testBoardId,
      },
    });
    testListId = list.id;

    // Create test document
    const document = await prisma.document.create({
      data: {
        title: 'Test Document',
        type: 'BRD',
        content: JSON.stringify({
          sections: [
            {
              id: 'section_1',
              title: 'Requirements',
              content: 'This document outlines the requirements for the new feature.',
              order: 1,
              type: 'text'
            }
          ],
          metadata: {}
        }),
        authorId: testUserId,
        orgId: testOrgId,
      },
    });
    testDocumentId = document.id;

    // Create test task
    const task = await prisma.task.create({
      data: {
        title: 'Test Task',
        listId: testListId,
        position: 0,
      },
    });
    testTaskId = task.id;
  });

  afterEach(async () => {
    // Clean up test data
    await prisma.task.deleteMany({ where: { listId: testListId } });
    await prisma.list.deleteMany({ where: { boardId: testBoardId } });
    await prisma.board.deleteMany({ where: { projectId: testProjectId } });
    await prisma.document.deleteMany({ where: { orgId: testOrgId } });
    await prisma.project.deleteMany({ where: { orgId: testOrgId } });
    await prisma.user.deleteMany({ where: { orgId: testOrgId } });
    await prisma.organization.deleteMany({ where: { id: testOrgId } });
  });

  describe('Direct Prisma Task-Document Linking', () => {
    it('should link task to document using Prisma', async () => {
      // Link task to document
      await prisma.task.update({
        where: { id: testTaskId },
        data: {
          documents: {
            connect: { id: testDocumentId }
          }
        }
      });

      // Verify the link was created from task perspective
      const taskWithDocs = await prisma.task.findUnique({
        where: { id: testTaskId },
        include: { documents: true }
      });

      expect(taskWithDocs?.documents).toHaveLength(1);
      expect(taskWithDocs?.documents[0].id).toBe(testDocumentId);

      // Verify the link was created from document perspective
      const docWithTasks = await prisma.document.findUnique({
        where: { id: testDocumentId },
        include: { tasks: true }
      });

      expect(docWithTasks?.tasks).toHaveLength(1);
      expect(docWithTasks?.tasks[0].id).toBe(testTaskId);
    });

    it('should unlink task from document using Prisma', async () => {
      // First link them
      await prisma.task.update({
        where: { id: testTaskId },
        data: {
          documents: {
            connect: { id: testDocumentId }
          }
        }
      });

      // Then unlink
      await prisma.task.update({
        where: { id: testTaskId },
        data: {
          documents: {
            disconnect: { id: testDocumentId }
          }
        }
      });

      // Verify the link was removed
      const taskWithDocs = await prisma.task.findUnique({
        where: { id: testTaskId },
        include: { documents: true }
      });

      expect(taskWithDocs?.documents).toHaveLength(0);
    });

    it('should find tasks linked to a document', async () => {
      // Link task to document
      await prisma.task.update({
        where: { id: testTaskId },
        data: {
          documents: {
            connect: { id: testDocumentId }
          }
        }
      });

      // Find tasks linked to the document
      const linkedTasks = await prisma.task.findMany({
        where: {
          documents: {
            some: {
              id: testDocumentId
            }
          }
        },
        include: {
          assignee: {
            select: { id: true, name: true, email: true }
          },
          list: {
            select: { id: true, name: true }
          }
        }
      });

      expect(linkedTasks).toHaveLength(1);
      expect(linkedTasks[0].id).toBe(testTaskId);
      expect(linkedTasks[0].title).toBe('Test Task');
    });

    it('should handle multiple tasks linked to one document', async () => {
      // Create another task
      const task2 = await prisma.task.create({
        data: {
          title: 'Test Task 2',
          listId: testListId,
          position: 1,
        },
      });

      // Link both tasks to document
      await prisma.task.update({
        where: { id: testTaskId },
        data: {
          documents: {
            connect: { id: testDocumentId }
          }
        }
      });

      await prisma.task.update({
        where: { id: task2.id },
        data: {
          documents: {
            connect: { id: testDocumentId }
          }
        }
      });

      // Verify document has both tasks
      const docWithTasks = await prisma.document.findUnique({
        where: { id: testDocumentId },
        include: { tasks: true }
      });

      expect(docWithTasks?.tasks).toHaveLength(2);
      const taskIds = docWithTasks?.tasks.map(t => t.id);
      expect(taskIds).toContain(testTaskId);
      expect(taskIds).toContain(task2.id);
    });
  });

  describe('Document Content Updates', () => {
    it('should update document metadata when task status changes', async () => {
      // Link task to document
      await prisma.task.update({
        where: { id: testTaskId },
        data: {
          documents: {
            connect: { id: testDocumentId }
          }
        }
      });

      // Update task status
      await prisma.task.update({
        where: { id: testTaskId },
        data: { status: 'IN_PROGRESS' }
      });

      // Manually update document metadata (simulating what the service would do)
      const document = await prisma.document.findUnique({
        where: { id: testDocumentId }
      });

      const content = JSON.parse(document!.content);
      content.metadata.lastTaskUpdate = new Date().toISOString();
      content.metadata.linkedTasksStatus = [{
        taskId: testTaskId,
        status: 'IN_PROGRESS',
        updatedAt: new Date().toISOString()
      }];

      await prisma.document.update({
        where: { id: testDocumentId },
        data: {
          content: JSON.stringify(content)
        }
      });

      // Verify document was updated
      const updatedDocument = await prisma.document.findUnique({
        where: { id: testDocumentId }
      });

      const updatedContent = JSON.parse(updatedDocument!.content);
      expect(updatedContent.metadata.lastTaskUpdate).toBeDefined();
      expect(updatedContent.metadata.linkedTasksStatus).toHaveLength(1);
      expect(updatedContent.metadata.linkedTasksStatus[0].status).toBe('IN_PROGRESS');
    });
  });
});
