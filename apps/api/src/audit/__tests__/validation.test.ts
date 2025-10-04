import { describe, it, expect } from 'vitest';
import {
  auditLogQuerySchema,
  entityAuditLogSchema,
  auditStatsSchema,
  userActivitySchema,
  archiveLogsSchema
} from '../validation.js';

describe('Audit Validation Schemas', () => {
  describe('auditLogQuerySchema', () => {
    it('should validate valid query parameters', () => {
      const validQuery = {
        action: 'CREATE',
        entityType: 'Task',
        entityId: 'clh123456789',
        userId: 'clh987654321',
        startDate: '2024-01-01T00:00:00.000Z',
        endDate: '2024-01-31T23:59:59.999Z',
        page: '2',
        limit: '25',
        sortBy: 'createdAt',
        sortOrder: 'desc'
      };

      const result = auditLogQuerySchema.parse(validQuery);

      expect(result).toEqual({
        action: 'CREATE',
        entityType: 'Task',
        entityId: 'clh123456789',
        userId: 'clh987654321',
        startDate: new Date('2024-01-01T00:00:00.000Z'),
        endDate: new Date('2024-01-31T23:59:59.999Z'),
        page: 2,
        limit: 25,
        sortBy: 'createdAt',
        sortOrder: 'desc'
      });
    });

    it('should apply default values', () => {
      const result = auditLogQuerySchema.parse({});

      expect(result).toEqual({
        page: 1,
        limit: 50,
        sortBy: 'createdAt',
        sortOrder: 'desc'
      });
    });

    it('should validate action enum', () => {
      expect(() => auditLogQuerySchema.parse({ action: 'INVALID' }))
        .toThrow();

      const validActions = ['CREATE', 'UPDATE', 'DELETE'];
      validActions.forEach(action => {
        expect(() => auditLogQuerySchema.parse({ action }))
          .not.toThrow();
      });
    });

    it('should validate entityType enum', () => {
      expect(() => auditLogQuerySchema.parse({ entityType: 'InvalidEntity' }))
        .toThrow();

      const validEntityTypes = [
        'Organization', 'User', 'Project', 'Board', 'List', 'Task',
        'Comment', 'Attachment', 'CustomField', 'CustomValue',
        'ApiToken', 'SavedView'
      ];

      validEntityTypes.forEach(entityType => {
        expect(() => auditLogQuerySchema.parse({ entityType }))
          .not.toThrow();
      });
    });

    it('should validate CUID format for IDs', () => {
      expect(() => auditLogQuerySchema.parse({ entityId: 'invalid-id' }))
        .toThrow();

      expect(() => auditLogQuerySchema.parse({ userId: 'invalid-id' }))
        .toThrow();

      // Valid CUID format
      expect(() => auditLogQuerySchema.parse({ entityId: 'clh123456789abcdef' }))
        .not.toThrow();
    });

    it('should validate date format', () => {
      expect(() => auditLogQuerySchema.parse({ startDate: 'invalid-date' }))
        .toThrow();

      expect(() => auditLogQuerySchema.parse({ startDate: '2024-01-01T00:00:00.000Z' }))
        .not.toThrow();
    });

    it('should validate pagination limits', () => {
      // Page must be >= 1
      expect(() => auditLogQuerySchema.parse({ page: '0' }))
        .toThrow();

      // Limit must be between 1 and 100
      expect(() => auditLogQuerySchema.parse({ limit: '0' }))
        .toThrow();

      expect(() => auditLogQuerySchema.parse({ limit: '101' }))
        .toThrow();

      expect(() => auditLogQuerySchema.parse({ page: '1', limit: '50' }))
        .not.toThrow();
    });

    it('should validate sortBy and sortOrder', () => {
      expect(() => auditLogQuerySchema.parse({ sortBy: 'invalidField' }))
        .toThrow();

      expect(() => auditLogQuerySchema.parse({ sortOrder: 'invalid' }))
        .toThrow();

      const validSortBy = ['createdAt', 'action', 'entityType'];
      const validSortOrder = ['asc', 'desc'];

      validSortBy.forEach(sortBy => {
        expect(() => auditLogQuerySchema.parse({ sortBy }))
          .not.toThrow();
      });

      validSortOrder.forEach(sortOrder => {
        expect(() => auditLogQuerySchema.parse({ sortOrder }))
          .not.toThrow();
      });
    });
  });

  describe('entityAuditLogSchema', () => {
    it('should validate valid entity audit log parameters', () => {
      const validParams = {
        entityType: 'Task',
        entityId: 'clh123456789',
        limit: '20'
      };

      const result = entityAuditLogSchema.parse(validParams);

      expect(result).toEqual({
        entityType: 'Task',
        entityId: 'clh123456789',
        limit: 20
      });
    });

    it('should apply default limit', () => {
      const result = entityAuditLogSchema.parse({
        entityType: 'Task',
        entityId: 'clh123456789'
      });

      expect(result.limit).toBe(20);
    });

    it('should validate required fields', () => {
      expect(() => entityAuditLogSchema.parse({}))
        .toThrow();

      expect(() => entityAuditLogSchema.parse({ entityType: 'Task' }))
        .toThrow();

      expect(() => entityAuditLogSchema.parse({ entityId: 'clh123456789' }))
        .toThrow();
    });

    it('should validate limit bounds', () => {
      expect(() => entityAuditLogSchema.parse({
        entityType: 'Task',
        entityId: 'clh123456789',
        limit: '0'
      })).toThrow();

      expect(() => entityAuditLogSchema.parse({
        entityType: 'Task',
        entityId: 'clh123456789',
        limit: '101'
      })).toThrow();
    });
  });

  describe('auditStatsSchema', () => {
    it('should validate valid stats parameters', () => {
      const result = auditStatsSchema.parse({ days: '30' });
      expect(result.days).toBe(30);
    });

    it('should apply default days', () => {
      const result = auditStatsSchema.parse({});
      expect(result.days).toBe(30);
    });

    it('should validate days bounds', () => {
      expect(() => auditStatsSchema.parse({ days: '0' }))
        .toThrow();

      expect(() => auditStatsSchema.parse({ days: '366' }))
        .toThrow();

      expect(() => auditStatsSchema.parse({ days: '30' }))
        .not.toThrow();

      expect(() => auditStatsSchema.parse({ days: '365' }))
        .not.toThrow();
    });
  });

  describe('userActivitySchema', () => {
    it('should validate valid user activity parameters', () => {
      const validParams = {
        userId: 'clh123456789',
        limit: '15'
      };

      const result = userActivitySchema.parse(validParams);

      expect(result).toEqual({
        userId: 'clh123456789',
        limit: 15
      });
    });

    it('should apply default limit', () => {
      const result = userActivitySchema.parse({ userId: 'clh123456789' });
      expect(result.limit).toBe(10);
    });

    it('should validate required userId', () => {
      expect(() => userActivitySchema.parse({}))
        .toThrow();

      expect(() => userActivitySchema.parse({ userId: 'invalid-id' }))
        .toThrow();
    });

    it('should validate limit bounds', () => {
      expect(() => userActivitySchema.parse({
        userId: 'clh123456789',
        limit: '0'
      })).toThrow();

      expect(() => userActivitySchema.parse({
        userId: 'clh123456789',
        limit: '51'
      })).toThrow();
    });
  });

  describe('archiveLogsSchema', () => {
    it('should validate valid archive parameters', () => {
      const result = archiveLogsSchema.parse({ retentionDays: '180' });
      expect(result.retentionDays).toBe(180);
    });

    it('should apply default retention days', () => {
      const result = archiveLogsSchema.parse({});
      expect(result.retentionDays).toBe(365);
    });

    it('should validate retention days bounds', () => {
      // Minimum 30 days
      expect(() => archiveLogsSchema.parse({ retentionDays: '29' }))
        .toThrow();

      // Maximum 7 years (2555 days)
      expect(() => archiveLogsSchema.parse({ retentionDays: '2556' }))
        .toThrow();

      expect(() => archiveLogsSchema.parse({ retentionDays: '30' }))
        .not.toThrow();

      expect(() => archiveLogsSchema.parse({ retentionDays: '2555' }))
        .not.toThrow();
    });
  });
});
