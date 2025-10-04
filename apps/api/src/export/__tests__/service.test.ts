import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { PrismaClient } from '@prisma/client';
import { ExportService } from '../service.js';

describe('ExportService', () => {
  let prisma: PrismaClient;
  let exportService: ExportService;
  let testOrgId: string;
  let testUserId: string;
  let testProjectId: string;
  let testBoardId: string;
  let testListId: string;
  let testTaskId: string;

  beforeEach(async () => {
    prisma = new PrismaClient();
    exportService = new ExportService(prisma);

    // Create test organization
    const org = await prisma.organization.create({
      data: { name: 'Test Export Org' }
    });
    testOrgId = org.id;

    // Create test user
    const user = await prisma.user.create({
      data: {
        email: 'export@test.com',
        passwordHash: 'hash',
        name: 'Export User',
        orgId: testOrgId
      }
    });
    testUserId = user.id;

    // Create test project
    const project = await prisma.project.create({
      data: {
        name: 'Test Export Project',
        description: 'Project for export testing',
        orgId: testOrgId
      }
    });
    testProjectId = project.id;

    // Create test board
    const board = await prisma.board.create({
      data: {
        name: 'Test Export Board',
        type: 'KANBAN',
        projectId: testProjectId
      }
    });
    testBoardId = board.id;

    // Create test list
    const list = await prisma.list.create({
      data: {
        name: 'Test List',
        position: 1,
        boardId: testBoardId
      }
    });
    testListId = list.id;

    // Create test task
    const task = await prisma.task.create({
      data: {
        title: 'Test Export Task',
        description: 'Task for export testing',
        status: 'TODO',
        priority: 'MEDIUM',
        listId: testListId,
        position: 1,
        assigneeId: testUserId
      }
    });
    testTaskId = task.id;

    // Create test comment
    await prisma.comment.create({
      data: {
        content: 'Test comment for export',
        taskId: testTaskId,
        authorId: testUserId
      }
    });

    // Create test custom field and value
    const customField = await prisma.customField.create({
      data: {
        name: 'Test Field',
        type: 'TEXT',
        orgId: testOrgId
      }
    });

    await prisma.customValue.create({
      data: {
        value: 'Test Value',
        fieldId: customField.id,
        taskId: testTaskId
      }
    });
  });

  afterEach(async () => {
    await prisma.customValue.deleteMany();
    await prisma.customField.deleteMany();
    await prisma.comment.deleteMany();
    await prisma.task.deleteMany();
    await prisma.list.deleteMany();
    await prisma.board.deleteMany();
    await prisma.project.deleteMany();
    await prisma.user.deleteMany();
    await prisma.organization.deleteMany();
    await prisma.$disconnect();
  });

  describe('exportOrganizationData', () => {
    it('should export organization data in JSON format', async () => {
      const options = {
        format: 'json' as const,
        includeProjects: true,
        includeBoards: true,
        includeTasks: true,
        includeComments: true,
        includeAttachments: true
      };

      const result = await exportService.exportOrganizationData(testOrgId, options);

      expect(result.contentType).toBe('application/json');
      expect(result.filename).toMatch(/Test_Export_Org_export_\d{4}-\d{2}-\d{2}\.json/);
      
      const data = JSON.parse(result.data);
      expect(data.organization).toBeDefined();
      expect(data.organization.name).toBe('Test Export Org');
      expect(data.projects).toHaveLength(1);
      expect(data.projects[0].name).toBe('Test Export Project');
      expect(data.projects[0].boards).toHaveLength(1);
      expect(data.projects[0].boards[0].lists[0].tasks).toHaveLength(1);
      expect(data.projects[0].boards[0].lists[0].tasks[0].title).toBe('Test Export Task');
      expect(data.projects[0].boards[0].lists[0].tasks[0].comments).toHaveLength(1);
      expect(data.projects[0].boards[0].lists[0].tasks[0].customValues).toHaveLength(1);
    });

    it('should export organization data in CSV format', async () => {
      const options = {
        format: 'csv' as const,
        includeProjects: true,
        includeBoards: true,
        includeTasks: true,
        includeComments: true,
        includeAttachments: true
      };

      const result = await exportService.exportOrganizationData(testOrgId, options);

      expect(result.contentType).toBe('text/csv');
      expect(result.filename).toMatch(/Test_Export_Org_tasks_export_\d{4}-\d{2}-\d{2}\.csv/);
      
      const csvLines = result.data.split('\n');
      expect(csvLines[0]).toContain('taskId,taskTitle,taskDescription');
      expect(csvLines[1]).toContain('Test Export Task');
      expect(csvLines[1]).toContain('Export User');
      expect(csvLines[1]).toContain('Test Export Project');
    });

    it('should filter by project IDs when specified', async () => {
      // Create another project
      const anotherProject = await prisma.project.create({
        data: {
          name: 'Another Project',
          orgId: testOrgId
        }
      });

      const options = {
        format: 'json' as const,
        projectIds: [testProjectId]
      };

      const result = await exportService.exportOrganizationData(testOrgId, options);
      const data = JSON.parse(result.data);

      expect(data.projects).toHaveLength(1);
      expect(data.projects[0].id).toBe(testProjectId);

      // Cleanup
      await prisma.project.delete({ where: { id: anotherProject.id } });
    });

    it('should exclude data based on options', async () => {
      const options = {
        format: 'json' as const,
        includeProjects: true,
        includeBoards: true,
        includeTasks: false,
        includeComments: false,
        includeAttachments: false
      };

      const result = await exportService.exportOrganizationData(testOrgId, options);
      const data = JSON.parse(result.data);

      expect(data.projects[0].boards[0].lists[0].tasks).toBe(false);
    });
  });

  describe('createExportJob', () => {
    it('should create an export job and return job ID', async () => {
      const options = {
        format: 'json' as const,
        includeProjects: true
      };

      const jobId = await exportService.createExportJob(testOrgId, testUserId, options);

      expect(jobId).toMatch(/^export_\d+_[a-z0-9]+$/);
    });
  });

  describe('getExportJobStatus', () => {
    it('should return job status', async () => {
      const jobId = 'export_1234567890_abcdef';
      
      const status = await exportService.getExportJobStatus(jobId);

      expect(status.status).toBe('completed');
      expect(status.progress).toBe(100);
    });
  });
});
