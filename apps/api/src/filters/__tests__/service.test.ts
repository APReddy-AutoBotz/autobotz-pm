import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { PrismaClient } from '@prisma/client';
import { FilterService } from '../service.js';

const prisma = new PrismaClient();
const filterService = new FilterService(prisma);

describe('FilterService', () => {
  let orgId: string;
  let userId: string;
  let projectId: string;
  let boardId: string;
  let listId: string;
  let taskIds: string[] = [];

  beforeEach(async () => {
    // Create test organization
    const org = await prisma.organization.create({
      data: {
        name: 'Test Org',
      },
    });
    orgId = org.id;

    // Create test user
    const user = await prisma.user.create({
      data: {
        email: 'test@example.com',
        passwordHash: 'hashed',
        name: 'Test User',
        orgId,
      },
    });
    userId = user.id;

    // Create test project
    const project = await prisma.project.create({
      data: {
        name: 'Test Project',
        orgId,
      },
    });
    projectId = project.id;

    // Create test board
    const board = await prisma.board.create({
      data: {
        name: 'Test Board',
        projectId,
      },
    });
    boardId = board.id;

    // Create test list
    const list = await prisma.list.create({
      data: {
        name: 'Test List',
        position: 1,
        boardId,
      },
    });
    listId = list.id;

    // Create test tasks
    const tasks = await Promise.all([
      prisma.task.create({
        data: {
          title: 'Task 1',
          description: 'First task',
          status: 'TODO',
          priority: 'HIGH',
          listId,
          position: 1,
          assigneeId: userId,
          dueDate: new Date('2024-12-31'),
        },
      }),
      prisma.task.create({
        data: {
          title: 'Task 2',
          description: 'Second task',
          status: 'IN_PROGRESS',
          priority: 'MEDIUM',
          listId,
          position: 2,
          dueDate: new Date('2024-06-15'),
        },
      }),
      prisma.task.create({
        data: {
          title: 'Task 3',
          description: 'Third task',
          status: 'DONE',
          priority: 'LOW',
          listId,
          position: 3,
        },
      }),
    ]);
    taskIds = tasks.map(task => task.id);

    // Create subtask
    await prisma.task.create({
      data: {
        title: 'Subtask 1',
        description: 'A subtask',
        status: 'TODO',
        priority: 'MEDIUM',
        listId,
        position: 4,
        parentId: taskIds[0],
      },
    });
  });

  afterEach(async () => {
    await prisma.task.deleteMany();
    await prisma.list.deleteMany();
    await prisma.board.deleteMany();
    await prisma.project.deleteMany();
    await prisma.savedView.deleteMany();
    await prisma.user.deleteMany();
    await prisma.organization.deleteMany();
  });

  describe('filterTasks', () => {
    it('should return all tasks without filters', async () => {
      const result = await filterService.filterTasks(orgId, {
        page: 1,
        limit: 20,
        sortBy: 'createdAt',
        sortOrder: 'desc',
      });

      expect(result.tasks).toHaveLength(4); // 3 main tasks + 1 subtask
      expect(result.pagination.total).toBe(4);
      expect(result.pagination.pages).toBe(1);
    });

    it('should filter by assignee', async () => {
      const result = await filterService.filterTasks(orgId, {
        assigneeId: userId,
        page: 1,
        limit: 20,
        sortBy: 'createdAt',
        sortOrder: 'desc',
      });

      expect(result.tasks).toHaveLength(1);
      expect(result.tasks[0].title).toBe('Task 1');
    });

    it('should filter by status', async () => {
      const result = await filterService.filterTasks(orgId, {
        status: 'TODO',
        page: 1,
        limit: 20,
        sortBy: 'createdAt',
        sortOrder: 'desc',
      });

      expect(result.tasks).toHaveLength(2); // Task 1 and Subtask 1
      expect(result.tasks.every(task => task.status === 'TODO')).toBe(true);
    });

    it('should filter by priority', async () => {
      const result = await filterService.filterTasks(orgId, {
        priority: 'HIGH',
        page: 1,
        limit: 20,
        sortBy: 'createdAt',
        sortOrder: 'desc',
      });

      expect(result.tasks).toHaveLength(1);
      expect(result.tasks[0].priority).toBe('HIGH');
    });

    it('should filter by due date range', async () => {
      const result = await filterService.filterTasks(orgId, {
        dueDateFrom: '2024-01-01T00:00:00Z',
        dueDateTo: '2024-12-01T00:00:00Z',
        page: 1,
        limit: 20,
        sortBy: 'createdAt',
        sortOrder: 'desc',
      });

      expect(result.tasks).toHaveLength(1);
      expect(result.tasks[0].title).toBe('Task 2');
    });

    it('should filter by project', async () => {
      const result = await filterService.filterTasks(orgId, {
        projectId,
        page: 1,
        limit: 20,
        sortBy: 'createdAt',
        sortOrder: 'desc',
      });

      expect(result.tasks).toHaveLength(4);
    });

    it('should filter by board', async () => {
      const result = await filterService.filterTasks(orgId, {
        boardId,
        page: 1,
        limit: 20,
        sortBy: 'createdAt',
        sortOrder: 'desc',
      });

      expect(result.tasks).toHaveLength(4);
    });

    it('should filter by list', async () => {
      const result = await filterService.filterTasks(orgId, {
        listId,
        page: 1,
        limit: 20,
        sortBy: 'createdAt',
        sortOrder: 'desc',
      });

      expect(result.tasks).toHaveLength(4);
    });

    it('should search in title and description', async () => {
      const result = await filterService.filterTasks(orgId, {
        search: 'First',
        page: 1,
        limit: 20,
        sortBy: 'createdAt',
        sortOrder: 'desc',
      });

      expect(result.tasks).toHaveLength(1);
      expect(result.tasks[0].title).toBe('Task 1');
    });

    it('should filter tasks with subtasks', async () => {
      const result = await filterService.filterTasks(orgId, {
        hasSubtasks: true,
        page: 1,
        limit: 20,
        sortBy: 'createdAt',
        sortOrder: 'desc',
      });

      expect(result.tasks).toHaveLength(1);
      expect(result.tasks[0].title).toBe('Task 1');
    });

    it('should filter subtasks', async () => {
      const result = await filterService.filterTasks(orgId, {
        isSubtask: true,
        page: 1,
        limit: 20,
        sortBy: 'createdAt',
        sortOrder: 'desc',
      });

      expect(result.tasks).toHaveLength(1);
      expect(result.tasks[0].title).toBe('Subtask 1');
    });

    it('should handle pagination', async () => {
      const result = await filterService.filterTasks(orgId, {
        page: 1,
        limit: 2,
        sortBy: 'createdAt',
        sortOrder: 'desc',
      });

      expect(result.tasks).toHaveLength(2);
      expect(result.pagination.page).toBe(1);
      expect(result.pagination.limit).toBe(2);
      expect(result.pagination.total).toBe(4);
      expect(result.pagination.pages).toBe(2);
    });

    it('should sort by different fields', async () => {
      const result = await filterService.filterTasks(orgId, {
        page: 1,
        limit: 20,
        sortBy: 'title',
        sortOrder: 'asc',
      });

      expect(result.tasks[0].title).toBe('Subtask 1');
      expect(result.tasks[1].title).toBe('Task 1');
    });

    it('should combine multiple filters', async () => {
      const result = await filterService.filterTasks(orgId, {
        status: 'TODO',
        priority: 'HIGH',
        assigneeId: userId,
        page: 1,
        limit: 20,
        sortBy: 'createdAt',
        sortOrder: 'desc',
      });

      expect(result.tasks).toHaveLength(1);
      expect(result.tasks[0].title).toBe('Task 1');
    });
  });

  describe('createSavedView', () => {
    it('should create a saved view', async () => {
      const viewData = {
        name: 'My High Priority Tasks',
        description: 'Tasks with high priority',
        filters: {
          priority: 'HIGH',
          status: 'TODO',
        },
        isShared: false,
      };

      const view = await filterService.createSavedView(orgId, userId, viewData);

      expect(view.name).toBe(viewData.name);
      expect(view.description).toBe(viewData.description);
      expect(view.isShared).toBe(false);
      expect(view.createdBy).toBe(userId);
      expect(view.orgId).toBe(orgId);
      expect(view.creator).toBeDefined();
      expect(view.creator.id).toBe(userId);
    });

    it('should create a shared view', async () => {
      const viewData = {
        name: 'Shared View',
        filters: { status: 'IN_PROGRESS' },
        isShared: true,
      };

      const view = await filterService.createSavedView(orgId, userId, viewData);

      expect(view.isShared).toBe(true);
    });
  });

  describe('getSavedViews', () => {
    let viewId: string;
    let sharedViewId: string;

    beforeEach(async () => {
      // Create personal view
      const personalView = await filterService.createSavedView(orgId, userId, {
        name: 'Personal View',
        filters: { status: 'TODO' },
        isShared: false,
      });
      viewId = personalView.id;

      // Create shared view
      const sharedView = await filterService.createSavedView(orgId, userId, {
        name: 'Shared View',
        filters: { priority: 'HIGH' },
        isShared: true,
      });
      sharedViewId = sharedView.id;
    });

    it('should get user views including shared', async () => {
      const views = await filterService.getSavedViews(orgId, userId, true);

      expect(views).toHaveLength(2);
      expect(views.some(v => v.id === viewId)).toBe(true);
      expect(views.some(v => v.id === sharedViewId)).toBe(true);
    });

    it('should get only user views when excluding shared', async () => {
      const views = await filterService.getSavedViews(orgId, userId, false);

      expect(views).toHaveLength(2); // Both are created by the same user
    });
  });

  describe('getSavedView', () => {
    let viewId: string;

    beforeEach(async () => {
      const view = await filterService.createSavedView(orgId, userId, {
        name: 'Test View',
        filters: { status: 'TODO', priority: 'HIGH' },
        isShared: false,
      });
      viewId = view.id;
    });

    it('should get saved view with parsed filters', async () => {
      const view = await filterService.getSavedView(orgId, userId, viewId);

      expect(view.name).toBe('Test View');
      expect(view.filters).toEqual({ status: 'TODO', priority: 'HIGH' });
      expect(view.creator).toBeDefined();
    });

    it('should throw error for non-existent view', async () => {
      await expect(
        filterService.getSavedView(orgId, userId, 'non-existent')
      ).rejects.toThrow('Saved view not found');
    });
  });

  describe('updateSavedView', () => {
    let viewId: string;

    beforeEach(async () => {
      const view = await filterService.createSavedView(orgId, userId, {
        name: 'Test View',
        filters: { status: 'TODO' },
        isShared: false,
      });
      viewId = view.id;
    });

    it('should update saved view', async () => {
      const updateData = {
        name: 'Updated View',
        description: 'Updated description',
        isShared: true,
        filters: { status: 'IN_PROGRESS', priority: 'HIGH' },
      };

      const updatedView = await filterService.updateSavedView(orgId, userId, viewId, updateData);

      expect(updatedView.name).toBe('Updated View');
      expect(updatedView.description).toBe('Updated description');
      expect(updatedView.isShared).toBe(true);
    });

    it('should throw error for non-existent view', async () => {
      await expect(
        filterService.updateSavedView(orgId, userId, 'non-existent', { name: 'New Name' })
      ).rejects.toThrow('Saved view not found or access denied');
    });
  });

  describe('deleteSavedView', () => {
    let viewId: string;

    beforeEach(async () => {
      const view = await filterService.createSavedView(orgId, userId, {
        name: 'Test View',
        filters: { status: 'TODO' },
        isShared: false,
      });
      viewId = view.id;
    });

    it('should delete saved view', async () => {
      await filterService.deleteSavedView(orgId, userId, viewId);

      await expect(
        filterService.getSavedView(orgId, userId, viewId)
      ).rejects.toThrow('Saved view not found');
    });

    it('should throw error for non-existent view', async () => {
      await expect(
        filterService.deleteSavedView(orgId, userId, 'non-existent')
      ).rejects.toThrow('Saved view not found or access denied');
    });
  });

  describe('applySavedView', () => {
    let viewId: string;

    beforeEach(async () => {
      const view = await filterService.createSavedView(orgId, userId, {
        name: 'High Priority View',
        filters: { priority: 'HIGH' },
        isShared: false,
      });
      viewId = view.id;
    });

    it('should apply saved view filters', async () => {
      const result = await filterService.applySavedView(orgId, userId, viewId);

      expect(result.tasks).toHaveLength(1);
      expect(result.tasks[0].priority).toBe('HIGH');
    });

    it('should merge saved view with additional filters', async () => {
      const result = await filterService.applySavedView(orgId, userId, viewId, {
        status: 'TODO',
      });

      expect(result.tasks).toHaveLength(1);
      expect(result.tasks[0].priority).toBe('HIGH');
      expect(result.tasks[0].status).toBe('TODO');
    });

    it('should apply pagination to saved view', async () => {
      const result = await filterService.applySavedView(orgId, userId, viewId, {
        page: 1,
        limit: 1,
      });

      expect(result.tasks).toHaveLength(1);
      expect(result.pagination.limit).toBe(1);
    });
  });
});
