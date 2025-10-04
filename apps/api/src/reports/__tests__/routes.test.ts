import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import request from 'supertest';
import express from 'express';
import { PrismaClient } from '@prisma/client';
import { createReportRoutes } from '../routes.js';
import type { UserRole } from '@autobotz-pm/types';

// Mock middleware
vi.mock('../auth/middleware.js', () => ({
  requireAuth: (req: any, res: any, next: any) => {
    req.user = {
      userId: 'user-123',
      orgId: 'org-123',
      role: UserRole.MEMBER,
    };
    next();
  },
  requireMember: (req: any, res: any, next: any) => next(),
}));

// Mock validation middleware
vi.mock('../middleware/validation.js', () => ({
  validateRequest: () => (req: any, res: any, next: any) => next(),
}));

describe('Report Routes', () => {
  let app: express.Application;
  let prisma: PrismaClient;

  beforeEach(async () => {
    prisma = new PrismaClient();
    app = express();
    app.use(express.json());
    app.use('/reports', createReportRoutes(prisma));

    // Clean up database
    await prisma.task.deleteMany();
    await prisma.list.deleteMany();
    await prisma.board.deleteMany();
    await prisma.project.deleteMany();
    await prisma.user.deleteMany();
    await prisma.organization.deleteMany();

    // Create test data
    const org = await prisma.organization.create({
      data: {
        id: 'org-123',
        name: 'Test Organization',
      },
    });

    const user = await prisma.user.create({
      data: {
        id: 'user-123',
        email: 'test@example.com',
        passwordHash: 'hash',
        name: 'Test User',
        orgId: 'org-123',
      },
    });

    const project = await prisma.project.create({
      data: {
        name: 'Test Project',
        orgId: 'org-123',
      },
    });

    const board = await prisma.board.create({
      data: {
        name: 'Test Board',
        projectId: project.id,
      },
    });

    const list = await prisma.list.create({
      data: {
        name: 'Test List',
        position: 1,
        boardId: board.id,
      },
    });

    // Create test tasks
    const now = new Date();
    const yesterday = new Date(now.getTime() - 24 * 60 * 60 * 1000);

    await prisma.task.createMany({
      data: [
        {
          title: 'Overdue Task',
          status: 'TODO',
          priority: 'HIGH',
          dueDate: yesterday,
          listId: list.id,
          position: 1,
          assigneeId: 'user-123',
        },
        {
          title: 'Blocked Task',
          status: 'BLOCKED',
          priority: 'MEDIUM',
          listId: list.id,
          position: 2,
        },
        {
          title: 'Current Task',
          status: 'IN_PROGRESS',
          priority: 'LOW',
          listId: list.id,
          position: 3,
        },
      ],
    });
  });

  afterEach(async () => {
    await prisma.task.deleteMany();
    await prisma.list.deleteMany();
    await prisma.board.deleteMany();
    await prisma.project.deleteMany();
    await prisma.user.deleteMany();
    await prisma.organization.deleteMany();
    await prisma.$disconnect();
  });

  describe('GET /reports/overdue', () => {
    it('should return overdue tasks report', async () => {
      const response = await request(app)
        .get('/reports/overdue')
        .expect(200);

      expect(response.body).toMatchObject({
        success: true,
        data: {
          data: expect.arrayContaining([
            expect.objectContaining({
              title: 'Overdue Task',
              status: 'TODO',
              priority: 'HIGH',
            }),
          ]),
          pagination: expect.objectContaining({
            page: 1,
            limit: 50,
            total: expect.any(Number),
          }),
          summary: expect.objectContaining({
            totalTasks: expect.any(Number),
            byStatus: expect.any(Object),
            byPriority: expect.any(Object),
          }),
        },
        meta: expect.objectContaining({
          reportType: 'overdue',
          generatedAt: expect.any(String),
        }),
      });
    });

    it('should accept query parameters', async () => {
      const response = await request(app)
        .get('/reports/overdue?page=1&limit=10&sortBy=priority&sortOrder=desc&daysOverdue=1')
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.meta.filters).toMatchObject({
        page: 1,
        limit: 10,
        sortBy: 'priority',
        sortOrder: 'desc',
        daysOverdue: 1,
      });
    });
  });

  describe('GET /reports/weekly', () => {
    it('should return weekly tasks report', async () => {
      const response = await request(app)
        .get('/reports/weekly')
        .expect(200);

      expect(response.body).toMatchObject({
        success: true,
        data: {
          data: expect.any(Array),
          pagination: expect.any(Object),
          summary: expect.any(Object),
        },
        meta: expect.objectContaining({
          reportType: 'weekly',
          generatedAt: expect.any(String),
          weekInfo: expect.objectContaining({
            weekOffset: 0,
            weekStart: expect.any(String),
            weekEnd: expect.any(String),
            isCurrentWeek: true,
          }),
        }),
      });
    });

    it('should handle week offset parameter', async () => {
      const response = await request(app)
        .get('/reports/weekly?weekOffset=-1')
        .expect(200);

      expect(response.body.meta.weekInfo.weekOffset).toBe(-1);
      expect(response.body.meta.weekInfo.isCurrentWeek).toBe(false);
    });
  });

  describe('GET /reports/blocked', () => {
    it('should return blocked tasks report', async () => {
      const response = await request(app)
        .get('/reports/blocked')
        .expect(200);

      expect(response.body).toMatchObject({
        success: true,
        data: {
          data: expect.arrayContaining([
            expect.objectContaining({
              title: 'Blocked Task',
              status: 'BLOCKED',
            }),
          ]),
          pagination: expect.any(Object),
          summary: expect.any(Object),
        },
        meta: expect.objectContaining({
          reportType: 'blocked',
          generatedAt: expect.any(String),
        }),
      });
    });

    it('should filter by blocked since date', async () => {
      const blockedSince = new Date().toISOString();
      const response = await request(app)
        .get(`/reports/blocked?blockedSince=${blockedSince}`)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.meta.filters.blockedSince).toBe(blockedSince);
    });
  });

  describe('GET /reports/summary', () => {
    it('should return report summary statistics', async () => {
      const response = await request(app)
        .get('/reports/summary')
        .expect(200);

      expect(response.body).toMatchObject({
        success: true,
        data: {
          overview: expect.objectContaining({
            totalTasks: expect.any(Number),
            overdueCount: expect.any(Number),
            thisWeekCount: expect.any(Number),
            blockedCount: expect.any(Number),
          }),
          breakdown: expect.objectContaining({
            byStatus: expect.any(Object),
            byPriority: expect.any(Object),
          }),
        },
        meta: expect.objectContaining({
          reportType: 'summary',
          generatedAt: expect.any(String),
        }),
      });

      // Verify specific counts based on test data
      expect(response.body.data.overview.totalTasks).toBe(3);
      expect(response.body.data.overview.overdueCount).toBe(1);
      expect(response.body.data.overview.blockedCount).toBe(1);
    });
  });

  describe('POST /reports/cache/clear', () => {
    it('should clear report cache', async () => {
      const response = await request(app)
        .post('/reports/cache/clear')
        .expect(200);

      expect(response.body).toMatchObject({
        success: true,
        message: expect.stringContaining('cache cleared'),
      });
    });
  });

  describe('GET /reports/cache/stats', () => {
    it('should return cache statistics', async () => {
      const response = await request(app)
        .get('/reports/cache/stats')
        .expect(200);

      expect(response.body).toMatchObject({
        success: true,
        data: expect.objectContaining({
          totalEntries: expect.any(Number),
          memoryUsage: expect.any(Number),
        }),
      });
    });
  });

  describe('error handling', () => {
    it('should handle database errors gracefully', async () => {
      // Close the database connection to simulate an error
      await prisma.$disconnect();

      const response = await request(app)
        .get('/reports/summary')
        .expect(500);

      expect(response.body.error).toMatchObject({
        code: 'INTERNAL_ERROR',
        message: expect.stringContaining('Failed to generate'),
      });
    });
  });
});
