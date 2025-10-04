import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import request from 'supertest';
import express from 'express';
import commentRoutes from '../routes.js';
import { commentService } from '../service.js';

// Mock the comment service
vi.mock('../service.js');

// Mock auth middleware
vi.mock('../../auth/middleware.js', () => ({
  requireAuth: (req: any, _res: any, next: any) => {
    req.user = { userId: 'user1', orgId: 'org1', role: 'MEMBER' };
    next();
  },
  requireMember: (_req: any, _res: any, next: any) => next()
}));

const app = express();
app.use(express.json());
app.use('/comments', commentRoutes);

describe('Comment Routes', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('POST /comments', () => {
    it('should create a comment successfully', async () => {
      const mockComment = {
        id: 'comment1',
        content: 'Test comment',
        taskId: 'task1',
        authorId: 'user1',
        createdAt: new Date(),
        updatedAt: new Date(),
        author: { id: 'user1', name: 'Test User', email: 'test@example.com' },
        task: { id: 'task1', title: 'Test Task' }
      };

      vi.mocked(commentService.createComment).mockResolvedValue(mockComment);

      const response = await request(app)
        .post('/comments')
        .send({
          content: 'Test comment',
          taskId: 'task1'
        });

      expect(response.status).toBe(201);
      expect(response.body).toEqual(mockComment);
      expect(commentService.createComment).toHaveBeenCalledWith(
        { content: 'Test comment', taskId: 'task1' },
        'org1',
        'user1'
      );
    });

    it('should return 400 for invalid data', async () => {
      const response = await request(app)
        .post('/comments')
        .send({
          content: '', // Invalid: empty content
          taskId: 'task1'
        });

      expect(response.status).toBe(400);
      expect(response.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('should return 404 if task not found', async () => {
      vi.mocked(commentService.createComment).mockRejectedValue(
        new Error('Task not found or access denied')
      );

      const response = await request(app)
        .post('/comments')
        .send({
          content: 'Test comment',
          taskId: 'nonexistent'
        });

      expect(response.status).toBe(404);
      expect(response.body.error.code).toBe('NOT_FOUND');
    });
  });

  describe('GET /comments', () => {
    it('should get comments with pagination', async () => {
      const mockResult = {
        comments: [
          {
            id: 'comment1',
            content: 'Test comment',
            taskId: 'task1',
            authorId: 'user1',
            createdAt: new Date(),
            updatedAt: new Date(),
            author: { id: 'user1', name: 'Test User', email: 'test@example.com' },
            task: { id: 'task1', title: 'Test Task' }
          }
        ],
        pagination: {
          page: 1,
          limit: 50,
          total: 1,
          pages: 1
        }
      };

      vi.mocked(commentService.getComments).mockResolvedValue(mockResult);

      const response = await request(app)
        .get('/comments')
        .query({ page: '1', limit: '50' });

      expect(response.status).toBe(200);
      expect(response.body).toEqual(mockResult);
      expect(commentService.getComments).toHaveBeenCalledWith(
        { page: 1, limit: 50 },
        'org1'
      );
    });

    it('should filter comments by task ID', async () => {
      const mockResult = {
        comments: [],
        pagination: { page: 1, limit: 50, total: 0, pages: 0 }
      };

      vi.mocked(commentService.getComments).mockResolvedValue(mockResult);

      const response = await request(app)
        .get('/comments')
        .query({ taskId: 'task1' });

      expect(response.status).toBe(200);
      expect(commentService.getComments).toHaveBeenCalledWith(
        { page: 1, limit: 50, taskId: 'task1' },
        'org1'
      );
    });

    it('should return 400 for invalid query parameters', async () => {
      const response = await request(app)
        .get('/comments')
        .query({ page: '0' }); // Invalid page

      expect(response.status).toBe(400);
      expect(response.body.error.code).toBe('VALIDATION_ERROR');
    });
  });

  describe('GET /comments/:id', () => {
    it('should get comment by ID', async () => {
      const mockComment = {
        id: 'comment1',
        content: 'Test comment',
        taskId: 'task1',
        authorId: 'user1',
        createdAt: new Date(),
        updatedAt: new Date(),
        author: { id: 'user1', name: 'Test User', email: 'test@example.com' },
        task: { id: 'task1', title: 'Test Task' }
      };

      vi.mocked(commentService.getComment).mockResolvedValue(mockComment);

      const response = await request(app)
        .get('/comments/comment1');

      expect(response.status).toBe(200);
      expect(response.body).toEqual(mockComment);
      expect(commentService.getComment).toHaveBeenCalledWith('comment1', 'org1');
    });

    it('should return 404 if comment not found', async () => {
      vi.mocked(commentService.getComment).mockRejectedValue(
        new Error('Comment not found')
      );

      const response = await request(app)
        .get('/comments/nonexistent');

      expect(response.status).toBe(404);
      expect(response.body.error.code).toBe('NOT_FOUND');
    });
  });

  describe('PUT /comments/:id', () => {
    it('should update comment successfully', async () => {
      const mockComment = {
        id: 'comment1',
        content: 'Updated comment',
        taskId: 'task1',
        authorId: 'user1',
        createdAt: new Date(),
        updatedAt: new Date(),
        author: { id: 'user1', name: 'Test User', email: 'test@example.com' },
        task: { id: 'task1', title: 'Test Task' }
      };

      vi.mocked(commentService.updateComment).mockResolvedValue(mockComment);

      const response = await request(app)
        .put('/comments/comment1')
        .send({ content: 'Updated comment' });

      expect(response.status).toBe(200);
      expect(response.body).toEqual(mockComment);
      expect(commentService.updateComment).toHaveBeenCalledWith(
        'comment1',
        { content: 'Updated comment' },
        'org1',
        'user1'
      );
    });

    it('should return 400 for invalid data', async () => {
      const response = await request(app)
        .put('/comments/comment1')
        .send({ content: '' }); // Invalid: empty content

      expect(response.status).toBe(400);
      expect(response.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('should return 404 if comment not found or no permission', async () => {
      vi.mocked(commentService.updateComment).mockRejectedValue(
        new Error('Comment not found or you do not have permission to edit it')
      );

      const response = await request(app)
        .put('/comments/comment1')
        .send({ content: 'Updated comment' });

      expect(response.status).toBe(404);
      expect(response.body.error.code).toBe('NOT_FOUND');
    });
  });

  describe('DELETE /comments/:id', () => {
    it('should delete comment successfully', async () => {
      const mockResult = { success: true, message: 'Comment deleted successfully' };

      vi.mocked(commentService.deleteComment).mockResolvedValue(mockResult);

      const response = await request(app)
        .delete('/comments/comment1');

      expect(response.status).toBe(200);
      expect(response.body).toEqual(mockResult);
      expect(commentService.deleteComment).toHaveBeenCalledWith('comment1', 'org1', 'user1');
    });

    it('should return 404 if comment not found', async () => {
      vi.mocked(commentService.deleteComment).mockRejectedValue(
        new Error('Comment not found')
      );

      const response = await request(app)
        .delete('/comments/nonexistent');

      expect(response.status).toBe(404);
      expect(response.body.error.code).toBe('NOT_FOUND');
    });

    it('should return 403 if no permission to delete', async () => {
      vi.mocked(commentService.deleteComment).mockRejectedValue(
        new Error('You do not have permission to delete this comment')
      );

      const response = await request(app)
        .delete('/comments/comment1');

      expect(response.status).toBe(403);
      expect(response.body.error.code).toBe('FORBIDDEN');
    });
  });

  describe('GET /tasks/:taskId/comments', () => {
    it('should get task comments successfully', async () => {
      const mockComments = [
        {
          id: 'comment1',
          content: 'First comment',
          taskId: 'task1',
          authorId: 'user1',
          createdAt: new Date(),
          updatedAt: new Date(),
          author: { id: 'user1', name: 'User 1', email: 'user1@example.com' }
        },
        {
          id: 'comment2',
          content: 'Second comment',
          taskId: 'task1',
          authorId: 'user2',
          createdAt: new Date(),
          updatedAt: new Date(),
          author: { id: 'user2', name: 'User 2', email: 'user2@example.com' }
        }
      ];

      vi.mocked(commentService.getTaskComments).mockResolvedValue(mockComments);

      const response = await request(app)
        .get('/comments/tasks/task1/comments');

      expect(response.status).toBe(200);
      expect(response.body).toEqual(mockComments);
      expect(commentService.getTaskComments).toHaveBeenCalledWith('task1', 'org1');
    });

    it('should return 404 if task not found', async () => {
      vi.mocked(commentService.getTaskComments).mockRejectedValue(
        new Error('Task not found or access denied')
      );

      const response = await request(app)
        .get('/comments/tasks/nonexistent/comments');

      expect(response.status).toBe(404);
      expect(response.body.error.code).toBe('NOT_FOUND');
    });
  });

  describe('Error handling', () => {
    it('should handle unexpected errors', async () => {
      vi.mocked(commentService.createComment).mockRejectedValue(
        new Error('Unexpected database error')
      );

      const response = await request(app)
        .post('/comments')
        .send({
          content: 'Test comment',
          taskId: 'task1'
        });

      expect(response.status).toBe(400);
      expect(response.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('should handle non-Error exceptions', async () => {
      vi.mocked(commentService.createComment).mockRejectedValue('String error');

      const response = await request(app)
        .post('/comments')
        .send({
          content: 'Test comment',
          taskId: 'task1'
        });

      expect(response.status).toBe(500);
      expect(response.body.error.code).toBe('INTERNAL_ERROR');
    });
  });
});
