import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { PrismaClient } from '@prisma/client';
import { TaskService } from '../service.js';

// Mock Prisma
vi.mock('@autobotz-pm/db');
const mockPrisma = {
  task: {
    create: vi.fn(),
    findMany: vi.fn(),
    findFirst: vi.fn(),
    count: vi.fn(),
    update: vi.fn(),
    updateMany: vi.fn(),
    delete: vi.fn(),
  },
  list: {
    findFirst: vi.fn(),
  },
  user: {
    findFirst: vi.fn(),
  },
  auditLog: {
    create: vi.fn(),
  },
  $transaction: vi.fn(),
};

vi.mocked(PrismaClient).mockImplementation(() => mockPrisma as any);

describe('TaskService', () => {
  let service: TaskService;
  const mockOrgId = 'org_123';
  const mockUserId = 'user_123';
  const mockListId = 'list_123';
  const mockTaskId = 'task_123';

  beforeEach(() => {
    service = new TaskService();
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.resetAllMocks();
  });

  describe('createTask', () => {
    const mockTaskData = {
      title: 'Test Task',
      description: 'Test Description',
      status: 'TODO' as const,
      priority: 'MEDIUM' as const,
      listId: mockListId,
    };

    const mockList = {
      id: mockListId,
      name: 'Test List',
      board: { project: { orgId: mockOrgId } }
    };

    const mockCreatedTask = {
      id: mockTaskId,
      ...mockTaskData,
      position: 0,
      assignee: null,
      list: { id: mockListId, name: 'Test List' },
      parent: null,
    };

    it('should create a task successfully', async () => {
      mockPrisma.list.findFirst.mockResolvedValue(mockList);
      mockPrisma.task.findFirst.mockResolvedValue({ position: -1 });
      mockPrisma.task.create.mockResolvedValue(mockCreatedTask);
      mockPrisma.auditLog.create.mockResolvedValue({});

      const result = await service.createTask(mockTaskData, mockOrgId, mockUserId);

      expect(mockPrisma.list.findFirst).toHaveBeenCalledWith({
        where: { 
          id: mockListId,
          board: { project: { orgId: mockOrgId } }
        }
      });
      expect(mockPrisma.task.create).toHaveBeenCalledWith({
        data: {
          ...mockTaskData,
          position: 0,
        },
        include: {
          assignee: { select: { id: true, name: true, email: true } },
          list: { select: { id: true, name: true } },
          parent: { select: { id: true, title: true } }
        }
      });
      expect(result).toEqual(mockCreatedTask);
    });

    it('should throw error if list not found', async () => {
      mockPrisma.list.findFirst.mockResolvedValue(null);

      await expect(service.createTask(mockTaskData, mockOrgId, mockUserId))
        .rejects.toThrow('List not found');
    });

    it('should validate assignee belongs to organization', async () => {
      const taskDataWithAssignee = { ...mockTaskData, assigneeId: 'assignee_123' };
      
      mockPrisma.list.findFirst.mockResolvedValue(mockList);
      mockPrisma.user.findFirst.mockResolvedValue(null);

      await expect(service.createTask(taskDataWithAssignee, mockOrgId, mockUserId))
        .rejects.toThrow('Assignee not found in organization');
    });

    it('should validate parent task exists', async () => {
      const taskDataWithParent = { ...mockTaskData, parentId: 'parent_123' };
      
      mockPrisma.list.findFirst.mockResolvedValue(mockList);
      mockPrisma.task.findFirst.mockResolvedValueOnce({ position: -1 });
      mockPrisma.task.findFirst.mockResolvedValueOnce(null); // parent task not found

      await expect(service.createTask(taskDataWithParent, mockOrgId, mockUserId))
        .rejects.toThrow('Parent task not found');
    });
  });

  describe('getTasks', () => {
    const mockQuery = {
      limit: 20,
      offset: 0,
      includeSubtasks: false,
    };

    const mockTasks = [
      {
        id: 'task_1',
        title: 'Task 1',
        assignee: null,
        list: { id: mockListId, name: 'Test List', board: { id: 'board_1', name: 'Test Board' } },
        parent: null,
        _count: { subtasks: 0, comments: 0, attachments: 0 }
      }
    ];

    it('should get tasks with pagination', async () => {
      mockPrisma.task.findMany.mockResolvedValue(mockTasks);
      mockPrisma.task.count.mockResolvedValue(1);

      const result = await service.getTasks(mockQuery, mockOrgId);

      expect(result).toEqual({
        tasks: mockTasks,
        pagination: {
          total: 1,
          limit: 20,
          offset: 0,
          hasMore: false
        }
      });
    });

    it('should filter by listId', async () => {
      const queryWithListId = { ...mockQuery, listId: mockListId };
      
      mockPrisma.task.findMany.mockResolvedValue(mockTasks);
      mockPrisma.task.count.mockResolvedValue(1);

      await service.getTasks(queryWithListId, mockOrgId);

      expect(mockPrisma.task.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            listId: mockListId
          })
        })
      );
    });

    it('should filter by search term', async () => {
      const queryWithSearch = { ...mockQuery, search: 'test' };
      
      mockPrisma.task.findMany.mockResolvedValue(mockTasks);
      mockPrisma.task.count.mockResolvedValue(1);

      await service.getTasks(queryWithSearch, mockOrgId);

      expect(mockPrisma.task.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            OR: [
              { title: { contains: 'test', mode: 'insensitive' } },
              { description: { contains: 'test', mode: 'insensitive' } }
            ]
          })
        })
      );
    });
  });

  describe('getTask', () => {
    const mockQuery = {
      includeSubtasks: true,
      includeComments: false,
      includeAttachments: false,
    };

    const mockTask = {
      id: mockTaskId,
      title: 'Test Task',
      assignee: null,
      list: {
        id: mockListId,
        name: 'Test List',
        board: {
          id: 'board_1',
          name: 'Test Board',
          project: { id: 'project_1', name: 'Test Project' }
        }
      },
      parent: null,
      subtasks: [],
      customValues: []
    };

    it('should get task by id', async () => {
      mockPrisma.task.findFirst.mockResolvedValue(mockTask);

      const result = await service.getTask(mockTaskId, mockQuery, mockOrgId);

      expect(mockPrisma.task.findFirst).toHaveBeenCalledWith({
        where: { 
          id: mockTaskId,
          list: { board: { project: { orgId: mockOrgId } } }
        },
        include: expect.objectContaining({
          subtasks: expect.any(Object),
          customValues: expect.any(Object)
        })
      });
      expect(result).toEqual(mockTask);
    });

    it('should throw error if task not found', async () => {
      mockPrisma.task.findFirst.mockResolvedValue(null);

      await expect(service.getTask(mockTaskId, mockQuery, mockOrgId))
        .rejects.toThrow('Task not found');
    });
  });

  describe('updateTask', () => {
    const mockUpdateData = {
      title: 'Updated Task',
      status: 'IN_PROGRESS' as const,
    };

    const mockExistingTask = {
      id: mockTaskId,
      title: 'Original Task',
      status: 'TODO',
    };

    const mockUpdatedTask = {
      id: mockTaskId,
      ...mockUpdateData,
      assignee: null,
      list: { id: mockListId, name: 'Test List' },
      parent: null,
    };

    it('should update task successfully', async () => {
      mockPrisma.task.findFirst.mockResolvedValue(mockExistingTask);
      mockPrisma.task.update.mockResolvedValue(mockUpdatedTask);
      mockPrisma.auditLog.create.mockResolvedValue({});

      const result = await service.updateTask(mockTaskId, mockUpdateData, mockOrgId, mockUserId);

      expect(mockPrisma.task.update).toHaveBeenCalledWith({
        where: { id: mockTaskId },
        data: mockUpdateData,
        include: {
          assignee: { select: { id: true, name: true, email: true } },
          list: { select: { id: true, name: true } },
          parent: { select: { id: true, title: true } }
        }
      });
      expect(result).toEqual(mockUpdatedTask);
    });

    it('should throw error if task not found', async () => {
      mockPrisma.task.findFirst.mockResolvedValue(null);

      await expect(service.updateTask(mockTaskId, mockUpdateData, mockOrgId, mockUserId))
        .rejects.toThrow('Task not found');
    });
  });

  describe('moveTask', () => {
    const mockMoveData = {
      listId: 'new_list_123',
      position: 1,
    };

    const mockExistingTask = {
      id: mockTaskId,
      listId: mockListId,
      position: 0,
    };

    const mockTargetList = {
      id: 'new_list_123',
      name: 'New List',
      board: { project: { orgId: mockOrgId } }
    };

    const mockMovedTask = {
      id: mockTaskId,
      listId: 'new_list_123',
      position: 1,
      assignee: null,
      list: { id: 'new_list_123', name: 'New List' },
    };

    it('should move task successfully', async () => {
      mockPrisma.task.findFirst.mockResolvedValue(mockExistingTask);
      mockPrisma.list.findFirst.mockResolvedValue(mockTargetList);
      mockPrisma.$transaction.mockImplementation(async (callback) => {
        return await callback({
          task: {
            update: vi.fn().mockResolvedValue(mockMovedTask),
            updateMany: vi.fn().mockResolvedValue({ count: 2 }),
          },
          auditLog: { create: vi.fn() }
        });
      });

      const result = await service.moveTask(mockTaskId, mockMoveData, mockOrgId, mockUserId);

      expect(result).toEqual(mockMovedTask);
    });

    it('should throw error if task not found', async () => {
      mockPrisma.task.findFirst.mockResolvedValue(null);

      await expect(service.moveTask(mockTaskId, mockMoveData, mockOrgId, mockUserId))
        .rejects.toThrow('Task not found');
    });

    it('should throw error if target list not found', async () => {
      mockPrisma.task.findFirst.mockResolvedValue(mockExistingTask);
      mockPrisma.list.findFirst.mockResolvedValue(null);

      await expect(service.moveTask(mockTaskId, mockMoveData, mockOrgId, mockUserId))
        .rejects.toThrow('Target list not found');
    });
  });

  describe('deleteTask', () => {
    const mockExistingTask = {
      id: mockTaskId,
      title: 'Test Task',
    };

    it('should delete task successfully', async () => {
      mockPrisma.task.findFirst.mockResolvedValue(mockExistingTask);
      mockPrisma.task.count.mockResolvedValue(0); // no subtasks
      mockPrisma.task.delete.mockResolvedValue(mockExistingTask);
      mockPrisma.auditLog.create.mockResolvedValue({});

      const result = await service.deleteTask(mockTaskId, mockOrgId, mockUserId);

      expect(mockPrisma.task.delete).toHaveBeenCalledWith({
        where: { id: mockTaskId }
      });
      expect(result).toEqual({ success: true });
    });

    it('should throw error if task not found', async () => {
      mockPrisma.task.findFirst.mockResolvedValue(null);

      await expect(service.deleteTask(mockTaskId, mockOrgId, mockUserId))
        .rejects.toThrow('Task not found');
    });

    it('should throw error if task has subtasks', async () => {
      mockPrisma.task.findFirst.mockResolvedValue(mockExistingTask);
      mockPrisma.task.count.mockResolvedValue(2); // has subtasks

      await expect(service.deleteTask(mockTaskId, mockOrgId, mockUserId))
        .rejects.toThrow('Cannot delete task with existing subtasks');
    });
  });

  describe('reorderTasks', () => {
    const mockReorderData = {
      tasks: [
        { id: 'task_1', position: 0 },
        { id: 'task_2', position: 1 },
      ]
    };

    const mockList = {
      id: mockListId,
      name: 'Test List',
      board: { project: { orgId: mockOrgId } }
    };

    const mockExistingTasks = [
      { id: 'task_1', listId: mockListId },
      { id: 'task_2', listId: mockListId },
    ];

    const mockReorderedTasks = [
      { id: 'task_1', position: 0, assignee: null },
      { id: 'task_2', position: 1, assignee: null },
    ];

    it('should reorder tasks successfully', async () => {
      mockPrisma.list.findFirst.mockResolvedValue(mockList);
      mockPrisma.task.findMany.mockResolvedValueOnce(mockExistingTasks);
      mockPrisma.$transaction.mockResolvedValue(undefined);
      mockPrisma.task.findMany.mockResolvedValueOnce(mockReorderedTasks);
      mockPrisma.auditLog.create.mockResolvedValue({});

      const result = await service.reorderTasks(mockListId, mockReorderData, mockOrgId, mockUserId);

      expect(result).toEqual(mockReorderedTasks);
    });

    it('should throw error if list not found', async () => {
      mockPrisma.list.findFirst.mockResolvedValue(null);

      await expect(service.reorderTasks(mockListId, mockReorderData, mockOrgId, mockUserId))
        .rejects.toThrow('List not found');
    });

    it('should throw error if tasks not found in list', async () => {
      mockPrisma.list.findFirst.mockResolvedValue(mockList);
      mockPrisma.task.findMany.mockResolvedValue([mockExistingTasks[0]]); // missing one task

      await expect(service.reorderTasks(mockListId, mockReorderData, mockOrgId, mockUserId))
        .rejects.toThrow('One or more tasks not found in this list');
    });
  });
});
