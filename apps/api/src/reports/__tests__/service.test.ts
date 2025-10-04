import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { PrismaClient } from '@prisma/client';
import { ReportService } from '../service.js';

describe('ReportService', () => {
  let prisma: PrismaClient;
  let service: ReportService;
  let testOrgId: string;
  let testProjectId: string;
  let testBoardId: string;
  let testListId: string;
  let testUserId: string;

  beforeEach(async () => {
    prisma = new PrismaClient();
    service = new ReportService(prisma);

    // Create test organization
    const org = await prisma.organization.create({
      data: { name: 'Test Organization' },
    });
    testOrgId = org.id;

    // Create test user
    const user = await prisma.user.create({
      data: {
        email: 'test@example.com',
        passwordHash: 'hash',
        name: 'Test User',
        orgId: testOrgId,
      },
    });
    testUserId = user.id;

    // Create test project
    const project = await prisma.project.create({
      data: {
        name: 'Test Project',
        orgId: testOrgId,
      },
    });
    testProjectId = project.id;

    // Create test board
    const board = await prisma.board.create({
      data: {
        name: 'Test Board',
        projectId: testProjectId,
      },
    });
    testBoardId = board.id;

    // Create test list
    const list = await prisma.list.create({
      data: {
        name: 'Test List',
        position: 1,
        boardId: testBoardId,
      },
    });
    testListId = list.id;
  });

  afterEach(async () => {
    await prisma.task.deleteMany();
    await prisma.list.deleteMany();
    await prisma.board.deleteMany();
    await prisma.project.deleteMany();
    await prisma.user.deleteMany();
    await prisma.organization.deleteMany();
    await prisma.$disconnect();
    service.clearCache();
  });

  describe('getOverdueReport', () => {
    beforeEach(async () => {
      // Create test tasks
      const now = new Date();
      const yesterday = new Date(now.getTime() - 24 * 60 * 60 * 1000);
      const twoDaysAgo = new Date(now.getTime() - 2 * 24 * 60 * 60 * 1000);
      const tomorrow = new Date(now.getTime() + 24 * 60 * 60 * 1000);

      await prisma.task.createMany({
        data: [
          {
            title: 'Overdue Task 1',
            status: 'TODO',
            priority: 'HIGH',
            dueDate: yesterday,
            listId: testListId,
            position: 1,
            assigneeId: testUserId,
          },
          {
            title: 'Overdue Task 2',
            status: 'IN_PROGRESS',
            priority: 'MEDIUM',
            dueDate: twoDaysAgo,
            listId: testListId,
            position: 2,
            assigneeId: testUserId,
          },
          {
            title: 'Completed Overdue Task',
            status: 'DONE',
            priority: 'LOW',
            dueDate: yesterday,
            listId: testListId,
            position: 3,
          },
          {
            title: 'Future Task',
            status: 'TODO',
            priority: 'MEDIUM',
            dueDate: tomorrow,
            listId: testListId,
            position: 4,
          },
        ],
      });
    });

    it('should return overdue tasks excluding completed ones', async () => {
      const result = await service.getOverdueReport(testOrgId, {
        page: 1,
        limit: 10,
        sortBy: 'dueDate',
        sortOrder: 'asc',
        daysOverdue: 0,
      });

      expect(result.data).toHaveLength(2);
      expect(result.data.every(task => task.status !== 'DONE')).toBe(true);
      expect(result.data.every(task => new Date(task.dueDate!) < new Date())).toBe(true);
      expect(result.pagination.total).toBe(2);
    });

    it('should filter by days overdue', async () => {
      const result = await service.getOverdueReport(testOrgId, {
        page: 1,
        limit: 10,
        sortBy: 'dueDate',
        sortOrder: 'asc',
        daysOverdue: 1, // Only tasks overdue by more than 1 day
      });

      expect(result.data).toHaveLength(1);
      expect(result.data[0].title).toBe('Overdue Task 2');
    });

    it('should filter by assignee', async () => {
      const result = await service.getOverdueReport(testOrgId, {
        page: 1,
        limit: 10,
        sortBy: 'dueDate',
        sortOrder: 'asc',
        daysOverdue: 0,
        assigneeId: testUserId,
      });

      expect(result.data).toHaveLength(2);
      expect(result.data.every(task => task.assignee?.id === testUserId)).toBe(true);
    });

    it('should include summary statistics', async () => {
      const result = await service.getOverdueReport(testOrgId, {
        page: 1,
        limit: 10,
        sortBy: 'dueDate',
        sortOrder: 'asc',
        daysOverdue: 0,
      });

      expect(result.summary).toMatchObject({
        totalTasks: 2,
        byStatus: {
          TODO: 1,
          IN_PROGRESS: 1,
        },
        byPriority: {
          HIGH: 1,
          MEDIUM: 1,
        },
      });
    });
  });

  describe('getWeeklyReport', () => {
    beforeEach(async () => {
      const now = new Date();
      
      // Calculate current week boundaries
      const currentWeekStart = new Date(now);
      currentWeekStart.setDate(now.getDate() - now.getDay());
      currentWeekStart.setHours(0, 0, 0, 0);

      const currentWeekEnd = new Date(currentWeekStart);
      currentWeekEnd.setDate(currentWeekStart.getDate() + 6);
      currentWeekEnd.setHours(23, 59, 59, 999);

      const lastWeek = new Date(currentWeekStart.getTime() - 7 * 24 * 60 * 60 * 1000);
      const nextWeek = new Date(currentWeekStart.getTime() + 7 * 24 * 60 * 60 * 1000);

      await prisma.task.createMany({
        data: [
          {
            title: 'This Week Due Task',
            status: 'TODO',
            priority: 'HIGH',
            dueDate: new Date(currentWeekStart.getTime() + 2 * 24 * 60 * 60 * 1000),
            listId: testListId,
            position: 1,
          },
          {
            title: 'This Week Created Task',
            status: 'IN_PROGRESS',
            priority: 'MEDIUM',
            createdAt: new Date(currentWeekStart.getTime() + 1 * 24 * 60 * 60 * 1000),
            listId: testListId,
            position: 2,
          },
          {
            title: 'Last Week Task',
            status: 'DONE',
            priority: 'LOW',
            dueDate: lastWeek,
            listId: testListId,
            position: 3,
          },
          {
            title: 'Next Week Task',
            status: 'TODO',
            priority: 'MEDIUM',
            dueDate: nextWeek,
            listId: testListId,
            position: 4,
          },
        ],
      });
    });

    it('should return tasks for current week', async () => {
      const result = await service.getWeeklyReport(testOrgId, {
        page: 1,
        limit: 10,
        sortBy: 'createdAt',
        sortOrder: 'desc',
        weekOffset: 0, // Current week
      });

      expect(result.data).toHaveLength(2);
      expect(result.data.some(task => task.title === 'This Week Due Task')).toBe(true);
      expect(result.data.some(task => task.title === 'This Week Created Task')).toBe(true);
    });

    it('should return tasks for last week', async () => {
      const result = await service.getWeeklyReport(testOrgId, {
        page: 1,
        limit: 10,
        sortBy: 'createdAt',
        sortOrder: 'desc',
        weekOffset: -1, // Last week
      });

      expect(result.data).toHaveLength(1);
      expect(result.data[0].title).toBe('Last Week Task');
    });

    it('should return tasks for next week', async () => {
      const result = await service.getWeeklyReport(testOrgId, {
        page: 1,
        limit: 10,
        sortBy: 'createdAt',
        sortOrder: 'desc',
        weekOffset: 1, // Next week
      });

      expect(result.data).toHaveLength(1);
      expect(result.data[0].title).toBe('Next Week Task');
    });
  });

  describe('getBlockedReport', () => {
    beforeEach(async () => {
      const now = new Date();
      const yesterday = new Date(now.getTime() - 24 * 60 * 60 * 1000);

      await prisma.task.createMany({
        data: [
          {
            title: 'Blocked Task 1',
            status: 'BLOCKED',
            priority: 'HIGH',
            listId: testListId,
            position: 1,
            updatedAt: now,
          },
          {
            title: 'Blocked Task 2',
            status: 'BLOCKED',
            priority: 'MEDIUM',
            listId: testListId,
            position: 2,
            updatedAt: yesterday,
          },
          {
            title: 'In Progress Task',
            status: 'IN_PROGRESS',
            priority: 'LOW',
            listId: testListId,
            position: 3,
          },
        ],
      });
    });

    it('should return only blocked tasks', async () => {
      const result = await service.getBlockedReport(testOrgId, {
        page: 1,
        limit: 10,
        sortBy: 'updatedAt',
        sortOrder: 'desc',
      });

      expect(result.data).toHaveLength(2);
      expect(result.data.every(task => task.status === 'BLOCKED')).toBe(true);
    });

    it('should filter by blocked since date', async () => {
      const now = new Date();
      const result = await service.getBlockedReport(testOrgId, {
        page: 1,
        limit: 10,
        sortBy: 'updatedAt',
        sortOrder: 'desc',
        blockedSince: now.toISOString(),
      });

      expect(result.data).toHaveLength(1);
      expect(result.data[0].title).toBe('Blocked Task 1');
    });
  });

  describe('getReportSummary', () => {
    beforeEach(async () => {
      const now = new Date();
      const yesterday = new Date(now.getTime() - 24 * 60 * 60 * 1000);
      const tomorrow = new Date(now.getTime() + 24 * 60 * 60 * 1000);

      await prisma.task.createMany({
        data: [
          {
            title: 'Overdue Task',
            status: 'TODO',
            priority: 'HIGH',
            dueDate: yesterday,
            listId: testListId,
            position: 1,
          },
          {
            title: 'Blocked Task',
            status: 'BLOCKED',
            priority: 'MEDIUM',
            listId: testListId,
            position: 2,
          },
          {
            title: 'Completed Task',
            status: 'DONE',
            priority: 'LOW',
            listId: testListId,
            position: 3,
          },
          {
            title: 'Future Task',
            status: 'TODO',
            priority: 'URGENT',
            dueDate: tomorrow,
            listId: testListId,
            position: 4,
          },
        ],
      });
    });

    it('should return summary statistics', async () => {
      const result = await service.getReportSummary(testOrgId);

      expect(result.overview).toMatchObject({
        totalTasks: 4,
        overdueCount: 1,
        blockedCount: 1,
      });

      expect(result.breakdown.byStatus).toMatchObject({
        TODO: 2,
        BLOCKED: 1,
        DONE: 1,
      });

      expect(result.breakdown.byPriority).toMatchObject({
        HIGH: 1,
        MEDIUM: 1,
        LOW: 1,
        URGENT: 1,
      });
    });
  });

  describe('caching', () => {
    beforeEach(async () => {
      await prisma.task.create({
        data: {
          title: 'Test Task',
          status: 'BLOCKED',
          priority: 'HIGH',
          listId: testListId,
          position: 1,
        },
      });
    });

    it('should cache report results', async () => {
      const filters = {
        page: 1,
        limit: 10,
        sortBy: 'updatedAt' as const,
        sortOrder: 'desc' as const,
      };

      // First call should hit database
      const result1 = await service.getBlockedReport(testOrgId, filters);
      
      // Second call should use cache
      const result2 = await service.getBlockedReport(testOrgId, filters);

      expect(result1).toEqual(result2);
    });

    it('should clear organization cache', async () => {
      const filters = {
        page: 1,
        limit: 10,
        sortBy: 'updatedAt' as const,
        sortOrder: 'desc' as const,
      };

      await service.getBlockedReport(testOrgId, filters);
      
      const statsBefore = service.getCacheStats();
      expect(statsBefore.totalEntries).toBeGreaterThan(0);

      service.clearOrgCache(testOrgId);
      
      const statsAfter = service.getCacheStats();
      expect(statsAfter.totalEntries).toBe(0);
    });

    it('should provide cache statistics', async () => {
      const filters = {
        page: 1,
        limit: 10,
        sortBy: 'updatedAt' as const,
        sortOrder: 'desc' as const,
      };

      await service.getBlockedReport(testOrgId, filters);
      
      const stats = service.getCacheStats();
      expect(stats).toMatchObject({
        totalEntries: expect.any(Number),
        memoryUsage: expect.any(Number),
      });
      expect(stats.totalEntries).toBeGreaterThan(0);
    });
  });
});
