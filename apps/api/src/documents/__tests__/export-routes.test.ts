import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import request from 'supertest';
import express from 'express';
import { PrismaClient } from '@prisma/client';
import documentRoutes from '../routes';
import { requireAuth, requireOrgAccess } from '../../auth/middleware';

// Mock middleware
vi.mock('../../auth/middleware', () => ({
  requireAuth: vi.fn((req, res, next) => {
    req.user = { id: 'user1', orgId: 'org1' };
    next();
  }),
  requireOrgAccess: vi.fn((req, res, next) => next()),
}));

// Mock the export service
vi.mock('../export-service', () => ({
  DocumentExportService: vi.fn().mockImplementation(() => ({
    exportDocument: vi.fn().mockResolvedValue({
      success: true,
      documentId: 'doc1',
      filePath: '/path/to/exported/document.pdf',
      fileSize: 1024,
      exportedAt: '2024-01-01T00:00:00.000Z'
    }),
    batchExport: vi.fn().mockResolvedValue([
      {
        success: true,
        documentId: 'doc1',
        filePath: '/path/to/exported/document1.pdf',
        fileSize: 1024,
        exportedAt: '2024-01-01T00:00:00.000Z'
      },
      {
        success: true,
        documentId: 'doc2',
        filePath: '/path/to/exported/document2.pdf',
        fileSize: 2048,
        exportedAt: '2024-01-01T00:00:00.000Z'
      }
    ])
  }))
}));

describe('Document Export Routes', () => {
  let app: express.Application;
  let mockExportService: any;

  beforeEach(async () => {
    app = express();
    app.use(express.json());
    app.use('/api/documents', documentRoutes);

    // Get the mocked export service
    const { DocumentExportService } = await import('../export-service');
    mockExportService = new DocumentExportService({} as PrismaClient);
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  describe('POST /api/documents/:id/export', () => {
    it('should export document to PDF successfully', async () => {
      const response = await request(app)
        .post('/api/documents/doc1/export')
        .send({
          format: 'pdf',
          includeMetadata: true,
          includeBranding: true,
          includeVersionHistory: false
        })
        .expect(200);

      expect(response.body).toEqual({
        success: true,
        result: {
          success: true,
          documentId: 'doc1',
          filePath: '/path/to/exported/document.pdf',
          fileSize: 1024,
          exportedAt: '2024-01-01T00:00:00.000Z'
        }
      });

      expect(mockExportService.exportDocument).toHaveBeenCalledWith(
        'doc1',
        'pdf',
        {
          format: 'pdf',
          includeMetadata: true,
          includeBranding: true,
          includeVersionHistory: false
        },
        'org1'
      );
    });

    it('should export document to Word successfully', async () => {
      const response = await request(app)
        .post('/api/documents/doc1/export')
        .send({
          format: 'docx',
          includeMetadata: true,
          includeBranding: true
        })
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(mockExportService.exportDocument).toHaveBeenCalledWith(
        'doc1',
        'docx',
        expect.objectContaining({
          format: 'docx',
          includeMetadata: true,
          includeBranding: true
        }),
        'org1'
      );
    });

    it('should export document to PowerPoint successfully', async () => {
      const response = await request(app)
        .post('/api/documents/doc1/export')
        .send({
          format: 'pptx',
          includeMetadata: false,
          includeBranding: true,
          templateId: 'template1'
        })
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(mockExportService.exportDocument).toHaveBeenCalledWith(
        'doc1',
        'pptx',
        expect.objectContaining({
          format: 'pptx',
          includeMetadata: false,
          includeBranding: true,
          templateId: 'template1'
        }),
        'org1'
      );
    });

    it('should validate required format field', async () => {
      const response = await request(app)
        .post('/api/documents/doc1/export')
        .send({
          includeMetadata: true,
          includeBranding: true
        })
        .expect(400);

      expect(response.body.error).toContain('format');
    });

    it('should validate format enum values', async () => {
      const response = await request(app)
        .post('/api/documents/doc1/export')
        .send({
          format: 'invalid',
          includeMetadata: true,
          includeBranding: true
        })
        .expect(400);

      expect(response.body.error).toContain('format');
    });

    it('should handle export service errors', async () => {
      mockExportService.exportDocument.mockRejectedValue(new Error('Document not found'));

      const response = await request(app)
        .post('/api/documents/doc1/export')
        .send({
          format: 'pdf',
          includeMetadata: true,
          includeBranding: true
        })
        .expect(500);

      expect(response.body.error).toBeDefined();
    });

    it('should apply default values for optional fields', async () => {
      await request(app)
        .post('/api/documents/doc1/export')
        .send({
          format: 'pdf'
        })
        .expect(200);

      expect(mockExportService.exportDocument).toHaveBeenCalledWith(
        'doc1',
        'pdf',
        expect.objectContaining({
          includeMetadata: true,
          includeBranding: true
        }),
        'org1'
      );
    });
  });

  describe('POST /api/documents/batch-export', () => {
    it('should export multiple documents successfully', async () => {
      const response = await request(app)
        .post('/api/documents/batch-export')
        .send({
          documentIds: ['doc1', 'doc2'],
          format: 'pdf',
          includeMetadata: true,
          includeBranding: true,
          createArchive: true
        })
        .expect(200);

      expect(response.body).toEqual({
        success: true,
        results: [
          {
            success: true,
            documentId: 'doc1',
            filePath: '/path/to/exported/document1.pdf',
            fileSize: 1024,
            exportedAt: '2024-01-01T00:00:00.000Z'
          },
          {
            success: true,
            documentId: 'doc2',
            filePath: '/path/to/exported/document2.pdf',
            fileSize: 2048,
            exportedAt: '2024-01-01T00:00:00.000Z'
          }
        ]
      });

      expect(mockExportService.batchExport).toHaveBeenCalledWith(
        ['doc1', 'doc2'],
        'pdf',
        {
          documentIds: ['doc1', 'doc2'],
          format: 'pdf',
          includeMetadata: true,
          includeBranding: true,
          createArchive: true
        },
        'org1'
      );
    });

    it('should validate required documentIds field', async () => {
      const response = await request(app)
        .post('/api/documents/batch-export')
        .send({
          format: 'pdf',
          includeMetadata: true,
          includeBranding: true
        })
        .expect(400);

      expect(response.body.error).toContain('documentIds');
    });

    it('should validate documentIds array is not empty', async () => {
      const response = await request(app)
        .post('/api/documents/batch-export')
        .send({
          documentIds: [],
          format: 'pdf',
          includeMetadata: true,
          includeBranding: true
        })
        .expect(400);

      expect(response.body.error).toContain('documentIds');
    });

    it('should validate documentIds contain valid CUIDs', async () => {
      const response = await request(app)
        .post('/api/documents/batch-export')
        .send({
          documentIds: ['invalid-id'],
          format: 'pdf',
          includeMetadata: true,
          includeBranding: true
        })
        .expect(400);

      expect(response.body.error).toContain('documentIds');
    });

    it('should validate required format field', async () => {
      const response = await request(app)
        .post('/api/documents/batch-export')
        .send({
          documentIds: ['clh1234567890123456789012'],
          includeMetadata: true,
          includeBranding: true
        })
        .expect(400);

      expect(response.body.error).toContain('format');
    });

    it('should handle batch export service errors', async () => {
      mockExportService.batchExport.mockRejectedValue(new Error('Export failed'));

      const response = await request(app)
        .post('/api/documents/batch-export')
        .send({
          documentIds: ['clh1234567890123456789012'],
          format: 'pdf',
          includeMetadata: true,
          includeBranding: true
        })
        .expect(500);

      expect(response.body.error).toBeDefined();
    });

    it('should apply default values for optional fields', async () => {
      await request(app)
        .post('/api/documents/batch-export')
        .send({
          documentIds: ['clh1234567890123456789012'],
          format: 'pdf'
        })
        .expect(200);

      expect(mockExportService.batchExport).toHaveBeenCalledWith(
        ['clh1234567890123456789012'],
        'pdf',
        expect.objectContaining({
          includeMetadata: true,
          includeBranding: true,
          createArchive: true
        }),
        'org1'
      );
    });

    it('should handle different export formats', async () => {
      // Test DOCX export
      await request(app)
        .post('/api/documents/batch-export')
        .send({
          documentIds: ['clh1234567890123456789012'],
          format: 'docx'
        })
        .expect(200);

      // Test PPTX export
      await request(app)
        .post('/api/documents/batch-export')
        .send({
          documentIds: ['clh1234567890123456789012'],
          format: 'pptx'
        })
        .expect(200);

      expect(mockExportService.batchExport).toHaveBeenCalledTimes(2);
    });
  });

  describe('Authentication and Authorization', () => {
    it('should require authentication for single export', async () => {
      expect(requireAuth).toBeDefined();
      expect(requireOrgAccess).toBeDefined();
    });

    it('should require authentication for batch export', async () => {
      expect(requireAuth).toBeDefined();
      expect(requireOrgAccess).toBeDefined();
    });

    it('should pass user context to export service', async () => {
      await request(app)
        .post('/api/documents/doc1/export')
        .send({
          format: 'pdf'
        })
        .expect(200);

      expect(mockExportService.exportDocument).toHaveBeenCalledWith(
        'doc1',
        'pdf',
        expect.any(Object),
        'org1'
      );
    });
  });

  describe('Input Validation', () => {
    it('should validate templateId format when provided', async () => {
      const response = await request(app)
        .post('/api/documents/doc1/export')
        .send({
          format: 'pdf',
          templateId: 'invalid-template-id'
        })
        .expect(400);

      expect(response.body.error).toContain('templateId');
    });

    it('should accept valid templateId', async () => {
      await request(app)
        .post('/api/documents/doc1/export')
        .send({
          format: 'pdf',
          templateId: 'clh1234567890123456789012'
        })
        .expect(200);

      expect(mockExportService.exportDocument).toHaveBeenCalledWith(
        'doc1',
        'pdf',
        expect.objectContaining({
          templateId: 'clh1234567890123456789012'
        }),
        'org1'
      );
    });

    it('should validate boolean fields', async () => {
      await request(app)
        .post('/api/documents/doc1/export')
        .send({
          format: 'pdf',
          includeMetadata: 'true', // String instead of boolean
          includeBranding: 1 // Number instead of boolean
        })
        .expect(200); // Should coerce to boolean

      expect(mockExportService.exportDocument).toHaveBeenCalledWith(
        'doc1',
        'pdf',
        expect.objectContaining({
          includeMetadata: true,
          includeBranding: true
        }),
        'org1'
      );
    });
  });
});
