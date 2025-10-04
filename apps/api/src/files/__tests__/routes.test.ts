// File routes tests
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import request from 'supertest';
import express from 'express';
import { PrismaClient } from '@prisma/client';
import fileRoutes from '../routes.js';
import { requireAuth, requireOrgAccess } from '../../auth/middleware.js';

// Mock middleware
vi.mock('../../auth/middleware.js', () => ({
  requireAuth: vi.fn((req, res, next) => {
    req.user = {
      userId: 'user_123',
      email: 'test@example.com',
      orgId: 'org_123',
      role: 'MEMBER'
    };
    next();
  }),
  requireOrgAccess: vi.fn((req, res, next) => next()),
}));

// Mock file storage
vi.mock('../storage.js', () => ({
  fileStorage: {
    initialize: vi.fn().mockResolvedValue(undefined),
    storeFile: vi.fn(),
    generateSignedUrl: vi.fn(),
    verifySignedUrl: vi.fn(),
    getFile: vi.fn(),
    deleteFile: vi.fn(),
    cleanupOrphanedFiles: vi.fn(),
    getStorageStats: vi.fn(),
  }
}));

// Mock multer
vi.mock('../multer.js', () => ({
  upload: {
    single: vi.fn(() => (req: any, res: any, next: any) => {
      req.file = {
        fieldname: 'file',
        originalname: 'test.pdf',
        encoding: '7bit',
        mimetype: 'application/pdf',
        size: 1024,
        destination: '/tmp',
        filename: 'test.pdf',
        path: '/tmp/test.pdf',
        buffer: Buffer.from('test content'),
      };
      next();
    })
  },
  handleMulterError: vi.fn()
}));

describe('File Routes', () => {
  let app: express.Application;
  let prisma: PrismaClient;

  beforeEach(() => {
    app = express();
    app.use(express.json());
    app.use('/files', fileRoutes);
    
    prisma = new PrismaClient();
    vi.clearAllMocks();
  });

  afterEach(async () => {
    await prisma.$disconnect();
  });

  describe('POST /files/upload', () => {
    it('should upload file successfully', async () => {
      const mockTask = {
        id: 'task_123',
        list: {
          board: {
            project: {
              orgId: 'org_123'
            }
          }
        }
      };

      const mockAttachment = {
        id: 'att_123',
        filename: 'unique-test.pdf',
        originalName: 'test.pdf',
        filepath: '2024/01/unique-test.pdf',
        mimetype: 'application/pdf',
        size: 1024,
        uploadedBy: 'user_123',
        taskId: 'task_123',
        description: 'Test file',
        createdAt: new Date(),
      };

      // Mock database operations
      prisma.task.findFirst = vi.fn().mockResolvedValue(mockTask);
      prisma.attachment.create = vi.fn().mockResolvedValue(mockAttachment);

      const response = await request(app)
        .post('/files/upload')
        .field('taskId', 'task_123')
        .field('description', 'Test file')
        .attach('file', Buffer.from('test content'), 'test.pdf');

      expect(response.status).toBe(201);
      expect(response.body.message).toBe('File uploaded successfully');
      expect(response.body.data.id).toBe('att_123');
    });

    it('should return 400 when no file provided', async () => {
      const response = await request(app)
        .post('/files/upload')
        .field('taskId', 'task_123');

      expect(response.status).toBe(400);
      expect(response.body.error.code).toBe('NO_FILE');
    });

    it('should return 400 for invalid request data', async () => {
      const response = await request(app)
        .post('/files/upload')
        .field('taskId', 'invalid-id')
        .attach('file', Buffer.from('test content'), 'test.pdf');

      expect(response.status).toBe(400);
      expect(response.body.error.code).toBe('VALIDATION_ERROR');
    });
  });

  describe('GET /files/attachments/:id', () => {
    it('should get attachment by ID', async () => {
      const mockAttachment = {
        id: 'att_123',
        filename: 'test.pdf',
        originalName: 'test.pdf',
        filepath: '2024/01/test.pdf',
        mimetype: 'application/pdf',
        size: 1024,
        createdAt: new Date(),
        task: {
          list: {
            board: {
              project: {
                orgId: 'org_123'
              }
            }
          }
        }
      };

      prisma.attachment.findFirst = vi.fn().mockResolvedValue(mockAttachment);

      const response = await request(app)
        .get('/files/attachments/att_123');

      expect(response.status).toBe(200);
      expect(response.body.data.id).toBe('att_123');
    });

    it('should return 404 for non-existent attachment', async () => {
      prisma.attachment.findFirst = vi.fn().mockResolvedValue(null);

      const response = await request(app)
        .get('/files/attachments/nonexistent');

      expect(response.status).toBe(404);
      expect(response.body.error.code).toBe('ATTACHMENT_NOT_FOUND');
    });
  });

  describe('GET /files/tasks/:taskId/attachments', () => {
    it('should get task attachments', async () => {
      const mockTask = {
        id: 'task_123',
        list: {
          board: {
            project: {
              orgId: 'org_123'
            }
          }
        }
      };

      const mockAttachments = [
        {
          id: 'att_1',
          filename: 'file1.pdf',
          originalName: 'file1.pdf',
          filepath: '2024/01/file1.pdf',
          mimetype: 'application/pdf',
          size: 1024,
          createdAt: new Date(),
        }
      ];

      prisma.task.findFirst = vi.fn().mockResolvedValue(mockTask);
      prisma.attachment.findMany = vi.fn().mockResolvedValue(mockAttachments);

      const response = await request(app)
        .get('/files/tasks/task_123/attachments');

      expect(response.status).toBe(200);
      expect(response.body.data).toHaveLength(1);
      expect(response.body.count).toBe(1);
    });

    it('should return 404 for non-existent task', async () => {
      prisma.task.findFirst = vi.fn().mockResolvedValue(null);

      const response = await request(app)
        .get('/files/tasks/nonexistent/attachments');

      expect(response.status).toBe(404);
      expect(response.body.error.code).toBe('TASK_NOT_FOUND');
    });
  });

  describe('PATCH /files/attachments/:id', () => {
    it('should update attachment description', async () => {
      const mockAttachment = {
        id: 'att_123',
        filename: 'test.pdf',
        originalName: 'test.pdf',
        filepath: '2024/01/test.pdf',
        mimetype: 'application/pdf',
        size: 1024,
        createdAt: new Date(),
        task: {
          list: {
            board: {
              project: {
                orgId: 'org_123'
              }
            }
          }
        }
      };

      const updatedAttachment = {
        ...mockAttachment,
        description: 'Updated description'
      };

      prisma.attachment.findFirst = vi.fn().mockResolvedValue(mockAttachment);
      prisma.attachment.update = vi.fn().mockResolvedValue(updatedAttachment);

      const response = await request(app)
        .patch('/files/attachments/att_123')
        .send({ description: 'Updated description' });

      expect(response.status).toBe(200);
      expect(response.body.message).toBe('Attachment updated successfully');
    });

    it('should return 400 for invalid request data', async () => {
      const response = await request(app)
        .patch('/files/attachments/att_123')
        .send({ description: 'x'.repeat(501) }); // Too long

      expect(response.status).toBe(400);
      expect(response.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('should return 404 for non-existent attachment', async () => {
      prisma.attachment.findFirst = vi.fn().mockResolvedValue(null);

      const response = await request(app)
        .patch('/files/attachments/nonexistent')
        .send({ description: 'Updated description' });

      expect(response.status).toBe(404);
      expect(response.body.error.code).toBe('ATTACHMENT_NOT_FOUND');
    });
  });

  describe('DELETE /files/attachments/:id', () => {
    it('should delete attachment successfully', async () => {
      const mockAttachment = {
        id: 'att_123',
        filepath: '2024/01/test.pdf',
        task: {
          list: {
            board: {
              project: {
                orgId: 'org_123'
              }
            }
          }
        }
      };

      prisma.attachment.findFirst = vi.fn().mockResolvedValue(mockAttachment);
      prisma.attachment.delete = vi.fn().mockResolvedValue(mockAttachment);

      const response = await request(app)
        .delete('/files/attachments/att_123');

      expect(response.status).toBe(200);
      expect(response.body.message).toBe('Attachment deleted successfully');
    });

    it('should return 404 for non-existent attachment', async () => {
      prisma.attachment.findFirst = vi.fn().mockResolvedValue(null);

      const response = await request(app)
        .delete('/files/attachments/nonexistent');

      expect(response.status).toBe(404);
      expect(response.body.error.code).toBe('ATTACHMENT_NOT_FOUND');
    });
  });

  describe('GET /files/download/:token', () => {
    it('should download file with valid token', async () => {
      const filepath = '2024/01/test.pdf';
      const mockAttachment = {
        originalName: 'test.pdf',
        mimetype: 'application/pdf',
        size: 1024,
        task: {
          list: {
            board: {
              project: {
                orgId: 'org_123'
              }
            }
          }
        }
      };

      const fileData = Buffer.from('test content');

      // Mock file storage methods
      const { fileStorage } = await import('../storage.js');
      vi.mocked(fileStorage.verifySignedUrl).mockReturnValue(filepath);
      vi.mocked(fileStorage.getFile).mockResolvedValue(fileData);
      
      prisma.attachment.findFirst = vi.fn().mockResolvedValue(mockAttachment);

      const response = await request(app)
        .get('/files/download/valid_token');

      expect(response.status).toBe(200);
      expect(response.headers['content-type']).toBe('application/pdf');
      expect(response.headers['content-disposition']).toBe('attachment; filename="test.pdf"');
    });

    it('should return 404 for invalid token', async () => {
      const { fileStorage } = await import('../storage.js');
      vi.mocked(fileStorage.verifySignedUrl).mockReturnValue(null);

      const response = await request(app)
        .get('/files/download/invalid_token');

      expect(response.status).toBe(404);
      expect(response.body.error.code).toBe('INVALID_TOKEN');
    });
  });

  describe('GET /files/storage/stats', () => {
    it('should get storage statistics', async () => {
      const mockStorageStats = {
        totalFiles: 100,
        totalSize: 1024 * 1024 * 100,
      };

      const mockOrgAttachments = [
        { size: 1024 },
        { size: 2048 }
      ];

      const { fileStorage } = await import('../storage.js');
      vi.mocked(fileStorage.getStorageStats).mockResolvedValue(mockStorageStats);
      prisma.attachment.findMany = vi.fn().mockResolvedValue(mockOrgAttachments);

      const response = await request(app)
        .get('/files/storage/stats');

      expect(response.status).toBe(200);
      expect(response.body.data.totalFiles).toBe(100);
      expect(response.body.data.orgFiles).toBe(2);
      expect(response.body.data.orgSize).toBe(3072);
    });
  });

  describe('POST /files/storage/cleanup', () => {
    it('should cleanup orphaned files', async () => {
      const mockAttachments = [
        { filepath: '2024/01/file1.pdf' }
      ];

      prisma.attachment.findMany = vi.fn().mockResolvedValue(mockAttachments);
      
      const { fileStorage } = await import('../storage.js');
      vi.mocked(fileStorage.cleanupOrphanedFiles).mockResolvedValue(5);

      const response = await request(app)
        .post('/files/storage/cleanup');

      expect(response.status).toBe(200);
      expect(response.body.message).toBe('Cleaned up 5 orphaned files');
      expect(response.body.deletedCount).toBe(5);
    });
  });
});
