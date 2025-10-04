import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { PrismaClient } from '@prisma/client';
import { ImportService } from '../service.js';

describe('ImportService', () => {
  let prisma: PrismaClient;
  let importService: ImportService;
  let testOrgId: string;
  let testUserId: string;

  beforeEach(async () => {
    prisma = new PrismaClient();
    importService = new ImportService(prisma);

    // Create test organization
    const org = await prisma.organization.create({
      data: { name: 'Test Import Org' }
    });
    testOrgId = org.id;

    // Create test user
    const user = await prisma.user.create({
      data: {
        email: 'import@test.com',
        passwordHash: 'hash',
        name: 'Import User',
        orgId: testOrgId
      }
    });
    testUserId = user.id;
  });

  afterEach(async () => {
    await prisma.task.deleteMany();
    await prisma.list.deleteMany();
    await prisma.board.deleteMany();
    await prisma.project.deleteMany();
    await prisma.user.deleteMany();
    await prisma.organization.deleteMany();
    await prisma.$disconnect();
  });

  describe('CSV Import', () => {
    it('should import CSV data successfully', async () => {
      const csvData = `title,description,projectName,status,priority
Task 1,Description 1,Test Project,TODO,HIGH
Task 2,Description 2,Test Project,IN_PROGRESS,MEDIUM`;

      const options = {
        format: 'csv' as const,
        createMissingProjects: true,
        createMissingBoards: true,
        createMissingLists: true
      };

      const result = await importService.importData(testOrgId, testUserId, csvData, options);

      expect(result.success).toBe(true);
      expect(result.imported.projects).toBe(1);
      expect(result.imported.boards).toBe(1);
      expect(result.imported.lists).toBe(1);
      expect(result.imported.tasks).toBe(2);
      expect(result.errors).toHaveLength(0);
    });

    it('should preview CSV data without importing', async () => {
      const csvData = `title,description,projectName
Task 1,Description 1,Test Project
Task 2,Description 2,Test Project`;

      const options = {
        format: 'csv' as const,
        preview: true
      };

      const result = await importService.importData(testOrgId, testUserId, csvData, options);

      expect(result.success).toBe(true);
      expect(result.preview).toHaveLength(2);
      expect(result.preview![0]).toMatchObject({
        title: 'Task 1',
        description: 'Description 1',
        projectName: 'Test Project'
      });
      expect(result.imported.tasks).toBe(0); // No actual import in preview mode
    });

    it('should handle CSV parsing errors', async () => {
      const csvData = `title,description
Task 1,Description 1
Task 2`; // Missing column

      const options = {
        format: 'csv' as const,
        createMissingProjects: true
      };

      const result = await importService.importData(testOrgId, testUserId, csvData, options);

      expect(result.errors.length).toBeGreaterThan(0);
      expect(result.errors[0].message).toContain('columns');
    });

    it('should validate required fields', async () => {
      const csvData = `description,status
Description 1,TODO`; // Missing title

      const options = {
        format: 'csv' as const
      };

      const result = await importService.importData(testOrgId, testUserId, csvData, options);

      expect(result.success).toBe(false);
      expect(result.errors[0].message).toContain('Missing required fields');
    });
  });

  describe('Trello JSON Import', () => {
    it('should import Trello JSON successfully', async () => {
      const trelloData = {
        id: 'board1',
        name: 'Test Trello Board',
        desc: 'Test board description',
        lists: [
          { id: 'list1', name: 'To Do', pos: 1, closed: false },
          { id: 'list2', name: 'Done', pos: 2, closed: false }
        ],
        cards: [
          {
            id: 'card1',
            name: 'Test Card 1',
            desc: 'Card description',
            idList: 'list1',
            pos: 1,
            closed: false,
            due: '2024-12-31T23:59:59.000Z'
          },
          {
            id: 'card2',
            name: 'Test Card 2',
            idList: 'list2',
            pos: 1,
            closed: false,
            checklists: [{
              name: 'Checklist',
              checkItems: [
                { name: 'Subtask 1', state: 'complete' },
                { name: 'Subtask 2', state: 'incomplete' }
              ]
            }]
          }
        ]
      };

      const options = {
        format: 'trello-json' as const,
        createMissingProjects: true
      };

      const result = await importService.importData(
        testOrgId, 
        testUserId, 
        JSON.stringify(trelloData), 
        options
      );

      expect(result.success).toBe(true);
      expect(result.imported.projects).toBe(1);
      expect(result.imported.boards).toBe(1);
      expect(result.imported.lists).toBe(2);
      expect(result.imported.tasks).toBe(4); // 2 cards + 2 subtasks
    });

    it('should preview Trello JSON without importing', async () => {
      const trelloData = {
        id: 'board1',
        name: 'Test Trello Board',
        lists: [
          { id: 'list1', name: 'To Do', pos: 1, closed: false }
        ],
        cards: [
          { id: 'card1', name: 'Test Card', idList: 'list1', pos: 1, closed: false }
        ]
      };

      const options = {
        format: 'trello-json' as const,
        preview: true
      };

      const result = await importService.importData(
        testOrgId, 
        testUserId, 
        JSON.stringify(trelloData), 
        options
      );

      expect(result.success).toBe(true);
      expect(result.preview).toBeDefined();
      expect(result.preview!.boardName).toBe('Test Trello Board');
      expect(result.preview!.listsCount).toBe(1);
      expect(result.preview!.cardsCount).toBe(1);
      expect(result.imported.tasks).toBe(0); // No actual import in preview mode
    });

    it('should handle invalid Trello JSON', async () => {
      const invalidJson = '{ invalid json }';

      const options = {
        format: 'trello-json' as const
      };

      const result = await importService.importData(testOrgId, testUserId, invalidJson, options);

      expect(result.success).toBe(false);
      expect(result.errors[0].message).toContain('Invalid JSON format');
    });
  });

  describe('Field Mapping', () => {
    it('should generate default field mapping', async () => {
      const headers = ['Task Title', 'Task Description', 'Project Name', 'Status', 'Priority'];
      const mapping = (importService as any).getDefaultFieldMapping(headers);

      expect(mapping['Task Title']).toBe('title');
      expect(mapping['Task Description']).toBe('description');
      expect(mapping['Project Name']).toBe('projectName');
      expect(mapping['Status']).toBe('status');
      expect(mapping['Priority']).toBe('priority');
    });

    it('should map status values correctly', async () => {
      expect((importService as any).mapStatus('To Do')).toBe('TODO');
      expect((importService as any).mapStatus('In Progress')).toBe('IN_PROGRESS');
      expect((importService as any).mapStatus('Done')).toBe('DONE');
      expect((importService as any).mapStatus('Blocked')).toBe('BLOCKED');
      expect((importService as any).mapStatus('Unknown')).toBe(null);
    });

    it('should map priority values correctly', async () => {
      expect((importService as any).mapPriority('Low')).toBe('LOW');
      expect((importService as any).mapPriority('Medium')).toBe('MEDIUM');
      expect((importService as any).mapPriority('High')).toBe('HIGH');
      expect((importService as any).mapPriority('Urgent')).toBe('URGENT');
      expect((importService as any).mapPriority('Unknown')).toBe(null);
    });
  });

  describe('CSV Parsing', () => {
    it('should parse simple CSV line', async () => {
      const line = 'value1,value2,value3';
      const result = (importService as any).parseCSVLine(line);
      expect(result).toEqual(['value1', 'value2', 'value3']);
    });

    it('should parse CSV line with quotes', async () => {
      const line = '"value with, comma","value with ""quotes""",simple';
      const result = (importService as any).parseCSVLine(line);
      expect(result).toEqual(['value with, comma', 'value with "quotes"', 'simple']);
    });

    it('should handle empty values', async () => {
      const line = 'value1,,value3';
      const result = (importService as any).parseCSVLine(line);
      expect(result).toEqual(['value1', '', 'value3']);
    });
  });

  describe('Job Management', () => {
    it('should create import job', async () => {
      const options = {
        format: 'csv' as const,
        createMissingProjects: true
      };

      const jobId = await importService.createImportJob(testOrgId, testUserId, 'data', options);

      expect(jobId).toMatch(/^import_\d+_[a-z0-9]+$/);
    });

    it('should get import job status', async () => {
      const jobId = 'import_1234567890_abcdef';
      
      const status = await importService.getImportJobStatus(jobId);

      expect(status.status).toBe('completed');
      expect(status.progress).toBe(100);
    });
  });
});
