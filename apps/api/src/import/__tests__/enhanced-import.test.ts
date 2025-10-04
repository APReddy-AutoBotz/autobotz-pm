import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { PrismaClient } from '@prisma/client';
import { ImportService } from '../service.js';

describe('Enhanced Import Service', () => {
  let prisma: PrismaClient;
  let importService: ImportService;
  let testOrgId: string;
  let testUserId: string;

  beforeEach(async () => {
    prisma = new PrismaClient();
    importService = new ImportService(prisma);
    
    // Create test organization and user
    const org = await prisma.organization.create({
      data: { name: 'Test Org', slug: 'test-org' }
    });
    testOrgId = org.id;

    const user = await prisma.user.create({
      data: {
        email: 'test@example.com',
        name: 'Test User',
        orgId: testOrgId
      }
    });
    testUserId = user.id;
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

  describe('Enhanced CSV Import', () => {
    it('should validate CSV structure and provide detailed feedback', async () => {
      const csvData = `Title,Description,Status,Priority,Project
Task 1,Description 1,TODO,HIGH,Project A
Task 2,Description 2,DONE,MEDIUM,Project A
,Description 3,TODO,LOW,Project A`;

      const result = await importService.importData(testOrgId, testUserId, csvData, {
        format: 'csv',
        validateOnly: true,
        skipInvalidRows: false
      });

      expect(result.validationSummary).toBeDefined();
      expect(result.validationSummary!.totalRows).toBe(3);
      expect(result.validationSummary!.invalidRows).toBe(1); // Row with empty title
      expect(result.errors.some(e => e.severity === 'error' && e.message.includes('Task title is required'))).toBe(true);
    });

    it('should skip invalid rows when skipInvalidRows is enabled', async () => {
      const csvData = `Title,Description,Status,Priority,Project
Task 1,Description 1,TODO,HIGH,Project A
,Description 2,DONE,MEDIUM,Project A
Task 3,Description 3,TODO,LOW,Project A`;

      const result = await importService.importData(testOrgId, testUserId, csvData, {
        format: 'csv',
        skipInvalidRows: true,
        createMissingProjects: true,
        createMissingBoards: true,
        createMissingLists: true
      });

      expect(result.success).toBe(true);
      expect(result.imported.tasks).toBe(2); // Only valid tasks imported
      expect(result.validationSummary!.skippedRows).toBe(1);
    });

    it('should process large imports in batches', async () => {
      // Generate large CSV data
      const headers = 'Title,Description,Status,Priority,Project\n';
      const rows = Array.from({ length: 150 }, (_, i) => 
        `Task ${i + 1},Description ${i + 1},TODO,MEDIUM,Project A`
      ).join('\n');
      const csvData = headers + rows;

      const result = await importService.importData(testOrgId, testUserId, csvData, {
        format: 'csv',
        batchSize: 50,
        createMissingProjects: true,
        createMissingBoards: true,
        createMissingLists: true
      });

      expect(result.success).toBe(true);
      expect(result.imported.tasks).toBe(150);
      expect(result.processingTime).toBeDefined();
    });

    it('should provide detailed validation warnings for data quality issues', async () => {
      const csvData = `Title,Description,Status,Priority,Project,Assignee Email,Due Date
Task 1,Description 1,UNKNOWN_STATUS,UNKNOWN_PRIORITY,Project A,invalid-email,invalid-date
Task 2,${'Very long description '.repeat(100)},TODO,HIGH,Project A,valid@example.com,2024-12-31`;

      const result = await importService.importData(testOrgId, testUserId, csvData, {
        format: 'csv',
        validateOnly: true
      });

      const warnings = result.errors.filter(e => e.severity === 'warning');
      expect(warnings.some(w => w.message.includes('Invalid email format'))).toBe(true);
      expect(warnings.some(w => w.message.includes('Invalid date format'))).toBe(true);
      expect(warnings.some(w => w.message.includes('Unknown status'))).toBe(true);
      expect(warnings.some(w => w.message.includes('Unknown priority'))).toBe(true);
      expect(warnings.some(w => w.message.includes('very long'))).toBe(true);
    });
  });

  describe('Jira JSON Import', () => {
    it('should import Jira issues with proper structure conversion', async () => {
      const jiraData = {
        issues: [
          {
            id: '10001',
            key: 'TEST-1',
            fields: {
              summary: 'Test Issue 1',
              description: 'Test description',
              status: { name: 'To Do' },
              priority: { name: 'High' },
              assignee: { displayName: 'John Doe', emailAddress: 'john@example.com' },
              created: '2024-01-01T00:00:00.000Z',
              updated: '2024-01-01T00:00:00.000Z',
              project: { key: 'TEST', name: 'Test Project' },
              issuetype: { name: 'Story' }
            }
          },
          {
            id: '10002',
            key: 'TEST-2',
            fields: {
              summary: 'Test Subtask',
              description: 'Test subtask description',
              status: { name: 'In Progress' },
              priority: { name: 'Medium' },
              created: '2024-01-01T00:00:00.000Z',
              updated: '2024-01-01T00:00:00.000Z',
              project: { key: 'TEST', name: 'Test Project' },
              issuetype: { name: 'Sub-task' },
              parent: { key: 'TEST-1', fields: { summary: 'Test Issue 1' } }
            }
          }
        ]
      };

      const result = await importService.importData(testOrgId, testUserId, JSON.stringify(jiraData), {
        format: 'jira-json',
        createMissingProjects: true,
        createMissingBoards: true,
        createMissingLists: true
      });

      expect(result.success).toBe(true);
      expect(result.imported.projects).toBe(1);
      expect(result.imported.boards).toBe(1);
      expect(result.imported.lists).toBeGreaterThan(0); // Should create lists for different statuses
      expect(result.imported.tasks).toBe(2); // Main issue + subtask
    });

    it('should provide preview for Jira import', async () => {
      const jiraData = {
        issues: [
          {
            id: '10001',
            key: 'TEST-1',
            fields: {
              summary: 'Test Issue 1',
              status: { name: 'To Do' },
              project: { key: 'TEST', name: 'Test Project' },
              issuetype: { name: 'Story' }
            }
          }
        ]
      };

      const result = await importService.importData(testOrgId, testUserId, JSON.stringify(jiraData), {
        format: 'jira-json',
        preview: true
      });

      expect(result.success).toBe(true);
      expect(result.preview).toBeDefined();
      expect(result.preview.issuesCount).toBe(1);
      expect(result.preview.projects).toContain('Test Project');
      expect(result.preview.sampleIssues).toHaveLength(1);
      expect(result.preview.sampleIssues[0].key).toBe('TEST-1');
    });
  });

  describe('Error Handling and Timeouts', () => {
    it('should handle timeout for large imports', async () => {
      const csvData = `Title,Project\n${'Task,Project\n'.repeat(10000)}`;

      const result = await importService.importData(testOrgId, testUserId, csvData, {
        format: 'csv',
        timeout: 100, // Very short timeout
        createMissingProjects: true,
        createMissingBoards: true,
        createMissingLists: true
      });

      expect(result.success).toBe(false);
      expect(result.errors.some(e => e.message.includes('timeout'))).toBe(true);
    });

    it('should provide processing time metrics', async () => {
      const csvData = `Title,Project\nTask 1,Project A\nTask 2,Project A`;

      const result = await importService.importData(testOrgId, testUserId, csvData, {
        format: 'csv',
        createMissingProjects: true,
        createMissingBoards: true,
        createMissingLists: true
      });

      expect(result.processingTime).toBeDefined();
      expect(result.processingTime).toBeGreaterThan(0);
    });
  });

  describe('Field Mapping and Transformation', () => {
    it('should transform field values correctly', async () => {
      const csvData = `Task Name,Project Name,Task Status,Task Priority,Due Date
Task 1,Project A,in progress,urgent,2024-12-31
Task 2,Project A,completed,low,12/25/2024`;

      const result = await importService.importData(testOrgId, testUserId, csvData, {
        format: 'csv',
        fieldMapping: {
          'Task Name': 'title',
          'Project Name': 'projectName',
          'Task Status': 'status',
          'Task Priority': 'priority',
          'Due Date': 'dueDate'
        },
        createMissingProjects: true,
        createMissingBoards: true,
        createMissingLists: true
      });

      expect(result.success).toBe(true);
      expect(result.imported.tasks).toBe(2);

      // Verify tasks were created with correct transformed values
      const tasks = await prisma.task.findMany({
        where: { list: { board: { project: { orgId: testOrgId } } } },
        orderBy: { title: 'asc' }
      });

      expect(tasks[0].status).toBe('IN_PROGRESS');
      expect(tasks[0].priority).toBe('URGENT');
      expect(tasks[1].status).toBe('DONE');
      expect(tasks[1].priority).toBe('LOW');
    });
  });
});