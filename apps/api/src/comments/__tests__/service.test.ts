import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { PrismaClient } from '@prisma/client';
import { commentService } from '../service.js';

// Mock Prisma
vi.mock('@prisma/client');

const mockPrisma = {
  comment: {
    create: vi.fn(),
    findMany: vi.fn(),
    findFirst: vi.fn(),
    update: vi.fn(),
    delete: vi.fn(),
    count: vi.fn()
  },
  task: {
    findFirst: vi.fn()
  },
  user: {
    findFirst: vi.fn()
  },
  auditLog: {
    create: vi.fn()
  }
};

// Mock the PrismaClient constructor
vi.mocked(PrismaClient).mockImplementation(() => mockPrisma as any);

describe('Comment Service', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('createComment', () => {
    it('should create a comment successfully', async () => {
      const mockTask = { id: 'task1', title: 'Test Task' };
      const mockComment = {
        id: 'comment1',
        content: 'Test comment with @john mention',
        taskId: 'task1',
        authorId: 'user1',
        createdAt: new Date(),
        updatedAt: new Date(),
        author: { id: 'user1', name: 'Test User', email: 'test@example.com' },
        task: { id: 'task1', title: 'Test Task' }
      };

      mockPrisma.task.findFirst.mockResolvedValue(mockTask);
      mockPrisma.comment.create.mockResolvedValue(mockComment);
      mockPrisma.auditLog.create.mockResolvedValue({});

      const result = await commentService.createComment(
        { content: 'Test comment with @john mention', taskId: 'task1' },
        'org1',
        'user1'
      );

      expect(result).toEqual(mockComment);
      expect(mockPrisma.task.findFirst).toHaveBeenCalledWith({
        where: {
          id: 'task1',
          list: {
            board: {
              project: {
                orgId: 'org1'
              }
            }
          }
        }
      });
      expect(mockPrisma.comment.create).toHaveBeenCalledWith({
        data: {
          content: 'Test comment with @john mention',
          taskId: 'task1',
          authorId: 'user1'
        },
        include: {
          author: {
            select: {
              id: true,
              name: true,
              email: true
            }
          },
          task: {
            select: {
              id: true,
              title: true
            }
          }
        }
      });
      expect(mockPrisma.auditLog.create).toHaveBeenCalled();
    });

    it('should throw error if task not found', async () => {
      mockPrisma.task.findFirst.mockResolvedValue(null);

      await expect(
        commentService.createComment(
          { content: 'Test comment', taskId: 'nonexistent' },
          'org1',
          'user1'
        )
      ).rejects.toThrow('Task not found or access denied');
    });

    it('should extract mentions from comment content', async () => {
      const mockTask = { id: 'task1', title: 'Test Task' };
      const mockComment = {
        id: 'comment1',
        content: 'Hey @john and @jane, check this out!',
        taskId: 'task1',
        authorId: 'user1',
        createdAt: new Date(),
        updatedAt: new Date(),
        author: { id: 'user1', name: 'Test User', email: 'test@example.com' },
        task: { id: 'task1', title: 'Test Task' }
      };

      mockPrisma.task.findFirst.mockResolvedValue(mockTask);
      mockPrisma.comment.create.mockResolvedValue(mockComment);
      mockPrisma.auditLog.create.mockResolvedValue({});

      const consoleSpy = vi.spyOn(console, 'log').mockImplementation(() => {});

      await commentService.createComment(
        { content: 'Hey @john and @jane, check this out!', taskId: 'task1' },
        'org1',
        'user1'
      );

      expect(consoleSpy).toHaveBeenCalledWith(
        expect.stringContaining('Mentions detected'),
        ['john', 'jane']
      );

      consoleSpy.mockRestore();
    });
  });

  describe('getComments', () => {
    it('should get comments with pagination', async () => {
      const mockComments = [
        {
          id: 'comment1',
          content: 'First comment',
          taskId: 'task1',
          authorId: 'user1',
          createdAt: new Date(),
          updatedAt: new Date(),
          author: { id: 'user1', name: 'User 1', email: 'user1@example.com' },
          task: { id: 'task1', title: 'Task 1' }
        }
      ];

      mockPrisma.comment.findMany.mockResolvedValue(mockComments);
      mockPrisma.comment.count.mockResolvedValue(1);

      const result = await commentService.getComments(
        { page: 1, limit: 50 },
        'org1'
      );

      expect(result).toEqual({
        comments: mockComments,
        pagination: {
          page: 1,
          limit: 50,
          total: 1,
          pages: 1
        }
      });
    });

    it('should filter comments by task ID', async () => {
      const mockTask = { id: 'task1', title: 'Test Task' };
      const mockComments = [
        {
          id: 'comment1',
          content: 'Task comment',
          taskId: 'task1',
          authorId: 'user1',
          createdAt: new Date(),
          updatedAt: new Date(),
          author: { id: 'user1', name: 'User 1', email: 'user1@example.com' },
          task: { id: 'task1', title: 'Task 1' }
        }
      ];

      mockPrisma.task.findFirst.mockResolvedValue(mockTask);
      mockPrisma.comment.findMany.mockResolvedValue(mockComments);
      mockPrisma.comment.count.mockResolvedValue(1);

      const result = await commentService.getComments(
        { page: 1, limit: 50, taskId: 'task1' },
        'org1'
      );

      expect(mockPrisma.task.findFirst).toHaveBeenCalledWith({
        where: {
          id: 'task1',
          list: {
            board: {
              project: {
                orgId: 'org1'
              }
            }
          }
        }
      });
      expect(result.comments).toEqual(mockComments);
    });
  });

  describe('getComment', () => {
    it('should get comment by ID', async () => {
      const mockComment = {
        id: 'comment1',
        content: 'Test comment',
        taskId: 'task1',
        authorId: 'user1',
        createdAt: new Date(),
        updatedAt: new Date(),
        author: { id: 'user1', name: 'User 1', email: 'user1@example.com' },
        task: { id: 'task1', title: 'Task 1' }
      };

      mockPrisma.comment.findFirst.mockResolvedValue(mockComment);

      const result = await commentService.getComment('comment1', 'org1');

      expect(result).toEqual(mockComment);
      expect(mockPrisma.comment.findFirst).toHaveBeenCalledWith({
        where: {
          id: 'comment1',
          task: {
            list: {
              board: {
                project: {
                  orgId: 'org1'
                }
              }
            }
          }
        },
        include: {
          author: {
            select: {
              id: true,
              name: true,
              email: true
            }
          },
          task: {
            select: {
              id: true,
              title: true
            }
          }
        }
      });
    });

    it('should throw error if comment not found', async () => {
      mockPrisma.comment.findFirst.mockResolvedValue(null);

      await expect(
        commentService.getComment('nonexistent', 'org1')
      ).rejects.toThrow('Comment not found');
    });
  });

  describe('updateComment', () => {
    it('should update comment by author', async () => {
      const existingComment = {
        id: 'comment1',
        content: 'Original content',
        taskId: 'task1',
        authorId: 'user1',
        createdAt: new Date(),
        updatedAt: new Date()
      };

      const updatedComment = {
        ...existingComment,
        content: 'Updated content with @mention',
        author: { id: 'user1', name: 'User 1', email: 'user1@example.com' },
        task: { id: 'task1', title: 'Task 1' }
      };

      mockPrisma.comment.findFirst.mockResolvedValue(existingComment);
      mockPrisma.comment.update.mockResolvedValue(updatedComment);
      mockPrisma.auditLog.create.mockResolvedValue({});

      const result = await commentService.updateComment(
        'comment1',
        { content: 'Updated content with @mention' },
        'org1',
        'user1'
      );

      expect(result).toEqual(updatedComment);
      expect(mockPrisma.comment.update).toHaveBeenCalledWith({
        where: { id: 'comment1' },
        data: {
          content: 'Updated content with @mention',
          updatedAt: expect.any(Date)
        },
        include: {
          author: {
            select: {
              id: true,
              name: true,
              email: true
            }
          },
          task: {
            select: {
              id: true,
              title: true
            }
          }
        }
      });
    });

    it('should throw error if user is not the author', async () => {
      mockPrisma.comment.findFirst.mockResolvedValue(null);

      await expect(
        commentService.updateComment(
          'comment1',
          { content: 'Updated content' },
          'org1',
          'user2'
        )
      ).rejects.toThrow('Comment not found or you do not have permission to edit it');
    });
  });

  describe('deleteComment', () => {
    it('should delete comment by author', async () => {
      const existingComment = {
        id: 'comment1',
        content: 'Test comment',
        taskId: 'task1',
        authorId: 'user1',
        createdAt: new Date(),
        updatedAt: new Date()
      };

      const mockUser = { id: 'user1', role: 'MEMBER', orgId: 'org1' };

      mockPrisma.user.findFirst.mockResolvedValue(mockUser);
      mockPrisma.comment.findFirst.mockResolvedValue(existingComment);
      mockPrisma.comment.delete.mockResolvedValue(existingComment);
      mockPrisma.auditLog.create.mockResolvedValue({});

      const result = await commentService.deleteComment('comment1', 'org1', 'user1');

      expect(result).toEqual({ success: true, message: 'Comment deleted successfully' });
      expect(mockPrisma.comment.delete).toHaveBeenCalledWith({
        where: { id: 'comment1' }
      });
    });

    it('should allow admin to delete any comment', async () => {
      const existingComment = {
        id: 'comment1',
        content: 'Test comment',
        taskId: 'task1',
        authorId: 'user2',
        createdAt: new Date(),
        updatedAt: new Date()
      };

      const mockAdmin = { id: 'admin1', role: 'ADMIN', orgId: 'org1' };

      mockPrisma.user.findFirst.mockResolvedValue(mockAdmin);
      mockPrisma.comment.findFirst.mockResolvedValue(existingComment);
      mockPrisma.comment.delete.mockResolvedValue(existingComment);
      mockPrisma.auditLog.create.mockResolvedValue({});

      const result = await commentService.deleteComment('comment1', 'org1', 'admin1');

      expect(result).toEqual({ success: true, message: 'Comment deleted successfully' });
    });

    it('should throw error if non-admin tries to delete others comment', async () => {
      const existingComment = {
        id: 'comment1',
        content: 'Test comment',
        taskId: 'task1',
        authorId: 'user2',
        createdAt: new Date(),
        updatedAt: new Date()
      };

      const mockUser = { id: 'user1', role: 'MEMBER', orgId: 'org1' };

      mockPrisma.user.findFirst.mockResolvedValue(mockUser);
      mockPrisma.comment.findFirst.mockResolvedValue(existingComment);

      await expect(
        commentService.deleteComment('comment1', 'org1', 'user1')
      ).rejects.toThrow('You do not have permission to delete this comment');
    });
  });

  describe('getTaskComments', () => {
    it('should get all comments for a task', async () => {
      const mockTask = { id: 'task1', title: 'Test Task' };
      const mockComments = [
        {
          id: 'comment1',
          content: 'First comment',
          taskId: 'task1',
          authorId: 'user1',
          createdAt: new Date('2023-01-01'),
          updatedAt: new Date('2023-01-01'),
          author: { id: 'user1', name: 'User 1', email: 'user1@example.com' }
        },
        {
          id: 'comment2',
          content: 'Second comment',
          taskId: 'task1',
          authorId: 'user2',
          createdAt: new Date('2023-01-02'),
          updatedAt: new Date('2023-01-02'),
          author: { id: 'user2', name: 'User 2', email: 'user2@example.com' }
        }
      ];

      mockPrisma.task.findFirst.mockResolvedValue(mockTask);
      mockPrisma.comment.findMany.mockResolvedValue(mockComments);

      const result = await commentService.getTaskComments('task1', 'org1');

      expect(result).toEqual(mockComments);
      expect(mockPrisma.comment.findMany).toHaveBeenCalledWith({
        where: { taskId: 'task1' },
        include: {
          author: {
            select: {
              id: true,
              name: true,
              email: true
            }
          }
        },
        orderBy: {
          createdAt: 'asc'
        }
      });
    });

    it('should throw error if task not found', async () => {
      mockPrisma.task.findFirst.mockResolvedValue(null);

      await expect(
        commentService.getTaskComments('nonexistent', 'org1')
      ).rejects.toThrow('Task not found or access denied');
    });
  });
});
