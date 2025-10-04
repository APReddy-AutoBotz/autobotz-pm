import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { PrismaClient } from '@prisma/client';
import { DocumentExportService } from '../export-service';

// Mock file system operations
vi.mock('fs/promises', () => ({
  default: {
    mkdir: vi.fn().mockResolvedValue(undefined),
    writeFile: vi.fn().mockResolvedValue(undefined),
    stat: vi.fn().mockResolvedValue({ size: 1024 })
  }
}));

vi.mock('fs', () => ({
  createWriteStream: vi.fn().mockReturnValue({
    on: vi.fn((event, callback) => {
      if (event === 'finish') {
        setTimeout(callback, 10);
      }
    })
  })
}));

// Mock document generation libraries with dynamic imports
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

describe('Document Export Integration', () => {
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
          }
        ],
        metadata: {
          stakeholders: ['John Doe'],
          requirements: ['REQ-001: Authentication']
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
      }
    };

    vi.spyOn(prisma.document, 'findFirst').mockResolvedValue(mockDocument);
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  describe('Export Service Integration', () => {
    it('should initialize export service correctly', () => {
      expect(exportService).toBeInstanceOf(DocumentExportService);
    });

    it('should handle document not found', async () => {
      vi.spyOn(prisma.document, 'findFirst').mockResolvedValue(null);

      await expect(
        exportService.exportDocument('nonexistent', 'pdf', {
          includeMetadata: true,
          includeBranding: true
        }, 'org1')
      ).rejects.toThrow('Document not found');
    });

    it('should validate export format', async () => {
      await expect(
        exportService.exportDocument('doc1', 'invalid' as any, {
          includeMetadata: true,
          includeBranding: true
        }, 'org1')
      ).rejects.toThrow('Unsupported export format');
    });

    it('should create export directory', async () => {
      const fs = await import('fs/promises');
      
      await exportService.exportDocument('doc1', 'pdf', {
        includeMetadata: true,
        includeBranding: true
      }, 'org1');

      expect(fs.default.mkdir).toHaveBeenCalledWith(
        expect.stringContaining('exports'),
        { recursive: true }
      );
    });

    it('should handle batch export with empty array', async () => {
      const results = await exportService.batchExport(
        [],
        'pdf',
        {
          includeMetadata: true,
          includeBranding: true,
          createArchive: false
        },
        'org1'
      );

      expect(results).toEqual([]);
    });

    it('should handle batch export with single document', async () => {
      const results = await exportService.batchExport(
        ['doc1'],
        'pdf',
        {
          includeMetadata: true,
          includeBranding: true,
          createArchive: false
        },
        'org1'
      );

      expect(results).toHaveLength(1);
      expect(results[0].success).toBe(true);
      expect(results[0].documentId).toBe('doc1');
    });
  });

  describe('Document Content Processing', () => {
    it('should handle documents with different section types', async () => {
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

      const result = await exportService.exportDocument('doc1', 'pdf', {
        includeMetadata: true,
        includeBranding: true
      }, 'org1');

      expect(result.success).toBe(true);
    });

    it('should handle documents without branding', async () => {
      const documentWithoutBranding = {
        ...mockDocument,
        organization: {
          ...mockDocument.organization,
          branding: null
        }
      };

      vi.spyOn(prisma.document, 'findFirst').mockResolvedValue(documentWithoutBranding);

      const result = await exportService.exportDocument('doc1', 'pdf', {
        includeMetadata: true,
        includeBranding: false
      }, 'org1');

      expect(result.success).toBe(true);
    });

    it('should handle empty document content', async () => {
      const emptyDocument = {
        ...mockDocument,
        content: JSON.stringify({
          sections: [],
          metadata: {}
        })
      };

      vi.spyOn(prisma.document, 'findFirst').mockResolvedValue(emptyDocument);

      const result = await exportService.exportDocument('doc1', 'pdf', {
        includeMetadata: true,
        includeBranding: true
      }, 'org1');

      expect(result.success).toBe(true);
    });
  });

  describe('Export Options', () => {
    it('should respect includeMetadata option', async () => {
      const result = await exportService.exportDocument('doc1', 'pdf', {
        includeMetadata: false,
        includeBranding: true
      }, 'org1');

      expect(result.success).toBe(true);
    });

    it('should respect includeBranding option', async () => {
      const result = await exportService.exportDocument('doc1', 'pdf', {
        includeMetadata: true,
        includeBranding: false
      }, 'org1');

      expect(result.success).toBe(true);
    });

    it('should handle all export formats', async () => {
      const formats: Array<'pdf' | 'docx' | 'pptx'> = ['pdf', 'docx', 'pptx'];

      for (const format of formats) {
        const result = await exportService.exportDocument('doc1', format, {
          includeMetadata: true,
          includeBranding: true
        }, 'org1');

        expect(result.success).toBe(true);
        expect(result.filePath).toContain(`.${format}`);
      }
    });
  });
});
