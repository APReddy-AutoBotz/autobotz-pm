// File upload and download routes
import { Router } from 'express';
import type { Request, Response, NextFunction } from 'express';
import { db } from '../lib/db.js';
import { requireAuth, requireOrgAccess } from '../auth/middleware.js';
import { upload, handleMulterError } from './multer.js';
import { FileService } from './service.js';
import { fileStorage } from './storage.js';
import {
  FileUploadRequestSchema,
  FileDownloadParamsSchema,
  AttachmentUpdateSchema
} from './validation.js';

const router = Router();
const prisma = db;
const fileService = new FileService(prisma);

// Initialize file storage on startup
fileStorage.initialize().catch(console.error);

// Upload file endpoint
router.post('/upload',
  requireAuth,
  requireOrgAccess,
  upload.single('file'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      if (!req.file) {
        return res.status(400).json({
          error: {
            code: 'NO_FILE',
            message: 'No file provided',
            timestamp: new Date().toISOString(),
            requestId: req.headers['x-request-id']
          }
        });
      }

      // Validate request body
      const validation = FileUploadRequestSchema.safeParse(req.body);
      if (!validation.success) {
        return res.status(400).json({
          error: {
            code: 'VALIDATION_ERROR',
            message: 'Invalid request data',
            details: validation.error.errors,
            timestamp: new Date().toISOString(),
            requestId: req.headers['x-request-id']
          }
        });
      }

      const { taskId, description } = validation.data;
      const userId = req.user!.userId;
      const orgId = req.user!.orgId;

      const result = await fileService.uploadFile(
        req.file,
        userId,
        orgId,
        taskId,
        description
      );

      res.status(201).json({
        data: result,
        message: 'File uploaded successfully'
      });
    } catch (error: any) {
      // Handle multer errors
      if (error.code?.startsWith('LIMIT_') || error.message?.includes('File type')) {
        const multerError = handleMulterError(error);
        return res.status(400).json({
          error: {
            ...multerError,
            timestamp: new Date().toISOString(),
            requestId: req.headers['x-request-id']
          }
        });
      }

      next(error);
    }
  }
);

// Download file endpoint
router.get('/download/:token',
  requireAuth,
  requireOrgAccess,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const validation = FileDownloadParamsSchema.safeParse(req.params);
      if (!validation.success) {
        return res.status(400).json({
          error: {
            code: 'VALIDATION_ERROR',
            message: 'Invalid download token',
            timestamp: new Date().toISOString(),
            requestId: req.headers['x-request-id']
          }
        });
      }

      const { token } = validation.data;
      const userId = req.user!.userId;
      const orgId = req.user!.orgId;

      const fileInfo = await fileService.getFileForDownload(token, userId, orgId);

      // Set appropriate headers
      res.setHeader('Content-Type', fileInfo.mimetype);
      res.setHeader('Content-Length', fileInfo.size);
      res.setHeader('Content-Disposition', `attachment; filename="${fileInfo.filename}"`);
      res.setHeader('Cache-Control', 'private, max-age=3600');

      res.send(fileInfo.data);
    } catch (error: any) {
      if (error.message === 'Invalid or expired download link') {
        return res.status(404).json({
          error: {
            code: 'INVALID_TOKEN',
            message: 'Invalid or expired download link',
            timestamp: new Date().toISOString(),
            requestId: req.headers['x-request-id']
          }
        });
      }

      if (error.message === 'File not found or access denied') {
        return res.status(404).json({
          error: {
            code: 'FILE_NOT_FOUND',
            message: 'File not found or access denied',
            timestamp: new Date().toISOString(),
            requestId: req.headers['x-request-id']
          }
        });
      }

      next(error);
    }
  }
);

// Get attachment by ID
router.get('/attachments/:id',
  requireAuth,
  requireOrgAccess,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const attachmentId = req.params.id;
      const userId = req.user!.userId;
      const orgId = req.user!.orgId;

      const attachment = await fileService.getAttachment(attachmentId, userId, orgId);

      if (!attachment) {
        return res.status(404).json({
          error: {
            code: 'ATTACHMENT_NOT_FOUND',
            message: 'Attachment not found',
            timestamp: new Date().toISOString(),
            requestId: req.headers['x-request-id']
          }
        });
      }

      res.json({ data: attachment });
    } catch (error) {
      next(error);
    }
  }
);

// Get task attachments
router.get('/tasks/:taskId/attachments',
  requireAuth,
  requireOrgAccess,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const taskId = req.params.taskId;
      const userId = req.user!.userId;
      const orgId = req.user!.orgId;

      const attachments = await fileService.getTaskAttachments(taskId, userId, orgId);

      res.json({
        data: attachments,
        count: attachments.length
      });
    } catch (error: any) {
      if (error.message === 'Task not found or access denied') {
        return res.status(404).json({
          error: {
            code: 'TASK_NOT_FOUND',
            message: 'Task not found or access denied',
            timestamp: new Date().toISOString(),
            requestId: req.headers['x-request-id']
          }
        });
      }

      next(error);
    }
  }
);

// Update attachment
router.patch('/attachments/:id',
  requireAuth,
  requireOrgAccess,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const validation = AttachmentUpdateSchema.safeParse(req.body);
      if (!validation.success) {
        return res.status(400).json({
          error: {
            code: 'VALIDATION_ERROR',
            message: 'Invalid request data',
            details: validation.error.errors,
            timestamp: new Date().toISOString(),
            requestId: req.headers['x-request-id']
          }
        });
      }

      const attachmentId = req.params.id;
      const userId = req.user!.userId;
      const orgId = req.user!.orgId;

      const attachment = await fileService.updateAttachment(
        attachmentId,
        userId,
        orgId,
        validation.data
      );

      res.json({
        data: attachment,
        message: 'Attachment updated successfully'
      });
    } catch (error: any) {
      if (error.message === 'Attachment not found or access denied') {
        return res.status(404).json({
          error: {
            code: 'ATTACHMENT_NOT_FOUND',
            message: 'Attachment not found or access denied',
            timestamp: new Date().toISOString(),
            requestId: req.headers['x-request-id']
          }
        });
      }

      next(error);
    }
  }
);

// Delete attachment
router.delete('/attachments/:id',
  requireAuth,
  requireOrgAccess,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const attachmentId = req.params.id;
      const userId = req.user!.userId;
      const orgId = req.user!.orgId;

      await fileService.deleteAttachment(attachmentId, userId, orgId);

      res.json({
        message: 'Attachment deleted successfully'
      });
    } catch (error: any) {
      if (error.message === 'Attachment not found or access denied') {
        return res.status(404).json({
          error: {
            code: 'ATTACHMENT_NOT_FOUND',
            message: 'Attachment not found or access denied',
            timestamp: new Date().toISOString(),
            requestId: req.headers['x-request-id']
          }
        });
      }

      next(error);
    }
  }
);

// Get storage statistics (admin only)
router.get('/storage/stats',
  requireAuth,
  requireOrgAccess,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const orgId = req.user!.orgId;
      const stats = await fileService.getStorageStats(orgId);

      res.json({ data: stats });
    } catch (error) {
      next(error);
    }
  }
);

// Cleanup orphaned files (admin only)
router.post('/storage/cleanup',
  requireAuth,
  requireOrgAccess,
  async (_req: Request, res: Response, next: NextFunction) => {
    try {
      // TODO: Add admin role check when roles are implemented
      const deletedCount = await fileService.cleanupOrphanedFiles();

      res.json({
        message: `Cleaned up ${deletedCount} orphaned files`,
        deletedCount
      });
    } catch (error) {
      next(error);
    }
  }
);

export default router;
