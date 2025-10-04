import { describe, it, expect } from 'vitest';
import { importOptionsSchema, importDataSchema, importJobSchema } from '../validation.js';

describe('Import Validation', () => {
  describe('importOptionsSchema', () => {
    it('should validate valid import options', () => {
      const validOptions = {
        format: 'csv',
        preview: true,
        fieldMapping: {
          'Task Name': 'title',
          'Description': 'description'
        },
        createMissingProjects: true,
        createMissingBoards: false,
        createMissingLists: true
      };

      const result = importOptionsSchema.parse(validOptions);
      expect(result).toEqual(validOptions);
    });

    it('should apply default values', () => {
      const minimalOptions = {
        format: 'csv'
      };

      const result = importOptionsSchema.parse(minimalOptions);
      expect(result.format).toBe('csv');
      expect(result.preview).toBe(false);
      expect(result.createMissingProjects).toBe(true);
      expect(result.createMissingBoards).toBe(true);
      expect(result.createMissingLists).toBe(true);
    });

    it('should reject invalid format', () => {
      const invalidOptions = {
        format: 'xml'
      };

      expect(() => importOptionsSchema.parse(invalidOptions)).toThrow();
    });

    it('should validate field mapping', () => {
      const validOptions = {
        format: 'csv',
        fieldMapping: {
          'header1': 'field1',
          'header2': 'field2'
        }
      };

      const result = importOptionsSchema.parse(validOptions);
      expect(result.fieldMapping).toEqual({
        'header1': 'field1',
        'header2': 'field2'
      });
    });

    it('should reject invalid field mapping', () => {
      const invalidOptions = {
        format: 'csv',
        fieldMapping: {
          'header1': 123 // should be string
        }
      };

      expect(() => importOptionsSchema.parse(invalidOptions)).toThrow();
    });
  });

  describe('importDataSchema', () => {
    it('should validate import data with options', () => {
      const validData = {
        data: 'title,description\nTask 1,Description 1',
        options: {
          format: 'csv',
          preview: false
        }
      };

      const result = importDataSchema.parse(validData);
      expect(result.data).toBe(validData.data);
      expect(result.options.format).toBe('csv');
      expect(result.options.preview).toBe(false);
    });

    it('should require data field', () => {
      const invalidData = {
        options: {
          format: 'csv'
        }
      };

      expect(() => importDataSchema.parse(invalidData)).toThrow();
    });

    it('should reject empty data', () => {
      const invalidData = {
        data: '',
        options: {
          format: 'csv'
        }
      };

      expect(() => importDataSchema.parse(invalidData)).toThrow();
    });

    it('should require options field', () => {
      const invalidData = {
        data: 'some data'
      };

      expect(() => importDataSchema.parse(invalidData)).toThrow();
    });
  });

  describe('importJobSchema', () => {
    it('should validate import job', () => {
      const validJob = {
        data: 'title,description\nTask 1,Description 1',
        options: {
          format: 'trello-json',
          createMissingProjects: false
        }
      };

      const result = importJobSchema.parse(validJob);
      expect(result.data).toBe(validJob.data);
      expect(result.options.format).toBe('trello-json');
      expect(result.options.createMissingProjects).toBe(false);
    });

    it('should have same validation as importDataSchema', () => {
      const invalidJob = {
        data: '',
        options: {
          format: 'csv'
        }
      };

      expect(() => importJobSchema.parse(invalidJob)).toThrow();
    });
  });
});
