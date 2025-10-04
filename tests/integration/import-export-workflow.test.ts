import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { PrismaClient } from '@prisma/client';
import request from 'supertest';
import { createApp } from '../../apps/api/src/index.js';

describe('Import/Export Workflow Integration', () => {
  let app: any;
  let prisma: PrismaClient;
  let authToken: string;
  let testOrgId: string;
  let testUserId: string;

  beforeAll(async () => {
    prisma = new PrismaClient();
    app = createApp();
    
    // Create test organization and user
    const org = await prisma.organization.create({
      data: { name: 'Import Export Test Org', slug: 'import-export-test' }
    });
    testOrgId = org.id;

    const user = await prisma.user.create({
      data: {
        email: 'import-export@example.com',
        name: 'Import Export User',
        orgId: testOrgId
      }
    });
    testUserId = user.id;

    // Mock authentication token
    authToken = 'mock-auth-token';
  });

  afterAll(async () => {
    // Clean up test data
    await prisma.task.deleteMany({ where: { list: { board: { project: { orgId: testOrgId } } } } });
    await prisma.list.deleteMany({ where: { board: { project: { orgId: testOrgId } } } });
    await prisma.board.deleteMany({ where: { project: { orgId: testOrgId } } });
    await prisma.project.deleteMany({ where: { orgId: testOrgId } });
    await prisma.user.deleteMany({ where: { orgId: testOrgId } });
    await prisma.organization.deleteMany({ where: { id: testOrgId } });
    await prisma.$disconnect();
  });

  describe('Complete CSV Import/Export Workflow', () => {
    it('should import CSV data, then export it back with data integrity', async () => {
      // Step 1: Import CSV data
      const csvData = `Title,Description,Status,Priority,Project,Board,List,Assignee Email,Due Date
Task 1,Description for task 1,TODO,HIGH,Test Project,Test Board,To Do,import-export@example.com,2024-12-31
Task 2,Description for task 2,IN_PROGRESS,MEDIUM,Test Project,Test Board,In Progress,import-export@example.com,2025-01-15
Task 3,Description for task 3,DONE,LOW,Test Project,Test Board,Done,,2024-11-30`;

      const importResponse = await request(app)
        .post('/api/import')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          data: csvData,
          options: {
            format: 'csv',
            createMissingProjects: true,
            createMissingBoards: true,
            createMissingLists: true,
            skipInvalidRows: false
          }
        });

      expect(importResponse.status).toBe(200);
      expect(importResponse.body.success).toBe(true);
      expect(importResponse.body.result.imported.projects).toBe(1);
      expect(importResponse.body.result.imported.boards).toBe(1);
      expect(importResponse.body.result.imported.lists).toBe(3);
      expect(importResponse.body.result.imported.tasks).toBe(3);

      // Step 2: Export the data back as JSON
      const exportResponse = await request(app)
        .post('/api/export')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          options: {
            format: 'json',
            includeProjects: true,
            includeBoards: true,
            includeTasks: true,
            includeComments: false,
            includeAttachments: false
          }
        });

      expect(exportResponse.status).toBe(200);
      expect(exportResponse.headers['content-type']).toContain('application/json');

      // Parse exported data
      const exportedData = JSON.parse(exportResponse.text);
      expect(exportedData.projects).toHaveLength(1);
      expect(exportedData.projects[0].name).toBe('Test Project');
      expect(exportedData.projects[0].boards).toHaveLength(1);
      expect(exportedData.projects[0].boards[0].name).toBe('Test Board');
      expect(exportedData.projects[0].boards[0].lists).toHaveLength(3);

      // Verify tasks
      const allTasks = exportedData.projects[0].boards[0].lists.flatMap((list: any) => list.tasks || []);
      expect(allTasks).toHaveLength(3);
      
      const task1 = allTasks.find((t: any) => t.title === 'Task 1');
      expect(task1.status).toBe('TODO');
      expect(task1.priority).toBe('HIGH');
      expect(task1.assignee.email).toBe('import-export@example.com');
      expect(task1.dueDate).toBe('2024-12-31T00:00:00.000Z');

      // Step 3: Export as CSV and verify round-trip integrity
      const csvExportResponse = await request(app)
        .post('/api/export')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          options: {
            format: 'csv',
            includeProjects: true,
            includeBoards: true,
            includeTasks: true
          }
        });

      expect(csvExportResponse.status).toBe(200);
      expect(csvExportResponse.headers['content-type']).toContain('text/csv');

      const csvLines = csvExportResponse.text.split('\n');
      expect(csvLines[0]).toContain('taskTitle,taskDescription,taskStatus,taskPriority');
      expect(csvLines).toHaveLength(4); // Header + 3 tasks

      // Verify CSV data integrity
      expect(csvLines[1]).toContain('Task 1');
      expect(csvLines[1]).toContain('TODO');
      expect(csvLines[1]).toContain('HIGH');
      expect(csvLines[1]).toContain('Test Project');
      expect(csvLines[1]).toContain('Test Board');
    });
  });

  describe('Jira Import Workflow', () => {
    it('should import Jira JSON and maintain issue hierarchy', async () => {
      const jiraData = {
        issues: [
          {
            id: '10001',
            key: 'PROJ-1',
            fields: {
              summary: 'Epic: User Management',
              description: 'Epic for user management features',
              status: { name: 'To Do' },
              priority: { name: 'High' },
              assignee: { displayName: 'John Doe', emailAddress: 'import-export@example.com' },
              created: '2024-01-01T00:00:00.000Z',
              updated: '2024-01-01T00:00:00.000Z',
              project: { key: 'PROJ', name: 'Jira Test Project' },
              issuetype: { name: 'Epic' }
            }
          },
          {
            id: '10002',
            key: 'PROJ-2',
            fields: {
              summary: 'User Registration',
              description: 'Implement user registration functionality',
              status: { name: 'In Progress' },
              priority: { name: 'Medium' },
              assignee: { displayName: 'Jane Smith', emailAddress: 'import-export@example.com' },
              created: '2024-01-02T00:00:00.000Z',
              updated: '2024-01-02T00:00:00.000Z',
              project: { key: 'PROJ', name: 'Jira Test Project' },
              issuetype: { name: 'Story' },
              parent: { key: 'PROJ-1', fields: { summary: 'Epic: User Management' } }
            }
          },
          {
            id: '10003',
            key: 'PROJ-3',
            fields: {
              summary: 'Validate email format',
              description: 'Add email validation to registration form',
              status: { name: 'Done' },
              priority: { name: 'Low' },
              created: '2024-01-03T00:00:00.000Z',
              updated: '2024-01-03T00:00:00.000Z',
              project: { key: 'PROJ', name: 'Jira Test Project' },
              issuetype: { name: 'Sub-task' },
              parent: { key: 'PROJ-2', fields: { summary: 'User Registration' } }
            }
          }
        ]
      };

      // Import Jira data
      const importResponse = await request(app)
        .post('/api/import')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          data: JSON.stringify(jiraData),
          options: {
            format: 'jira-json',
            createMissingProjects: true,
            createMissingBoards: true,
            createMissingLists: true
          }
        });

      expect(importResponse.status).toBe(200);
      expect(importResponse.body.success).toBe(true);
      expect(importResponse.body.result.imported.projects).toBe(1);
      expect(importResponse.body.result.imported.tasks).toBe(3);

      // Verify hierarchy is maintained
      const tasks = await prisma.task.findMany({
        where: { list: { board: { project: { name: 'Jira Test Project' } } } },
        include: { parent: true, subtasks: true },
        orderBy: { title: 'asc' }
      });

      expect(tasks).toHaveLength(3);
      
      const epic = tasks.find(t => t.title === 'Epic: User Management');
      const story = tasks.find(t => t.title === 'User Registration');
      const subtask = tasks.find(t => t.title === 'Validate email format');

      expect(epic).toBeDefined();
      expect(story).toBeDefined();
      expect(subtask).toBeDefined();
      expect(subtask!.parentId).toBe(story!.id);
    });
  });

  describe('Import Preview and Validation', () => {
    it('should provide accurate preview for CSV import', async () => {
      const csvData = `Title,Description,Status,Priority,Project
Preview Task 1,Preview description 1,TODO,HIGH,Preview Project
Preview Task 2,Preview description 2,DONE,MEDIUM,Preview Project`;

      const previewResponse = await request(app)
        .post('/api/import/preview')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          data: csvData,
          options: {
            format: 'csv',
            createMissingProjects: true,
            createMissingBoards: true,
            createMissingLists: true
          }
        });

      expect(previewResponse.status).toBe(200);
      expect(previewResponse.body.success).toBe(true);
      expect(previewResponse.body.preview).toHaveLength(2);
      expect(previewResponse.body.preview[0].title).toBe('Preview Task 1');
      expect(previewResponse.body.preview[0].projectName).toBe('Preview Project');
    });

    it('should validate import data and provide detailed feedback', async () => {
      const invalidCsvData = `Title,Description,Status,Priority,Project
,Invalid task with no title,INVALID_STATUS,INVALID_PRIORITY,
Valid Task,Valid description,TODO,HIGH,Valid Project`;

      const validateResponse = await request(app)
        .post('/api/import/validate')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          data: invalidCsvData,
          options: {
            format: 'csv',
            skipInvalidRows: false
          }
        });

      expect(validateResponse.status).toBe(200);
      expect(validateResponse.body.success).toBe(true);
      expect(validateResponse.body.validation.isValid).toBe(false);
      expect(validateResponse.body.validation.errors.length).toBeGreaterThan(0);
      expect(validateResponse.body.validation.warnings.length).toBeGreaterThan(0);
      expect(validateResponse.body.validation.summary.totalRows).toBe(2);
      expect(validateResponse.body.validation.summary.invalidRows).toBe(1);
    });
  });

  describe('Field Mapping Suggestions', () => {
    it('should provide intelligent field mapping suggestions', async () => {
      const headers = ['Task Name', 'Task Description', 'Task Status', 'Task Priority', 'Project Name', 'Assignee Email'];

      const mappingResponse = await request(app)
        .post('/api/import/field-mapping')
        .set('Authorization', `Bearer ${authToken}`)
        .send({ headers });

      expect(mappingResponse.status).toBe(200);
      expect(mappingResponse.body.suggestedMapping).toBeDefined();
      expect(mappingResponse.body.suggestedMapping['Task Name']).toBe('title');
      expect(mappingResponse.body.suggestedMapping['Task Description']).toBe('description');
      expect(mappingResponse.body.suggestedMapping['Task Status']).toBe('status');
      expect(mappingResponse.body.suggestedMapping['Task Priority']).toBe('priority');
      expect(mappingResponse.body.suggestedMapping['Project Name']).toBe('projectName');
      expect(mappingResponse.body.suggestedMapping['Assignee Email']).toBe('assigneeEmail');
      expect(mappingResponse.body.availableFields).toContain('title');
      expect(mappingResponse.body.availableFields).toContain('description');
    });
  });

  describe('Error Handling and Recovery', () => {
    it('should handle partial import failures gracefully', async () => {
      const mixedCsvData = `Title,Description,Status,Priority,Project
Valid Task 1,Description 1,TODO,HIGH,Valid Project
,Missing title task,TODO,HIGH,Valid Project
Valid Task 2,Description 2,DONE,MEDIUM,Valid Project`;

      const importResponse = await request(app)
        .post('/api/import')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          data: mixedCsvData,
          options: {
            format: 'csv',
            skipInvalidRows: true,
            createMissingProjects: true,
            createMissingBoards: true,
            createMissingLists: true
          }
        });

      expect(importResponse.status).toBe(200);
      expect(importResponse.body.success).toBe(true);
      expect(importResponse.body.result.imported.tasks).toBe(2); // Only valid tasks
      expect(importResponse.body.result.validationSummary.skippedRows).toBe(1);
      expect(importResponse.body.result.errors.some((e: any) => e.severity === 'error')).toBe(true);
    });

    it('should provide meaningful error messages for malformed data', async () => {
      const malformedJson = '{ "invalid": json }';

      const importResponse = await request(app)
        .post('/api/import')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          data: malformedJson,
          options: {
            format: 'jira-json'
          }
        });

      expect(importResponse.status).toBe(400);
      expect(importResponse.body.success).toBe(false);
      expect(importResponse.body.result.errors[0].message).toContain('Invalid JSON format');
    });
  });

  describe('Performance and Scalability', () => {
    it('should handle large import operations with progress tracking', async () => {
      // Generate large CSV data
      const headers = 'Title,Description,Status,Priority,Project\n';
      const rows = Array.from({ length: 500 }, (_, i) => 
        `Large Task ${i + 1},Description ${i + 1},TODO,MEDIUM,Large Project`
      ).join('\n');
      const largeCsvData = headers + rows;

      const startTime = Date.now();
      const importResponse = await request(app)
        .post('/api/import')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          data: largeCsvData,
          options: {
            format: 'csv',
            batchSize: 100,
            createMissingProjects: true,
            createMissingBoards: true,
            createMissingLists: true
          }
        });
      const processingTime = Date.now() - startTime;

      expect(importResponse.status).toBe(200);
      expect(importResponse.body.success).toBe(true);
      expect(importResponse.body.result.imported.tasks).toBe(500);
      expect(importResponse.body.result.processingTime).toBeDefined();
      expect(processingTime).toBeLessThan(30000); // Should complete within 30 seconds
    });
  });
});