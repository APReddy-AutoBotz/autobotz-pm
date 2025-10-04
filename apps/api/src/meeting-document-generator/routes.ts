// Meeting Document Generator - Main Routes
import { Router } from 'express';
import { requireAuth, requireOrgAccess } from '../auth/middleware.js';
import fileUploadRoutes from './file-upload-routes.js';
import { ProcessingService } from './processing-service.js';
import { fileStorage } from './file-upload-storage.js';

const router = Router();

// Initialize file storage on startup
fileStorage.initialize().catch(console.error);

// Initialize processing service with configuration
const processingService = new ProcessingService({
  transcription: {
    provider: process.env.TRANSCRIPTION_PROVIDER as any || 'mock',
    apiKey: process.env.TRANSCRIPTION_API_KEY,
    region: process.env.TRANSCRIPTION_REGION,
    language: process.env.TRANSCRIPTION_LANGUAGE || 'en-US',
    enableSpeakerDiarization: process.env.ENABLE_SPEAKER_DIARIZATION === 'true',
    enableTimestamps: process.env.ENABLE_TIMESTAMPS !== 'false',
    maxSpeakers: parseInt(process.env.MAX_SPEAKERS || '10')
  }
});

// File upload routes
router.use('/files', fileUploadRoutes);

// Start processing uploaded files
router.post('/process/:uploadId',
  requireAuth,
  requireOrgAccess,
  async (req, res, next) => {
    try {
      const uploadId = req.params.uploadId;
      const userId = req.user!.userId;
      const orgId = req.user!.orgId;

      const jobId = await processingService.startProcessing(uploadId, userId, orgId);

      res.status(202).json({
        data: {
          jobId,
          message: 'Processing started'
        }
      });
    } catch (error) {
      next(error);
    }
  }
);

// Get processing status
router.get('/process/:jobId/status',
  requireAuth,
  requireOrgAccess,
  async (req, res, next) => {
    try {
      const jobId = req.params.jobId;
      const userId = req.user!.userId;
      const orgId = req.user!.orgId;

      const status = await processingService.getProcessingStatus(jobId, userId, orgId);

      if (!status) {
        return res.status(404).json({
          error: {
            code: 'JOB_NOT_FOUND',
            message: 'Processing job not found or access denied',
            timestamp: new Date().toISOString(),
            requestId: req.headers['x-request-id']
          }
        });
      }

      res.json({ data: status });
    } catch (error) {
      next(error);
    }
  }
);

// Cancel processing job
router.post('/processing/:jobId/cancel',
  requireAuth,
  requireOrgAccess,
  async (req, res, next) => {
    try {
      const jobId = req.params.jobId;
      const userId = req.user!.userId;
      const orgId = req.user!.orgId;

      const cancelled = await processingService.cancelProcessing(jobId, userId, orgId);

      if (!cancelled) {
        return res.status(404).json({
          error: {
            code: 'JOB_NOT_FOUND',
            message: 'Processing job not found or cannot be cancelled',
            timestamp: new Date().toISOString(),
            requestId: req.headers['x-request-id']
          }
        });
      }

      res.json({
        data: {
          jobId,
          message: 'Processing job cancelled successfully'
        }
      });
    } catch (error) {
      next(error);
    }
  }
);

// Get processing statistics
router.get('/statistics',
  requireAuth,
  requireOrgAccess,
  async (req, res, next) => {
    try {
      const orgId = req.user!.orgId;
      const stats = await processingService.getProcessingStatistics(orgId);

      res.json({ data: stats });
    } catch (error) {
      next(error);
    }
  }
);

// Health check endpoint
router.get('/health', (req, res) => {
  res.json({
    status: 'healthy',
    timestamp: new Date().toISOString(),
    services: {
      fileUpload: 'operational',
      documentParser: 'operational',
      transcription: 'operational'
    }
  });
});

export default router;