import { describe, it, expect } from 'vitest';
import { ExportService } from '../service.js';

describe('ExportService Simple Test', () => {
  it('should create export service instance', () => {
    // Mock prisma client
    const mockPrisma = {} as any;
    const exportService = new ExportService(mockPrisma);
    expect(exportService).toBeDefined();
  });

  it('should generate CSV from data', () => {
    const mockPrisma = {} as any;
    const exportService = new ExportService(mockPrisma);
    
    // Access the private method through any cast for testing
    const csvData = (exportService as any).convertToCSV(
      [{ name: 'John', age: 30 }, { name: 'Jane', age: 25 }],
      ['name', 'age']
    );
    
    expect(csvData).toBe('name,age\nJohn,30\nJane,25');
  });

  it('should handle CSV escaping', () => {
    const mockPrisma = {} as any;
    const exportService = new ExportService(mockPrisma);
    
    const csvData = (exportService as any).convertToCSV(
      [{ name: 'John, Jr.', description: 'Has "quotes"' }],
      ['name', 'description']
    );
    
    expect(csvData).toBe('name,description\n"John, Jr.","Has ""quotes"""');
  });
});
