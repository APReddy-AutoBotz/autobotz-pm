import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { PrismaClient } from '@prisma/client';
import { DocumentService } from '../service';
import type { ExtractedTranscriptData } from '@autobotz-pm/types';

// Mock Prisma Client
const mockPrisma = {
  document: {
    create: vi.fn(),
    findFirst: vi.fn(),
    findMany: vi.fn(),
    count: vi.fn(),
    update: vi.fn(),
    updateMany: vi.fn(),
    deleteMany: vi.fn(),
  },
  documentTemplate: {
    findFirst: vi.fn(),
  },
  project: {
    findFirst: vi.fn(),
  },
  meetingTranscript: {
    findFirst: vi.fn(),
    update: vi.fn(),
  },
  documentVersion: {
    create: vi.fn(),
  },
  task: {
    create: vi.fn(),
    findMany: vi.fn(),
  },
} as unknown as PrismaClient;

describe('DocumentService', () => {
  let service: DocumentService;

  beforeEach(() => {
    service = new DocumentService(mockPrisma);
    vi.clearAllMocks();
  });

  describe('createDocument', () => {
    it('should create a document successfully', async () => {
      const mockDocument = {
        id: 'doc_123',
        title: 'Test PDD Document',
        type: 'PDD',
        content: JSON.stringify({ sections: [], metadata: {} }),
        status: 'DRAFT',
        templateId: null,
        projectId: null,
        authorId: 'user_123',
        orgId: 'org_123',
        version: 1,
        createdAt: new Date(),
        updatedAt: new Date(),
        author: { id: 'user_123', name: 'Test User', email: 'test@example.com' },
        template: null,
        project: null,
        versions: []
      };

      mockPrisma.document.create.mockResolvedValue(mockDocument);
      mockPrisma.documentVersion.create.mockResolvedValue({
        id: 'version_1',
        documentId: 'doc_123',
        version: 1,
        content: mockDocument.content,
        changes: 'Initial version',
        createdBy: 'user_123',
        createdAt: new Date()
      });

      const result = await service.createDocument(
        {
          title: 'Test PDD Document',
          type: 'PDD',
          content: JSON.stringify({ sections: [], metadata: {} }),
          status: 'DRAFT'
        },
        'user_123',
        'org_123'
      );

      expect(mockPrisma.document.create).toHaveBeenCalledWith({
        data: {
          title: 'Test PDD Document',
          type: 'PDD',
          content: JSON.stringify({ sections: [], metadata: {} }),
          status: 'DRAFT',
          templateId: undefined,
          projectId: undefined,
          authorId: 'user_123',
          orgId: 'org_123',
          version: 1,
        },
        include: expect.any(Object)
      });

      expect(mockPrisma.documentVersion.create).toHaveBeenCalledWith({
        data: {
          documentId: 'doc_123',
          version: 1,
          content: mockDocument.content,
          changes: 'Initial version',
          createdBy: 'user_123',
        }
      });

      expect(result.id).toBe('doc_123');
      expect(result.title).toBe('Test PDD Document');
      expect(result.content).toEqual({ sections: [], metadata: {} });
    });

    it('should validate template exists when templateId provided', async () => {
      mockPrisma.documentTemplate.findFirst.mockResolvedValue(null);

      await expect(
        service.createDocument(
          {
            title: 'Test Document',
            type: 'PDD',
            templateId: 'nonexistent_template'
          },
          'user_123',
          'org_123'
        )
      ).rejects.toThrow('Template not found');
    });

    it('should validate project exists when projectId provided', async () => {
      mockPrisma.project.findFirst.mockResolvedValue(null);

      await expect(
        service.createDocument(
          {
            title: 'Test Document',
            type: 'PDD',
            projectId: 'nonexistent_project'
          },
          'user_123',
          'org_123'
        )
      ).rejects.toThrow('Project not found');
    });
  });

  describe('generateFromTranscript', () => {
    it('should generate PDD document from transcript', async () => {
      const mockTranscript = {
        id: 'transcript_123',
        extractedData: JSON.stringify({
          stakeholders: [
            { name: 'John Doe', role: 'Business Analyst', organization: 'Finance' },
            { name: 'Jane Smith', role: 'Process Manager', organization: 'Operations' }
          ],
          requirements: [
            {
              id: 'REQ-001',
              description: 'Automate invoice processing workflow',
              priority: 'HIGH',
              category: 'Process Automation',
              source: 'John Doe'
            }
          ],
          decisions: [
            {
              id: 'DEC-001',
              description: 'Use RPA solution for automation',
              rationale: 'Faster implementation than custom development',
              decisionMaker: 'Jane Smith',
              timestamp: '2024-01-15T10:30:00Z'
            }
          ],
          actionItems: [
            {
              id: 'ACT-001',
              description: 'Create technical specification document',
              assignee: 'John Doe',
              dueDate: '2024-01-30',
              priority: 'HIGH'
            }
          ],
          risks: [
            {
              id: 'RISK-001',
              description: 'Legacy system integration challenges',
              impact: 'MEDIUM',
              probability: 'HIGH',
              mitigation: 'Conduct technical feasibility study'
            }
          ]
        } as ExtractedTranscriptData)
      };

      const mockGeneratedDocument = {
        id: 'doc_123',
        title: 'Invoice Processing Automation - PDD',
        type: 'PDD',
        content: JSON.stringify({
          sections: [
            {
              id: 'section_1',
              title: 'Stakeholder Analysis',
              content: '**John Doe** (Business Analyst, Finance)\n\n**Jane Smith** (Process Manager, Operations)',
              order: 1,
              type: 'text'
            },
            {
              id: 'section_2',
              title: 'Process Overview',
              content: 'Automate invoice processing workflow',
              order: 2,
              type: 'text'
            }
          ],
          metadata: {
            stakeholders: ['John Doe', 'Jane Smith'],
            requirements: ['REQ-001: Automate invoice processing workflow'],
            decisions: ['DEC-001: Use RPA solution for automation'],
            risks: ['RISK-001: Legacy system integration challenges']
          }
        }),
        status: 'DRAFT',
        authorId: 'user_123',
        orgId: 'org_123',
        version: 1,
        createdAt: new Date(),
        updatedAt: new Date(),
        author: { id: 'user_123', name: 'Test User', email: 'test@example.com' },
        template: null,
        project: null,
        versions: []
      };

      mockPrisma.meetingTranscript.findFirst.mockResolvedValue(mockTranscript);
      mockPrisma.document.create.mockResolvedValue(mockGeneratedDocument);
      mockPrisma.documentVersion.create.mockResolvedValue({});
      mockPrisma.meetingTranscript.update.mockResolvedValue({});

      const result = await service.generateFromTranscript(
        {
          transcriptId: 'transcript_123',
          documentType: 'PDD',
          title: 'Invoice Processing Automation - PDD'
        },
        'user_123',
        'org_123'
      );

      expect(mockPrisma.meetingTranscript.findFirst).toHaveBeenCalledWith({
        where: { id: 'transcript_123', orgId: 'org_123' }
      });

      expect(mockPrisma.document.create).toHaveBeenCalled();
      expect(mockPrisma.meetingTranscript.update).toHaveBeenCalledWith({
        where: { id: 'transcript_123' },
        data: { documentId: 'doc_123' }
      });

      expect(result.id).toBe('doc_123');
      expect(result.type).toBe('PDD');
      expect(result.content.sections).toBeDefined();
      expect(result.content.metadata).toBeDefined();
    });

    it('should generate BRD document with business-specific sections', async () => {
      const mockTranscript = {
        id: 'transcript_123',
        extractedData: JSON.stringify({
          stakeholders: [{ name: 'Business Owner', role: 'Stakeholder' }],
          requirements: [
            {
              id: 'REQ-001',
              description: 'System must integrate with CRM',
              priority: 'HIGH',
              category: 'System Integration',
              source: 'Business Owner'
            }
          ],
          decisions: [],
          actionItems: [],
          risks: []
        } as ExtractedTranscriptData)
      };

      const mockDocument = {
        id: 'doc_123',
        title: 'CRM Integration - BRD',
        type: 'BRD',
        content: JSON.stringify({
          sections: [
            {
              id: 'section_1',
              title: 'Stakeholder Analysis',
              content: '**Business Owner** (Stakeholder)',
              order: 1,
              type: 'text'
            },
            {
              id: 'section_2',
              title: 'Business Objectives',
              content: 'Business objectives for this initiative:\n\n',
              order: 2,
              type: 'text'
            },
            {
              id: 'section_3',
              title: 'Functional Requirements',
              content: 'REQ-001 | System must integrate with CRM | HIGH | System Integration',
              order: 3,
              type: 'table'
            }
          ]
        }),
        authorId: 'user_123',
        orgId: 'org_123',
        author: { id: 'user_123', name: 'Test User', email: 'test@example.com' },
        versions: []
      };

      mockPrisma.meetingTranscript.findFirst.mockResolvedValue(mockTranscript);
      mockPrisma.document.create.mockResolvedValue(mockDocument);
      mockPrisma.documentVersion.create.mockResolvedValue({});
      mockPrisma.meetingTranscript.update.mockResolvedValue({});

      const result = await service.generateFromTranscript(
        {
          transcriptId: 'transcript_123',
          documentType: 'BRD',
          title: 'CRM Integration - BRD'
        },
        'user_123',
        'org_123'
      );

      expect(result.type).toBe('BRD');
      expect(result.content.sections.find(s => s.title === 'Business Objectives')).toBeDefined();
      expect(result.content.sections.find(s => s.title === 'Functional Requirements')).toBeDefined();
    });

    it('should generate PRD document with product-specific sections', async () => {
      const mockTranscript = {
        id: 'transcript_123',
        extractedData: JSON.stringify({
          stakeholders: [{ name: 'Product Manager', role: 'PM' }],
          requirements: [
            {
              id: 'REQ-001',
              description: 'Users need mobile app access',
              priority: 'HIGH',
              category: 'User Interface',
              source: 'Product Manager'
            }
          ],
          decisions: [],
          actionItems: [],
          risks: []
        } as ExtractedTranscriptData)
      };

      const mockDocument = {
        id: 'doc_123',
        type: 'PRD',
        content: JSON.stringify({
          sections: [
            {
              id: 'section_1',
              title: 'Product Vision',
              content: 'Users need mobile app access',
              order: 1,
              type: 'text'
            },
            {
              id: 'section_2',
              title: 'User Stories',
              content: '- As a user, I want users need mobile app access, so that I can achieve my goals efficiently.',
              order: 2,
              type: 'list'
            }
          ]
        }),
        authorId: 'user_123',
        orgId: 'org_123',
        author: { id: 'user_123', name: 'Test User', email: 'test@example.com' },
        versions: []
      };

      mockPrisma.meetingTranscript.findFirst.mockResolvedValue(mockTranscript);
      mockPrisma.document.create.mockResolvedValue(mockDocument);
      mockPrisma.documentVersion.create.mockResolvedValue({});
      mockPrisma.meetingTranscript.update.mockResolvedValue({});

      const result = await service.generateFromTranscript(
        {
          transcriptId: 'transcript_123',
          documentType: 'PRD',
          title: 'Mobile App - PRD'
        },
        'user_123',
        'org_123'
      );

      expect(result.type).toBe('PRD');
      expect(result.content.sections.find(s => s.title === 'Product Vision')).toBeDefined();
      expect(result.content.sections.find(s => s.title === 'User Stories')).toBeDefined();
    });

    it('should throw error if transcript not found', async () => {
      mockPrisma.meetingTranscript.findFirst.mockResolvedValue(null);

      await expect(
        service.generateFromTranscript(
          {
            transcriptId: 'nonexistent',
            documentType: 'PDD',
            title: 'Test Document'
          },
          'user_123',
          'org_123'
        )
      ).rejects.toThrow('Transcript not found');
    });
  });

  describe('getDocument', () => {
    it('should retrieve document with all relations', async () => {
      const mockDocument = {
        id: 'doc_123',
        title: 'Test Document',
        type: 'PDD',
        content: JSON.stringify({ sections: [], metadata: {} }),
        status: 'DRAFT',
        authorId: 'user_123',
        orgId: 'org_123',
        version: 1,
        createdAt: new Date(),
        updatedAt: new Date(),
        author: { id: 'user_123', name: 'Test User', email: 'test@example.com' },
        template: null,
        project: null,
        versions: [],
        tasks: [],
        meetingTranscripts: []
      };

      mockPrisma.document.findFirst.mockResolvedValue(mockDocument);

      const result = await service.getDocument('doc_123', 'org_123');

      expect(mockPrisma.document.findFirst).toHaveBeenCalledWith({
        where: { id: 'doc_123', orgId: 'org_123' },
        include: expect.objectContaining({
          author: { select: { id: true, name: true, email: true } },
          template: { select: { id: true, name: true, type: true } },
          project: { select: { id: true, name: true } },
          versions: expect.any(Object),
          tasks: expect.any(Object),
          meetingTranscripts: expect.any(Object)
        })
      });

      expect(result.id).toBe('doc_123');
      expect(result.content).toEqual({ sections: [], metadata: {} });
    });

    it('should throw error if document not found', async () => {
      mockPrisma.document.findFirst.mockResolvedValue(null);

      await expect(
        service.getDocument('nonexistent', 'org_123')
      ).rejects.toThrow('Document not found');
    });
  });

  describe('listDocuments', () => {
    it('should list documents with pagination', async () => {
      const mockDocuments = [
        {
          id: 'doc_1',
          title: 'Document 1',
          type: 'PDD',
          content: JSON.stringify({ sections: [] }),
          author: { id: 'user_123', name: 'User 1', email: 'user1@example.com' },
          project: null,
          _count: { versions: 1, tasks: 0, meetingTranscripts: 0 }
        },
        {
          id: 'doc_2',
          title: 'Document 2',
          type: 'BRD',
          content: JSON.stringify({ sections: [] }),
          author: { id: 'user_456', name: 'User 2', email: 'user2@example.com' },
          project: null,
          _count: { versions: 2, tasks: 3, meetingTranscripts: 1 }
        }
      ];

      mockPrisma.document.findMany.mockResolvedValue(mockDocuments);
      mockPrisma.document.count.mockResolvedValue(2);

      const result = await service.listDocuments(
        { page: 1, limit: 20, sortBy: 'updatedAt', sortOrder: 'desc' },
        'org_123'
      );

      expect(result.data).toHaveLength(2);
      expect(result.pagination.total).toBe(2);
      expect(result.pagination.page).toBe(1);
      expect(result.pagination.pages).toBe(1);
      expect(result.pagination.hasMore).toBe(false);
    });

    it('should filter documents by type and status', async () => {
      mockPrisma.document.findMany.mockResolvedValue([]);
      mockPrisma.document.count.mockResolvedValue(0);

      await service.listDocuments(
        {
          page: 1,
          limit: 20,
          type: 'PDD',
          status: 'APPROVED',
          sortBy: 'updatedAt',
          sortOrder: 'desc'
        },
        'org_123'
      );

      expect(mockPrisma.document.findMany).toHaveBeenCalledWith({
        where: {
          orgId: 'org_123',
          type: 'PDD',
          status: 'APPROVED'
        },
        skip: 0,
        take: 20,
        orderBy: { updatedAt: 'desc' },
        include: expect.any(Object)
      });
    });

    it('should search documents by title and content', async () => {
      mockPrisma.document.findMany.mockResolvedValue([]);
      mockPrisma.document.count.mockResolvedValue(0);

      await service.listDocuments(
        {
          page: 1,
          limit: 20,
          search: 'automation',
          sortBy: 'updatedAt',
          sortOrder: 'desc'
        },
        'org_123'
      );

      expect(mockPrisma.document.findMany).toHaveBeenCalledWith({
        where: {
          orgId: 'org_123',
          OR: [
            { title: { contains: 'automation', mode: 'insensitive' } },
            { content: { contains: 'automation', mode: 'insensitive' } }
          ]
        },
        skip: 0,
        take: 20,
        orderBy: { updatedAt: 'desc' },
        include: expect.any(Object)
      });
    });
  });

  describe('updateDocument', () => {
    it('should update document and create new version if content changed', async () => {
      const existingDoc = {
        id: 'doc_123',
        content: JSON.stringify({ sections: [] }),
        version: 1,
        orgId: 'org_123'
      };

      const updatedDoc = {
        id: 'doc_123',
        title: 'Updated Document',
        content: JSON.stringify({ sections: [{ id: '1', title: 'New Section' }] }),
        version: 2,
        author: { id: 'user_123', name: 'Test User', email: 'test@example.com' },
        template: null,
        project: null
      };

      mockPrisma.document.findFirst.mockResolvedValue(existingDoc);
      mockPrisma.document.update.mockResolvedValue(updatedDoc);
      mockPrisma.documentVersion.create.mockResolvedValue({});

      const result = await service.updateDocument(
        'doc_123',
        {
          title: 'Updated Document',
          content: JSON.stringify({ sections: [{ id: '1', title: 'New Section' }] })
        },
        'user_123',
        'org_123'
      );

      expect(mockPrisma.document.update).toHaveBeenCalledWith({
        where: { id: 'doc_123' },
        data: {
          title: 'Updated Document',
          content: JSON.stringify({ sections: [{ id: '1', title: 'New Section' }] }),
          version: 2
        },
        include: expect.any(Object)
      });

      expect(mockPrisma.documentVersion.create).toHaveBeenCalledWith({
        data: {
          documentId: 'doc_123',
          version: 2,
          content: updatedDoc.content,
          changes: 'Document updated',
          createdBy: 'user_123'
        }
      });

      expect(result.title).toBe('Updated Document');
      expect(result.version).toBe(2);
    });

    it('should not create version if content unchanged', async () => {
      const existingDoc = {
        id: 'doc_123',
        content: JSON.stringify({ sections: [] }),
        version: 1,
        orgId: 'org_123'
      };

      const updatedDoc = {
        id: 'doc_123',
        title: 'Updated Title Only',
        content: JSON.stringify({ sections: [] }),
        version: 1,
        author: { id: 'user_123', name: 'Test User', email: 'test@example.com' },
        template: null,
        project: null
      };

      mockPrisma.document.findFirst.mockResolvedValue(existingDoc);
      mockPrisma.document.update.mockResolvedValue(updatedDoc);

      await service.updateDocument(
        'doc_123',
        { title: 'Updated Title Only' },
        'user_123',
        'org_123'
      );

      expect(mockPrisma.documentVersion.create).not.toHaveBeenCalled();
    });
  });

  describe('deleteDocument', () => {
    it('should delete document successfully', async () => {
      mockPrisma.document.deleteMany.mockResolvedValue({ count: 1 });

      const result = await service.deleteDocument('doc_123', 'org_123');

      expect(mockPrisma.document.deleteMany).toHaveBeenCalledWith({
        where: { id: 'doc_123', orgId: 'org_123' }
      });

      expect(result.success).toBe(true);
    });

    it('should throw error if document not found for deletion', async () => {
      mockPrisma.document.deleteMany.mockResolvedValue({ count: 0 });

      await expect(
        service.deleteDocument('nonexistent', 'org_123')
      ).rejects.toThrow('Document not found or access denied');
    });
  });

  describe('createVersion', () => {
    it('should create new document version', async () => {
      const mockDocument = {
        id: 'doc_123',
        content: JSON.stringify({ sections: [] }),
        version: 1,
        orgId: 'org_123'
      };

      const mockVersion = {
        id: 'version_2',
        documentId: 'doc_123',
        version: 2,
        content: mockDocument.content,
        changes: 'Added new requirements section',
        createdBy: 'user_123',
        createdAt: new Date(),
        author: { id: 'user_123', name: 'Test User', email: 'test@example.com' }
      };

      mockPrisma.document.findFirst.mockResolvedValue(mockDocument);
      mockPrisma.document.update.mockResolvedValue({ ...mockDocument, version: 2 });
      mockPrisma.documentVersion.create.mockResolvedValue(mockVersion);

      const result = await service.createVersion(
        'doc_123',
        { changes: 'Added new requirements section' },
        'user_123',
        'org_123'
      );

      expect(mockPrisma.document.update).toHaveBeenCalledWith({
        where: { id: 'doc_123' },
        data: { version: 2 }
      });

      expect(mockPrisma.documentVersion.create).toHaveBeenCalledWith({
        data: {
          documentId: 'doc_123',
          version: 2,
          content: mockDocument.content,
          changes: 'Added new requirements section',
          createdBy: 'user_123'
        },
        include: expect.any(Object)
      });

      expect(result.version).toBe(2);
      expect(result.changes).toBe('Added new requirements section');
    });
  });

  describe('exportDocument', () => {
    it('should export document with metadata and version history', async () => {
      const mockDocument = {
        id: 'doc_123',
        title: 'Test Document',
        type: 'PDD',
        content: { sections: [], metadata: {} },
        status: 'APPROVED',
        version: 2,
        createdAt: new Date('2024-01-15'),
        updatedAt: new Date('2024-01-20'),
        author: { id: 'user_123', name: 'Test User', email: 'test@example.com' },
        versions: [
          { version: 1, changes: 'Initial version', createdAt: new Date('2024-01-15') },
          { version: 2, changes: 'Updated content', createdAt: new Date('2024-01-20') }
        ]
      };

      // Mock the getDocument method
      vi.spyOn(service, 'getDocument').mockResolvedValue(mockDocument as any);

      const result = await service.exportDocument(
        'doc_123',
        { format: 'pdf', includeMetadata: true, includeVersionHistory: true },
        'org_123'
      );

      expect(result.document).toEqual(mockDocument);
      expect(result.format).toBe('pdf');
      expect(result.metadata).toBeDefined();
      expect(result.metadata?.author).toBe('Test User');
      expect(result.metadata?.type).toBe('PDD');
      expect(result.versionHistory).toHaveLength(2);
      expect(result.exportedAt).toBeDefined();
    });

    it('should export document without metadata and version history', async () => {
      const mockDocument = {
        id: 'doc_123',
        title: 'Test Document',
        versions: []
      };

      vi.spyOn(service, 'getDocument').mockResolvedValue(mockDocument as any);

      const result = await service.exportDocument(
        'doc_123',
        { format: 'markdown', includeMetadata: false, includeVersionHistory: false },
        'org_123'
      );

      expect(result.format).toBe('markdown');
      expect(result.metadata).toBeUndefined();
      expect(result.versionHistory).toBeUndefined();
    });
  });

  describe('bulkOperation', () => {
    it('should perform bulk delete operation', async () => {
      const mockDocuments = [
        { id: 'doc_1', orgId: 'org_123' },
        { id: 'doc_2', orgId: 'org_123' }
      ];

      mockPrisma.document.findMany.mockResolvedValue(mockDocuments);
      mockPrisma.document.deleteMany.mockResolvedValue({ count: 2 });

      const result = await service.bulkOperation(
        {
          documentIds: ['doc_1', 'doc_2'],
          operation: 'delete'
        },
        'user_123',
        'org_123'
      );

      expect(mockPrisma.document.deleteMany).toHaveBeenCalledWith({
        where: {
          id: { in: ['doc_1', 'doc_2'] },
          orgId: 'org_123'
        }
      });

      expect(result.success).toBe(true);
      expect(result.processed).toBe(2);
      expect(result.message).toBe('2 documents deleted');
    });

    it('should perform bulk archive operation', async () => {
      const mockDocuments = [
        { id: 'doc_1', orgId: 'org_123' },
        { id: 'doc_2', orgId: 'org_123' }
      ];

      mockPrisma.document.findMany.mockResolvedValue(mockDocuments);
      mockPrisma.document.updateMany.mockResolvedValue({ count: 2 });

      const result = await service.bulkOperation(
        {
          documentIds: ['doc_1', 'doc_2'],
          operation: 'archive'
        },
        'user_123',
        'org_123'
      );

      expect(mockPrisma.document.updateMany).toHaveBeenCalledWith({
        where: {
          id: { in: ['doc_1', 'doc_2'] },
          orgId: 'org_123'
        },
        data: { status: 'ARCHIVED' }
      });

      expect(result.message).toBe('2 documents archived');
    });

    it('should perform bulk export operation', async () => {
      const mockDocuments = [
        { id: 'doc_1', title: 'Doc 1', type: 'PDD', content: '{"sections":[]}', orgId: 'org_123' },
        { id: 'doc_2', title: 'Doc 2', type: 'BRD', content: '{"sections":[]}', orgId: 'org_123' }
      ];

      mockPrisma.document.findMany.mockResolvedValue(mockDocuments);

      const result = await service.bulkOperation(
        {
          documentIds: ['doc_1', 'doc_2'],
          operation: 'export'
        },
        'user_123',
        'org_123'
      );

      expect(result.exportData).toHaveLength(2);
      expect(result.exportData[0].title).toBe('Doc 1');
      expect(result.exportData[1].title).toBe('Doc 2');
      expect(result.message).toBe('2 documents prepared for export');
    });

    it('should throw error if some documents not found', async () => {
      mockPrisma.document.findMany.mockResolvedValue([
        { id: 'doc_1', orgId: 'org_123' }
      ]); // Only 1 document found, but 2 requested

      await expect(
        service.bulkOperation(
          {
            documentIds: ['doc_1', 'doc_2'],
            operation: 'delete'
          },
          'user_123',
          'org_123'
        )
      ).rejects.toThrow('Some documents not found or access denied');
    });
  });
});
