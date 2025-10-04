import { describe, it, expect } from 'vitest';
import { ImportService } from '../service.js';

// Mock PrismaClient
const mockPrisma = {
  organization: {
    findUnique: () => Promise.resolve({ id: 'org1', name: 'Test Org' })
  },
  project: {
    findFirst: () => Promise.resolve(null),
    create: () => Promise.resolve({ id: 'proj1', name: 'Test Project' })
  },
  board: {
    create: () => Promise.resolve({ id: 'board1', name: 'Test Board' })
  },
  list: {
    findFirst: () => Promise.resolve(null),
    create: () => Promise.resolve({ id: 'list1', name: 'To Do' })
  },
  task: {
    findFirst: () => Promise.resolve({ position: 0 }),
    create: () => Promise.resolve({ id: 'task1', title: 'Test Task' })
  },
  user: {
    findFirst: () => Promise.resolve({ id: 'user1', email: 'test@example.com' })
  }
} as any;

describe('Enhanced Import Service - Simple Tests', () => {
  const importService = new ImportService(mockPrisma);

  describe('CSV Import with Enhanced Validation', () => {
    it('should validate CSV structure and provide detailed feedback', async () => {
      const csvData = `Title,Description,Status,Priority,Project
Task 1,Description 1,TODO,HIGH,Project A
,Description 2,TODO,MEDIUM,Project A
Task 3,Description 3,INVALID_STATUS,INVALID_PRIORITY,Project A`;

      const result = await importService.importData('org1', 'user1', csvData, {
        format: 'csv',
        validateOnly: true,
        skipInvalidRows: false
      });

      expect(result.validationSummary).toBeDefined();
      expect(result.validationSummary!.totalRows).toBe(3);
      expect(result.errors.length).toBeGreaterThan(0);
      
      // Should have error for missing title
      const titleError = result.errors.find(e => e.message.includes('Task title is required'));
      expect(titleError).toBeDefined();
      expect(titleError!.severity).toBe('error');
      
      // Should have warnings for invalid status/priority
      const statusWarning = result.errors.find(e => e.message.includes('Unknown status'));
      expect(statusWarning).toBeDefined();
      expect(statusWarning!.severity).toBe('warning');
    });

    it('should provide processing time metrics', async () => {
      const csvData = `Title,Project\nTask 1,Project A\nTask 2,Project A`;

      const result = await importService.importData('org1', 'user1', csvData, {
        format: 'csv',
        createMissingProjects: true,
        createMissingBoards: true,
        createMissingLists: true
      });

      expect(result.processingTime).toBeDefined();
      expect(result.processingTime).toBeGreaterThan(0);
      expect(result.success).toBe(true);
    });

    it('should handle timeout for large imports', async () => {
      const csvData = `Title,Project\n${'Task,Project\n'.repeat(100)}`;

      const result = await importService.importData('org1', 'user1', csvData, {
        format: 'csv',
        timeout: 1, // Very short timeout
        createMissingProjects: true,
        createMissingBoards: true,
        createMissingLists: true
      });

      expect(result.success).toBe(false);
      expect(result.errors.some(e => e.message.includes('timeout'))).toBe(true);
    });
  });

  describe('Jira JSON Import', () => {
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

      const result = await importService.importData('org1', 'user1', JSON.stringify(jiraData), {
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

    it('should handle invalid JSON format', async () => {
      const invalidJson = '{ invalid json }';

      const result = await importService.importData('org1', 'user1', invalidJson, {
        format: 'jira-json'
      });

      expect(result.success).toBe(false);
      expect(result.errors[0].message).toContain('Invalid JSON format');
      expect(result.errors[0].severity).toBe('error');
    });
  });

  describe('Field Mapping and Transformation', () => {
    it('should transform field values correctly', () => {
      const service = importService as any;
      
      // Test date parsing
      expect(service.parseDate('2024-12-31')).toBeInstanceOf(Date);
      expect(service.parseDate('12/31/2024')).toBeInstanceOf(Date);
      expect(service.parseDate('invalid-date')).toBeNull();
      
      // Test email validation
      expect(service.isValidEmail('test@example.com')).toBe(true);
      expect(service.isValidEmail('invalid-email')).toBe(false);
      
      // Test status mapping
      expect(service.mapStatus('todo')).toBe('TODO');
      expect(service.mapStatus('in progress')).toBe('IN_PROGRESS');
      expect(service.mapStatus('done')).toBe('DONE');
      expect(service.mapStatus('blocked')).toBe('BLOCKED');
      
      // Test priority mapping
      expect(service.mapPriority('low')).toBe('LOW');
      expect(service.mapPriority('medium')).toBe('MEDIUM');
      expect(service.mapPriority('high')).toBe('HIGH');
      expect(service.mapPriority('urgent')).toBe('URGENT');
    });
  });

  describe('Enhanced Error Handling', () => {
    it('should provide detailed validation warnings', async () => {
      const csvData = `Title,Description,Status,Priority,Project,Assignee Email,Due Date
Task 1,Description 1,UNKNOWN_STATUS,UNKNOWN_PRIORITY,Project A,invalid-email,invalid-date`;

      const result = await importService.importData('org1', 'user1', csvData, {
        format: 'csv',
        validateOnly: true
      });

      const warnings = result.errors.filter(e => e.severity === 'warning');
      expect(warnings.some(w => w.message.includes('Invalid email format'))).toBe(true);
      expect(warnings.some(w => w.message.includes('Invalid date format'))).toBe(true);
      expect(warnings.some(w => w.message.includes('Unknown status'))).toBe(true);
      expect(warnings.some(w => w.message.includes('Unknown priority'))).toBe(true);
    });

    it('should skip invalid rows when configured', async () => {
      const csvData = `Title,Description,Status,Priority,Project
Task 1,Description 1,TODO,HIGH,Project A
,Description 2,DONE,MEDIUM,Project A
Task 3,Description 3,TODO,LOW,Project A`;

      const result = await importService.importData('org1', 'user1', csvData, {
        format: 'csv',
        skipInvalidRows: true,
        createMissingProjects: true,
        createMissingBoards: true,
        createMissingLists: true
      });

      expect(result.success).toBe(true);
      expect(result.validationSummary!.skippedRows).toBe(1);
      expect(result.validationSummary!.validRows).toBe(2);
    });
  });
});