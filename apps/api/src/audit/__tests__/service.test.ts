import { describe, it, expect, beforeEach, vi } from 'vitest';
import { PrismaClient } from '@prisma/client';
import { AuditService, createAuditService } from '../service.js';

// Mock Prisma
const mockPrisma = {
  auditLog: {
    findMany: vi.fn(),
    count: vi.fn(),
    deleteMany: vi.fn()
  }
} as unknown as PrismaClient;

describe('AuditService', () => {
  let auditService: AuditService;
  const orgId = 'org123';

  beforeEach(() => {
    auditService = createAuditService(mockPrisma);
    vi.clearAllMocks();
  });

  describe('queryAuditLogs', () => {
    const mockLogs = [
      {
        id: 'log1',
        action: 'CREATE',
        entityType: 'Task',
        entityId: 'task1',
        changes: '{"title":"Test Task"}',
        userId: 'user1',
        orgId: 'org123',
        createdAt: new Date('2024-01-01'),
        user: {
          id: 'user1',
          name: 'John Doe',
          email: 'john@example.com'
        }
      },
      {
        id: 'log2',
        action: 'UPDATE',
        entityType: 'Task',
        entityId: 'task1',
        changes: '{"title":"Updated Task"}',
        userId: 'user1',
        orgId: 'org123',
        createdAt: new Date('2024-01-02'),
        user: {
          id: 'user1',
          name: 'John Doe',
          email: 'john@example.com'
        }
      }
    ];

    it('should query audit logs with default parameters', async () => {
      mockPrisma.auditLog.findMany = vi.fn().mockResolvedValue(mockLogs);
      mockPrisma.auditLog.count = vi.fn().mockResolvedValue(2);

      const result = await auditService.queryAuditLogs(orgId);

      expect(mockPrisma.auditLog.findMany).toHaveBeenCalledWith({
        where: { orgId },
        include: {
          user: {
            select: {
              id: true,
              name: true,
              email: true
            }
          }
        },
        orderBy: { createdAt: 'desc' },
        skip: 0,
        take: 50
      });

      expect(result.logs).toHaveLength(2);
      expect(result.logs[0].changes).toEqual({ title: 'Test Task' });
      expect(result.pagination).toEqual({
        page: 1,
        limit: 50,
        total: 2,
        totalPages: 1,
        hasNext: false,
        hasPrev: false
      });
    });

    it('should apply filters correctly', async () => {
      mockPrisma.auditLog.findMany = vi.fn().mockResolvedValue([]);
      mockPrisma.auditLog.count = vi.fn().mockResolvedValue(0);

      const filters = {
        action: 'CREATE' as const,
        entityType: 'Task' as const,
        entityId: 'task1',
        userId: 'user1',
        startDate: new Date('2024-01-01'),
        endDate: new Date('2024-01-31')
      };

      await auditService.queryAuditLogs(orgId, { filters });

      expect(mockPrisma.auditLog.findMany).toHaveBeenCalledWith({
        where: {
          orgId,
          action: 'CREATE',
          entityType: 'Task',
          entityId: 'task1',
          userId: 'user1',
          createdAt: {
            gte: new Date('2024-01-01'),
            lte: new Date('2024-01-31')
          }
        },
        include: {
          user: {
            select: {
              id: true,
              name: true,
              email: true
            }
          }
        },
        orderBy: { createdAt: 'desc' },
        skip: 0,
        take: 50
      });
    });

    it('should handle pagination correctly', async () => {
      mockPrisma.auditLog.findMany = vi.fn().mockResolvedValue([]);
      mockPrisma.auditLog.count = vi.fn().mockResolvedValue(150);

      const result = await auditService.queryAuditLogs(orgId, {
        page: 2,
        limit: 25
      });

      expect(mockPrisma.auditLog.findMany).toHaveBeenCalledWith({
        where: { orgId },
        include: {
          user: {
            select: {
              id: true,
              name: true,
              email: true
            }
          }
        },
        orderBy: { createdAt: 'desc' },
        skip: 25,
        take: 25
      });

      expect(result.pagination).toEqual({
        page: 2,
        limit: 25,
        total: 150,
        totalPages: 6,
        hasNext: true,
        hasPrev: true
      });
    });

    it('should validate pagination parameters', async () => {
      mockPrisma.auditLog.findMany = vi.fn().mockResolvedValue([]);
      mockPrisma.auditLog.count = vi.fn().mockResolvedValue(0);

      // Test invalid page (should default to 1)
      await auditService.queryAuditLogs(orgId, { page: -1 });
      expect(mockPrisma.auditLog.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ skip: 0 })
      );

      // Test invalid limit (should cap at 100)
      await auditService.queryAuditLogs(orgId, { limit: 200 });
      expect(mockPrisma.auditLog.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ take: 100 })
      );
    });

    it('should handle invalid JSON in changes field', async () => {
      const logsWithInvalidJson = [
        {
          ...mockLogs[0],
          changes: 'invalid json'
        }
      ];

      mockPrisma.auditLog.findMany = vi.fn().mockResolvedValue(logsWithInvalidJson);
      mockPrisma.auditLog.count = vi.fn().mockResolvedValue(1);

      const consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

      const result = await auditService.queryAuditLogs(orgId);

      expect(result.logs[0].changes).toBeNull();
      expect(consoleErrorSpy).toHaveBeenCalledWith(
        'Failed to parse audit log changes:',
        expect.any(Error)
      );

      consoleErrorSpy.mockRestore();
    });
  });

  describe('getEntityAuditLogs', () => {
    it('should get audit logs for specific entity', async () => {
      const entityLogs = [mockLogs[0]];
      mockPrisma.auditLog.findMany = vi.fn().mockResolvedValue(entityLogs);

      const result = await auditService.getEntityAuditLogs(orgId, 'Task', 'task1');

      expect(mockPrisma.auditLog.findMany).toHaveBeenCalledWith({
        where: {
          orgId,
          entityType: 'Task',
          entityId: 'task1'
        },
        include: {
          user: {
            select: {
              id: true,
              name: true,
              email: true
            }
          }
        },
        orderBy: { createdAt: 'desc' },
        take: 20
      });

      expect(result).toHaveLength(1);
    });

    it('should respect limit parameter', async () => {
      mockPrisma.auditLog.findMany = vi.fn().mockResolvedValue([]);

      await auditService.getEntityAuditLogs(orgId, 'Task', 'task1', 50);

      expect(mockPrisma.auditLog.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ take: 50 })
      );
    });

    it('should cap limit at 100', async () => {
      mockPrisma.auditLog.findMany = vi.fn().mockResolvedValue([]);

      await auditService.getEntityAuditLogs(orgId, 'Task', 'task1', 200);

      expect(mockPrisma.auditLog.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ take: 100 })
      );
    });
  });

  describe('getAuditStats', () => {
    it('should calculate audit statistics', async () => {
      const mockLogs = [
        {
          action: 'CREATE',
          entityType: 'Task',
          userId: 'user1',
          user: { id: 'user1', name: 'John Doe' }
        },
        {
          action: 'CREATE',
          entityType: 'Project',
          userId: 'user1',
          user: { id: 'user1', name: 'John Doe' }
        },
        {
          action: 'UPDATE',
          entityType: 'Task',
          userId: 'user2',
          user: { id: 'user2', name: 'Jane Smith' }
        }
      ];

      mockPrisma.auditLog.findMany = vi.fn().mockResolvedValue(mockLogs);

      const result = await auditService.getAuditStats(orgId, 30);

      expect(result.totalLogs).toBe(3);
      expect(result.actionBreakdown).toEqual({
        CREATE: 2,
        UPDATE: 1
      });
      expect(result.entityBreakdown).toEqual({
        Task: 2,
        Project: 1
      });
      expect(result.userActivity).toEqual([
        { userId: 'user1', userName: 'John Doe', count: 2 },
        { userId: 'user2', userName: 'Jane Smith', count: 1 }
      ]);
    });

    it('should filter by date range', async () => {
      mockPrisma.auditLog.findMany = vi.fn().mockResolvedValue([]);

      await auditService.getAuditStats(orgId, 7);

      const expectedStartDate = new Date();
      expectedStartDate.setDate(expectedStartDate.getDate() - 7);

      expect(mockPrisma.auditLog.findMany).toHaveBeenCalledWith({
        where: {
          orgId,
          createdAt: {
            gte: expect.any(Date)
          }
        },
        include: {
          user: {
            select: {
              id: true,
              name: true
            }
          }
        }
      });
    });
  });

  describe('archiveOldLogs', () => {
    it('should archive old audit logs', async () => {
      mockPrisma.auditLog.deleteMany = vi.fn().mockResolvedValue({ count: 50 });

      const result = await auditService.archiveOldLogs(orgId, 365);

      const expectedCutoffDate = new Date();
      expectedCutoffDate.setDate(expectedCutoffDate.getDate() - 365);

      expect(mockPrisma.auditLog.deleteMany).toHaveBeenCalledWith({
        where: {
          orgId,
          createdAt: {
            lt: expect.any(Date)
          }
        }
      });

      expect(result).toBe(50);
    });
  });

  describe('getUserActivity', () => {
    it('should get user activity logs', async () => {
      const userLogs = [mockLogs[0]];
      mockPrisma.auditLog.findMany = vi.fn().mockResolvedValue(userLogs);

      const result = await auditService.getUserActivity(orgId, 'user1');

      expect(mockPrisma.auditLog.findMany).toHaveBeenCalledWith({
        where: {
          orgId,
          userId: 'user1'
        },
        include: {
          user: {
            select: {
              id: true,
              name: true,
              email: true
            }
          }
        },
        orderBy: { createdAt: 'desc' },
        take: 10
      });

      expect(result).toHaveLength(1);
    });

    it('should respect limit parameter', async () => {
      mockPrisma.auditLog.findMany = vi.fn().mockResolvedValue([]);

      await auditService.getUserActivity(orgId, 'user1', 25);

      expect(mockPrisma.auditLog.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ take: 25 })
      );
    });

    it('should cap limit at 50', async () => {
      mockPrisma.auditLog.findMany = vi.fn().mockResolvedValue([]);

      await auditService.getUserActivity(orgId, 'user1', 100);

      expect(mockPrisma.auditLog.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ take: 50 })
      );
    });
  });

  describe('createAuditService', () => {
    it('should create audit service instance', () => {
      const service = createAuditService(mockPrisma);
      expect(service).toBeInstanceOf(AuditService);
    });
  });
});
