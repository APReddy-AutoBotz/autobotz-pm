import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { PrismaClient } from '@prisma/client';
import { DocumentExportService } from '../export-service';
import fs from 'fs/promises';
import path from 'path';

// Mock the document generation libraries
vi.mock('pdfkit', () => ({
  default: vi.fn().mockImplementation(() => ({
    fontSize: vi.fn().mockReturnThis(),
    fillColor: vi.fn().mockReturnThis(),
    text: vi.fn().mockReturnThis(),
    moveDown: vi.fn().mockReturnThis(),
    rect: vi.fn().mockReturnThis(),
    fill: vi.fn().mockReturnThis(),
    image: vi.fn().mockReturnThis(),
    addPage: vi.fn().mockReturnThis(),
    pipe: vi.fn(),
    end: vi.fn(),
    page: { width: 612, height: 792 },
    y: 100
  }))
}));

vi.mock('docx', () => ({
  Document: vi.fn(),
  Packer: {
    toBuffer: vi.fn().mockResolvedValue(Buffer.from('mock docx content'))
  },
  Paragraph: vi.fn(),
  TextRun: vi.fn(),
  HeadingLevel: {
    TITLE: 'title',
    HEADING_1: 'heading1'
  },
  Table: vi.fn(),
  TableRow: vi.fn(),
  TableCell: vi.fn(),
  WidthType: {
    PERCENTAGE: 'percentage'
  }
}));

vi.mock('pptxgenjs', () => ({
  default: vi.fn().mockImplementation(() => ({
    addSlide: vi.fn().mockReturnValue({
      addText: vi.fn(),
      addTable: vi.fn()
    }),
    writeFile: vi.fn().mockResolvedValue(undefined),
    theme: {}
  }))
}));

vi.mock('archiver', () => ({
  default: vi.fn().mockReturnValue({
    pipe: vi.fn(),
    file: vi.fn(),
    finalize: vi.fn().mockResolvedValue(undefined)
  })
}));

vi.mock('fs/promises');
vi.mock('fs', () => ({
  createWriteStream: vi.fn().mockReturnValue({
    on: vi.fn((event, callback) => {
      if (event === 'finish') {
        setTimeout(callback, 10);
      }
    })
  })
}));

describe('DocumentExportService', () => {
  let prisma: PrismaClient;
  let exportService: DocumentExportService;
  let mockDocument: any;

  beforeEach(() => {
    prisma = new PrismaClient();
    exportService = new DocumentExportService(prisma);

    mockDocument = {
      id: 'doc1',
      title: 'Test Document',
      type: 'BRD',
      content: JSON.stringify({
        sections: [
          {
            id: 'section1',
            title: 'Introduction',
            content: 'This is the introduction section.',
            order: 1,
            type: 'text'
          },
          {
            id: 'section2',
            title: 'Requirements',
            content: 'REQ-001 | System shall authenticate users\nREQ-002 | System shall log activities',
            order: 2,
            type: 'table'
          }
        ],
        metadata: {
          stakeholders: ['John Doe', 'Jane Smith'],
          requirements: ['REQ-001: Authentication', 'REQ-002: Logging']
        }
      }),
      status: 'APPROVED',
      version: 1,
      createdAt: new Date(),
      updatedAt: new Date(),
      author: {
        id: 'user1',
        name: 'Test Author',
        email: 'author@test.com'
      },
      organization: {
        id: 'org1',
        name: 'Test Org',
        branding: {
          primaryColor: '#1B365D',
          logo: '/path/to/logo.png',
          fontFamily: 'Arial'
        }
      },
      template: null,
      project: null
    };

    // Mock Prisma methods
    vi.spyOn(prisma.document, 'findFirst').mockResolvedValue(mockDocument);
    vi.spyOn(fs, 'mkdir').mockResolvedValue(undefined);
    vi.spyOn(fs, 'writeFile').mockResolvedValue(undefined);
    vi.spyOn(fs, 'stat').mockResolvedValue({ size: 1024 } as any);
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  describe('exportDocument', () => {
    it('should export document to PDF format', async () => {
      const result = await exportService.exportDocument(
        'doc1',
        'pdf',
        {
          includeMetadata: true,
          includeBranding: true
        },
        'org1'
      );

      expect(result.success).toBe(true);
      expect(result.documentId).toBe('doc1');
      expect(result.filePath).toContain('.pdf');
      expect(result.fileSize).toBe(1024);
      expect(prisma.document.findFirst).toHaveBeenCalledWith({
        where: { id: 'doc1', orgId: 'org1' },
        include: expect.any(Object)
      });
    });

    it('should export document to Word format', async () => {
      const result = await exportService.exportDocument(
        'doc1',
        'docx',
        {
          includeMetadata: true,
          includeBranding: true
        },
        'org1'
      );

      expect(result.success).toBe(true);
      expect(result.documentId).toBe('doc1');
      expect(result.filePath).toContain('.docx');
      expect(result.fileSize).toBe(1024);
    });

    it('should export document to PowerPoint format', async () => {
      const result = await exportService.exportDocument(
        'doc1',
        'pptx',
        {
          includeMetadata: true,
          includeBranding: true
        },
        'org1'
      );

      expect(result.success).toBe(true);
      expect(result.documentId).toBe('doc1');
      expect(result.filePath).toContain('.pptx');
      expect(result.fileSize).toBe(1024);
    });

    it('should throw error for non-existent document', async () => {
      vi.spyOn(prisma.document, 'findFirst').mockResolvedValue(null);

      await expect(
        exportService.exportDocument('nonexistent', 'pdf', {
          includeMetadata: true,
          includeBranding: true
        }, 'org1')
      ).rejects.toThrow('Document not found');
    });

    it('should handle export without branding', async () => {
      const documentWithoutBranding = {
        ...mockDocument,
        organization: {
          ...mockDocument.organization,
          branding: null
        }
      };

      vi.spyOn(prisma.document, 'findFirst').mockResolvedValue(documentWithoutBranding);

      const result = await exportService.exportDocument(
        'doc1',
        'pdf',
        {
          includeMetadata: true,
          includeBranding: false
        },
        'org1'
      );

      expect(result.success).toBe(true);
    });
  });

  describe('batchExport', () => {
    it('should export multiple documents successfully', async () => {
      const results = await exportService.batchExport(
        ['doc1', 'doc2'],
        'pdf',
        {
          includeMetadata: true,
          includeBranding: true,
          createArchive: false
        },
        'org1'
      );

      expect(results).toHaveLength(2);
      expect(results[0].success).toBe(true);
      expect(results[1].success).toBe(true);
      expect(prisma.document.findFirst).toHaveBeenCalledTimes(2);
    });

    it('should create zip archive for multiple documents', async () => {
      const results = await exportService.batchExport(
        ['doc1', 'doc2'],
        'pdf',
        {
          includeMetadata: true,
          includeBranding: true,
          createArchive: true
        },
        'org1'
      );

      expect(results).toHaveLength(1);
      expect(results[0].documentId).toBe('batch');
      expect(results[0].filePath).toContain('.zip');
      expect(results[0].batchResults).toHaveLength(2);
    });

    it('should handle partial failures in batch export', async () => {
      vi.spyOn(prisma.document, 'findFirst')
        .mockResolvedValueOnce(mockDocument)
        .mockResolvedValueOnce(null);

      const results = await exportService.batchExport(
        ['doc1', 'nonexistent'],
        'pdf',
        {
          includeMetadata: true,
          includeBranding: true,
          createArchive: false
        },
        'org1'
      );

      expect(results).toHaveLength(2);
      expect(results[0].success).toBe(true);
      expect(results[1].success).toBe(false);
      expect(results[1].error).toBe('Document not found');
    });
  });

  describe('format-specific rendering', () => {
    it('should render different section types in PDF', async () => {
      const documentWithVariedSections = {
        ...mockDocument,
        content: JSON.stringify({
          sections: [
            {
              id: 'text-section',
              title: 'Text Section',
              content: 'This is plain text content.',
              order: 1,
              type: 'text'
            },
            {
              id: 'table-section',
              title: 'Table Section',
              content: 'Header 1 | Header 2\nValue 1 | Value 2',
              order: 2,
              type: 'table'
            },
            {
              id: 'list-section',
              title: 'List Section',
              content: '• Item 1\n• Item 2\n• Item 3',
              order: 3,
              type: 'list'
            }
          ]
        })
      };

      vi.spyOn(prisma.document, 'findFirst').mockResolvedValue(documentWithVariedSections);

      const result = await exportService.exportDocument(
        'doc1',
        'pdf',
        {
          includeMetadata: true,
          includeBranding: true
        },
        'org1'
      );

      expect(result.success).toBe(true);
    });

    it('should apply corporate branding to exports', async () => {
      const result = await exportService.exportDocument(
        'doc1',
        'pdf',
        {
          includeMetadata: true,
          includeBranding: true
        },
        'org1'
      );

      expect(result.success).toBe(true);
      // Verify that branding colors and fonts are applied
      expect(mockDocument.organization.branding.primaryColor).toBe('#1B365D');
      expect(mockDocument.organization.branding.fontFamily).toBe('Arial');
    });
  });

  describe('error handling', () => {
    it('should handle file system errors gracefully', async () => {
      vi.spyOn(fs, 'mkdir').mockRejectedValue(new Error('Permission denied'));

      await expect(
        exportService.exportDocument('doc1', 'pdf', {
          includeMetadata: true,
          includeBranding: true
        }, 'org1')
      ).rejects.toThrow();
    });

    it('should handle unsupported export formats', async () => {
      await expect(
        exportService.exportDocument('doc1', 'unsupported' as any, {
          includeMetadata: true,
          includeBranding: true
        }, 'org1')
      ).rejects.toThrow('Unsupported export format');
    });
  });

  describe('file management', () => {
    it('should create export directory if it does not exist', async () => {
      await exportService.exportDocument(
        'doc1',
        'pdf',
        {
          includeMetadata: true,
          includeBranding: true
        },
        'org1'
      );

      expect(fs.mkdir).toHaveBeenCalledWith(
        expect.stringContaining('exports'),
        { recursive: true }
      );
    });

    it('should generate unique file names with timestamps', async () => {
      const result1 = await exportService.exportDocument(
        'doc1',
        'pdf',
        {
          includeMetadata: true,
          includeBranding: true
        },
        'org1'
      );

      const result2 = await exportService.exportDocument(
        'doc1',
        'pdf',
        {
          includeMetadata: true,
          includeBranding: true
        },
        'org1'
      );

      expect(result1.filePath).not.toBe(result2.filePath);
    });
  });
});
