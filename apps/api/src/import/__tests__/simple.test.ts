import { describe, it, expect } from 'vitest';
import { ImportService } from '../service.js';

describe('ImportService Simple Test', () => {
  it('should create import service instance', () => {
    // Mock prisma client
    const mockPrisma = {} as any;
    const importService = new ImportService(mockPrisma);
    expect(importService).toBeDefined();
  });

  it('should parse CSV line correctly', () => {
    const mockPrisma = {} as any;
    const importService = new ImportService(mockPrisma);
    
    // Access the private method through any cast for testing
    const result = (importService as any).parseCSVLine('value1,value2,value3');
    expect(result).toEqual(['value1', 'value2', 'value3']);
  });

  it('should parse CSV line with quotes', () => {
    const mockPrisma = {} as any;
    const importService = new ImportService(mockPrisma);
    
    const result = (importService as any).parseCSVLine('"value with, comma","normal value"');
    expect(result).toEqual(['value with, comma', 'normal value']);
  });

  it('should generate default field mapping', () => {
    const mockPrisma = {} as any;
    const importService = new ImportService(mockPrisma);
    
    const headers = ['Task Title', 'Description', 'Project Name'];
    const mapping = (importService as any).getDefaultFieldMapping(headers);
    
    expect(mapping['Task Title']).toBe('title');
    expect(mapping['Description']).toBe('description');
    expect(mapping['Project Name']).toBe('projectName');
  });

  it('should map status values', () => {
    const mockPrisma = {} as any;
    const importService = new ImportService(mockPrisma);
    
    expect((importService as any).mapStatus('To Do')).toBe('TODO');
    expect((importService as any).mapStatus('In Progress')).toBe('IN_PROGRESS');
    expect((importService as any).mapStatus('Done')).toBe('DONE');
    expect((importService as any).mapStatus('Blocked')).toBe('BLOCKED');
    expect((importService as any).mapStatus('Unknown Status')).toBe(null);
  });

  it('should map priority values', () => {
    const mockPrisma = {} as any;
    const importService = new ImportService(mockPrisma);
    
    expect((importService as any).mapPriority('Low')).toBe('LOW');
    expect((importService as any).mapPriority('Medium')).toBe('MEDIUM');
    expect((importService as any).mapPriority('High')).toBe('HIGH');
    expect((importService as any).mapPriority('Urgent')).toBe('URGENT');
    expect((importService as any).mapPriority('Unknown Priority')).toBe(null);
  });

  it('should create job ID with correct format', async () => {
    const mockPrisma = {} as any;
    const importService = new ImportService(mockPrisma);
    
    const jobId = await importService.createImportJob('orgId', 'userId', 'data', { format: 'csv' });
    expect(jobId).toMatch(/^import_\d+_[a-z0-9]+$/);
  });

  it('should return job status', async () => {
    const mockPrisma = {} as any;
    const importService = new ImportService(mockPrisma);
    
    const status = await importService.getImportJobStatus('import_123_abc');
    expect(status.status).toBe('completed');
    expect(status.progress).toBe(100);
  });
});
