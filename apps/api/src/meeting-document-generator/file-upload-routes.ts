// Meeting Document Generator - File Upload Routes
import { Router } from 'express';
import type { Request, Response, NextFunction } from 'express';
import { requireAuth, requireOrgAccess } from '../auth/middleware.js';
import { FileUploadService } from './file-upload-service.js';
import { upload, handleMulterError } from './file-upload-multer.js';
import { 
  MultiFileUploadRequestSchema,
  FileUploadProgressParamsSchema 
} from './file-upload-validation.js';

const router = Router();
const fileUploadService = new FileUploadService();

// Multi-file upload endpoint with drag-drop support
router.post('/upload',
  requireAuth,
  requireOrgAccess,
  upload.array('files', 10), // Support up to 10 files
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      if (!req.files || !Array.isArray(req.files) || req.files.length === 0) {
        return res.status(400).json({
          error: {
            code: 'NO_FILES',
            message: 'No files provided',
            timestamp: new Date().toISOString(),
            requestId: req.headers['x-request-id']
          }
        });
      }

      // Validate request body
      const validation = MultiFileUploadRequestSchema.safeParse(req.body);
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

      const { projectId, description } = validation.data;
      const userId = req.user!.userId;
      const orgId = req.user!.orgId;

      const result = await fileUploadService.uploadFiles(
        req.files as Express.Multer.File[],
        userId,
        orgId,
        projectId,
        description
      );

      res.status(201).json({
        data: result,
        message: 'Files uploaded successfully'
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

// Get upload progress
router.get('/upload/:uploadId/progress',
  requireAuth,
  requireOrgAccess,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const validation = FileUploadProgressParamsSchema.safeParse(req.params);
      if (!validation.success) {
        return res.status(400).json({
          error: {
            code: 'VALIDATION_ERROR',
            message: 'Invalid upload ID',
            timestamp: new Date().toISOString(),
            requestId: req.headers['x-request-id']
          }
        });
      }

      const { uploadId } = validation.data;
      const userId = req.user!.userId;
      const orgId = req.user!.orgId;

      const progress = await fileUploadService.getUploadProgress(uploadId, userId, orgId);

      if (!progress) {
        return res.status(404).json({
          error: {
            code: 'UPLOAD_NOT_FOUND',
            message: 'Upload not found or access denied',
            timestamp: new Date().toISOString(),
            requestId: req.headers['x-request-id']
          }
        });
      }

      res.json({ data: progress });
    } catch (error) {
      next(error);
    }
  }
);

// Get uploaded files for a project
router.get('/projects/:projectId/files',
  requireAuth,
  requireOrgAccess,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const projectId = req.params.projectId;
      const userId = req.user!.userId;
      const orgId = req.user!.orgId;

      const files = await fileUploadService.getProjectFiles(projectId, userId, orgId);

      res.json({
        data: files,
        count: files.length
      });
    } catch (error: any) {
      if (error.message === 'Project not found or access denied') {
        return res.status(404).json({
          error: {
            code: 'PROJECT_NOT_FOUND',
            message: 'Project not found or access denied',
            timestamp: new Date().toISOString(),
            requestId: req.headers['x-request-id']
          }
        });
      }

      next(error);
    }
  }
);

// Get file metadata
router.get('/files/:fileId',
  requireAuth,
  requireOrgAccess,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const fileId = req.params.fileId;
      const userId = req.user!.userId;
      const orgId = req.user!.orgId;

      const file = await fileUploadService.getFileMetadata(fileId, userId, orgId);

      if (!file) {
        return res.status(404).json({
          error: {
            code: 'FILE_NOT_FOUND',
            message: 'File not found or access denied',
            timestamp: new Date().toISOString(),
            requestId: req.headers['x-request-id']
          }
        });
      }

      res.json({ data: file });
    } catch (error) {
      next(error);
    }
  }
);

// Delete uploaded file
router.delete('/files/:fileId',
  requireAuth,
  requireOrgAccess,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const fileId = req.params.fileId;
      const userId = req.user!.userId;
      const orgId = req.user!.orgId;

      await fileUploadService.deleteFile(fileId, userId, orgId);

      res.json({
        message: 'File deleted successfully'
      });
    } catch (error: any) {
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

// Get file content for processing
router.get('/files/:fileId/content',
  requireAuth,
  requireOrgAccess,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const fileId = req.params.fileId;
      const userId = req.user!.userId;
      const orgId = req.user!.orgId;

      const content = await fileUploadService.getFileContent(fileId, userId, orgId);

      if (!content) {
        return res.status(404).json({
          error: {
            code: 'FILE_NOT_FOUND',
            message: 'File not found or access denied',
            timestamp: new Date().toISOString(),
            requestId: req.headers['x-request-id']
          }
        });
      }

      res.json({ data: content });
    } catch (error) {
      next(error);
    }
  }
);

export default router;