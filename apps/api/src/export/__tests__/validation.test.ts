import { describe, it, expect } from 'vitest';
import { exportOptionsSchema, exportJobSchema } from '../validation.js';

describe('Export Validation', () => {
  describe('exportOptionsSchema', () => {
    it('should validate valid export options', () => {
      const validOptions = {
        format: 'json',
        includeProjects: true,
        includeBoards: true,
        includeTasks: true,
        includeComments: false,
        includeAttachments: false,
        projectIds: ['project1', 'project2'],
        boardIds: ['board1']
      };

      const result = exportOptionsSchema.parse(validOptions);
      expect(result).toEqual(validOptions);
    });

    it('should apply default values', () => {
      const minimalOptions = {};

      const result = exportOptionsSchema.parse(minimalOptions);
      expect(result.format).toBe('json');
      expect(result.includeProjects).toBe(true);
      expect(result.includeBoards).toBe(true);
      expect(result.includeTasks).toBe(true);
      expect(result.includeComments).toBe(true);
      expect(result.includeAttachments).toBe(false);
    });

    it('should reject invalid format', () => {
      const invalidOptions = {
        format: 'xml'
      };

      expect(() => exportOptionsSchema.parse(invalidOptions)).toThrow();
    });

    it('should validate array fields', () => {
      const validOptions = {
        projectIds: ['valid-id-1', 'valid-id-2'],
        boardIds: []
      };

      const result = exportOptionsSchema.parse(validOptions);
      expect(result.projectIds).toEqual(['valid-id-1', 'valid-id-2']);
      expect(result.boardIds).toEqual([]);
    });

    it('should reject invalid array items', () => {
      const invalidOptions = {
        projectIds: ['valid-id', 123] // number in string array
      };

      expect(() => exportOptionsSchema.parse(invalidOptions)).toThrow();
    });
  });

  describe('exportJobSchema', () => {
    it('should validate export job with options', () => {
      const validJob = {
        options: {
          format: 'csv',
          includeProjects: true,
          includeTasks: false
        }
      };

      const result = exportJobSchema.parse(validJob);
      expect(result.options.format).toBe('csv');
      expect(result.options.includeProjects).toBe(true);
      expect(result.options.includeTasks).toBe(false);
    });

    it('should require options field', () => {
      const invalidJob = {};

      expect(() => exportJobSchema.parse(invalidJob)).toThrow();
    });

    it('should validate nested options schema', () => {
      const invalidJob = {
        options: {
          format: 'invalid-format'
        }
      };

      expect(() => exportJobSchema.parse(invalidJob)).toThrow();
    });
  });
});
