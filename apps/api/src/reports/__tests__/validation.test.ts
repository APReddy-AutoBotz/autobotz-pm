import { describe, it, expect } from 'vitest';
import {
  reportQuerySchema,
  overdueReportSchema,
  weeklyReportSchema,
  blockedReportSchema,
} from '../validation.js';

describe('Report Validation Schemas', () => {
  describe('reportQuerySchema', () => {
    it('should validate with default values', () => {
      const result = reportQuerySchema.safeParse({});
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data).toEqual({
          page: 1,
          limit: 50,
          sortBy: 'dueDate',
          sortOrder: 'asc',
        });
      }
    });

    it('should validate with custom values', () => {
      const validData = {
        page: '2',
        limit: '25',
        sortBy: 'priority',
        sortOrder: 'desc',
        projectId: 'project-123',
        assigneeId: 'user-456',
        priority: 'HIGH',
        status: 'IN_PROGRESS',
      };

      const result = reportQuerySchema.safeParse(validData);
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data).toEqual({
          page: 2,
          limit: 25,
          sortBy: 'priority',
          sortOrder: 'desc',
          projectId: 'project-123',
          assigneeId: 'user-456',
          priority: 'HIGH',
          status: 'IN_PROGRESS',
        });
      }
    });

    it('should reject invalid sortBy values', () => {
      const invalidData = {
        sortBy: 'invalid-field',
      };

      const result = reportQuerySchema.safeParse(invalidData);
      expect(result.success).toBe(false);
    });

    it('should reject invalid sortOrder values', () => {
      const invalidData = {
        sortOrder: 'invalid-order',
      };

      const result = reportQuerySchema.safeParse(invalidData);
      expect(result.success).toBe(false);
    });

    it('should reject invalid priority values', () => {
      const invalidData = {
        priority: 'INVALID_PRIORITY',
      };

      const result = reportQuerySchema.safeParse(invalidData);
      expect(result.success).toBe(false);
    });

    it('should reject invalid status values', () => {
      const invalidData = {
        status: 'INVALID_STATUS',
      };

      const result = reportQuerySchema.safeParse(invalidData);
      expect(result.success).toBe(false);
    });

    it('should reject non-numeric page values', () => {
      const invalidData = {
        page: 'not-a-number',
      };

      const result = reportQuerySchema.safeParse(invalidData);
      expect(result.success).toBe(false);
    });

    it('should reject non-numeric limit values', () => {
      const invalidData = {
        limit: 'not-a-number',
      };

      const result = reportQuerySchema.safeParse(invalidData);
      expect(result.success).toBe(false);
    });
  });

  describe('overdueReportSchema', () => {
    it('should validate with default daysOverdue', () => {
      const result = overdueReportSchema.safeParse({});
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.daysOverdue).toBe(0);
      }
    });

    it('should validate with custom daysOverdue', () => {
      const validData = {
        daysOverdue: '7',
      };

      const result = overdueReportSchema.safeParse(validData);
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.daysOverdue).toBe(7);
      }
    });

    it('should reject non-numeric daysOverdue', () => {
      const invalidData = {
        daysOverdue: 'not-a-number',
      };

      const result = overdueReportSchema.safeParse(invalidData);
      expect(result.success).toBe(false);
    });

    it('should inherit all base query schema validations', () => {
      const validData = {
        page: '2',
        limit: '25',
        sortBy: 'priority',
        sortOrder: 'desc',
        daysOverdue: '3',
        projectId: 'project-123',
      };

      const result = overdueReportSchema.safeParse(validData);
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data).toEqual({
          page: 2,
          limit: 25,
          sortBy: 'priority',
          sortOrder: 'desc',
          daysOverdue: 3,
          projectId: 'project-123',
        });
      }
    });
  });

  describe('weeklyReportSchema', () => {
    it('should validate with default weekOffset', () => {
      const result = weeklyReportSchema.safeParse({});
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.weekOffset).toBe(0);
      }
    });

    it('should validate with positive weekOffset', () => {
      const validData = {
        weekOffset: '2',
      };

      const result = weeklyReportSchema.safeParse(validData);
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.weekOffset).toBe(2);
      }
    });

    it('should validate with negative weekOffset', () => {
      const validData = {
        weekOffset: '-1',
      };

      const result = weeklyReportSchema.safeParse(validData);
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.weekOffset).toBe(-1);
      }
    });

    it('should reject non-numeric weekOffset', () => {
      const invalidData = {
        weekOffset: 'not-a-number',
      };

      const result = weeklyReportSchema.safeParse(invalidData);
      expect(result.success).toBe(false);
    });

    it('should inherit all base query schema validations', () => {
      const validData = {
        page: '1',
        limit: '100',
        sortBy: 'createdAt',
        sortOrder: 'desc',
        weekOffset: '-2',
        assigneeId: 'user-789',
      };

      const result = weeklyReportSchema.safeParse(validData);
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data).toEqual({
          page: 1,
          limit: 100,
          sortBy: 'createdAt',
          sortOrder: 'desc',
          weekOffset: -2,
          assigneeId: 'user-789',
        });
      }
    });
  });

  describe('blockedReportSchema', () => {
    it('should validate without blockedSince', () => {
      const result = blockedReportSchema.safeParse({});
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.blockedSince).toBeUndefined();
      }
    });

    it('should validate with valid datetime', () => {
      const validData = {
        blockedSince: '2024-01-15T10:30:00.000Z',
      };

      const result = blockedReportSchema.safeParse(validData);
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.blockedSince).toBe('2024-01-15T10:30:00.000Z');
      }
    });

    it('should reject invalid datetime format', () => {
      const invalidData = {
        blockedSince: 'invalid-date',
      };

      const result = blockedReportSchema.safeParse(invalidData);
      expect(result.success).toBe(false);
    });

    it('should inherit all base query schema validations', () => {
      const validData = {
        page: '3',
        limit: '20',
        sortBy: 'updatedAt',
        sortOrder: 'asc',
        blockedSince: '2024-01-01T00:00:00.000Z',
        status: 'BLOCKED',
      };

      const result = blockedReportSchema.safeParse(validData);
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data).toEqual({
          page: 3,
          limit: 20,
          sortBy: 'updatedAt',
          sortOrder: 'asc',
          blockedSince: '2024-01-01T00:00:00.000Z',
          status: 'BLOCKED',
        });
      }
    });
  });

  describe('edge cases', () => {
    it('should handle zero values correctly', () => {
      const validData = {
        page: '0',
        limit: '0',
        daysOverdue: '0',
        weekOffset: '0',
      };

      const result = overdueReportSchema.safeParse(validData);
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data).toMatchObject({
          page: 0,
          limit: 0,
          daysOverdue: 0,
        });
      }
    });

    it('should handle large numbers correctly', () => {
      const validData = {
        page: '999999',
        limit: '999999',
        daysOverdue: '365',
        weekOffset: '52',
      };

      const result = overdueReportSchema.safeParse(validData);
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data).toMatchObject({
          page: 999999,
          limit: 999999,
          daysOverdue: 365,
        });
      }
    });
  });
});
