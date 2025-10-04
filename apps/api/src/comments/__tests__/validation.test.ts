import { describe, it, expect } from 'vitest';
import {
  createCommentSchema,
  updateCommentSchema,
  getCommentsQuerySchema
} from '../validation';

describe('Comment Validation', () => {
  describe('createCommentSchema', () => {
    it('should validate valid comment creation data', () => {
      const validData = {
        content: 'This is a test comment with @mention',
        taskId: 'clp123456789abcdef'
      };

      const result = createCommentSchema.parse(validData);
      expect(result).toEqual(validData);
    });

    it('should reject empty content', () => {
      const invalidData = {
        content: '',
        taskId: 'clp123456789abcdef'
      };

      expect(() => createCommentSchema.parse(invalidData)).toThrow('Content is required');
    });

    it('should reject content that is too long', () => {
      const invalidData = {
        content: 'a'.repeat(10001),
        taskId: 'clp123456789abcdef'
      };

      expect(() => createCommentSchema.parse(invalidData)).toThrow('Content must be less than 10000 characters');
    });

    it('should reject invalid task ID format', () => {
      const invalidData = {
        content: 'Valid content',
        taskId: 'invalid-id'
      };

      expect(() => createCommentSchema.parse(invalidData)).toThrow('Invalid task ID format');
    });

    it('should reject missing required fields', () => {
      expect(() => createCommentSchema.parse({})).toThrow();
      expect(() => createCommentSchema.parse({ content: 'test' })).toThrow();
      expect(() => createCommentSchema.parse({ taskId: 'clp123456789abcdef' })).toThrow();
    });
  });

  describe('updateCommentSchema', () => {
    it('should validate valid comment update data', () => {
      const validData = {
        content: 'Updated comment content'
      };

      const result = updateCommentSchema.parse(validData);
      expect(result).toEqual(validData);
    });

    it('should reject empty content', () => {
      const invalidData = {
        content: ''
      };

      expect(() => updateCommentSchema.parse(invalidData)).toThrow('Content is required');
    });

    it('should reject content that is too long', () => {
      const invalidData = {
        content: 'a'.repeat(10001)
      };

      expect(() => updateCommentSchema.parse(invalidData)).toThrow('Content must be less than 10000 characters');
    });
  });

  describe('getCommentsQuerySchema', () => {
    it('should validate valid query parameters', () => {
      const validQuery = {
        page: '1',
        limit: '25',
        taskId: 'clp123456789abcdef'
      };

      const result = getCommentsQuerySchema.parse(validQuery);
      expect(result).toEqual({
        page: 1,
        limit: 25,
        taskId: 'clp123456789abcdef'
      });
    });

    it('should use default values for missing parameters', () => {
      const result = getCommentsQuerySchema.parse({});
      expect(result).toEqual({
        page: 1,
        limit: 50
      });
    });

    it('should reject invalid page numbers', () => {
      expect(() => getCommentsQuerySchema.parse({ page: '0' })).toThrow('Page must be between 1 and 1000');
      expect(() => getCommentsQuerySchema.parse({ page: '1001' })).toThrow('Page must be between 1 and 1000');
    });

    it('should reject invalid limit values', () => {
      expect(() => getCommentsQuerySchema.parse({ limit: '0' })).toThrow('Limit must be between 1 and 100');
      expect(() => getCommentsQuerySchema.parse({ limit: '101' })).toThrow('Limit must be between 1 and 100');
    });

    it('should reject invalid task ID format', () => {
      expect(() => getCommentsQuerySchema.parse({ taskId: 'invalid-id' })).toThrow('Invalid task ID format');
    });

    it('should handle string to number conversion', () => {
      const result = getCommentsQuerySchema.parse({
        page: '5',
        limit: '10'
      });

      expect(result.page).toBe(5);
      expect(result.limit).toBe(10);
      expect(typeof result.page).toBe('number');
      expect(typeof result.limit).toBe('number');
    });
  });
});
