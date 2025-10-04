import { describe, it, expect, beforeEach, vi } from 'vitest';
import request from 'supertest';
import express from 'express';
import { PrismaClient } from '@prisma/client';
import { createAuditRoutes } from '../routes.js';

// Mock dependencies
vi.mock('../../auth/middleware.js', () => ({
  requireAuth: (req: any, res: any, next: any) => {
    req.user = {
      id: 'user123',
      orgId: 'org123',
      role: 'ADMIN'
    };
    next();
  },
  requireOrgAccess: (req: any, res: any, next: any) => next()
}));

vi.mock('../../middleware/validation.js', () => ({
  validateRequest: (schema: any, source: string) => (req: any, res: any, next: any) => {
    // Mock validation - just pass through for testing
    if (source === 'query') {
      req.validatedQuery = req.query;
    } else if (source === 'params') {
      req.validatedParams = req.params;
    } else if (source === 'body') {
      req.validatedBody = req.body;
    }
    next();
  }
}));

// Mock Prisma
const mockPrisma = {
  auditLog: {
    findMany: vi.fn(),
    count: vi.fn(),
    deleteMany: vi.fn()
  }
} as unknown as PrismaClient;

describe('Audit Routes', () => {
  let app: express.Application;

  beforeEach(() => {
    app = express();
    app.use(express.json());
    app.use('/audit', createAuditRoutes(mockPrisma));
    vi.clearAllMocks();
  });

  describe('GET /audit/logs', () => {
    it('should return audit logs with pagination', async () => {
      const mockLogs = [
        {
          id: 'log1',
          action: 'CREATE',
          entityType: 'Task',
          entityId: 'task1',
          changes: '{"title":"Test Task"}',
          userId: 'user1',
          orgId: 'org123',
          createdAt: new Date(),
          user: {
            id: 'user1',
            name: 'John Doe',
            email: 'john@example.com'
          }
        }
      ];

      mockPrisma.auditLog.findMany = vi.fn().mockResolvedValue(mockLogs);
      mockPrisma.auditLog.count = vi.fn().mockResolvedValue(1);

      const response = await request(app)
        .get('/audit/logs')
        .expect(200);

      expect(response.body).toEqual({
        success: true,
        data: expect.arrayContaining([
          expect.objectContaining({
            id: 'log1',
            action: 'CREATE',
            entityType: 'Task'
          })
        ]),
        pagination: expect.objectContaining({
          page: 1,
          total: 1
        })
      });
    });

    it('should handle query parameters', async () => {
      mockPrisma.auditLog.findMany = vi.fn().mockResolvedValue([]);
      mockPrisma.auditLog.count = vi.fn().mockResolvedValue(0);

      await request(app)
        .get('/audit/logs')
        .query({
          action: 'CREATE',
          entityType: 'Task',
          page: '2',
          limit: '25'
        })
        .expect(200);

      // Verify the service was called (mocked implementation would handle the actual filtering)
      expect(mockPrisma.auditLog.findMany).toHaveBeenCalled();
    });

    it('should handle service errors', async () => {
      mockPrisma.auditLog.findMany = vi.fn().mockRejectedValue(new Error('Database error'));

      const response = await request(app)
        .get('/audit/logs')
        .expect(500);

      expect(response.body.error.code).toBe('AUDIT_QUERY_FAILED');
    });
  });

  describe('GET /audit/entity/:entityType/:entityId', () => {
    it('should return entity audit logs', async () => {
      const mockLogs = [
        {
          id: 'log1',
          action: 'CREATE',
          entityType: 'Task',
          entityId: 'task1',
          changes: null,
          userId: 'user1',
          orgId: 'org123',
          createdAt: new Date(),
          user: {
            id: 'user1',
            name: 'John Doe',
            email: 'john@example.com'
          }
        }
      ];

      mockPrisma.auditLog.findMany = vi.fn().mockResolvedValue(mockLogs);

      const response = await request(app)
        .get('/audit/entity/Task/task123')
        .expect(200);

      expect(response.body).toEqual({
        success: true,
        data: expect.arrayContaining([
          expect.objectContaining({
            id: 'log1',
            entityType: 'Task',
            entityId: 'task1'
          })
        ])
      });
    });

    it('should handle service errors', async () => {
      mockPrisma.auditLog.findMany = vi.fn().mockRejectedValue(new Error('Database error'));

      const response = await request(app)
        .get('/audit/entity/Task/task123')
        .expect(500);

      expect(response.body.error.code).toBe('ENTITY_AUDIT_FAILED');
    });
  });

  describe('GET /audit/stats', () => {
    it('should return audit statistics', async () => {
      const mockStats = {
        totalLogs: 100,
        actionBreakdown: { CREATE: 50, UPDATE: 30, DELETE: 20 },
        entityBreakdown: { Task: 60, Project: 40 },
        userActivity: [
          { userId: 'user1', userName: 'John Doe', count: 50 }
        ]
      };

      // Mock the service method by mocking the underlying Prisma calls
      mockPrisma.auditLog.findMany = vi.fn().mockResolvedValue([
        {
          action: 'CREATE',
          entityType: 'Task',
          userId: 'user1',
          user: { id: 'user1', name: 'John Doe' }
        }
      ]);

      const response = await request(app)
        .get('/audit/stats')
        .query({ days: '30' })
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data).toHaveProperty('totalLogs');
      expect(response.body.data).toHaveProperty('actionBreakdown');
      expect(response.body.data).toHaveProperty('entityBreakdown');
      expect(response.body.data).toHaveProperty('userActivity');
    });

    it('should handle service errors', async () => {
      mockPrisma.auditLog.findMany = vi.fn().mockRejectedValue(new Error('Database error'));

      const response = await request(app)
        .get('/audit/stats')
        .expect(500);

      expect(response.body.error.code).toBe('AUDIT_STATS_FAILED');
    });
  });

  describe('GET /audit/user/:userId', () => {
    it('should return user activity', async () => {
      const mockActivity = [
        {
          id: 'log1',
          action: 'CREATE',
          entityType: 'Task',
          entityId: 'task1',
          changes: null,
          userId: 'user1',
          orgId: 'org123',
          createdAt: new Date(),
          user: {
            id: 'user1',
            name: 'John Doe',
            email: 'john@example.com'
          }
        }
      ];

      mockPrisma.auditLog.findMany = vi.fn().mockResolvedValue(mockActivity);

      const response = await request(app)
        .get('/audit/user/user123')
        .expect(200);

      expect(response.body).toEqual({
        success: true,
        data: expect.arrayContaining([
          expect.objectContaining({
            id: 'log1',
            userId: 'user1'
          })
        ])
      });
    });

    it('should handle service errors', async () => {
      mockPrisma.auditLog.findMany = vi.fn().mockRejectedValue(new Error('Database error'));

      const response = await request(app)
        .get('/audit/user/user123')
        .expect(500);

      expect(response.body.error.code).toBe('USER_ACTIVITY_FAILED');
    });
  });

  describe('POST /audit/archive', () => {
    it('should archive old logs for admin users', async () => {
      mockPrisma.auditLog.deleteMany = vi.fn().mockResolvedValue({ count: 50 });

      const response = await request(app)
        .post('/audit/archive')
        .send({ retentionDays: 365 })
        .expect(200);

      expect(response.body).toEqual({
        success: true,
        data: {
          archivedCount: 50,
          retentionDays: 365,
          message: 'Archived 50 audit log entries older than 365 days'
        }
      });
    });

    it('should reject non-admin users', async () => {
      // Mock non-admin user
      const nonAdminApp = express();
      nonAdminApp.use(express.json());
      nonAdminApp.use((req: any, res, next) => {
        req.user = {
          id: 'user123',
          orgId: 'org123',
          role: 'MEMBER'
        };
        next();
      });
      nonAdminApp.use('/audit', createAuditRoutes(mockPrisma));

      const response = await request(nonAdminApp)
        .post('/audit/archive')
        .send({ retentionDays: 365 })
        .expect(403);

      expect(response.body.error.code).toBe('INSUFFICIENT_PERMISSIONS');
    });

    it('should handle service errors', async () => {
      mockPrisma.auditLog.deleteMany = vi.fn().mockRejectedValue(new Error('Database error'));

      const response = await request(app)
        .post('/audit/archive')
        .send({ retentionDays: 365 })
        .expect(500);

      expect(response.body.error.code).toBe('ARCHIVE_FAILED');
    });
  });

  describe('Error handling', () => {
    it('should include request ID in error responses', async () => {
      mockPrisma.auditLog.findMany = vi.fn().mockRejectedValue(new Error('Database error'));

      const response = await request(app)
        .get('/audit/logs')
        .set('x-request-id', 'test-request-123')
        .expect(500);

      expect(response.body.error.requestId).toBe('test-request-123');
    });

    it('should include timestamp in error responses', async () => {
      mockPrisma.auditLog.findMany = vi.fn().mockRejectedValue(new Error('Database error'));

      const response = await request(app)
        .get('/audit/logs')
        .expect(500);

      expect(response.body.error.timestamp).toBeDefined();
      expect(new Date(response.body.error.timestamp)).toBeInstanceOf(Date);
    });
  });
});
