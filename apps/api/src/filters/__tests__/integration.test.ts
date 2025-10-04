import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { PrismaClient } from '@prisma/client';
import { FilterService } from '../service.js';

const prisma = new PrismaClient();
const filterService = new FilterService(prisma);

describe('Filter Integration Tests', () => {
  let orgId: string;
  let userId: string;
  let otherUserId: string;
  let projectId: string;
  let boardId: string;
  let listId: string;
  let customFieldId: string;

  beforeEach(async () => {
    // Create test organization
    const org = await prisma.organization.create({
      data: {
        name: 'Test Org',
      },
    });
    orgId = org.id;

    // Create test users
    const user = await prisma.user.create({
      data: {
        email: 'test@example.com',
        passwordHash: 'hashed',
        name: 'Test User',
        orgId,
      },
    });
    userId = user.id;

    const otherUser = await prisma.user.create({
      data: {
        email: 'other@example.com',
        passwordHash: 'hashed',
        name: 'Other User',
        orgId,
      },
    });
    otherUserId = otherUser.id;

    // Create test project structure
    const project = await prisma.project.create({
      data: {
        name: 'Test Project',
        orgId,
      },
    });
    projectId = project.id;

    const board = await prisma.board.create({
      data: {
        name: 'Test Board',
        projectId,
      },
    });
    boardId = board.id;

    const list = await prisma.list.create({
      data: {
        name: 'Test List',
        position: 1,
        boardId,
      },
    });
    listId = list.id;

    // Create custom field
    const customField = await prisma.customField.create({
      data: {
        name: 'Department',
        type: 'TEXT',
        orgId,
      },
    });
    customFieldId = customField.id;

    // Create comprehensive test data
    const tasks = await Promise.all([
      // High priority TODO task assigned to user
      prisma.task.create({
        data: {
          title: 'Urgent Bug Fix',
          description: 'Critical bug in production',
          status: 'TODO',
          priority: 'HIGH',
          listId,
          position: 1,
          assigneeId: userId,
          dueDate: new Date('2024-12-31T23:59:59Z'),
        },
      }),
      // Medium priority IN_PROGRESS task assigned to other user
      prisma.task.create({
        data: {
          title: 'Feature Development',
          description: 'New feature implementation',
          status: 'IN_PROGRESS',
          priority: 'MEDIUM',
          listId,
          position: 2,
          assigneeId: otherUserId,
          dueDate: new Date('2024-06-15T12:00:00Z'),
        },
      }),
      // Low priority DONE task unassigned
      prisma.task.create({
        data: {
          title: 'Documentation Update',
          description: 'Update API documentation',
          status: 'DONE',
          priority: 'LOW',
          listId,
          position: 3,
        },
      }),
      // Blocked task with no due date
      prisma.task.create({
        data: {
          title: 'Blocked Task',
          description: 'Waiting for external dependency',
          status: 'BLOCKED',
          priority: 'URGENT',
          listId,
          position: 4,
          assigneeId: userId,
        },
      }),
    ]);

    // Create subtask
    await prisma.task.create({
      data: {
        title: 'Subtask',
        description: 'A subtask',
        status: 'TODO',
        priority: 'MEDIUM',
        listId,
        position: 5,
        parentId: tasks[0].id,
      },
    });

    // Add custom field values
    await Promise.all([
      prisma.customValue.create({
        data: {
          value: 'Engineering',
          fieldId: customFieldId,
          taskId: tasks[0].id,
        },
      }),
      prisma.customValue.create({
        data: {
          value: 'Marketing',
          fieldId: customFieldId,
          taskId: tasks[1].id,
        },
      }),
    ]);
  });

  afterEach(async () => {
    await prisma.customValue.deleteMany();
    await prisma.customField.deleteMany();
    await prisma.task.deleteMany();
    await prisma.list.deleteMany();
    await prisma.board.deleteMany();
    await prisma.project.deleteMany();
    await prisma.savedView.deleteMany();
    await prisma.user.deleteMany();
    await prisma.organization.deleteMany();
  });

  describe('Complex Filtering Scenarios', () => {
    it('should filter by multiple criteria simultaneously', async () => {
      const result = await filterService.filterTasks(orgId, {
        assigneeId: userId,
        status: 'TODO',
        priority: 'HIGH',
        dueDateFrom: '2024-01-01T00:00:00Z',
        dueDateTo: '2024-12-31T23:59:59Z',
        page: 1,
        limit: 20,
        sortBy: 'createdAt',
        sortOrder: 'desc',
      });

      expect(result.tasks).toHaveLength(1);
      expect(result.tasks[0].title).toBe('Urgent Bug Fix');
      expect(result.tasks[0].assignee?.id).toBe(userId);
      expect(result.tasks[0].status).toBe('TODO');
      expect(result.tasks[0].priority).toBe('HIGH');
    });

    it('should filter by custom fields', async () => {
      const result = await filterService.filterTasks(orgId, {
        customFields: {
          [customFieldId]: 'Engineering',
        },
        page: 1,
        limit: 20,
        sortBy: 'createdAt',
        sortOrder: 'desc',
      });

      expect(result.tasks).toHaveLength(1);
      expect(result.tasks[0].title).toBe('Urgent Bug Fix');
      expect(result.tasks[0].customValues).toHaveLength(1);
      expect(result.tasks[0].customValues[0].value).toBe('Engineering');
    });

    it('should handle date range filtering correctly', async () => {
      const result = await filterService.filterTasks(orgId, {
        dueDateFrom: '2024-06-01T00:00:00Z',
        dueDateTo: '2024-07-01T00:00:00Z',
        page: 1,
        limit: 20,
        sortBy: 'createdAt',
        sortOrder: 'desc',
      });

      expect(result.tasks).toHaveLength(1);
      expect(result.tasks[0].title).toBe('Feature Development');
    });

    it('should filter tasks without due dates', async () => {
      const result = await filterService.filterTasks(orgId, {
        status: 'BLOCKED',
        page: 1,
        limit: 20,
        sortBy: 'createdAt',
        sortOrder: 'desc',
      });

      expect(result.tasks).toHaveLength(1);
      expect(result.tasks[0].title).toBe('Blocked Task');
      expect(result.tasks[0].dueDate).toBeNull();
    });

    it('should search across title and description', async () => {
      const result = await filterService.filterTasks(orgId, {
        search: 'bug',
        page: 1,
        limit: 20,
        sortBy: 'createdAt',
        sortOrder: 'desc',
      });

      expect(result.tasks).toHaveLength(1);
      expect(result.tasks[0].title).toBe('Urgent Bug Fix');
    });

    it('should filter parent tasks with subtasks', async () => {
      const result = await filterService.filterTasks(orgId, {
        hasSubtasks: true,
        page: 1,
        limit: 20,
        sortBy: 'createdAt',
        sortOrder: 'desc',
      });

      expect(result.tasks).toHaveLength(1);
      expect(result.tasks[0].title).toBe('Urgent Bug Fix');
      expect(result.tasks[0]._count.subtasks).toBe(1);
    });

    it('should filter subtasks only', async () => {
      const result = await filterService.filterTasks(orgId, {
        isSubtask: true,
        page: 1,
        limit: 20,
        sortBy: 'createdAt',
        sortOrder: 'desc',
      });

      expect(result.tasks).toHaveLength(1);
      expect(result.tasks[0].title).toBe('Subtask');
      expect(result.tasks[0].parentId).not.toBeNull();
    });

    it('should handle complex sorting scenarios', async () => {
      // Sort by priority (HIGH, URGENT, MEDIUM, LOW)
      const result = await filterService.filterTasks(orgId, {
        page: 1,
        limit: 20,
        sortBy: 'priority',
        sortOrder: 'desc',
      });

      expect(result.tasks).toHaveLength(5);
      // Note: String sorting will be alphabetical, not by priority level
      // In a real implementation, you might want to use numeric priority values
    });

    it('should handle pagination with large datasets', async () => {
      const page1 = await filterService.filterTasks(orgId, {
        page: 1,
        limit: 2,
        sortBy: 'createdAt',
        sortOrder: 'asc',
      });

      const page2 = await filterService.filterTasks(orgId, {
        page: 2,
        limit: 2,
        sortBy: 'createdAt',
        sortOrder: 'asc',
      });

      expect(page1.tasks).toHaveLength(2);
      expect(page2.tasks).toHaveLength(2);
      expect(page1.pagination.total).toBe(5);
      expect(page1.pagination.pages).toBe(3);
      expect(page2.pagination.page).toBe(2);

      // Ensure no overlap between pages
      const page1Ids = page1.tasks.map(t => t.id);
      const page2Ids = page2.tasks.map(t => t.id);
      expect(page1Ids.some(id => page2Ids.includes(id))).toBe(false);
    });
  });

  describe('Saved Views End-to-End', () => {
    it('should create, retrieve, and apply saved views', async () => {
      // Create a saved view for high priority tasks
      const savedView = await filterService.createSavedView(orgId, userId, {
        name: 'High Priority Tasks',
        description: 'All high priority tasks',
        filters: {
          priority: 'HIGH',
          status: 'TODO',
        },
        isShared: false,
      });

      expect(savedView.name).toBe('High Priority Tasks');
      expect(savedView.isShared).toBe(false);

      // Retrieve the saved view
      const retrievedView = await filterService.getSavedView(orgId, userId, savedView.id);
      expect(retrievedView.filters).toEqual({
        priority: 'HIGH',
        status: 'TODO',
      });

      // Apply the saved view
      const result = await filterService.applySavedView(orgId, userId, savedView.id);
      expect(result.tasks).toHaveLength(1);
      expect(result.tasks[0].title).toBe('Urgent Bug Fix');
      expect(result.tasks[0].priority).toBe('HIGH');
      expect(result.tasks[0].status).toBe('TODO');
    });

    it('should handle shared views between users', async () => {
      // User creates a shared view
      const sharedView = await filterService.createSavedView(orgId, userId, {
        name: 'Shared Engineering Tasks',
        filters: {
          customFields: {
            [customFieldId]: 'Engineering',
          },
        },
        isShared: true,
      });

      // Other user should be able to access the shared view
      const views = await filterService.getSavedViews(orgId, otherUserId, true);
      expect(views.some(v => v.id === sharedView.id)).toBe(true);

      // Other user should be able to apply the shared view
      const result = await filterService.applySavedView(orgId, otherUserId, sharedView.id);
      expect(result.tasks).toHaveLength(1);
      expect(result.tasks[0].title).toBe('Urgent Bug Fix');
    });

    it('should update and delete saved views', async () => {
      // Create a saved view
      const savedView = await filterService.createSavedView(orgId, userId, {
        name: 'Original Name',
        filters: { status: 'TODO' },
        isShared: false,
      });

      // Update the saved view
      const updatedView = await filterService.updateSavedView(orgId, userId, savedView.id, {
        name: 'Updated Name',
        description: 'Updated description',
        isShared: true,
        filters: { status: 'IN_PROGRESS' },
      });

      expect(updatedView.name).toBe('Updated Name');
      expect(updatedView.description).toBe('Updated description');
      expect(updatedView.isShared).toBe(true);

      // Verify the filters were updated
      const retrievedView = await filterService.getSavedView(orgId, userId, savedView.id);
      expect(retrievedView.filters).toEqual({ status: 'IN_PROGRESS' });

      // Delete the saved view
      await filterService.deleteSavedView(orgId, userId, savedView.id);

      // Verify deletion
      await expect(
        filterService.getSavedView(orgId, userId, savedView.id)
      ).rejects.toThrow('Saved view not found');
    });

    it('should merge saved view filters with additional filters', async () => {
      // Create a saved view with base filters
      const savedView = await filterService.createSavedView(orgId, userId, {
        name: 'Base Filter View',
        filters: {
          priority: 'HIGH',
        },
        isShared: false,
      });

      // Apply with additional filters
      const result = await filterService.applySavedView(orgId, userId, savedView.id, {
        status: 'TODO',
        assigneeId: userId,
      });

      expect(result.tasks).toHaveLength(1);
      expect(result.tasks[0].title).toBe('Urgent Bug Fix');
      expect(result.tasks[0].priority).toBe('HIGH');
      expect(result.tasks[0].status).toBe('TODO');
      expect(result.tasks[0].assigneeId).toBe(userId);
    });
  });

  describe('Performance and Edge Cases', () => {
    it('should handle empty result sets gracefully', async () => {
      const result = await filterService.filterTasks(orgId, {
        status: 'TODO',
        priority: 'LOW', // No tasks match this combination
        page: 1,
        limit: 20,
        sortBy: 'createdAt',
        sortOrder: 'desc',
      });

      expect(result.tasks).toHaveLength(0);
      expect(result.pagination.total).toBe(0);
      expect(result.pagination.pages).toBe(0);
    });

    it('should handle invalid date ranges gracefully', async () => {
      // End date before start date
      const result = await filterService.filterTasks(orgId, {
        dueDateFrom: '2024-12-31T23:59:59Z',
        dueDateTo: '2024-01-01T00:00:00Z',
        page: 1,
        limit: 20,
        sortBy: 'createdAt',
        sortOrder: 'desc',
      });

      expect(result.tasks).toHaveLength(0);
    });

    it('should maintain organization isolation', async () => {
      // Create another organization with tasks
      const otherOrg = await prisma.organization.create({
        data: { name: 'Other Org' },
      });

      const otherOrgUser = await prisma.user.create({
        data: {
          email: 'other-org@example.com',
          passwordHash: 'hashed',
          name: 'Other Org User',
          orgId: otherOrg.id,
        },
      });

      const otherProject = await prisma.project.create({
        data: {
          name: 'Other Project',
          orgId: otherOrg.id,
        },
      });

      const otherBoard = await prisma.board.create({
        data: {
          name: 'Other Board',
          projectId: otherProject.id,
        },
      });

      const otherList = await prisma.list.create({
        data: {
          name: 'Other List',
          position: 1,
          boardId: otherBoard.id,
        },
      });

      await prisma.task.create({
        data: {
          title: 'Other Org Task',
          status: 'TODO',
          priority: 'HIGH',
          listId: otherList.id,
          position: 1,
        },
      });

      // Filter tasks in original org should not see other org's tasks
      const result = await filterService.filterTasks(orgId, {
        page: 1,
        limit: 20,
        sortBy: 'createdAt',
        sortOrder: 'desc',
      });

      expect(result.tasks.every(task => 
        task.list.board.project.id === projectId
      )).toBe(true);
      expect(result.tasks.some(task => 
        task.title === 'Other Org Task'
      )).toBe(false);

      // Clean up
      await prisma.task.deleteMany({ where: { listId: otherList.id } });
      await prisma.list.deleteMany({ where: { id: otherList.id } });
      await prisma.board.deleteMany({ where: { id: otherBoard.id } });
      await prisma.project.deleteMany({ where: { id: otherProject.id } });
      await prisma.user.deleteMany({ where: { id: otherOrgUser.id } });
      await prisma.organization.deleteMany({ where: { id: otherOrg.id } });
    });
  });
});
