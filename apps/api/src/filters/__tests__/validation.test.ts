import { describe, it, expect } from 'vitest';
import {
  TaskFilterSchema,
  CreateSavedViewSchema,
} from '../validation.js';

describe('Filter Validation', () => {
  describe('TaskFilterSchema', () => {
    it('should validate empty filter', () => {
      const result = TaskFilterSchema.safeParse({});
      expect(result.success).toBe(true);
    });

    it('should validate assigneeId filter', () => {
      const result = TaskFilterSchema.safeParse({
        assigneeId: 'user123',
      });
      expect(result.success).toBe(true);
      expect(result.data?.assigneeId).toBe('user123');
    });

    it('should validate status filter', () => {
      const result = TaskFilterSchema.safeParse({
        status: 'IN_PROGRESS',
      });
      expect(result.success).toBe(true);
      expect(result.data?.status).toBe('IN_PROGRESS');
    });

    it('should reject invalid status', () => {
      const result = TaskFilterSchema.safeParse({
        status: 'INVALID_STATUS',
      });
      expect(result.success).toBe(false);
    });
  });

  describe('CreateSavedViewSchema', () => {
    it('should validate valid saved view creation', () => {
      const result = CreateSavedViewSchema.safeParse({
        name: 'My View',
        description: 'A test view',
        filters: {
          status: 'TODO',
          priority: 'HIGH',
        },
        isShared: true,
      });
      expect(result.success).toBe(true);
      expect(result.data?.name).toBe('My View');
      expect(result.data?.isShared).toBe(true);
    });

    it('should reject empty name', () => {
      const result = CreateSavedViewSchema.safeParse({
        name: '',
        filters: {},
      });
      expect(result.success).toBe(false);
    });
  });
});
