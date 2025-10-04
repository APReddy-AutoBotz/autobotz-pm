import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { PrismaClient } from '@prisma/client';
import { ExportService } from '../service.js';

describe('Enhanced Export Service', () => {
  let prisma: PrismaClient;
  let exportService: ExportService;
  let testOrgId: string;
  let testUserId: string;
  let testProjectId: string;
  let testBoardId: string;

  beforeEach(async () => {
    prisma = new PrismaClient();
    exportService = new ExportService(prisma);
    
    // Create test organization and user
    const org = await prisma.organization.create({
      data: { name: 'Test Export Org', slug: 'test-export-org' }
    });
    testOrgId = org.id;

    const user = await prisma.user.create({
      data: {
        email: 'export-test@example.com',
        name: 'Export Test User',
        orgId: testOrgId
      }
    });
    testUserId = user.id;

    // Create test project and board
    const project = await prisma.project.create({
      data: {
        name: 'Test Export Project',
        orgId: testOrgId
      }
    });
    testProjectId = project.id;

    const board = await prisma.board.create({
      data: {
        name: 'Test Export Board',
        type: 'KANBAN',
        projectId: testProjectId
      }
    });
    testBoardId = board.id;

    // Create test lists and tasks
    const todoList = await prisma.list.create({
      data: {
        name: 'To Do',
        position: 1,
        boardId: testBoardId
      }
    });

    const inProgressList = await prisma.list.create({
      data: {
        name: 'In Progress',
        position: 2,
        boardId: testBoardId
      }
    });

    // Create test tasks
    await prisma.task.create({
      data: {
        title: 'Test Task 1',
        description: 'Test description 1',
        status: 'TODO',
        priority: 'HIGH',
        assigneeId: testUserId,
        listId: todoList.id,
        position: 1
      }
    });

    await prisma.task.create({
      data: {
        title: 'Test Task 2',
        description: 'Test description 2',
        status: 'IN_PROGRESS',
        priority: 'MEDIUM',
        assigneeId: testUserId,
        listId: inProgressList.id,
        position: 1,
        dueDate: new Date('2024-12-31')
      }
    });
  });

  afterEach(async () => {
    // Clean up test data
    await prisma.task.deleteMany({ where: { list: { board: { project: { orgId: testOrgId } } } } });
    await prisma.list.deleteMany({ where: { board: { project: { orgId: testOrgId } } } });
    await prisma.board.deleteMany({ where: { project: { orgId: testOrgId } } });
    await prisma.project.deleteMany({ where: { orgId: testOrgId } });
    await prisma.user.deleteMany({ where: { orgId: testOrgId } });
    await prisma.organization.deleteMany({ where: { id: testOrgId } });
    await prisma.$disconnect();
  });

  describe('JSON Export', () => {
    it('should export complete organization data in JSON format', async () => {
      const result = await exportService.exportOrganizationData(testOrgId, {
        format: 'json',
        includeProjects: true,
        includeBoards: true,
        includeTasks: true,
        includeComments: true,
        includeAttachments: true
      });

      expect(result.contentType).toBe('application/json');
      expect(result.filename).toMatch(/Test_Export_Org_export_\d{4}-\d{2}-\d{2}\.json/);

      const exportedData = JSON.parse(result.data);
      expect(exportedData.organization).toBeDefined();
      expect(exportedData.organization.name).toBe('Test Export Org');
      expect(exportedData.projects).toHaveLength(1);
      expect(exportedData.projects[0].name).toBe('Test Export Project');
      expect(exportedData.projects[0].boards).toHaveLength(1);
      expect(exportedData.projects[0].boards[0].lists).toHaveLength(2);
      
      // Check tasks are included
      const tasks = exportedData.projects[0].boards[0].lists.flatMap((list: any) => list.tasks || []);
      expect(tasks).toHaveLength(2);
      expect(tasks[0].title).toBe('Test Task 1');
      expect(tasks[0].assignee.name).toBe('Export Test User');
    });

    it('should export filtered data by project IDs', async () => {
      // Create another project
      const project2 = await prisma.project.create({
        data: {
          name: 'Test Export Project 2',
          orgId: testOrgId
        }
      });

      const result = await exportService.exportOrganizationData(testOrgId, {
        format: 'json',
        includeProjects: true,
        includeBoards: true,
        includeTasks: true,
        projectIds: [testProjectId] // Only export first project
      });

      const exportedData = JSON.parse(result.data);
      expect(exportedData.projects).toHaveLength(1);
      expect(exportedData.projects[0].id).toBe(testProjectId);
    });

    it('should exclude data based on include options', async () => {
      const result = await exportService.exportOrganizationData(testOrgId, {
        format: 'json',
        includeProjects: true,
        includeBoards: true,
        includeTasks: false, // Exclude tasks
        includeComments: false,
        includeAttachments: false
      });

      const exportedData = JSON.parse(result.data);
      expect(exportedData.projects[0].boards[0].lists[0].tasks).toBe(false);
    });
  });

  describe('CSV Export', () => {
    it('should export tasks in CSV format with flattened structure', async () => {
      const result = await exportService.exportOrganizationData(testOrgId, {
        format: 'csv',
        includeProjects: true,
        includeBoards: true,
        includeTasks: true
      });

      expect(result.contentType).toBe('text/csv');
      expect(result.filename).toMatch(/Test_Export_Org_tasks_export_\d{4}-\d{2}-\d{2}\.csv/);

      const csvLines = result.data.split('\n');
      expect(csvLines[0]).toContain('taskId,taskTitle,taskDescription,taskStatus,taskPriority');
      expect(csvLines).toHaveLength(3); // Header + 2 tasks

      // Check first task data
      expect(csvLines[1]).toContain('Test Task 1');
      expect(csvLines[1]).toContain('TODO');
      expect(csvLines[1]).toContain('HIGH');
      expect(csvLines[1]).toContain('Export Test User');
      expect(csvLines[1]).toContain('Test Export Project');
      expect(csvLines[1]).toContain('Test Export Board');
      expect(csvLines[1]).toContain('To Do');

      // Check second task data
      expect(csvLines[2]).toContain('Test Task 2');
      expect(csvLines[2]).toContain('IN_PROGRESS');
      expect(csvLines[2]).toContain('MEDIUM');
      expect(csvLines[2]).toContain('2024-12-31');
    });

    it('should handle CSV escaping for special characters', async () => {
      // Create task with special characters
      const todoList = await prisma.list.findFirst({
        where: { boardId: testBoardId, name: 'To Do' }
      });

      await prisma.task.create({
        data: {
          title: 'Task with "quotes" and, commas',
          description: 'Description with\nnewlines and "quotes"',
          status: 'TODO',
          priority: 'LOW',
          listId: todoList!.id,
          position: 2
        }
      });

      const result = await exportService.exportOrganizationData(testOrgId, {
        format: 'csv',
        includeProjects: true,
        includeBoards: true,
        includeTasks: true
      });

      const csvLines = result.data.split('\n');
      const specialTaskLine = csvLines.find(line => line.includes('quotes'));
      expect(specialTaskLine).toContain('"Task with ""quotes"" and, commas"');
      expect(specialTaskLine).toContain('"Description with\nnewlines and ""quotes"""');
    });
  });

  describe('Export with Comments and Attachments', () => {
    it('should include comment and attachment counts in exports', async () => {
      const task = await prisma.task.findFirst({
        where: { title: 'Test Task 1' }
      });

      // Add comments
      await prisma.comment.create({
        data: {
          content: 'Test comment 1',
          taskId: task!.id,
          authorId: testUserId
        }
      });

      await prisma.comment.create({
        data: {
          content: 'Test comment 2',
          taskId: task!.id,
          authorId: testUserId
        }
      });

      const result = await exportService.exportOrganizationData(testOrgId, {
        format: 'json',
        includeProjects: true,
        includeBoards: true,
        includeTasks: true,
        includeComments: true
      });

      const exportedData = JSON.parse(result.data);
      const tasks = exportedData.projects[0].boards[0].lists.flatMap((list: any) => list.tasks || []);
      const taskWithComments = tasks.find((t: any) => t.title === 'Test Task 1');
      
      expect(taskWithComments.comments).toHaveLength(2);
      expect(taskWithComments.comments[0].content).toBe('Test comment 1');
      expect(taskWithComments.comments[0].author.name).toBe('Export Test User');
    });

    it('should include comment counts in CSV export', async () => {
      const task = await prisma.task.findFirst({
        where: { title: 'Test Task 1' }
      });

      // Add comments
      await prisma.comment.create({
        data: {
          content: 'Test comment',
          taskId: task!.id,
          authorId: testUserId
        }
      });

      const result = await exportService.exportOrganizationData(testOrgId, {
        format: 'csv',
        includeProjects: true,
        includeBoards: true,
        includeTasks: true,
        includeComments: true
      });

      const csvLines = result.data.split('\n');
      const taskLine = csvLines.find(line => line.includes('Test Task 1'));
      expect(taskLine).toContain(',1,0'); // 1 comment, 0 attachments
    });
  });

  describe('Export Performance and Large Datasets', () => {
    it('should handle export of large datasets efficiently', async () => {
      const todoList = await prisma.list.findFirst({
        where: { boardId: testBoardId, name: 'To Do' }
      });

      // Create many tasks
      const tasks = Array.from({ length: 100 }, (_, i) => ({
        title: `Bulk Task ${i + 1}`,
        description: `Bulk description ${i + 1}`,
        status: 'TODO' as const,
        priority: 'MEDIUM' as const,
        listId: todoList!.id,
        position: i + 3
      }));

      await prisma.task.createMany({ data: tasks });

      const startTime = Date.now();
      const result = await exportService.exportOrganizationData(testOrgId, {
        format: 'csv',
        includeProjects: true,
        includeBoards: true,
        includeTasks: true
      });
      const processingTime = Date.now() - startTime;

      expect(processingTime).toBeLessThan(5000); // Should complete within 5 seconds
      
      const csvLines = result.data.split('\n');
      expect(csvLines).toHaveLength(103); // Header + 2 original + 100 bulk tasks
    });
  });

  describe('Export Job Management', () => {
    it('should create export jobs for large datasets', async () => {
      const jobId = await exportService.createExportJob(testOrgId, testUserId, {
        format: 'json',
        includeProjects: true,
        includeBoards: true,
        includeTasks: true
      });

      expect(jobId).toMatch(/^export_\d+_[a-z0-9]+$/);

      const status = await exportService.getExportJobStatus(jobId);
      expect(status.status).toBe('completed');
      expect(status.progress).toBe(100);
    });
  });

  describe('Export Data Integrity', () => {
    it('should maintain referential integrity in exported data', async () => {
      const result = await exportService.exportOrganizationData(testOrgId, {
        format: 'json',
        includeProjects: true,
        includeBoards: true,
        includeTasks: true,
        includeComments: true
      });

      const exportedData = JSON.parse(result.data);
      const project = exportedData.projects[0];
      const board = project.boards[0];
      const list = board.lists[0];
      const task = list.tasks[0];

      // Verify IDs are consistent
      expect(board.projectId).toBe(project.id);
      expect(list.boardId).toBe(board.id);
      expect(task.listId).toBe(list.id);
      expect(task.assignee.id).toBe(testUserId);
    });

    it('should export data with proper timestamps and metadata', async () => {
      const result = await exportService.exportOrganizationData(testOrgId, {
        format: 'json',
        includeProjects: true,
        includeBoards: true,
        includeTasks: true
      });

      const exportedData = JSON.parse(result.data);
      expect(exportedData.exportedAt).toBeDefined();
      expect(exportedData.exportOptions).toBeDefined();
      expect(exportedData.organization.id).toBe(testOrgId);
      
      const task = exportedData.projects[0].boards[0].lists[0].tasks[0];
      expect(task.createdAt).toBeDefined();
      expect(task.updatedAt).toBeDefined();
    });
  });
});