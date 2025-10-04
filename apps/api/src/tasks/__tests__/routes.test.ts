import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import request from 'supertest';
import express from 'express';
import taskRoutes from '../routes.js';
import { taskService } from '../service.js';

// Mock the service
vi.mock('../service.js');
const mockTaskService = vi.mocked(taskService);

// Mock auth middleware
vi.mock('../../auth/middleware.js', () => ({
  requireAuth: (req: any, res: any, next: any) => {
    req.user = { id: 'user_123', orgId: 'org_123', role: 'MEMBER' };
    next();
  },
  requireMember: (req: any, res: any, next: any) => next(),
}));

describe('Task Routes', () => {
  let app: express.Application;

  beforeEach(() => {
    app = express();
    app.use(express.json());
    app.use('/tasks', taskRoutes);
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.resetAllMocks();
  });

  describe('POST /tasks', () => {
    const validTaskData = {
      title: 'Test Task',
      description: 'Test Description',
      listId: 'list_123',
    };

    const mockCreatedTask = {
      id: 'task_123',
      ...validTaskData,
      status: 'TODO',
      priority: 'MEDIUM',
      position: 0,
      assignee: null,
      list: { id: 'list_123', name: 'Test List' },
      parent: null,
    };

    it('should create task successfully', async () => {
      mockTaskService.createTask.mockResolvedValue(mockCreatedTask);

      const response = await request(app)
        .post('/tasks')
        .send(validTaskData);

      expect(response.status).toBe(201);
      expect(response.body).toEqual(mockCreatedTask);
      expect(mockTaskService.createTask).toHaveBeenCalledWith(
        expect.objectContaining(validTaskData),
        'org_123',
        'user_123'
      );
    });

    it('should return 400 for invalid data', async () => {
      const invalidData = {
        title: '', // empty title
        listId: 'list_123',
      };

      const response = await request(app)
        .post('/tasks')
        .send(invalidData);

      expect(response.status).toBe(400);
      expect(response.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('should return 404 when list not found', async () => {
      mockTaskService.createTask.mockRejectedValue(new Error('List not found'));

      const response = await request(app)
        .post('/tasks')
        .send(validTaskData);

      expect(response.status).toBe(404);
      expect(response.body.error.code).toBe('NOT_FOUND');
    });

    it('should return 500 for unexpected errors', async () => {
      mockTaskService.createTask.mockRejectedValue(new Error('Database error'));

      const response = await request(app)
        .post('/tasks')
        .send(validTaskData);

      expect(response.status).toBe(500);
      expect(response.body.error.code).toBe('INTERNAL_ERROR');
    });
  });

  describe('GET /tasks', () => {
    const mockTasksResult = {
      tasks: [
        {
          id: 'task_1',
          title: 'Task 1',
          assignee: null,
          list: { id: 'list_123', name: 'Test List', board: { id: 'board_1', name: 'Test Board' } },
          parent: null,
          _count: { subtasks: 0, comments: 0, attachments: 0 }
        }
      ],
      pagination: {
        total: 1,
        limit: 20,
        offset: 0,
        hasMore: false
      }
    };

    it('should get tasks successfully', async () => {
      mockTaskService.getTasks.mockResolvedValue(mockTasksResult);

      const response = await request(app)
        .get('/tasks');

      expect(response.status).toBe(200);
      expect(response.body).toEqual(mockTasksResult);
      expect(mockTaskService.getTasks).toHaveBeenCalledWith(
        expect.objectContaining({
          limit: 20,
          offset: 0,
          includeSubtasks: false
        }),
        'org_123'
      );
    });

    it('should handle query parameters', async () => {
      mockTaskService.getTasks.mockResolvedValue(mockTasksResult);

      const response = await request(app)
        .get('/tasks')
        .query({
          limit: '10',
          offset: '5',
          listId: 'list_123',
          status: 'TODO',
          search: 'test'
        });

      expect(response.status).toBe(200);
      expect(mockTaskService.getTasks).toHaveBeenCalledWith(
        expect.objectContaining({
          limit: 10,
          offset: 5,
          listId: 'list_123',
          status: 'TODO',
          search: 'test'
        }),
        'org_123'
      );
    });

    it('should return 400 for invalid query parameters', async () => {
      const response = await request(app)
        .get('/tasks')
        .query({ limit: '101' }); // exceeds max limit

      expect(response.status).toBe(400);
      expect(response.body.error.code).toBe('VALIDATION_ERROR');
    });
  });

  describe('GET /tasks/:id', () => {
    const mockTask = {
      id: 'task_123',
      title: 'Test Task',
      assignee: null,
      list: {
        id: 'list_123',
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

    it('should get task by id successfully', async () => {
      mockTaskService.getTask.mockResolvedValue(mockTask);

      const response = await request(app)
        .get('/tasks/task_123');

      expect(response.status).toBe(200);
      expect(response.body).toEqual(mockTask);
      expect(mockTaskService.getTask).toHaveBeenCalledWith(
        'task_123',
        expect.objectContaining({
          includeSubtasks: true,
          includeComments: false,
          includeAttachments: false
        }),
        'org_123'
      );
    });

    it('should handle query parameters', async () => {
      mockTaskService.getTask.mockResolvedValue(mockTask);

      const response = await request(app)
        .get('/tasks/task_123')
        .query({
          includeComments: 'true',
          includeAttachments: 'true'
        });

      expect(response.status).toBe(200);
      expect(mockTaskService.getTask).toHaveBeenCalledWith(
        'task_123',
        expect.objectContaining({
          includeSubtasks: true,
          includeComments: true,
          includeAttachments: true
        }),
        'org_123'
      );
    });

    it('should return 404 when task not found', async () => {
      mockTaskService.getTask.mockRejectedValue(new Error('Task not found'));

      const response = await request(app)
        .get('/tasks/nonexistent');

      expect(response.status).toBe(404);
      expect(response.body.error.code).toBe('NOT_FOUND');
    });
  });

  describe('PUT /tasks/:id', () => {
    const validUpdateData = {
      title: 'Updated Task',
      status: 'IN_PROGRESS',
    };

    const mockUpdatedTask = {
      id: 'task_123',
      ...validUpdateData,
      assignee: null,
      list: { id: 'list_123', name: 'Test List' },
      parent: null,
    };

    it('should update task successfully', async () => {
      mockTaskService.updateTask.mockResolvedValue(mockUpdatedTask);

      const response = await request(app)
        .put('/tasks/task_123')
        .send(validUpdateData);

      expect(response.status).toBe(200);
      expect(response.body).toEqual(mockUpdatedTask);
      expect(mockTaskService.updateTask).toHaveBeenCalledWith(
        'task_123',
        validUpdateData,
        'org_123',
        'user_123'
      );
    });

    it('should return 404 when task not found', async () => {
      mockTaskService.updateTask.mockRejectedValue(new Error('Task not found'));

      const response = await request(app)
        .put('/tasks/nonexistent')
        .send(validUpdateData);

      expect(response.status).toBe(404);
      expect(response.body.error.code).toBe('NOT_FOUND');
    });

    it('should return 400 for invalid data', async () => {
      const invalidData = {
        status: 'INVALID_STATUS',
      };

      const response = await request(app)
        .put('/tasks/task_123')
        .send(invalidData);

      expect(response.status).toBe(400);
      expect(response.body.error.code).toBe('VALIDATION_ERROR');
    });
  });

  describe('POST /tasks/:id/move', () => {
    const validMoveData = {
      listId: 'new_list_123',
      position: 1,
    };

    const mockMovedTask = {
      id: 'task_123',
      listId: 'new_list_123',
      position: 1,
      assignee: null,
      list: { id: 'new_list_123', name: 'New List' },
    };

    it('should move task successfully', async () => {
      mockTaskService.moveTask.mockResolvedValue(mockMovedTask);

      const response = await request(app)
        .post('/tasks/task_123/move')
        .send(validMoveData);

      expect(response.status).toBe(200);
      expect(response.body).toEqual(mockMovedTask);
      expect(mockTaskService.moveTask).toHaveBeenCalledWith(
        'task_123',
        validMoveData,
        'org_123',
        'user_123'
      );
    });

    it('should return 404 when task not found', async () => {
      mockTaskService.moveTask.mockRejectedValue(new Error('Task not found'));

      const response = await request(app)
        .post('/tasks/nonexistent/move')
        .send(validMoveData);

      expect(response.status).toBe(404);
      expect(response.body.error.code).toBe('NOT_FOUND');
    });

    it('should return 400 for invalid data', async () => {
      const invalidData = {
        listId: '',
        position: 1,
      };

      const response = await request(app)
        .post('/tasks/task_123/move')
        .send(invalidData);

      expect(response.status).toBe(400);
      expect(response.body.error.code).toBe('VALIDATION_ERROR');
    });
  });

  describe('DELETE /tasks/:id', () => {
    it('should delete task successfully', async () => {
      mockTaskService.deleteTask.mockResolvedValue({ success: true });

      const response = await request(app)
        .delete('/tasks/task_123');

      expect(response.status).toBe(200);
      expect(response.body).toEqual({ success: true });
      expect(mockTaskService.deleteTask).toHaveBeenCalledWith(
        'task_123',
        'org_123',
        'user_123'
      );
    });

    it('should return 404 when task not found', async () => {
      mockTaskService.deleteTask.mockRejectedValue(new Error('Task not found'));

      const response = await request(app)
        .delete('/tasks/nonexistent');

      expect(response.status).toBe(404);
      expect(response.body.error.code).toBe('NOT_FOUND');
    });

    it('should return 409 when task has subtasks', async () => {
      mockTaskService.deleteTask.mockRejectedValue(new Error('Cannot delete task with existing subtasks'));

      const response = await request(app)
        .delete('/tasks/task_123');

      expect(response.status).toBe(409);
      expect(response.body.error.code).toBe('CONFLICT');
    });
  });

  describe('POST /tasks/lists/:listId/reorder', () => {
    const validReorderData = {
      tasks: [
        { id: 'task_1', position: 0 },
        { id: 'task_2', position: 1 },
      ]
    };

    const mockReorderedTasks = [
      { id: 'task_1', position: 0, assignee: null },
      { id: 'task_2', position: 1, assignee: null },
    ];

    it('should reorder tasks successfully', async () => {
      mockTaskService.reorderTasks.mockResolvedValue(mockReorderedTasks);

      const response = await request(app)
        .post('/tasks/lists/list_123/reorder')
        .send(validReorderData);

      expect(response.status).toBe(200);
      expect(response.body).toEqual(mockReorderedTasks);
      expect(mockTaskService.reorderTasks).toHaveBeenCalledWith(
        'list_123',
        validReorderData,
        'org_123',
        'user_123'
      );
    });

    it('should return 404 when list not found', async () => {
      mockTaskService.reorderTasks.mockRejectedValue(new Error('List not found'));

      const response = await request(app)
        .post('/tasks/lists/nonexistent/reorder')
        .send(validReorderData);

      expect(response.status).toBe(404);
      expect(response.body.error.code).toBe('NOT_FOUND');
    });

    it('should return 400 for invalid data', async () => {
      const invalidData = {
        tasks: [
          { id: 'task_1', position: -1 }, // negative position
        ]
      };

      const response = await request(app)
        .post('/tasks/lists/list_123/reorder')
        .send(invalidData);

      expect(response.status).toBe(400);
      expect(response.body.error.code).toBe('VALIDATION_ERROR');
    });
  });
});
