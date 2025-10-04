import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { PrismaClient } from '@prisma/client';
import { DocumentService } from '../service';

const prisma = new PrismaClient();
const documentService = new DocumentService(prisma);

describe('Document-Task Integration', () => {
  let testOrgId: string;
  let testUserId: string;
  let testProjectId: string;
  let testBoardId: string;
  let testListId: string;
  let testDocumentId: string;
  let testTaskIds: string[];

  beforeEach(async () => {
    // Create test organization
    const org = await prisma.organization.create({
      data: {
        name: 'Test Org for Document-Task Integration',
      },
    });
    testOrgId = org.id;

    // Create test user
    const user = await prisma.user.create({
      data: {
        email: 'test-doc-task@example.com',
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

    // Create test document with actionable content
    const document = await prisma.document.create({
      data: {
        title: 'Test Document with Tasks',
        type: 'BRD',
        content: JSON.stringify({
          sections: [
            {
              id: 'section_1',
              title: 'Next Steps',
              content: '- Implement user authentication\n- Create dashboard interface\n- Set up database connections',
              order: 1,
              type: 'text'
            },
            {
              id: 'section_2',
              title: 'Functional Requirements',
              content: 'REQ-001: The system SHALL provide secure login functionality\nREQ-002: The system MUST support role-based access control',
              order: 2,
              type: 'text'
            },
            {
              id: 'section_3',
              title: 'Deliverables',
              content: '• User management module\n• Authentication service\n• Security audit report',
              order: 3,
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

    // Create test tasks
    const task1 = await prisma.task.create({
      data: {
        title: 'Test Task 1',
        listId: testListId,
        position: 0,
      },
    });

    const task2 = await prisma.task.create({
      data: {
        title: 'Test Task 2',
        listId: testListId,
        position: 1,
      },
    });

    testTaskIds = [task1.id, task2.id];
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

  describe('linkDocumentToTasks', () => {
    it('should successfully link document to tasks', async () => {
      const result = await documentService.linkDocumentToTasks(
        testDocumentId,
        testTaskIds,
        testOrgId
      );

      expect(result.success).toBe(true);
      expect(result.linkedTasks).toBe(2);
      expect(result.message).toContain('2 tasks');

      // Verify the link was created
      const document = await prisma.document.findUnique({
        where: { id: testDocumentId },
        include: { tasks: true }
      });

      expect(document?.tasks).toHaveLength(2);
      expect(document?.tasks.map(t => t.id)).toEqual(expect.arrayContaining(testTaskIds));
    });

    it('should throw error for non-existent document', async () => {
      await expect(
        documentService.linkDocumentToTasks('non-existent', testTaskIds, testOrgId)
      ).rejects.toThrow('Document not found');
    });

    it('should throw error for non-existent tasks', async () => {
      await expect(
        documentService.linkDocumentToTasks(testDocumentId, ['non-existent'], testOrgId)
      ).rejects.toThrow('Some tasks not found or access denied');
    });
  });

  describe('unlinkDocumentFromTasks', () => {
    beforeEach(async () => {
      // Link document to tasks first
      await documentService.linkDocumentToTasks(testDocumentId, testTaskIds, testOrgId);
    });

    it('should successfully unlink document from tasks', async () => {
      const result = await documentService.unlinkDocumentFromTasks(
        testDocumentId,
        testTaskIds,
        testOrgId
      );

      expect(result.success).toBe(true);
      expect(result.unlinkedTasks).toBe(2);

      // Verify the link was removed
      const document = await prisma.document.findUnique({
        where: { id: testDocumentId },
        include: { tasks: true }
      });

      expect(document?.tasks).toHaveLength(0);
    });
  });

  describe('getDocumentTasks', () => {
    beforeEach(async () => {
      // Link document to tasks first
      await documentService.linkDocumentToTasks(testDocumentId, testTaskIds, testOrgId);
    });

    it('should return linked tasks with details', async () => {
      const tasks = await documentService.getDocumentTasks(testDocumentId, testOrgId);

      expect(tasks).toHaveLength(2);
      expect(tasks[0]).toHaveProperty('id');
      expect(tasks[0]).toHaveProperty('title');
      expect(tasks[0]).toHaveProperty('list');
      expect(tasks[0]).toHaveProperty('_count');
    });

    it('should throw error for non-existent document', async () => {
      await expect(
        documentService.getDocumentTasks('non-existent', testOrgId)
      ).rejects.toThrow('Document not found');
    });
  });

  describe('extractAndCreateTasks', () => {
    it('should extract and create tasks from document sections', async () => {
      const result = await documentService.extractAndCreateTasks(
        testDocumentId,
        testProjectId,
        [],
        testOrgId,
        testUserId
      );

      expect(result.success).toBe(true);
      expect(result.totalTasks).toBeGreaterThan(0);
      expect(result.createdTasks).toHaveLength(result.totalTasks);

      // Verify tasks were created
      const tasks = await prisma.task.findMany({
        where: { listId: testListId },
        orderBy: { createdAt: 'desc' },
        take: result.totalTasks
      });

      expect(tasks).toHaveLength(result.totalTasks);

      // Verify document is linked to created tasks
      const document = await prisma.document.findUnique({
        where: { id: testDocumentId },
        include: { tasks: true }
      });

      expect(document?.tasks.length).toBeGreaterThanOrEqual(result.totalTasks);
    });

    it('should extract tasks from specific sections only', async () => {
      const result = await documentService.extractAndCreateTasks(
        testDocumentId,
        testProjectId,
        ['section_1'], // Only "Next Steps" section
        testOrgId,
        testUserId
      );

      expect(result.success).toBe(true);
      expect(result.totalTasks).toBeGreaterThan(0);

      // Check that tasks were created with appropriate titles
      const createdTasks = result.createdTasks;
      const taskTitles = createdTasks.map(t => t.title.toLowerCase());
      
      // Should contain tasks from "Next Steps" section
      expect(taskTitles.some(title => title.includes('authentication'))).toBe(true);
    });

    it('should throw error for non-existent project', async () => {
      await expect(
        documentService.extractAndCreateTasks(
          testDocumentId,
          'non-existent',
          [],
          testOrgId,
          testUserId
        )
      ).rejects.toThrow('Project or board not found');
    });
  });

  describe('getTaskableDocumentSections', () => {
    it('should identify sections that can be converted to tasks', async () => {
      const result = await documentService.getTaskableDocumentSections(
        testDocumentId,
        testOrgId
      );

      expect(result.success).toBe(true);
      expect(result.totalSections).toBeGreaterThan(0);
      expect(result.totalPotentialTasks).toBeGreaterThan(0);

      // Check that taskable sections were identified
      const sectionTitles = result.taskableSections.map(s => s.title.toLowerCase());
      expect(sectionTitles).toContain('next steps');
      expect(sectionTitles).toContain('functional requirements');
      expect(sectionTitles).toContain('deliverables');

      // Check that potential tasks were extracted
      result.taskableSections.forEach(section => {
        expect(section.potentialTasks).toBeInstanceOf(Array);
        if (section.potentialTasks.length > 0) {
          expect(section.potentialTasks[0]).toHaveProperty('title');
          expect(section.potentialTasks[0]).toHaveProperty('description');
          expect(section.potentialTasks[0]).toHaveProperty('priority');
        }
      });
    });
  });

  describe('syncTaskProgress', () => {
    beforeEach(async () => {
      // Link document to tasks and set some task statuses
      await documentService.linkDocumentToTasks(testDocumentId, testTaskIds, testOrgId);
      
      // Update one task to DONE
      await prisma.task.update({
        where: { id: testTaskIds[0] },
        data: { status: 'DONE' }
      });

      // Update another task to IN_PROGRESS
      await prisma.task.update({
        where: { id: testTaskIds[1] },
        data: { status: 'IN_PROGRESS' }
      });
    });

    it('should sync task progress with document metadata', async () => {
      const result = await documentService.syncTaskProgress(testDocumentId, testOrgId);

      expect(result.success).toBe(true);
      expect(result.progress.total).toBe(2);
      expect(result.progress.completed).toBe(1);
      expect(result.progress.inProgress).toBe(1);
      expect(result.progress.blocked).toBe(0);
      expect(result.progress.percentage).toBe(50);

      // Verify document content was updated
      const document = await prisma.document.findUnique({
        where: { id: testDocumentId }
      });

      const content = JSON.parse(document!.content);
      expect(content.metadata.taskProgress).toBeDefined();
      expect(content.metadata.taskProgress.total).toBe(2);
      expect(content.metadata.taskProgress.completed).toBe(1);
      expect(content.metadata.taskProgress.percentage).toBe(50);
    });
  });

  describe('task extraction from different section types', () => {
    it('should extract tasks from action items', async () => {
      const sections = [
        {
          id: 'action_section',
          title: 'Action Items',
          content: '- Complete user research\n- Design wireframes\n- Implement prototype',
          order: 1,
          type: 'text'
        }
      ];

      const tasks = (documentService as any).extractTasksFromSections(sections);

      expect(tasks).toHaveLength(3);
      expect(tasks[0].title).toContain('Complete user research');
      expect(tasks[1].title).toContain('Design wireframes');
      expect(tasks[2].title).toContain('Implement prototype');
    });

    it('should extract tasks from requirements', async () => {
      const sections = [
        {
          id: 'req_section',
          title: 'Requirements',
          content: 'REQ-001: The system SHALL implement secure authentication\nREQ-002: The system MUST provide data encryption',
          order: 1,
          type: 'text'
        }
      ];

      const tasks = (documentService as any).extractTasksFromSections(sections);

      expect(tasks).toHaveLength(2);
      expect(tasks[0].title).toContain('Implement:');
      expect(tasks[0].description).toContain('secure authentication');
      expect(tasks[1].description).toContain('data encryption');
    });

    it('should determine correct task priorities', async () => {
      const sections = [
        {
          id: 'priority_section',
          title: 'Tasks',
          content: '- URGENT: Fix security vulnerability\n- Complete documentation\n- LOW priority: Update styling',
          order: 1,
          type: 'text'
        }
      ];

      const tasks = (documentService as any).extractTasksFromSections(sections);

      expect(tasks).toHaveLength(3);
      expect(tasks[0].priority).toBe('HIGH'); // URGENT keyword
      expect(tasks[1].priority).toBe('MEDIUM'); // Default
      expect(tasks[2].priority).toBe('LOW'); // LOW keyword
    });

    it('should handle process steps', async () => {
      const sections = [
        {
          id: 'process_section',
          title: 'Process Workflow',
          content: 'Step 1: Configure database\nPhase 2: Implement API endpoints\n3. Setup monitoring',
          order: 1,
          type: 'text'
        }
      ];

      const tasks = (documentService as any).extractTasksFromSections(sections);

      expect(tasks).toHaveLength(3);
      expect(tasks[0].title).toContain('Configure database');
      expect(tasks[1].title).toContain('Implement API endpoints');
      expect(tasks[2].title).toContain('Setup monitoring');
    });
  });
});
