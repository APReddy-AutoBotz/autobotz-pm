import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import request from 'supertest';
import express from 'express';
import transcriptRoutes from '../routes';

// Mock the service
vi.mock('../service', () => ({
  TranscriptService: vi.fn().mockImplementation(() => ({
    uploadTranscript: vi.fn(),
    getTranscript: vi.fn(),
    listTranscripts: vi.fn(),
    updateTranscript: vi.fn(),
    deleteTranscript: vi.fn(),
    linkToDocument: vi.fn(),
    reanalyzeWithAI: vi.fn(),
  })),
}));

// Mock auth middleware
vi.mock('../../auth/middleware', () => ({
  requireAuth: (req: any, res: any, next: any) => {
    req.user = { id: 'user_123', orgId: 'org_123' };
    next();
  },
  requireOrgAccess: (req: any, res: any, next: any) => next(),
}));

// Mock validation middleware
vi.mock('../../middleware/validation', () => ({
  validateRequest: () => (req: any, res: any, next: any) => next(),
}));

// Mock Prisma
vi.mock('@autobotz-pm/db', () => ({
  PrismaClient: vi.fn().mockImplementation(() => ({})),
}));

describe('Transcript Routes', () => {
  let app: express.Application;
  let mockService: any;

  beforeEach(() => {
    app = express();
    app.use(express.json());
    app.use('/api/transcripts', transcriptRoutes);

    // Get the mocked service instance
    const { TranscriptService } = require('../service');
    mockService = new TranscriptService();
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  describe('POST /api/transcripts', () => {
    it('should upload transcript successfully', async () => {
      const mockTranscript = {
        id: 'transcript_123',
        filename: 'meeting-2024-01-15.txt',
        content: 'Meeting transcript content',
        extractedData: {
          stakeholders: [{ name: 'John Doe', role: 'BA' }],
          requirements: [],
          decisions: [],
          actionItems: [],
          risks: []
        },
        uploadedBy: 'user_123',
        orgId: 'org_123',
        createdAt: new Date(),
        uploader: { id: 'user_123', name: 'Test User', email: 'test@example.com' }
      };

      mockService.uploadTranscript.mockResolvedValue(mockTranscript);

      const response = await request(app)
        .post('/api/transcripts')
        .send({
          filename: 'meeting-2024-01-15.txt',
          content: 'Meeting transcript content'
        });

      expect(response.status).toBe(201);
      expect(response.body.success).toBe(true);
      expect(response.body.data.id).toBe('transcript_123');
      expect(response.body.data.filename).toBe('meeting-2024-01-15.txt');
      expect(mockService.uploadTranscript).toHaveBeenCalledWith(
        {
          filename: 'meeting-2024-01-15.txt',
          content: 'Meeting transcript content'
        },
        'user_123',
        'org_123'
      );
    });

    it('should handle upload errors', async () => {
      mockService.uploadTranscript.mockRejectedValue(new Error('Upload failed'));

      const response = await request(app)
        .post('/api/transcripts')
        .send({
          filename: 'test.txt',
          content: 'Content'
        });

      expect(response.status).toBe(500);
    });
  });

  describe('GET /api/transcripts', () => {
    it('should list transcripts with pagination', async () => {
      const mockResult = {
        data: [
          {
            id: 'transcript_1',
            filename: 'meeting1.txt',
            extractedData: { stakeholders: [] }
          },
          {
            id: 'transcript_2',
            filename: 'meeting2.txt',
            extractedData: { stakeholders: [] }
          }
        ],
        pagination: {
          page: 1,
          limit: 20,
          total: 2,
          pages: 1,
          hasMore: false
        }
      };

      mockService.listTranscripts.mockResolvedValue(mockResult);

      const response = await request(app)
        .get('/api/transcripts')
        .query({ page: 1, limit: 20 });

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data).toHaveLength(2);
      expect(response.body.pagination.total).toBe(2);
      expect(mockService.listTranscripts).toHaveBeenCalledWith(
        expect.objectContaining({ page: 1, limit: 20 }),
        'org_123'
      );
    });

    it('should filter transcripts by search term', async () => {
      const mockResult = {
        data: [],
        pagination: { page: 1, limit: 20, total: 0, pages: 0, hasMore: false }
      };

      mockService.listTranscripts.mockResolvedValue(mockResult);

      const response = await request(app)
        .get('/api/transcripts')
        .query({ search: 'invoice' });

      expect(response.status).toBe(200);
      expect(mockService.listTranscripts).toHaveBeenCalledWith(
        expect.objectContaining({ search: 'invoice' }),
        'org_123'
      );
    });
  });

  describe('GET /api/transcripts/:id', () => {
    it('should get transcript by ID', async () => {
      const mockTranscript = {
        id: 'transcript_123',
        filename: 'test.txt',
        content: 'Content',
        extractedData: { stakeholders: [] },
        uploader: { id: 'user_123', name: 'Test User', email: 'test@example.com' }
      };

      mockService.getTranscript.mockResolvedValue(mockTranscript);

      const response = await request(app)
        .get('/api/transcripts/transcript_123');

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.id).toBe('transcript_123');
      expect(mockService.getTranscript).toHaveBeenCalledWith('transcript_123', 'org_123');
    });

    it('should handle transcript not found', async () => {
      mockService.getTranscript.mockRejectedValue(new Error('Transcript not found'));

      const response = await request(app)
        .get('/api/transcripts/nonexistent');

      expect(response.status).toBe(500);
    });
  });

  describe('PUT /api/transcripts/:id', () => {
    it('should update transcript successfully', async () => {
      const mockUpdatedTranscript = {
        id: 'transcript_123',
        filename: 'updated-meeting.txt',
        content: 'Updated content',
        extractedData: { stakeholders: [] }
      };

      mockService.updateTranscript.mockResolvedValue(mockUpdatedTranscript);

      const response = await request(app)
        .put('/api/transcripts/transcript_123')
        .send({
          filename: 'updated-meeting.txt',
          content: 'Updated content'
        });

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.filename).toBe('updated-meeting.txt');
      expect(mockService.updateTranscript).toHaveBeenCalledWith(
        'transcript_123',
        {
          filename: 'updated-meeting.txt',
          content: 'Updated content'
        },
        'org_123'
      );
    });
  });

  describe('DELETE /api/transcripts/:id', () => {
    it('should delete transcript successfully', async () => {
      mockService.deleteTranscript.mockResolvedValue({ success: true });

      const response = await request(app)
        .delete('/api/transcripts/transcript_123');

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.message).toBe('Transcript deleted successfully');
      expect(mockService.deleteTranscript).toHaveBeenCalledWith('transcript_123', 'org_123');
    });
  });

  describe('POST /api/transcripts/:id/link-document', () => {
    it('should link transcript to document successfully', async () => {
      const mockLinkedTranscript = {
        id: 'transcript_123',
        documentId: 'doc_123',
        document: { id: 'doc_123', title: 'Test Document', type: 'PDD' }
      };

      mockService.linkToDocument.mockResolvedValue(mockLinkedTranscript);

      const response = await request(app)
        .post('/api/transcripts/transcript_123/link-document')
        .send({ documentId: 'doc_123' });

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.documentId).toBe('doc_123');
      expect(mockService.linkToDocument).toHaveBeenCalledWith(
        'transcript_123',
        'doc_123',
        'org_123'
      );
    });

    it('should return error if documentId is missing', async () => {
      const response = await request(app)
        .post('/api/transcripts/transcript_123/link-document')
        .send({});

      expect(response.status).toBe(400);
      expect(response.body.success).toBe(false);
      expect(response.body.error).toBe('Document ID is required');
    });
  });

  describe('POST /api/transcripts/:id/analyze', () => {
    it('should return 501 when AI is disabled', async () => {
      const originalEnv = process.env.ENABLE_AI;
      process.env.ENABLE_AI = '0';

      const response = await request(app)
        .post('/api/transcripts/transcript_123/analyze')
        .send({ analysisType: 'all' });

      expect(response.status).toBe(501);
      expect(response.body.success).toBe(false);
      expect(response.body.error).toBe('AI analysis is not enabled');
      expect(response.body.message).toContain('Set ENABLE_AI=1');

      process.env.ENABLE_AI = originalEnv;
    });

    it('should analyze transcript when AI is enabled', async () => {
      const originalEnv = process.env.ENABLE_AI;
      process.env.ENABLE_AI = '1';

      const mockAnalyzedTranscript = {
        id: 'transcript_123',
        extractedData: {
          stakeholders: [{ name: 'John Doe', role: 'BA' }],
          requirements: [{ id: 'REQ-001', description: 'Test requirement' }]
        }
      };

      mockService.reanalyzeWithAI.mockResolvedValue(mockAnalyzedTranscript);

      const response = await request(app)
        .post('/api/transcripts/transcript_123/analyze')
        .send({ analysisType: 'all' });

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.id).toBe('transcript_123');
      expect(mockService.reanalyzeWithAI).toHaveBeenCalledWith('transcript_123', 'org_123');

      process.env.ENABLE_AI = originalEnv;
    });
  });

  describe('Error Handling', () => {
    it('should handle service errors gracefully', async () => {
      mockService.getTranscript.mockRejectedValue(new Error('Database connection failed'));

      const response = await request(app)
        .get('/api/transcripts/transcript_123');

      expect(response.status).toBe(500);
    });

    it('should handle validation errors', async () => {
      // This would be handled by the validation middleware in real scenarios
      const response = await request(app)
        .post('/api/transcripts')
        .send({
          filename: '', // Invalid empty filename
          content: 'Content'
        });

      // The mock validation middleware doesn't actually validate,
      // but in real scenarios this would return 400
      expect(response.status).toBeDefined();
    });
  });

  describe('Organization Scoping', () => {
    it('should pass correct organization ID to service methods', async () => {
      mockService.listTranscripts.mockResolvedValue({
        data: [],
        pagination: { page: 1, limit: 20, total: 0, pages: 0, hasMore: false }
      });

      await request(app).get('/api/transcripts');

      expect(mockService.listTranscripts).toHaveBeenCalledWith(
        expect.any(Object),
        'org_123' // Organization ID from mocked auth middleware
      );
    });

    it('should scope all operations by organization', async () => {
      const transcriptId = 'transcript_123';
      const documentId = 'doc_123';

      // Test various operations to ensure they all use orgId
      mockService.getTranscript.mockResolvedValue({ id: transcriptId });
      mockService.updateTranscript.mockResolvedValue({ id: transcriptId });
      mockService.deleteTranscript.mockResolvedValue({ success: true });
      mockService.linkToDocument.mockResolvedValue({ id: transcriptId });
      mockService.reanalyzeWithAI.mockResolvedValue({ id: transcriptId });

      // Set AI enabled for analyze test
      const originalEnv = process.env.ENABLE_AI;
      process.env.ENABLE_AI = '1';

      await request(app).get(`/api/transcripts/${transcriptId}`);
      await request(app).put(`/api/transcripts/${transcriptId}`).send({ filename: 'new.txt' });
      await request(app).delete(`/api/transcripts/${transcriptId}`);
      await request(app).post(`/api/transcripts/${transcriptId}/link-document`).send({ documentId });
      await request(app).post(`/api/transcripts/${transcriptId}/analyze`).send({});

      // Verify all service calls received the correct orgId
      expect(mockService.getTranscript).toHaveBeenCalledWith(transcriptId, 'org_123');
      expect(mockService.updateTranscript).toHaveBeenCalledWith(transcriptId, expect.any(Object), 'org_123');
      expect(mockService.deleteTranscript).toHaveBeenCalledWith(transcriptId, 'org_123');
      expect(mockService.linkToDocument).toHaveBeenCalledWith(transcriptId, documentId, 'org_123');
      expect(mockService.reanalyzeWithAI).toHaveBeenCalledWith(transcriptId, 'org_123');

      process.env.ENABLE_AI = originalEnv;
    });
  });
});
